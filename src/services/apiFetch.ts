/**
 * fetch para a API do Kofre (/api/*) que distingue "a sessão expirou".
 *
 * Quando a sessão do Cloudflare Access acaba, o pedido é redirecionado para a
 * página de login de outro endereço, e o navegador só diz "NetworkError".
 * Com `redirect: 'manual'` esse redirecionamento fica visível, e podemos
 * dizer ao utilizador o que fazer.
 */
export const SESSION_EXPIRED_MESSAGE = 'A sessão expirou. Recarrega a página para voltar a entrar.';

export class SessionExpiredError extends Error {
  constructor() {
    super(SESSION_EXPIRED_MESSAGE);
    this.name = 'SessionExpiredError';
  }
}

export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(input, { ...init, redirect: 'manual' });
  } catch {
    throw new Error(
      navigator.onLine === false
        ? 'Sem ligação à internet.'
        : 'Não foi possível contactar o servidor. Se a página esteve aberta muito tempo, recarrega-a.',
    );
  }
  const type = res.headers.get('content-type') || '';
  // redirecionado para o login, ou uma página HTML no lugar de JSON
  if (res.type === 'opaqueredirect' || (res.ok && type.includes('text/html'))) {
    throw new SessionExpiredError();
  }
  return res;
}
