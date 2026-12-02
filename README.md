# Kofre — Gestor Financeiro, Poupança & Investimentos

**Kofre** é uma aplicação web progressiva (**PWA**) de gestão financeira pessoal em português, pensada para **Desktop** e **iOS / Android**, que reúne contas bancárias, movimentos, cofres de poupança, carteira de investimentos e estatísticas num único sítio — com armazenamento local imediato (*local-first*) e sincronização automática entre dispositivos através de um **Cloudflare Worker** e **Cloudflare D1**.

---

## Funcionalidades principais

- **Visão Geral**:
  - Cálculo de **património líquido** (contas à ordem + poupanças + investimentos).
  - Resumo do mês atual (receitas, despesas e saldo líquido), volume diário dos últimos 14 dias e indicadores de gastos.
- **Movimentos & Categorização Inteligente**:
  - Registo manual de despesas, receitas e transferências entre contas.
  - Pesquisa e filtros por conta, categoria, tipo e método de pagamento (`Multibanco`, `MB Way`, cartão, transferência, débito direto, dinheiro).
  - **Regras automáticas** por palavra-chave para descritivos bancários portugueses, com suporte a categorias personalizadas e bloqueio manual por movimento.
  - **Exportação de extratos** em **PDF** (com cabeçalho bancário, resumo de saldos e tabela formatada) e **CSV**.
- **Poupanças (Cofres & Objetivos)**:
  - Criação de reservas simples ou com meta definida (valor objetivo, data limite, taxa **TANB %** e objetivo de reforço mensal).
  - Depósitos e levantamentos diretos ou via transferência ligada às contas bancárias.
- **Investimentos**:
  - Gestão de contas de corretora e posições por classe de ativo (`ETF`, `Ação`, `Cripto`, `Obrigações / Certificados`, `Fundos / PPR`), com cálculo de valor de mercado, custo médio e P&L não realizado.
  - Sincronização direta via **Trading 212 Public API v0** (ambientes `live` e `demo`) através do Worker.
  - Importação de posições por **CSV** (Trading 212, Trade Republic, DEGIRO, XTB, Interactive Brokers ou CSV genérico) e edição manual.
- **Bancos, Open Banking (PSD2) & Dados**:
  - Ligação bancária **Open Banking (PSD2)** via **Enable Banking** para bancos e fintechs em Portugal/UE (CGD, Millennium bcp, Santander, ActivoBank, Novo Banco, BPI, Revolut, Moey!, Bankinter, Montepio), com sincronização de saldos e movimentos.
  - Importação de extratos bancários **CSV / TSV** com categorização automática.
  - Exportação e restauro completo em **JSON** e sincronização automática na nuvem com resolução de conflitos.
- **Estatísticas**:
  - Análise mensal e anual, evolução de *cashflow* (6 ou 12 meses), distribuição por categorias, acompanhamento de orçamentos mensais e padrão de gastos por dia da semana.
- **PWA & Experiência de Utilização**:
  - Instalável como aplicação no Desktop, Android e iOS (com guia dedicado para Safari), indicador de estado offline e alternância entre **modo claro** e **modo escuro**.

---

## Arquitetura & Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Motion, Lucide Icons, `jspdf` / `jspdf-autotable`, `canvas-confetti` e `vite-plugin-pwa`.
- **Backend (Edge)**: Cloudflare Worker (`worker/index.ts`) que serve os assets estáticos da SPA e expõe os endpoints `/api/*` e `/callback`.
- **Base de Dados**: Cloudflare D1 (`DB`, tabela `app_state` criada automaticamente no primeiro acesso) para sincronização de estado entre dispositivos.
- **APIs Externas**:
  - **Enable Banking (PSD2)** — autenticação via JWT `RS256` (chave privada em formato PKCS#8).
  - **Trading 212 Public API v0** — leitura de saldo e posições em carteira.

---

## Estrutura do projeto

```text
├── public/                 # Ícones PWA e logótipos dos bancos
├── scripts/                # Scripts auxiliares (geração de ícones)
├── src/
│   ├── components/
│   │   ├── analytics/      # Estatísticas, cashflow e orçamentos
│   │   ├── banks/          # Contas bancárias, Open Banking, CSV e backup JSON
│   │   ├── common/         # Símbolos bancários e aviso offline
│   │   ├── dashboard/      # Visão Geral e insights de gastos
│   │   ├── investments/    # Carteira de investimentos, Trading 212 e CSV
│   │   ├── layout/         # Header, Sidebar e BottomNav (mobile)
│   │   ├── savings/        # Gestão de cofres e objetivos de poupança
│   │   └── transactions/   # Lista de movimentos, modais e exportação PDF/CSV
│   ├── hooks/              # useCloudSync, useOnlineStatus, usePWAInstall
│   ├── services/           # storage, cloudSync, enableBanking, bankSync, categoryRules, investments, statementExport
│   ├── types/              # Definições TypeScript do domínio financeiro
│   └── App.tsx             # Aplicação principal e estado global
├── worker/
│   └── index.ts            # Cloudflare Worker (/api/state, /api/enablebanking/*, /api/trading212/*, /callback)
├── .dev.vars.example       # Modelo de variáveis/segredos para desenvolvimento local
├── vite.config.ts          # Configuração Vite + Tailwind + PWA
└── wrangler.jsonc          # Configuração do Cloudflare Worker, assets SPA e binding D1
```

---

## Desenvolvimento local

### Pré-requisitos
- Node.js (recomendado v20+) e npm
- Conta/CLI Wrangler (`wrangler` já incluído nas `devDependencies`) para correr o Worker e D1 localmente

### Instalação e execução

1. **Instalar dependências**:
   ```bash
   npm install
   ```

2. **Correr apenas a interface (sem API `/api/*`)**:
   ```bash
   npm run dev
   ```

3. **Correr app + Cloudflare Worker + D1 localmente**:
   - Copia `.dev.vars.example` para `.dev.vars` e preenche as credenciais que pretenderes testar:
     ```env
     ENABLEBANKING_APP_ID=""
     ENABLEBANKING_KEY_PEM=""
     # Opcional (Trading 212):
     # TRADING212_API_KEY=""
     # TRADING212_API_SECRET=""
     # TRADING212_ENV="live" # ou "demo"
     ```
     > **Nota:** A chave `ENABLEBANKING_KEY_PEM` tem de estar no formato **PKCS#8** (`-----BEGIN PRIVATE KEY-----`). Chaves PKCS#1 (`BEGIN RSA PRIVATE KEY`) são rejeitadas pelo Worker.
   - Inicia a pré-visualização completa:
     ```bash
     npm run preview
     ```

4. **Verificar tipos TypeScript (frontend e worker)**:
   ```bash
   npm run lint
   ```

---

## Deploy (Cloudflare Workers + D1)

1. **Garantir a base de dados D1**:
   - Em `wrangler.jsonc`, o Worker espera uma base de dados D1 com `binding: "DB"` e `database_name: "kofre"`.
   - A tabela `app_state` é criada automaticamente pelo Worker na primeira chamada a `/api/state`.

2. **Configurar segredos em produção**:
   - **Enable Banking (Open Banking PSD2)**:
     ```bash
     npx wrangler secret put ENABLEBANKING_APP_ID
     npx wrangler secret put ENABLEBANKING_KEY_PEM
     ```
   - **Trading 212 (opcional, para sincronização automática de investimentos)**:
     ```bash
     npx wrangler secret put TRADING212_API_KEY
     npx wrangler secret put TRADING212_API_SECRET
     # Opcional: define TRADING212_ENV="demo" se usares uma conta demo
     ```

3. **Build e deploy**:
   ```bash
   npm run deploy
   ```
   *(Equivalente a `npm run build && wrangler deploy`.)*
