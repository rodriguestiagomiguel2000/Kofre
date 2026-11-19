// Kofre API — Cloudflare Worker.
// Serve só /api/*; os ficheiros da app (dist/) são servidos pelo binding de assets.

interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  ENABLEBANKING_APP_ID?: string;
  ENABLEBANKING_KEY_PEM?: string;
  TRADING212_API_KEY?: string;
  TRADING212_API_SECRET?: string;
  TRADING212_ENV?: string;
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

const MAX_STATE_BYTES = 1_800_000;
let schemaReady: Promise<unknown> | null = null;

function ensureSchema(env: Env) {
  schemaReady ??= env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS app_state (
       id TEXT PRIMARY KEY,
       version INTEGER NOT NULL,
       data TEXT NOT NULL,
       prev_data TEXT,
       updated_at TEXT NOT NULL
     )`,
  )
    .run()
    .catch((e) => {
      schemaReady = null;
      throw e;
    });
  return schemaReady;
}

async function readState(env: Env) {
  await ensureSchema(env);
  const row = await env.DB.prepare('SELECT version, data, updated_at FROM app_state WHERE id = ?')
    .bind('main')
    .first<{ version: number; data: string; updated_at: string }>();
  if (!row) return { version: 0, data: null as unknown, updatedAt: null as string | null };
  return { version: row.version, data: JSON.parse(row.data) as unknown, updatedAt: row.updated_at };
}

async function handleState(request: Request, env: Env): Promise<Response> {
  if (request.method === 'GET') return json(await readState(env));

  if (request.method === 'PUT') {
    const raw = await request.text();
    if (raw.length > MAX_STATE_BYTES) return json({ error: 'Dados demasiado grandes.' }, 413);
    let body: { baseVersion?: unknown; data?: unknown };
    try {
      body = JSON.parse(raw);
    } catch {
      return json({ error: 'JSON inválido.' }, 400);
    }
    const base = body.baseVersion;
    if (typeof base !== 'number' || !Number.isInteger(base) || base < 0) {
      return json({ error: 'baseVersion inválida.' }, 400);
    }
    if (!body.data || typeof body.data !== 'object' || Array.isArray(body.data)) {
      return json({ error: 'data inválida.' }, 400);
    }
    await ensureSchema(env);
    const data = JSON.stringify(body.data);
    const now = new Date().toISOString();

    let changed = 0;
    if (base === 0) {
      const r = await env.DB.prepare(
        'INSERT OR IGNORE INTO app_state (id, version, data, prev_data, updated_at) VALUES (?, 1, ?, NULL, ?)',
      )
        .bind('main', data, now)
        .run();
      changed = r.meta.changes;
    } else {
      const r = await env.DB.prepare(
        'UPDATE app_state SET prev_data = data, data = ?, version = version + 1, updated_at = ? WHERE id = ? AND version = ?',
      )
        .bind(data, now, 'main', base)
        .run();
      changed = r.meta.changes;
    }
    if (changed === 0) return json({ conflict: true, ...(await readState(env)) }, 409);
    return json({ ok: true, version: base + 1, updatedAt: now });
  }

  return json({ error: 'Método não permitido.' }, 405);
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

    if (pathname === '/callback' && request.method === 'GET') {
      const target = new URL('/', url.origin);
      target.searchParams.set('tab', 'banks');
      target.searchParams.set('enablebanking_callback', 'true');
      for (const [k, v] of url.searchParams) target.searchParams.set(k, v);
      return Response.redirect(target.toString(), 302);
    }

    if (pathname === '/api/trading212/status' && request.method === 'GET') {
      const apiKey = (env.TRADING212_API_KEY || '').trim();
      const t212Env = env.TRADING212_ENV === 'demo' ? 'demo' : 'live';
      return json({
        configured: apiKey.length > 0,
        env: t212Env,
        provider: 'Trading 212 Public API v0',
      });
    }

    if (pathname === '/api/trading212/sync' && request.method === 'POST') {
      const apiKey = (env.TRADING212_API_KEY || '').trim();
      const apiSecret = (env.TRADING212_API_SECRET || '').trim();
      if (!apiKey) {
        return json(
          { error: 'Trading 212 não configurado no servidor (define TRADING212_API_KEY e TRADING212_API_SECRET).' },
          400,
        );
      }
      const t212Env = env.TRADING212_ENV === 'demo' ? 'demo' : 'live';
      const baseUrl = t212Env === 'demo' ? 'https://demo.trading212.com' : 'https://live.trading212.com';
      const authHeader = apiSecret ? `Basic ${btoa(`${apiKey}:${apiSecret}`)}` : apiKey;
      const headers = { Authorization: authHeader, Accept: 'application/json' };

      try {
        let summaryRes = await fetch(`${baseUrl}/api/v0/equity/account/summary`, { headers });
        if (summaryRes.status === 404) {
          summaryRes = await fetch(`${baseUrl}/api/v0/equity/account/cash`, { headers });
        }
        if (!summaryRes.ok) {
          const text = await summaryRes.text();
          return json({ error: `Trading 212 respondeu ${summaryRes.status}: ${text || summaryRes.statusText}` }, summaryRes.status);
        }
        const accountSummary = await summaryRes.json();

        let positionsRes = await fetch(`${baseUrl}/api/v0/equity/positions`, { headers });
        if (positionsRes.status === 404) {
          positionsRes = await fetch(`${baseUrl}/api/v0/equity/portfolio`, { headers });
        }
        if (!positionsRes.ok) {
          const text = await positionsRes.text();
          return json({ error: `Erro ao ler posições Trading 212 (${positionsRes.status}): ${text || positionsRes.statusText}` }, positionsRes.status);
        }
        const positions = await positionsRes.json();

        return json({
          env: t212Env,
          syncedAt: new Date().toISOString(),
          accountSummary,
          positions: Array.isArray(positions) ? positions : [],
        });
      } catch (e: any) {
        return json({ error: e?.message || 'Falha de ligação à API Trading 212.' }, 502);
      }
    }

    if (pathname === '/api/state') {
      try {
        return await handleState(request, env);
      } catch (e: any) {
        return json({ error: e?.message || 'Erro ao aceder à base de dados.' }, 500);
      }
    }

    if (pathname.startsWith('/api/')) return json({ error: 'Não encontrado.' }, 404);

    return env.ASSETS.fetch(request);
  },
};
