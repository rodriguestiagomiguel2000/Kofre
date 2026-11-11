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

// Heuristic keyword matcher for Portuguese bank statements
export function detectCategory(description: string): string {
  const desc = description.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  // Supermarket & Food
  if (
    desc.includes('continente') ||
    desc.includes('pingo doce') ||
    desc.includes('auchan') ||
    desc.includes('lidl') ||
    desc.includes('aldi') ||
    desc.includes('mercadona') ||
    desc.includes('supermercado') ||
    desc.includes('uber eats') ||
    desc.includes('glovo') ||
    desc.includes('restaurante') ||
    desc.includes('padaria') ||
    desc.includes('mcdonalds') ||
    desc.includes('burger')
  ) {
    return 'food';
  }

  // Transport & Fuel
  if (
    desc.includes('galp') ||
    desc.includes('repsol') ||
    desc.includes('bp') ||
    desc.includes('cepsa') ||
    desc.includes('combustivel') ||
    desc.includes('via verde') ||
    desc.includes('metro') ||
    desc.includes('carris') ||
    desc.includes('cp ') ||
    desc.includes('comboios') ||
    desc.includes('uber') ||
    desc.includes('bolt') ||
    desc.includes('estacionamento') ||
    desc.includes('emel')
  ) {
    return 'transport';
  }

  // Housing & Bills
  if (
    desc.includes('edp') ||
    desc.includes('endesa') ||
    desc.includes('vodafone') ||
    desc.includes('meo') ||
    desc.includes('nos com') ||
    desc.includes('epal') ||
    desc.includes('aguas') ||
    desc.includes('eletricidade') ||
    desc.includes('gas') ||
    desc.includes('renda') ||
    desc.includes('condominio') ||
    desc.includes('hipoteca') ||
    desc.includes('prestacao casa')
  ) {
    return 'housing';
  }

  // Health
  if (
    desc.includes('farmacia') ||
    desc.includes('hospital') ||
    desc.includes('saude') ||
    desc.includes('clinica') ||
    desc.includes('dentista') ||
    desc.includes('cuf') ||
    desc.includes('lusiadas') ||
    desc.includes('medis')
  ) {
    return 'health';
  }

  // Leisure & Subscriptions
  if (
    desc.includes('netflix') ||
    desc.includes('spotify') ||
    desc.includes('cinema') ||
    desc.includes('teatro') ||
    desc.includes('steam') ||
    desc.includes('playstation') ||
    desc.includes('apple') ||
    desc.includes('amazon prime') ||
    desc.includes('ginasio') ||
    desc.includes('fitness')
  ) {
    return 'leisure';
  }

  // Salary & Income
  if (
    desc.includes('salario') ||
    desc.includes('vencimento') ||
    desc.includes('ordenado') ||
    desc.includes('remuneracao') ||
    desc.includes('honorarios') ||
    desc.includes('reembolso irs')
  ) {
    return 'salary';
  }

  // Transfers
  if (
    desc.includes('mb way') ||
    desc.includes('mbway') ||
    desc.includes('transf') ||
    desc.includes('trf') ||
    desc.includes('sepa')
  ) {
    return 'transfer';
  }

  return 'other';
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
      const categoryId = isIncome ? 'salary' : detectCategory(description);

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
