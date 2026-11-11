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

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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


const norm = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Procura o nome exato do banco na lista do Enable Banking (ex.: "Montepio" -> nome oficial).
async function resolveAspsp(env: Env, wanted: string): Promise<{ name?: string; error?: string; status?: number }> {
  const res = await ebFetch(env, '/aspsps?country=PT', { method: 'GET' });
  if (!res.ok) return { error: await res.text(), status: res.status };
  const data = (await res.json().catch(() => ({}))) as any;
  const list: { name: string; country?: string }[] = Array.isArray(data) ? data : data.aspsps || [];
  const w = norm(wanted);
  const hit = list.find((a) => norm(a.name) === w) || list.find((a) => norm(a.name).includes(w));
  if (!hit) {
    return { error: `Banco "${wanted}" não encontrado na lista do Enable Banking (PT).`, status: 404 };
  }
  return { name: hit.name };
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
      const { bankName, state } = (await request.json().catch(() => ({}))) as { bankName?: string; state?: string };
      const aspsp = await resolveAspsp(env, bankName || 'Montepio');
      if (!aspsp.name) {
        let detail = aspsp.error;
        try {
          const j = JSON.parse(aspsp.error || '');
          detail = j.message || j.error || aspsp.error;
        } catch {
          // texto simples
        }
        return json({ error: detail }, aspsp.status || 502);
      }
      return ebFetch(env, '/auth', {
        method: 'POST',
        body: {
          access: {
            balances: true,
            transactions: true,
            valid_until: new Date(Date.now() + 89 * 24 * 3600 * 1000).toISOString().replace('Z', '+00:00'),
          },
          aspsp: { country: 'PT', name: aspsp.name },
          psu_type: 'personal',
          redirect_url: `${url.origin}/callback`,
          state: state && /^[\w-]{8,64}$/.test(state) ? state : crypto.randomUUID(),
        },
      });
    }

    if (pathname === '/api/enablebanking/sessions' && request.method === 'POST') {
      const { code } = (await request.json().catch(() => ({}))) as { code?: string };
      if (!code) return json({ error: 'Code é obrigatório.' }, 400);
      return ebFetch(env, '/sessions', { method: 'POST', body: { code } });
    }

    // Saldos e movimentos de uma conta ligada (só leitura)
    const acc = pathname.match(/^\/api\/enablebanking\/accounts\/([^/]+)\/(balances|transactions)$/);
    if (acc && request.method === 'GET') {
      const [, uid, kind] = acc;
      if (!UUID.test(uid)) return json({ error: 'Conta inválida.' }, 400);
      const qs = new URLSearchParams();
      if (kind === 'transactions') {
        const from = url.searchParams.get('date_from');
        const key = url.searchParams.get('continuation_key');
        if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) qs.set('date_from', from);
        if (key) qs.set('continuation_key', key);
      }
      const q = qs.toString();
      return ebFetch(env, `/accounts/${uid}/${kind}${q ? `?${q}` : ''}`, { method: 'GET' });
    }

    // O Enable Banking não aceita parâmetros no redirect URL registado, por isso
    // o banco regressa a /callback?code=...&state=... e reencaminhamos para a app.
    if (pathname === '/callback' && request.method === 'GET') {
      const target = new URL('/', url.origin);
      target.searchParams.set('tab', 'banks');
      target.searchParams.set('enablebanking_callback', 'true');
      for (const [k, v] of url.searchParams) target.searchParams.set(k, v);
      return Response.redirect(target.toString(), 302);
    }

    // Sincronização entre aparelhos: fase 2 (D1 + login). Até lá, indisponível.
    if (pathname.startsWith('/api/sync/')) {
      return json({ error: 'Sincronização entre aparelhos ainda não disponível.' }, 501);
    }

    if (pathname.startsWith('/api/')) return json({ error: 'Não encontrado.' }, 404);

    return env.ASSETS.fetch(request);
  },
};
