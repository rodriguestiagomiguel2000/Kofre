# Kofre — Gestor Financeiro & Poupança

PWA (React + Vite) com API num Cloudflare Worker.

## Desenvolvimento
- `npm install`
- `npm run dev` — só a interface (sem /api)
- `npm run preview` — app + Worker localmente (copia `.dev.vars.example` para `.dev.vars`)

## Deploy (Cloudflare Workers)
- Build: `npm run build` · Deploy: `npx wrangler deploy`
- Segredos: `npx wrangler secret put ENABLEBANKING_APP_ID` e `ENABLEBANKING_KEY_PEM`
