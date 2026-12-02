# Kofre

App pessoal de finanças para iPhone e computador. Junta contas, movimentos, poupanças e investimentos num só sítio, com categorização automática e sincronização entre aparelhos.

É uma PWA (React + Vite) servida por um Cloudflare Worker, com os dados guardados no aparelho e uma cópia na base de dados D1.

## O que faz

- **Visão geral**: saldo, entradas e saídas do mês, gasto por dia e para onde foi o dinheiro.
- **Movimentos**: lista, pesquisa, edição, categorias personalizadas e regras ("tudo o que tiver X vai para Y").
- **Bancos**: ligação só de leitura via Enable Banking (PSD2), atualmente Montepio.
- **Poupanças**: objetivos e contas de poupança (não acessíveis por PSD2, por isso são manuais).
- **Investimentos**: contas e posições, com sincronização Trading 212 ou importação CSV.
- **Análise e orçamentos**: estatísticas por categoria e limites mensais.
- **Extratos**: importação de CSV e exportação em CSV ou PDF.
- **Tema** claro e escuro, instalável no ecrã principal, aviso quando está offline.
- **Sincronização** entre aparelhos, com aviso claro quando a sessão do Cloudflare Access expira.

## Stack

React 19, TypeScript, Vite, Tailwind CSS v4, vite-plugin-pwa, jspdf.
Cloudflare Workers (com assets estáticos), D1, Cloudflare Access.

## Estrutura

```
src/
  App.tsx, main.tsx, index.css
  components/   analytics, banks, common, dashboard, investments, layout, savings, transactions
  hooks/        useCloudSync, useOnlineStatus, usePWAInstall
  services/     apiFetch, bankSync, categoryRules, cloudSync, enableBanking,
                investments, statementExport, storage
  types/        finance.ts
worker/index.ts      API: Enable Banking, Trading 212, /api/state (D1)
public/              ícones e logótipos de bancos
scripts/generate-icons.js
wrangler.jsonc       configuração do Worker, assets e D1
```

## Desenvolvimento local

```bash
npm install
npm run dev       # só a interface, sem /api
npm run preview   # build + Worker local (wrangler dev)
```

Para o `preview`, copia `.dev.vars.example` para `.dev.vars` e preenche os segredos. Nunca o ponhas no Git.

Verificações de tipos: `npm run lint`.

## Deploy

O deploy faz-se com Cloudflare Workers Builds, ligado ao repositório do GitHub:

- Build: `npm run build`
- Deploy: `npx wrangler deploy`

Manualmente: `npm run deploy`.

### Base de dados

A base D1 `kofre` é criada automaticamente no primeiro deploy. Se isso falhar, cria-a (`npx wrangler d1 create kofre`) e acrescenta o `database_id` ao `wrangler.jsonc`.

### Segredos

```bash
npx wrangler secret put ENABLEBANKING_APP_ID
npx wrangler secret put ENABLEBANKING_KEY_PEM
npx wrangler secret put TRADING212_API_KEY
npx wrangler secret put TRADING212_API_SECRET
npx wrangler secret put TRADING212_ENV     # "live" ou "demo"
```

Os de Trading 212 só são precisos se usares essa sincronização.

### Proteção de acesso

A app não tem login próprio. Protege-a com **Cloudflare Access** (Zero Trust → Access → Applications), com uma política por email e código de uso único. A duração da sessão é configurável aí; quando expira, a app avisa e pede para recarregar a página.

## Como funciona

- **Dados**: ficam no aparelho (localStorage). A sincronização guarda um instantâneo completo em D1 com número de versão; se outro aparelho escreveu primeiro, o servidor responde 409 e a app junta os dois estados por id.
- **Regras de categoria**: ao mudar a categoria de um movimento, a app pode criar uma regra que se aplica aos movimentos seguintes.
- **Banco**: `/api/enablebanking/auth` inicia o consentimento, o banco volta a `/callback` e a sessão fica guardada. O token JWT é assinado no Worker; a chave privada nunca vai para o browser.
- **Trading 212**: o Worker chama a API pública com os segredos e devolve as posições.

## Limitações conhecidas

- As poupanças não estão acessíveis por PSD2 e são geridas à mão.
- Apagar um movimento pode "ressuscitar" se outro aparelho com alterações por sincronizar o voltar a enviar.
- Depois de um deploy, o service worker pode servir a versão antiga uma vez; fecha e volta a abrir a app (ou limpa os dados do site).
- O consentimento do banco expira (normalmente 90 dias) e tem de ser renovado.
