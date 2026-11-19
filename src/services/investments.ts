import { AssetClass, InvestmentAccount, InvestmentPosition } from '../types/finance';

export interface SupportedBroker {
  id: string;
  name: string;
  shortName: string;
  apiSupport: 'official_server' | 'csv_manual';
  capabilityNote: string;
}

export const SUPPORTED_BROKERS: SupportedBroker[] = [
  {
    id: 'trading212',
    name: 'Trading 212',
    shortName: 'T212',
    apiSupport: 'official_server',
    capabilityNote: 'API Pública v0 (servidor) + CSV',
  },
  {
    id: 'traderepublic',
    name: 'Trade Republic',
    shortName: 'TR',
    apiSupport: 'csv_manual',
    capabilityNote: 'Sem API pública oficial · CSV / Manual',
  },
  {
    id: 'degiro',
    name: 'DEGIRO',
    shortName: 'DEGIRO',
    apiSupport: 'csv_manual',
    capabilityNote: 'Importação CSV / Manual',
  },
  {
    id: 'xtb',
    name: 'XTB',
    shortName: 'XTB',
    apiSupport: 'csv_manual',
    capabilityNote: 'Importação CSV / Manual',
  },
  {
    id: 'ibkr',
    name: 'Interactive Brokers',
    shortName: 'IBKR',
    apiSupport: 'csv_manual',
    capabilityNote: 'Importação CSV / Manual',
  },
  {
    id: 'manual',
    name: 'Outra Corretora / Carteira',
    shortName: 'Outro',
    apiSupport: 'csv_manual',
    capabilityNote: 'Registo manual / CSV',
  },
];

export const ASSET_CLASS_META: Record<
  AssetClass,
  { label: string; plural: string; color: string }
> = {
  etf: { label: 'ETF', plural: 'ETFs', color: '#0C6B4D' },
  stock: { label: 'Ação', plural: 'Ações', color: '#2A8F6B' },
  crypto: { label: 'Cripto', plural: 'Criptomoedas', color: '#D4AF63' },
  bond: { label: 'Obrigações / Cert.', plural: 'Obrigações & Certificados', color: '#5A5750' },
  fund: { label: 'Fundo / PPR', plural: 'Fundos & PPR', color: '#3B82F6' },
  other: { label: 'Outro ativo', plural: 'Outros ativos', color: '#9A968C' },
};

export function getPositionMetrics(pos: InvestmentPosition) {
  const quantity = Math.max(0, pos.quantity);
  const marketValue = quantity * pos.currentPrice;
  const costBasis = quantity * pos.averagePrice;
  const pnl =
    typeof pos.unrealizedPnl === 'number' && Number.isFinite(pos.unrealizedPnl)
      ? pos.unrealizedPnl
      : marketValue - costBasis;
  const effectiveCostBasis =
    typeof pos.unrealizedPnl === 'number' && Number.isFinite(pos.unrealizedPnl) && costBasis === 0
      ? Math.max(0, marketValue - pnl)
      : costBasis;
  const pnlPct = effectiveCostBasis > 0 ? (pnl / effectiveCostBasis) * 100 : 0;

  return {
    marketValue,
    costBasis: effectiveCostBasis,
    pnl,
    pnlPct,
  };
}

export function getPortfolioTotals(
  accounts: InvestmentAccount[],
  positions: InvestmentPosition[]
) {
  let positionsValue = 0;
  let costBasis = 0;
  let unrealizedPnl = 0;

  for (const pos of positions) {
    const m = getPositionMetrics(pos);
    positionsValue += m.marketValue;
    costBasis += m.costBasis;
    unrealizedPnl += m.pnl;
  }

  const cashBalance = accounts.reduce((sum, acc) => sum + (acc.cashBalance || 0), 0);
  const totalValue = positionsValue + cashBalance;
  const unrealizedPnlPct = costBasis > 0 ? (unrealizedPnl / costBasis) * 100 : 0;

  return {
    positionsValue,
    cashBalance,
    totalValue,
    costBasis,
    unrealizedPnl,
    unrealizedPnlPct,
  };
}

function guessAssetClass(nameOrTicker: string, isin?: string): AssetClass {
  const txt = `${nameOrTicker} ${isin || ''}`.toLowerCase();
  if (
    txt.includes('ucits') ||
    txt.includes('etf') ||
    txt.includes('vanguard') ||
    txt.includes('ishares') ||
    txt.includes('spdr') ||
    txt.includes('amundi') ||
    txt.includes('invesco') ||
    txt.includes('xtrackers') ||
    /\b(vwce|iwda|cspx|vusx|swda|eunl|qdve|vuaa|sxr8)\b/.test(txt)
  ) {
    return 'etf';
  }
  if (/\b(btc|eth|sol|ada|xrp|bitcoin|ethereum|crypto)\b/.test(txt)) return 'crypto';
  if (txt.includes('bond') || txt.includes('treasury') || txt.includes('certificado') || txt.includes('obrigac')) {
    return 'bond';
  }
  if (txt.includes('ppr') || txt.includes('fund')) return 'fund';
  return 'stock';
}

function splitCsvRow(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === sep && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function parseNum(raw?: string): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/[^\d,.\-]/g, '');
  if (!cleaned) return 0;
  // If both ',' and '.' exist, assume '.' is thousands separator when ',' is after '.'
  const normalized =
    cleaned.includes(',') && cleaned.includes('.')
      ? cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')
        ? cleaned.replace(/\./g, '').replace(',', '.')
        : cleaned.replace(/,/g, '')
      : cleaned.replace(',', '.');
  const val = parseFloat(normalized);
  return Number.isFinite(val) ? val : 0;
}

export function parseBrokerCSV(
  csvText: string,
  accountId: string
): { positions: InvestmentPosition[]; error?: string } {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .trim()
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);

  if (lines.length < 2) {
    return {
      positions: [],
      error: 'O ficheiro CSV precisa de cabeçalho e pelo menos uma linha de dados.',
    };
  }

  const headerLine = lines[0];
  const sep = (headerLine.match(/;/g)?.length || 0) > (headerLine.match(/,/g)?.length || 0) ? ';' : ',';
  const headers = splitCsvRow(headerLine, sep).map((h) => h.toLowerCase().trim());

  const findCol = (patterns: string[]) =>
    headers.findIndex((h) => patterns.some((p) => h === p || h.includes(p)));

  // Mode A: Trading 212 Transaction History CSV
  const actionCol = findCol(['action']);
  const tickerCol = findCol(['ticker', 'symbol', 'símbolo', 'simbolo']);
  const nameCol = findCol(['name', 'nome', 'instrument', 'ativo', 'descrição', 'descricao']);
  const sharesCol = findCol(['no. of shares', 'shares', 'quantity', 'quantidade', 'qty', 'unidades']);
  const priceCol = findCol(['price / share', 'price', 'preço', 'preco']);
  const totalCol = findCol(['total']);
  const isinCol = findCol(['isin']);

  const nowIso = new Date().toISOString();

  if (actionCol !== -1 && tickerCol !== -1 && sharesCol !== -1) {
    const holdings = new Map<
      string,
      {
        symbol: string;
        name: string;
        isin?: string;
        quantity: number;
        totalCostEur: number;
        lastPrice: number;
      }
    >();

    for (let i = 1; i < lines.length; i++) {
      const cols = splitCsvRow(lines[i], sep);
      const action = (cols[actionCol] || '').toLowerCase();
      const symbol = (cols[tickerCol] || '').trim().toUpperCase();
      const name = (nameCol !== -1 ? cols[nameCol] : symbol) || symbol;
      const isin = isinCol !== -1 ? cols[isinCol] : undefined;
      const qty = Math.abs(parseNum(cols[sharesCol]));
      const totalAmt = totalCol !== -1 ? Math.abs(parseNum(cols[totalCol])) : 0;
      const unitPrice = priceCol !== -1 ? Math.abs(parseNum(cols[priceCol])) : 0;

      if (!symbol || qty <= 0) continue;
      const isBuy = action.includes('buy');
      const isSell = action.includes('sell');
      if (!isBuy && !isSell) continue;

      const cur = holdings.get(symbol) || {
        symbol,
        name,
        isin,
        quantity: 0,
        totalCostEur: 0,
        lastPrice: 0,
      };

      const eurPerShare = totalAmt > 0 ? totalAmt / qty : unitPrice;
      if (eurPerShare > 0) cur.lastPrice = eurPerShare;

      if (isBuy) {
        cur.quantity += qty;
        cur.totalCostEur += totalAmt > 0 ? totalAmt : qty * unitPrice;
      } else if (isSell) {
        const avgBefore = cur.quantity > 0 ? cur.totalCostEur / cur.quantity : 0;
        const soldQty = Math.min(cur.quantity, qty);
        cur.quantity = Math.max(0, cur.quantity - soldQty);
        cur.totalCostEur = Math.max(0, cur.totalCostEur - soldQty * avgBefore);
      }

      holdings.set(symbol, cur);
    }

    const positions: InvestmentPosition[] = [];
    for (const h of holdings.values()) {
      if (h.quantity <= 0.00001) continue;
      const avg = h.totalCostEur > 0 ? h.totalCostEur / h.quantity : h.lastPrice;
      const curPrice = h.lastPrice > 0 ? h.lastPrice : avg;
      positions.push({
        id: `pos-${Date.now()}-${h.symbol}-${Math.random().toString(36).slice(2, 6)}`,
        accountId,
        symbol: h.symbol,
        name: h.name,
        isin: h.isin,
        assetClass: guessAssetClass(`${h.symbol} ${h.name}`, h.isin),
        quantity: Number(h.quantity.toFixed(6)),
        averagePrice: Number(avg.toFixed(4)),
        currentPrice: Number(curPrice.toFixed(4)),
        currency: 'EUR',
        source: 'csv',
        updatedAt: nowIso,
      });
    }

    if (positions.length === 0) {
      return {
        positions: [],
        error: 'Não foram encontradas posições em aberto nas ordens de compra/venda do CSV.',
      };
    }
    return { positions };
  }

  // Mode B: Generic Portfolio / Trade Republic / DEGIRO CSV
  const avgCol = findCol(['avg', 'average', 'médio', 'medio', 'custo', 'cost', 'buy']);
  const curCol = findCol(['current', 'atual', 'market price', 'último', 'ultimo', 'price', 'preço']);
  const valCol = findCol(['value', 'valor', 'total']);

  if (sharesCol === -1 || (tickerCol === -1 && nameCol === -1)) {
    return {
      positions: [],
      error:
        'Formato CSV não reconhecido. Usa o CSV exportado da Trading 212 ou um CSV com colunas: Symbol/Ticker, Name, Quantity, AveragePrice, CurrentPrice.',
    };
  }

  const positions: InvestmentPosition[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvRow(lines[i], sep);
    const qty = Math.abs(parseNum(cols[sharesCol]));
    if (qty <= 0) continue;

    const rawSym = tickerCol !== -1 ? cols[tickerCol] : '';
    const rawName = nameCol !== -1 ? cols[nameCol] : '';
    const isin = isinCol !== -1 ? cols[isinCol] : undefined;
    const symbol = (rawSym || rawName.slice(0, 8)).toUpperCase();
    const name = rawName || symbol;
    if (!symbol) continue;

    const curPriceRaw = curCol !== -1 ? Math.abs(parseNum(cols[curCol])) : 0;
    const valRaw = valCol !== -1 ? Math.abs(parseNum(cols[valCol])) : 0;
    const currentPrice = curPriceRaw > 0 ? curPriceRaw : valRaw > 0 ? valRaw / qty : 0;
    const avgRaw = avgCol !== -1 ? Math.abs(parseNum(cols[avgCol])) : 0;
    const averagePrice = avgRaw > 0 ? avgRaw : currentPrice;

    positions.push({
      id: `pos-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      accountId,
      symbol,
      name,
      isin,
      assetClass: guessAssetClass(`${symbol} ${name}`, isin),
      quantity: Number(qty.toFixed(6)),
      averagePrice: Number(averagePrice.toFixed(4)),
      currentPrice: Number(currentPrice.toFixed(4)),
      currency: 'EUR',
      source: 'csv',
      updatedAt: nowIso,
    });
  }

  if (positions.length === 0) {
    return {
      positions: [],
      error: 'Nenhuma posição válida encontrada no CSV.',
    };
  }

  return { positions };
}

export interface Trading212SyncPayload {
  env?: 'live' | 'demo';
  syncedAt?: string;
  accountSummary?: any;
  positions?: any[];
}

export function mapTrading212SyncResponse(
  payload: Trading212SyncPayload,
  accountId: string
): {
  cashBalance: number;
  currency: string;
  positions: InvestmentPosition[];
  syncedAt: string;
} {
  const syncedAt = payload.syncedAt || new Date().toISOString();
  const summary = payload.accountSummary || {};
  const currency = typeof summary.currency === 'string' ? summary.currency : 'EUR';

  // /equity/account/summary returns { cash: { availableToTrade, reservedForOrders, inPies } }
  // Legacy /equity/account/cash returns { free, blocked, pieCash, ... }
  let cashBalance = 0;
  if (summary.cash && typeof summary.cash === 'object') {
    cashBalance =
      (Number(summary.cash.availableToTrade) || 0) +
      (Number(summary.cash.reservedForOrders) || 0) +
      (Number(summary.cash.inPies) || 0);
  } else {
    cashBalance =
      (Number(summary.free) || 0) +
      (Number(summary.blocked) || 0) +
      (Number(summary.pieCash) || 0);
  }

  const rawList = Array.isArray(payload.positions) ? payload.positions : [];
  const positions: InvestmentPosition[] = rawList
    .map((p: any, idx: number) => {
      const qty = Number(p.quantity) || 0;
      if (qty <= 0) return null;

      const rawTicker: string =
        p.instrument?.ticker || p.ticker || `POS-${idx + 1}`;
      const cleanSymbol = rawTicker.split('_')[0] || rawTicker;
      const name: string = p.instrument?.name || p.name || cleanSymbol;
      const isin: string | undefined = p.instrument?.isin || p.isin;

      // walletImpact gives EUR/account-currency converted totals directly
      const wallet = p.walletImpact;
      const currentValue =
        wallet && typeof wallet.currentValue === 'number'
          ? Number(wallet.currentValue)
          : qty * (Number(p.currentPrice) || 0);
      const totalCost =
        wallet && typeof wallet.totalCost === 'number'
          ? Number(wallet.totalCost)
          : qty * (Number(p.averagePricePaid ?? p.averagePrice) || 0);
      const unrealizedPnl =
        wallet && typeof wallet.unrealizedProfitLoss === 'number'
          ? Number(wallet.unrealizedProfitLoss)
          : typeof p.ppl === 'number'
          ? Number(p.ppl)
          : currentValue - totalCost;

      const currentPrice = qty > 0 ? currentValue / qty : 0;
      const averagePrice = qty > 0 ? totalCost / qty : currentPrice;

      return {
        id: `t212-${accountId}-${rawTicker}`,
        accountId,
        symbol: cleanSymbol,
        apiTicker: rawTicker,
        name,
        isin,
        assetClass: guessAssetClass(`${cleanSymbol} ${name}`, isin),
        quantity: qty,
        averagePrice: Number(averagePrice.toFixed(4)),
        currentPrice: Number(currentPrice.toFixed(4)),
        currency,
        unrealizedPnl: Number(unrealizedPnl.toFixed(2)),
        source: 'trading212' as const,
        updatedAt: syncedAt,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  return {
    cashBalance: Number(cashBalance.toFixed(2)),
    currency,
    positions,
    syncedAt,
  };
}
