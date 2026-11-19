import { CategoryRule, Transaction, TransactionCategory } from '../types/finance';

export const normalizeText = (s: string): string =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

// Palavras genéricas dos extratos que não identificam o comerciante.
const NOISE = new Set([
  'compra', 'compras', 'pagamento', 'pag', 'pos', 'mbway', 'mb', 'way', 'transf', 'transferencia',
  'de', 'da', 'do', 'dos', 'das', 'em', 'a', 'e', 'sa', 'lda', 'unipessoal', 'servico', 'servicos',
  'ref', 'cartao', 'debito', 'credito', 'multibanco', 'levantamento', 'visa', 'mastercard', 'pt',
]);

/** Sugere o nome do comerciante a partir da descrição (o utilizador pode editar). */
export function suggestPattern(description: string): string {
  const words = normalizeText(description)
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(' ')
    .filter((w) => w.length >= 2 && !/\d/.test(w) && !NOISE.has(w));
  const picked = words.slice(0, 2).join(' ');
  return picked || normalizeText(description).slice(0, 20);
}

export function findRule(description: string, rules: CategoryRule[]): CategoryRule | undefined {
  const d = normalizeText(description);
  let best: CategoryRule | undefined;
  for (const r of rules) {
    if (r.pattern && d.includes(r.pattern) && (!best || r.pattern.length > best.pattern.length)) best = r;
  }
  return best;
}

export function countMatches(pattern: string, transactions: Transaction[], excludeId?: string): number {
  const p = normalizeText(pattern);
  if (!p) return 0;
  return transactions.filter((t) => t.id !== excludeId && normalizeText(t.description).includes(p)).length;
}

/**
 * Aplica as regras aos movimentos que não foram categorizados à mão.
 * Devolve o mesmo array se nada mudou (evita voltar a renderizar em ciclo).
 */
export function applyRules(
  transactions: Transaction[],
  rules: CategoryRule[],
  categories: TransactionCategory[],
): Transaction[] {
  if (rules.length === 0) return transactions;
  const catMap = new Map(categories.map((c) => [c.id, c]));
  let changed = false;
  const out = transactions.map((t) => {
    if (t.categoryLocked || t.type === 'transfer') return t;
    const rule = findRule(t.description, rules);
    if (!rule || rule.categoryId === t.categoryId) return t;
    const cat = catMap.get(rule.categoryId);
    if (!cat || !(cat.type === 'both' || cat.type === t.type)) return t;
    changed = true;
    return { ...t, categoryId: rule.categoryId };
  });
  return changed ? out : transactions;
}
