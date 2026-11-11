// Kofre API — Cloudflare Worker.
// Serve só /api/*; os ficheiros da app (dist/) são servidos pelo binding de assets.

interface Env {
  ASSETS: Fetcher;
  ENABLEBANKING_APP_ID?: string;
  ENABLEBANKING_KEY_PEM?: string;
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

const b64url = (input: ArrayBuffer | string): string => {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

async function enableBankingJWT(env: Env): Promise<string | null> {
  if (!env.ENABLEBANKING_APP_ID || !env.ENABLEBANKING_KEY_PEM) return null;

  const pem = env.ENABLEBANKING_KEY_PEM.replace(/\\n/g, '\n');
  if (pem.includes('BEGIN RSA PRIVATE KEY')) {
    throw new Error('A chave está em formato PKCS#1. Converte para PKCS#8 (BEGIN PRIVATE KEY).');
  }
  const body = pem
    .replace(/-----BEGIN PRIVATE KEY-----/, '')
    .replace(/-----END PRIVATE KEY-----/, '')
    .replace(/\s+/g, '');
  const der = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));

  const key = await crypto.subtle.importKey(
    'pkcs8',
    der,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: env.ENABLEBANKING_APP_ID }));
  const payload = b64url(
    JSON.stringify({ iss: 'enablebanking.com', aud: 'api.enablebanking.com', iat: now, exp: now + 3600 }),
  );
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${header}.${payload}`));
  return `${header}.${payload}.${b64url(sig)}`;
}

async function ebFetch(env: Env, path: string, init: { method: string; body?: unknown }): Promise<Response> {
  let jwt: string | null;
  try {
    jwt = await enableBankingJWT(env);
  } catch (e: any) {
    return json({ error: e?.message || 'Chave inválida.' }, 500);
  }
  if (!jwt) return json({ error: 'Credenciais Enable Banking não configuradas no servidor.' }, 400);

  const res = await fetch(`https://api.enablebanking.com${path}`, {
    method: init.method,
    headers: {
      Authorization: `Bearer ${jwt}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  const text = await res.text();
  return new Response(text, {
    status: res.status,
    headers: { 'Content-Type': res.headers.get('Content-Type') || 'application/json', 'Cache-Control': 'no-store' },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === '/api/enablebanking/status' && request.method === 'GET') {
      return json({
        configured: !!(env.ENABLEBANKING_APP_ID && env.ENABLEBANKING_KEY_PEM),
        provider: 'Enable Banking (Open Banking PSD2)',
        country: 'PT',
      });
    }

    if (pathname === '/api/enablebanking/auth' && request.method === 'POST') {
      const { bankName } = (await request.json().catch(() => ({}))) as { bankName?: string };
      return ebFetch(env, '/auth', {
        method: 'POST',
        body: {
          access: {
            balances: true,
            transactions: true,
            valid_until: new Date(Date.now() + 89 * 24 * 3600 * 1000).toISOString(),
          },
          aspsp: { country: 'PT', name: bankName || 'Montepio' },
          psu_type: 'personal',
          redirect_url: `${url.origin}/?tab=banks&enablebanking_callback=true`,
          state: crypto.randomUUID(),
        },
      });
    }

    if (pathname === '/api/enablebanking/sessions' && request.method === 'POST') {
      const { code } = (await request.json().catch(() => ({}))) as { code?: string };
      if (!code) return json({ error: 'Code é obrigatório.' }, 400);
      return ebFetch(env, '/sessions', { method: 'POST', body: { code } });
    }

    // Sincronização entre aparelhos: fase 2 (D1 + login). Até lá, indisponível.
    if (pathname.startsWith('/api/sync/')) {
      return json({ error: 'Sincronização entre aparelhos ainda não disponível.' }, 501);
    }

    if (pathname.startsWith('/api/')) return json({ error: 'Não encontrado.' }, 404);

    return env.ASSETS.fetch(request);
  },
};
