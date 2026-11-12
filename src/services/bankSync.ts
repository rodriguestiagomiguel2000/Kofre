import { SupportedBank, Transaction } from '../types/finance';

export const SUPPORTED_BANKS: SupportedBank[] = [
  {
    id: 'cgd',
    name: 'Caixa Geral de Depósitos',
    shortName: 'CGD',
    logoBg: '#00529b',
    logoText: '#ffffff',
    country: 'PT',
    psd2Ready: true,
    type: 'bank',
  },
  {
    id: 'millennium',
    name: 'Millennium bcp',
    shortName: 'BCP',
    logoBg: '#96004b',
    logoText: '#ffffff',
    country: 'PT',
    psd2Ready: true,
    type: 'bank',
  },
  {
    id: 'santander',
    name: 'Santander Portugal',
    shortName: 'Santander',
    logoBg: '#ec0000',
    logoText: '#ffffff',
    country: 'PT',
    psd2Ready: true,
    type: 'bank',
  },
  {
    id: 'activobank',
    name: 'ActivoBank',
    shortName: 'Activo',
    logoBg: '#00a3e0',
    logoText: '#ffffff',
    country: 'PT',
    psd2Ready: true,
    type: 'bank',
  },
  {
    id: 'novobanco',
    name: 'Novo Banco',
    shortName: 'NB',
    logoBg: '#008542',
    logoText: '#ffffff',
    country: 'PT',
    psd2Ready: true,
    type: 'bank',
  },
  {
    id: 'bpi',
    name: 'Banco BPI',
    shortName: 'BPI',
    logoBg: '#e66b00',
    logoText: '#ffffff',
    country: 'PT',
    psd2Ready: true,
    type: 'bank',
  },
  {
    id: 'revolut',
    name: 'Revolut',
    shortName: 'Revolut',
    logoBg: '#0075eb',
    logoText: '#ffffff',
    country: 'EU',
    psd2Ready: true,
    type: 'fintech',
  },
  {
    id: 'moey',
    name: 'Moey! (Crédito Agrícola)',
    shortName: 'Moey!',
    logoBg: '#44d62c',
    logoText: '#0f172a',
    country: 'PT',
    psd2Ready: true,
    type: 'fintech',
  },
  {
    id: 'bankinter',
    name: 'Bankinter Portugal',
    shortName: 'Bankinter',
    logoBg: '#ff6600',
    logoText: '#ffffff',
    country: 'PT',
    psd2Ready: true,
    type: 'bank',
  },
  {
    id: 'montepio',
    name: 'Banco Montepio',
    shortName: 'Montepio',
    logoBg: '#cc0033',
    logoText: '#ffffff',
    country: 'PT',
    psd2Ready: true,
    type: 'savings',
  },
];

// Palavras-chave por categoria (a primeira categoria que corresponder ganha, por ordem).
// Palavras com 5+ letras valem como início de palavra; mais curtas têm de ser palavra inteira.
const KEYWORD_RULES: [string, string[]][] = [
  ['alcohol', ['garrafeira', 'cervejaria', 'adega', 'vinhos', 'wine', 'cerveja', 'whisky', 'vodka']],
  ['nightlife', ['discoteca', 'nightclub', 'night club']],
  ['cafe', ['cafe', 'cafetaria', 'pastelaria', 'starbucks', 'brunch', 'costa coffee']],
  ['gym', ['ginasio', 'gym', 'fitness', 'holmes place', 'solinca', 'crossfit', 'decathlon']],
  ['subscriptions', ['netflix', 'spotify', 'disney', 'hbo', 'prime video', 'amazon prime', 'youtube', 'icloud', 'google one', 'chatgpt', 'openai', 'anthropic', 'claude', 'apple.com', 'itunes', 'dazn', 'audible', 'microsoft 365', 'dropbox']],
  ['games', ['steam', 'playstation', 'xbox', 'nintendo', 'epic games', 'betano', 'bwin', 'casino', 'placard']],
  ['tech', ['worten', 'fnac', 'mediamarkt', 'media markt', 'pcdiga', 'globaldata', 'pc componentes', 'apple store', 'samsung', 'chip7']],
  ['restaurants', ['restaurante', 'uber eats', 'glovo', 'bolt food', 'mcdonalds', 'burger', 'pizza', 'sushi', 'kfc', 'telepizza', 'takeaway']],
  ['food', ['continente', 'pingo doce', 'auchan', 'lidl', 'aldi', 'mercadona', 'supermercado', 'minipreco', 'intermarche', 'padaria', 'talho', 'peixaria', 'mercado', 'froiz']],
  ['insurance', ['seguro', 'seguros', 'fidelidade', 'ageas', 'tranquilidade', 'zurich']],
  ['taxes', ['financas', 'autoridade tributaria', 'iuc', 'imi', 'seguranca social', 'imposto']],
  ['fees', ['comissao', 'imposto selo', 'manutencao conta', 'anuidade', 'encargos']],
  ['cash', ['levantamento', 'atm']],
  ['transport', ['galp', 'repsol', 'cepsa', 'bp', 'prio', 'combustivel', 'via verde', 'metro', 'carris', 'cp', 'comboios', 'uber', 'bolt', 'estacionamento', 'emel']],
  ['car', ['oficina', 'pneus', 'norauto', 'midas']],
  ['utilities', ['edp', 'endesa', 'iberdrola', 'epal', 'aguas', 'eletricidade', 'gas natural', 'gas']],
  ['telecom', ['vodafone', 'meo', 'nos', 'nowo', 'digi', 'altice']],
  ['housing', ['renda', 'condominio', 'hipoteca', 'prestacao casa', 'credito habitacao']],
  ['health', ['farmacia', 'hospital', 'saude', 'clinica', 'dentista', 'cuf', 'lusiadas', 'medis', 'optica']],
  ['beauty', ['cabeleireiro', 'barbearia', 'sephora', 'douglas', 'estetica']],
  ['home', ['ikea', 'leroy merlin', 'aki', 'conforama']],
  ['shopping', ['zara', 'primark', 'amazon', 'aliexpress', 'shein', 'el corte ingles']],
  ['education', ['udemy', 'coursera', 'livraria', 'bertrand', 'escola', 'universidade', 'propinas']],
  ['travel', ['booking', 'airbnb', 'ryanair', 'easyjet', 'tap air', 'tap portugal', 'hotel', 'hostel', 'flixbus', 'vueling']],
  ['pets', ['veterinario', 'zooplus', 'tiendanimal']],
  ['leisure', ['cinema', 'teatro', 'ticketline', 'museu', 'concerto', 'zoomarine']],
  ['gifts', ['prenda', 'donativo', 'cruz vermelha', 'unicef']],
  ['tobacco', ['tabacaria', 'tabaco', 'vape']],
  ['salary', ['salario', 'vencimento', 'ordenado', 'remuneracao', 'honorarios', 'subsidio']],
  ['refund', ['reembolso', 'estorno']],
  ['transfer', ['mb way', 'mbway', 'transf', 'trf', 'sepa']],
];

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const COMPILED_RULES: [string, RegExp][] = KEYWORD_RULES.map(([id, words]) => [
  id,
  new RegExp(
    '(^|[^a-z0-9])(' +
      words.map((w) => escapeRe(w) + (w.length >= 5 ? '' : '(?![a-z0-9])')).join('|') +
      ')',
  ),
]);

/** Categorias que só fazem sentido em receitas. */
export const INCOME_ONLY_IDS = new Set(['salary', 'freelance', 'refund', 'sales', 'gifts_in', 'investments']);

// Heuristic keyword matcher for Portuguese bank statements
export function detectCategory(description: string): string {
  const desc = description.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  for (const [id, re] of COMPILED_RULES) {
    if (re.test(desc)) return id;
  }
  return 'other';
}

/** Escolhe a categoria certa para uma despesa ou receita. */
export function categorize(description: string, isIncome: boolean): string {
  const guess = detectCategory(description);
  if (isIncome) return INCOME_ONLY_IDS.has(guess) || guess === 'transfer' ? guess : 'other';
  return INCOME_ONLY_IDS.has(guess) ? 'other' : guess;
}

// Statement parser for CSV/TSV format common in Portuguese banks
export function parseBankCSV(
  csvText: string,
  accountId: string
): { transactions: Transaction[]; error?: string } {
  try {
    const lines = csvText.trim().split(/\r?\n/);
    if (lines.length < 2) {
      return { transactions: [], error: 'O ficheiro CSV está vazio ou não tem linhas suficientes.' };
    }

    const transactions: Transaction[] = [];
    const separator = lines[0].includes(';') ? ';' : ',';

    // Skip header line
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const parts = line.split(separator).map((s) => s.replace(/^["']|["']$/g, '').trim());
      if (parts.length < 3) continue;

      // Typical PT formats:
      // Date | Description | Amount | Balance
      // or Date | ValueDate | Description | Debit | Credit | Balance
      let date = parts[0];
      // Normalize PT date (DD-MM-YYYY or DD/MM/YYYY) to YYYY-MM-DD
      if (date.includes('/') || date.includes('-')) {
        const dparts = date.split(/[\/\-]/);
        if (dparts[0].length <= 2 && dparts[2] && dparts[2].length === 4) {
          date = `${dparts[2]}-${dparts[1].padStart(2, '0')}-${dparts[0].padStart(2, '0')}`;
        }
      }

      const description = parts[1] || parts[2] || 'Movimento Importado';
      
      // Amount can be in parts[2] or debit/credit columns
      let rawAmount = parts[2] || '0';
      if (parts[3] && !isNaN(parseFloat(parts[3].replace(',', '.')))) {
        const debit = parseFloat(parts[2].replace(',', '.'));
        const credit = parseFloat(parts[3].replace(',', '.'));
        if (!isNaN(credit) && credit > 0) {
          rawAmount = credit.toString();
        } else if (!isNaN(debit) && debit !== 0) {
          rawAmount = (-Math.abs(debit)).toString();
        }
      }

      // Clean euro currency signs and format decimals
      const cleanedAmount = rawAmount.replace(/[^0-9,\.\-]/g, '').replace(',', '.');
      const numericAmount = parseFloat(cleanedAmount);

      if (isNaN(numericAmount) || numericAmount === 0) continue;

      const isIncome = numericAmount > 0;
      const absAmount = Math.abs(numericAmount);
      const categoryId = categorize(description, isIncome);

      transactions.push({
        id: `import-${Date.now()}-${i}-${Math.random().toString(36).substring(2, 7)}`,
        description,
        amount: absAmount,
        type: isIncome ? 'income' : 'expense',
        categoryId,
        accountId,
        date: date.length === 10 ? date : new Date().toISOString().split('T')[0],
        paymentMethod: 'debit',
        isBankSynced: false,
        bankReference: 'EXTRATO-IMPORTADO',
      });
    }

    return { transactions };
  } catch (err: any) {
    return { transactions: [], error: 'Erro ao processar ficheiro CSV: ' + (err?.message || 'formato inválido') };
  }
}
