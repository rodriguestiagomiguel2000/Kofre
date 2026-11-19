import React, { useMemo, useState } from 'react';
import { X, FileText, FileSpreadsheet } from 'lucide-react';
import { BankAccount, Transaction, TransactionCategory } from '../../types/finance';
import { SUPPORTED_BANKS } from '../../services/bankSync';
import { BankSymbol, resolveBankId } from '../common/BankSymbol';
import {
  buildStatement,
  downloadStatementCSV,
  downloadStatementPDF,
  formatAmountPT,
} from '../../services/statementExport';

interface StatementExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  allTransactions: Transaction[];
  bankAccounts: BankAccount[];
  categories: TransactionCategory[];
  initialAccountId: string;
  initialPeriod: 'all' | 'this_month' | 'last_month' | 'last_30_days';
}

const HOLDER_STORAGE_KEY = 'kofre_statement_holder';

function resolvePeriodDates(
  period: 'all' | 'this_month' | 'last_month' | 'last_30_days' | 'custom',
  customFrom: string,
  customTo: string
): { fromDate?: string; toDate?: string } {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  if (period === 'this_month') {
    const start = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`;
    return { fromDate: start, toDate: today };
  }
  if (period === 'last_month') {
    const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const last = new Date(now.getFullYear(), now.getMonth(), 0);
    return {
      fromDate: `${first.getFullYear()}-${pad(first.getMonth() + 1)}-01`,
      toDate: `${last.getFullYear()}-${pad(last.getMonth() + 1)}-${pad(last.getDate())}`,
    };
  }
  if (period === 'last_30_days') {
    const start = new Date(Date.now() - 30 * 86400000);
    return {
      fromDate: `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`,
      toDate: today,
    };
  }
  if (period === 'custom') {
    return {
      fromDate: customFrom || undefined,
      toDate: customTo || undefined,
    };
  }
  return {};
}

export const StatementExportModal: React.FC<StatementExportModalProps> = ({
  isOpen,
  onClose,
  allTransactions,
  bankAccounts,
  categories,
  initialAccountId,
  initialPeriod,
}) => {
  const [accountId, setAccountId] = useState<string>(initialAccountId);
  const [period, setPeriod] = useState<'all' | 'this_month' | 'last_month' | 'last_30_days' | 'custom'>(
    initialPeriod
  );
  const [customFrom, setCustomFrom] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [customTo, setCustomTo] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [bankOverride, setBankOverride] = useState<string>('auto');
  const [holderName, setHolderName] = useState<string>(() => {
    try {
      return localStorage.getItem(HOLDER_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  const handleHolderChange = (value: string) => {
    setHolderName(value);
    try {
      localStorage.setItem(HOLDER_STORAGE_KEY, value);
    } catch {
      // ignore storage errors
    }
  };

  const statement = useMemo(() => {
    const { fromDate, toDate } = resolvePeriodDates(period, customFrom, customTo);
    const chosenBank = SUPPORTED_BANKS.find((b) => b.id === bankOverride);
    return buildStatement({
      allTransactions,
      bankAccounts,
      categories,
      accountId,
      fromDate,
      toDate,
      holderName,
      bankIdOverride: bankOverride === 'auto' ? undefined : bankOverride,
      bankTitleOverride:
        bankOverride === 'auto'
          ? undefined
          : bankOverride === 'kofre'
          ? 'Kofre — Extrato Consolidado'
          : chosenBank?.name,
    });
  }, [
    allTransactions,
    bankAccounts,
    categories,
    accountId,
    period,
    customFrom,
    customTo,
    holderName,
    bankOverride,
  ]);

  if (!isOpen) return null;

  const activeBankId =
    bankOverride === 'auto'
      ? resolveBankId(statement.bankId, statement.bankTitle)
      : bankOverride;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border border-[#E4E0D8] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#131514] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E4E0D8] dark:border-white/[0.08] bg-white dark:bg-[#151817]">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#141513] dark:text-[#F2EFE9]">
              Extrato Bancário · Consulta de Movimentos
            </h2>
            <p className="text-xs text-[#6B6860] dark:text-[#9A968C]">
              Documento completo com dados da conta, saldos e saldo contabilístico por movimento.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-lg text-[#6B6860] hover:text-[#141513] dark:text-[#9A968C] dark:hover:text-[#F2EFE9] hover:bg-[#EFECE4] dark:hover:bg-white/[0.08] transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Filter Controls */}
        <div className="px-5 py-3.5 border-b border-[#E4E0D8] dark:border-white/[0.08] bg-[#F5F3EE] dark:bg-[#0D0F0E] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div>
            <label className="block text-[11px] font-medium text-[#6B6860] dark:text-[#9A968C] mb-1">
              Conta bancária
            </label>
            <select
              value={accountId}
              onChange={(e) => {
                setAccountId(e.target.value);
                setBankOverride('auto');
              }}
              className="w-full h-9 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-white dark:bg-[#151817] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:outline-none"
            >
              <option value="all">Todas as contas ({bankAccounts.length})</option>
              {bankAccounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.bankName} · {acc.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#6B6860] dark:text-[#9A968C] mb-1">
              Banco / Símbolo
            </label>
            <div className="flex items-center gap-2">
              <BankSymbol bankId={activeBankId} bankName={statement.bankTitle} size={30} />
              <select
                value={bankOverride}
                onChange={(e) => setBankOverride(e.target.value)}
                className="w-full h-9 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-white dark:bg-[#151817] px-2.5 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:outline-none"
              >
                <option value="auto">Automático ({statement.bankTitle})</option>
                <option value="kofre">Kofre (Consolidado)</option>
                {SUPPORTED_BANKS.map((bank) => (
                  <option key={bank.id} value={bank.id}>
                    {bank.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#6B6860] dark:text-[#9A968C] mb-1">
              Período do extrato
            </label>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as any)}
              className="w-full h-9 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-white dark:bg-[#151817] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:outline-none"
            >
              <option value="this_month">Este mês</option>
              <option value="last_month">Mês passado</option>
              <option value="last_30_days">Últimos 30 dias</option>
              <option value="all">Todo o histórico</option>
              <option value="custom">Intervalo personalizado</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#6B6860] dark:text-[#9A968C] mb-1">
              Nome do titular (opcional)
            </label>
            <input
              type="text"
              value={holderName}
              onChange={(e) => handleHolderChange(e.target.value)}
              placeholder="Ex.: Nome ou Empresa"
              className="w-full h-9 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-white dark:bg-[#151817] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] placeholder-[#8B877E] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:outline-none"
            />
          </div>

          {period === 'custom' && (
            <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center gap-3 pt-1">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-[#6B6860] dark:text-[#9A968C]">De</span>
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="h-8 rounded-lg border border-[#DCD7CD] dark:border-white/[0.12] bg-white dark:bg-[#151817] px-2.5 text-xs text-[#141513] dark:text-[#F2EFE9] font-mono"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-[#6B6860] dark:text-[#9A968C]">Até</span>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="h-8 rounded-lg border border-[#DCD7CD] dark:border-white/[0.12] bg-white dark:bg-[#151817] px-2.5 text-xs text-[#141513] dark:text-[#F2EFE9] font-mono"
                />
              </div>
            </div>
          )}
        </div>

        {/* Statement Paper Preview */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="rounded-xl border border-[#DCD7CD] dark:border-white/[0.1] bg-white text-[#141513] p-5 sm:p-7 shadow-sm space-y-5">
            {/* Document Header */}
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <BankSymbol bankId={statement.bankId} bankName={statement.bankTitle} size={30} />
                  <span className="font-display text-lg font-bold tracking-tight text-[#141513]">
                    {statement.bankTitle}
                  </span>
                </div>
                <h3 className="mt-2.5 text-base font-bold text-[#141513]">Consulta de Movimentos</h3>
              </div>
              <span className="text-xs font-medium text-[#6B6860]">Kofre · Extrato</span>
            </div>

            {/* Dados da Conta */}
            <div>
              <p className="text-[11px] font-medium text-[#6B6860] pb-1 border-b border-[#8B877E]/60">
                Dados da Conta
              </p>
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1 text-xs">
                <div className="flex justify-between gap-4">
                  <span className="text-[#6B6860]">Nome Titular</span>
                  <span className="font-medium text-right">{statement.holderName}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#6B6860]">Instituição</span>
                  <span className="font-medium text-right">{statement.branch}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#6B6860]">Nº Conta</span>
                  <span className="font-mono text-right">{statement.accountNumber}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#6B6860]">Moeda</span>
                  <span className="font-mono text-right">{statement.currency}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#6B6860]">Produto</span>
                  <span className="text-right">{statement.product}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#6B6860]">Movimentos</span>
                  <span className="font-mono text-right">
                    De {statement.periodFrom} a {statement.periodTo}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#6B6860]">Data/Hora Consulta</span>
                  <span className="font-mono text-right">{statement.consultDateTime}</span>
                </div>
              </div>
            </div>

            {/* Saldos */}
            <div>
              <p className="text-[11px] font-medium text-[#6B6860] pb-1 border-b border-[#8B877E]/60">
                Saldos
              </p>
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1 text-xs">
                <div className="flex justify-between gap-4">
                  <span className="text-[#6B6860]">Saldo Contabilístico</span>
                  <span className="font-mono font-medium tabular-nums">
                    {formatAmountPT(statement.saldoContabilistico)}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#6B6860]">Saldo Descob. Autorizado</span>
                  <span className="font-mono tabular-nums">
                    {formatAmountPT(statement.saldoDescobAutorizado)}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#6B6860]">Saldo Autorizado</span>
                  <span className="font-mono tabular-nums">
                    {formatAmountPT(statement.saldoAutorizado)}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#6B6860]">Saldo Disponível</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatAmountPT(statement.saldoDisponivel)}
                  </span>
                </div>
              </div>
            </div>

            {/* Valores a Disponibilizar */}
            <div>
              <p className="text-[11px] font-medium text-[#6B6860] pb-1 border-b border-[#8B877E]/60">
                Valores a Disponibilizar
              </p>
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1 text-xs">
                <div className="flex justify-between gap-4">
                  <span className="text-[#6B6860]">Saldo Indisponível</span>
                  <span className="font-mono tabular-nums">
                    {formatAmountPT(statement.saldoIndisponivel)}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#6B6860]">Saldo Cativo</span>
                  <span className="font-mono tabular-nums">
                    {formatAmountPT(statement.saldoCativo)}
                  </span>
                </div>
              </div>
            </div>

            {/* Statement Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-y border-[#8B877E] bg-[#F5F3EE] text-[#3E3C37]">
                    <th className="py-1.5 px-2 font-semibold whitespace-nowrap text-center">
                      Data Mov.
                    </th>
                    <th className="py-1.5 px-2 font-semibold whitespace-nowrap text-center">
                      Data Valor
                    </th>
                    <th className="py-1.5 px-2 font-semibold">Descrição</th>
                    <th className="py-1.5 px-2 font-semibold text-right whitespace-nowrap">
                      Importância
                    </th>
                    <th className="py-1.5 px-2 font-semibold text-right whitespace-nowrap">
                      Saldo Cont.
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EDE5]">
                  {statement.rows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-[#6B6860]">
                        Sem movimentos neste período e conta selecionados.
                      </td>
                    </tr>
                  ) : (
                    statement.rows.map((r) => (
                      <tr key={r.id} className="hover:bg-[#FAF9F6]">
                        <td className="py-1.5 px-2 font-mono text-[11px] text-center whitespace-nowrap">
                          {r.dataMov}
                        </td>
                        <td className="py-1.5 px-2 font-mono text-[11px] text-center whitespace-nowrap">
                          {r.dataValor}
                        </td>
                        <td className="py-1.5 px-2 font-medium text-[#141513] uppercase">
                          {r.description}
                        </td>
                        <td
                          className={`py-1.5 px-2 font-mono text-right whitespace-nowrap tabular-nums ${
                            r.signedAmount >= 0 ? 'text-[#0C6B4D]' : 'text-[#141513]'
                          }`}
                        >
                          {formatAmountPT(r.signedAmount)}
                        </td>
                        <td className="py-1.5 px-2 font-mono text-right whitespace-nowrap tabular-nums font-medium">
                          {formatAmountPT(r.saldoCont)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <p className="text-[11px] text-[#6B6860] pt-1">
              Informação processada pelo Kofre em {statement.processedAt}
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-t border-[#E4E0D8] dark:border-white/[0.08] bg-white dark:bg-[#151817]">
          <span className="text-xs text-[#6B6860] dark:text-[#9A968C] font-mono">
            {statement.rows.length} {statement.rows.length === 1 ? 'movimento' : 'movimentos'}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => downloadStatementCSV(statement)}
              disabled={statement.rows.length === 0}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-white dark:bg-[#1A1D1B] px-3.5 text-xs font-semibold text-[#141513] dark:text-[#F2EFE9] hover:bg-[#FAF9F6] dark:hover:bg-[#222623] transition disabled:opacity-45"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#0C6B4D] dark:text-[#34D399]" />
              <span>Descarregar CSV</span>
            </button>

            <button
              type="button"
              onClick={() => {
                void downloadStatementPDF(statement);
              }}
              disabled={statement.rows.length === 0}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-4 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] hover:bg-[#272926] dark:hover:bg-white transition disabled:opacity-45"
            >
              <FileText className="h-3.5 w-3.5 text-[#34D399] dark:text-[#0C6B4D]" />
              <span>Descarregar PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
