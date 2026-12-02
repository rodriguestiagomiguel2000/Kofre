import { apiFetch } from '../../services/apiFetch';
import React, { useState, useEffect } from 'react';
import {
  Plus,
  Upload,
  Smartphone,
  Trash2,
  Download,
  FileJson,
  Moon,
  Sun,
  RefreshCw,
} from 'lucide-react';
import { BankAccount, BankSyncConnection } from '../../types/finance';
import { SUPPORTED_BANKS, parseBankCSV } from '../../services/bankSync';
import { StorageService } from '../../services/storage';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { BankSymbol, resolveBankId } from '../common/BankSymbol';
import type { CloudSyncStatus } from '../../hooks/useCloudSync';

interface BankConnectionHubProps {
  bankAccounts: BankAccount[];
  connections: BankSyncConnection[];
  onAddManualAccount: (account: Omit<BankAccount, 'id'>) => void;
  onImportTransactions: (transactions: any[], accountId: string) => void;
  onConnectBank?: (bankName: string) => void;
  cloudStatus?: CloudSyncStatus;
  onCloudSyncNow?: () => void;
  isSyncing?: boolean;
  onResetAllData?: () => void;
  onReloadBackup?: () => void;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
}

const CARD_FINISHES = ['card-obsidian', 'card-forest', 'card-slate'];

export const BankConnectionHub: React.FC<BankConnectionHubProps> = ({
  bankAccounts,
  onAddManualAccount,
  onImportTransactions,
  onConnectBank,
  cloudStatus,
  onCloudSyncNow,
  isSyncing = false,
  onResetAllData,
  onReloadBackup,
  theme = 'light',
  onToggleTheme,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSModal, setShowIOSModal] = useState(false);

  // Manual Account Modal
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualBank, setManualBank] = useState('');
  const [manualBankId, setManualBankId] = useState('manual');
  const [manualIban, setManualIban] = useState('');
  const [manualBalance, setManualBalance] = useState('');

  // Import Statement Modal
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importAccountId, setImportAccountId] = useState(bankAccounts[0]?.id || '');
  const [csvContent, setCsvContent] = useState('');
  const [importStatus, setImportStatus] = useState<{ error?: string; count?: number } | null>(null);

  // Server-side Enable Banking status
  const [serverApiConfigured, setServerApiConfigured] = useState<boolean>(false);

  // Inline confirm reset
  const [confirmReset, setConfirmReset] = useState(false);

  // Status banner feedback (e.g. JSON backup export/import)
  const [statusMsg, setStatusMsg] = useState<{ success?: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!importAccountId && bankAccounts[0]?.id) {
      setImportAccountId(bankAccounts[0].id);
    }
  }, [bankAccounts, importAccountId]);

  useEffect(() => {
    apiFetch('/api/enablebanking/status')
      .then((res) => res.json())
      .then((data) => setServerApiConfigured(!!data.configured))
      .catch(() => setServerApiConfigured(false));
  }, []);

  const formatEuro = (val: number) =>
    new Intl.NumberFormat('pt-PT', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 2,
    }).format(val);

  const handleCreateManual = (e: React.FormEvent) => {
    e.preventDefault();
    const balanceNum = parseFloat(manualBalance.replace(',', '.')) || 0;
    if (!manualName.trim()) return;

    const chosenBank = SUPPORTED_BANKS.find((b) => b.id === manualBankId);
    const resolvedName = manualBank.trim() || chosenBank?.name || 'Conta Bancária';
    const resolvedId = resolveBankId(manualBankId, resolvedName);

    onAddManualAccount({
      name: manualName.trim(),
      bankName: resolvedName,
      bankId: resolvedId,
      accountNumberMasked: manualIban.trim() || 'Conta Manual',
      balance: balanceNum,
      type: 'checking',
      currency: 'EUR',
      color: chosenBank?.logoBg || '#0C6B4D',
      isLinkedToBank: false,
    });

    setManualName('');
    setManualBank('');
    setManualBankId('manual');
    setManualIban('');
    setManualBalance('');
    setIsManualModalOpen(false);
  };

  const handleProcessImport = () => {
    const targetAccId = importAccountId || bankAccounts[0]?.id;
    if (!csvContent.trim() || !targetAccId) return;
    const result = parseBankCSV(csvContent, targetAccId);

    if (result.error) {
      setImportStatus({ error: result.error });
      return;
    }

    if (result.transactions.length === 0) {
      setImportStatus({ error: 'Nenhum movimento válido foi detetado no ficheiro.' });
      return;
    }

    onImportTransactions(result.transactions, targetAccId);
    setImportStatus({ count: result.transactions.length });

    setTimeout(() => {
      setIsImportModalOpen(false);
      setCsvContent('');
      setImportStatus(null);
    }, 1200);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      setCsvContent((event.target?.result as string) || '');
    };
    reader.readAsText(file);
  };

  const handleExportJSON = () => {
    const json = StorageService.exportData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kofre_backup_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setStatusMsg({ success: true, text: 'Backup JSON exportado.' });
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      if (StorageService.importData(text)) {
        onReloadBackup?.();
        setStatusMsg({ success: true, text: 'Backup JSON restaurado com sucesso.' });
      } else {
        setStatusMsg({ success: false, text: 'Ficheiro JSON inválido.' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#141513] dark:text-[#F2EFE9]">
            Bancos & Dados
          </h1>
          <p className="text-sm text-[#6B6860] dark:text-[#9A968C] mt-1">
            Gere contas bancárias, importa extratos CSV e sincroniza automaticamente entre dispositivos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isInstalled && isInstallable && (
            <button
              onClick={install}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-white dark:bg-[#151817] px-3.5 text-xs font-semibold text-[#141513] dark:text-[#F2EFE9] hover:bg-[#FAF9F6] dark:hover:bg-[#1E211F] transition"
            >
              <Download className="h-3.5 w-3.5 text-[#0C6B4D] dark:text-[#34D399]" />
              <span>Instalar App</span>
            </button>
          )}

          {!isInstalled && isIOS && (
            <button
              onClick={() => setShowIOSModal(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-white dark:bg-[#151817] px-3.5 text-xs font-semibold text-[#141513] dark:text-[#F2EFE9] hover:bg-[#FAF9F6] dark:hover:bg-[#1E211F] transition"
            >
              <Smartphone className="h-3.5 w-3.5 text-[#0C6B4D] dark:text-[#34D399]" />
              <span>Instalar no iPhone</span>
            </button>
          )}

          <button
            onClick={() => setIsManualModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-white dark:bg-[#151817] px-3.5 text-xs font-semibold text-[#141513] dark:text-[#F2EFE9] hover:bg-[#FAF9F6] dark:hover:bg-[#1E211F] transition"
          >
            <Plus className="h-3.5 w-3.5 text-[#0C6B4D] dark:text-[#34D399]" />
            <span>Nova conta</span>
          </button>

          <button
            onClick={() => setIsImportModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-4 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] hover:bg-[#272926] dark:hover:bg-white transition"
          >
            <Upload className="h-3.5 w-3.5 text-[#34D399] dark:text-[#0C6B4D]" />
            <span>Importar CSV</span>
          </button>
        </div>
      </div>

      {/* Physical-Grade Bank Accounts Showcase */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-[#141513] dark:text-[#F2EFE9]">Contas registadas</h2>
          <button
            onClick={() => setIsManualModalOpen(true)}
            className="text-xs font-semibold text-[#0C6B4D] dark:text-[#34D399] hover:text-[#084D37] dark:hover:text-[#52E0AC] transition inline-flex items-center gap-1"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Adicionar conta</span>
          </button>
        </div>

        {bankAccounts.length === 0 ? (
          <div className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-white dark:bg-[#151817] grid grid-cols-1 md:grid-cols-12 overflow-hidden">
            <div className="md:col-span-5 p-8 border-b md:border-b-0 md:border-r border-[#E4E0D8] dark:border-white/[0.08] flex items-center justify-center bg-stone-grid">
              <div className="w-full max-w-[280px] aspect-[1.65/1] rounded-2xl border border-dashed border-[#C5BFB2] dark:border-white/[0.2] bg-[#FAF9F6]/90 dark:bg-[#191C1A]/90 p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <svg width="28" height="20" viewBox="0 0 28 20" fill="none" aria-hidden="true" className="text-[#8B877E] dark:text-[#9A968C]">
                    <rect x="0.75" y="0.75" width="26.5" height="18.5" rx="3.25" stroke="currentColor" strokeWidth="1.2" />
                    <path d="M9 1V19M19 1V19M1 10H9M19 10H27" stroke="currentColor" strokeWidth="1" strokeOpacity="0.6" />
                  </svg>
                  <span className="text-[11px] font-mono text-[#7A766D] dark:text-[#9A968C]">EUR</span>
                </div>
                <div>
                  <p className="text-xs font-mono text-[#8B877E]">PT50 ···· ····</p>
                  <p className="mt-1 font-display text-xl font-semibold text-[#141513] dark:text-[#F2EFE9] tabular-nums">
                    0,00 €
                  </p>
                </div>
              </div>
            </div>

            <div className="md:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
              <h3 className="font-display text-lg font-semibold text-[#141513] dark:text-[#F2EFE9]">Adiciona a tua primeira conta</h3>
              <p className="mt-2 text-sm text-[#6B6860] dark:text-[#9A968C] max-w-md leading-relaxed">
                Regista uma conta à ordem manualmente com o teu saldo inicial, liga o banco via Open Banking ou importa o extrato CSV do teu homebanking.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  onClick={() => setIsManualModalOpen(true)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-5 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] hover:bg-[#272926] dark:hover:bg-white transition"
                >
                  <Plus className="h-3.5 w-3.5 text-[#34D399] dark:text-[#0C6B4D]" />
                  <span>Adicionar conta manual</span>
                </button>
                <button
                  onClick={() => setIsImportModalOpen(true)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#1A1D1B] px-4 text-xs font-semibold text-[#141513] dark:text-[#F2EFE9] hover:bg-[#F0EDE5] dark:hover:bg-[#222623] transition"
                >
                  <Upload className="h-3.5 w-3.5 text-[#0C6B4D] dark:text-[#34D399]" />
                  <span>Importar extrato CSV</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {bankAccounts.map((acc, idx) => {
              const finishClass = CARD_FINISHES[idx % CARD_FINISHES.length];
              return (
                <div
                  key={acc.id}
                  className={`relative ${finishClass} rounded-2xl border border-black/15 dark:border-white/[0.12] p-6 text-[#F5F3EE] flex flex-col justify-between min-h-[176px] overflow-hidden shadow-[0_14px_30px_-16px_rgba(20,21,19,0.4)]`}
                >
                  <svg
                    className="pointer-events-none absolute -right-10 -bottom-10 h-44 w-44 text-white/[0.06]"
                    viewBox="0 0 200 200"
                    fill="none"
                    aria-hidden="true"
                  >
                    <circle cx="100" cy="100" r="85" stroke="currentColor" strokeWidth="1" />
                    <circle cx="100" cy="100" r="65" stroke="currentColor" strokeWidth="1" />
                  </svg>

                  <div className="relative flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <BankSymbol bankId={acc.bankId} bankName={acc.bankName} size={30} className="ring-1 ring-white/15 rounded-lg" />
                      <div className="min-w-0">
                        <p className="text-xs text-white/65 truncate">{acc.bankName}</p>
                        <h3 className="text-base font-semibold text-white mt-0.5 truncate">
                          {acc.name}
                        </h3>
                      </div>
                    </div>
                    <svg width="28" height="20" viewBox="0 0 28 20" fill="none" aria-hidden="true" className="text-[#D4AF63]/80 shrink-0">
                      <rect x="0.75" y="0.75" width="26.5" height="18.5" rx="3.25" stroke="currentColor" strokeWidth="1.2" />
                      <path d="M9 1V19M19 1V19M1 10H9M19 10H27" stroke="currentColor" strokeWidth="1" strokeOpacity="0.65" />
                    </svg>
                  </div>

                  <div className="relative mt-8 flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-xs font-mono text-white/60 block truncate">
                        {acc.accountNumberMasked}
                      </span>
                      <span className="text-[11px] text-white/50">
                        {acc.isLinkedToBank ? 'PSD2 Open Banking' : 'Conta manual'}
                      </span>
                    </div>
                    <span className="font-display text-2xl font-semibold text-white tabular-nums shrink-0">
                      {formatEuro(acc.balance)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Two-Column Data & Sync Studio */}
      <section className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-[#E4E0D8] dark:bg-white/[0.08] grid grid-cols-1 lg:grid-cols-2 gap-px overflow-hidden">
        {/* CSV Import & JSON Backup */}
        <div className="bg-white dark:bg-[#151817] p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-[#141513] dark:text-[#F2EFE9]">Extratos CSV & Backup JSON</h2>
              <span className="text-xs font-semibold text-[#0C6B4D] dark:text-[#34D399]">Operacional</span>
            </div>
            <p className="mt-2 text-xs text-[#6B6860] dark:text-[#9A968C] leading-relaxed">
              Importa ficheiros CSV da CGD, Millennium, Santander, ActivoBank, Novo Banco ou Revolut. As despesas são categorizadas automaticamente por palavras-chave e pelas tuas regras.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-[#F0EDE5] dark:border-white/[0.08]">
            <button
              onClick={() => setIsImportModalOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-4 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] hover:bg-[#272926] dark:hover:bg-white transition"
            >
              <Upload className="h-3.5 w-3.5 text-[#34D399] dark:text-[#0C6B4D]" />
              <span>Carregar CSV</span>
            </button>

            <button
              onClick={handleExportJSON}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#1A1D1B] px-3.5 text-xs font-semibold text-[#141513] dark:text-[#F2EFE9] hover:bg-[#F0EDE5] dark:hover:bg-[#222623] transition"
            >
              <FileJson className="h-3.5 w-3.5 text-[#6B6860] dark:text-[#9A968C]" />
              <span>Exportar JSON</span>
            </button>

            <label className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#1A1D1B] px-3.5 text-xs font-semibold text-[#141513] dark:text-[#F2EFE9] hover:bg-[#F0EDE5] dark:hover:bg-[#222623] transition cursor-pointer">
              <span>Importar JSON</span>
              <input type="file" accept=".json" onChange={handleImportJSON} className="hidden" />
            </label>
          </div>
        </div>

        {/* Automatic Cloud Sync (Desktop <-> iPhone) */}
        <div className="bg-[#FAF9F6] dark:bg-[#121413] p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-[#141513] dark:text-[#F2EFE9]">Sincronização entre dispositivos</h2>
              <span className="text-xs font-mono text-[#6B6860] dark:text-[#9A968C]">Automática</span>
            </div>
            <p className="mt-2 text-xs text-[#6B6860] dark:text-[#9A968C] leading-relaxed">
              Os teus dados (contas, movimentos, regras e sessão bancária) são guardados automaticamente no servidor e mantêm-se iguais entre o computador e o iPhone.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E4E0D8] dark:border-white/[0.08]">
            <span
              className={`text-xs font-medium ${
                cloudStatus?.state === 'error'
                  ? 'text-[#C8372D] dark:text-rose-300'
                  : cloudStatus?.state === 'synced'
                  ? 'text-[#0C6B4D] dark:text-[#34D399]'
                  : 'text-[#6B6860] dark:text-[#9A968C]'
              }`}
            >
              {cloudStatus?.state === 'syncing' && 'A sincronizar…'}
              {cloudStatus?.state === 'synced' &&
                `Sincronizado às ${new Date(cloudStatus.at || Date.now()).toLocaleTimeString('pt-PT', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}`}
              {cloudStatus?.state === 'error' && (cloudStatus.message || 'Erro de sincronização.')}
              {(!cloudStatus || cloudStatus.state === 'idle') && 'A aguardar sincronização…'}
            </span>

            {onCloudSyncNow && (
              <button
                type="button"
                onClick={onCloudSyncNow}
                disabled={cloudStatus?.state === 'syncing' || isSyncing}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-white dark:bg-[#1A1D1B] hover:bg-[#F0EDE5] dark:hover:bg-[#222623] px-3.5 text-xs font-semibold text-[#141513] dark:text-[#F2EFE9] transition disabled:opacity-50 shrink-0"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${cloudStatus?.state === 'syncing' ? 'animate-spin' : ''}`} />
                <span>Sincronizar agora</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Status Message */}
      {statusMsg && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-medium ${
            statusMsg.success
              ? 'bg-[#0C6B4D]/10 dark:bg-[#34D399]/15 border-[#0C6B4D]/25 dark:border-[#34D399]/30 text-[#0C6B4D] dark:text-[#34D399]'
              : 'bg-[#C8372D]/10 dark:bg-rose-400/15 border-[#C8372D]/25 dark:border-rose-400/30 text-[#C8372D] dark:text-rose-300'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Open Banking Directory */}
      <section className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-white dark:bg-[#151817] p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#141513] dark:text-[#F2EFE9]">Ligação direta por API Bancária</h2>
            <p className="text-xs text-[#6B6860] dark:text-[#9A968C] mt-0.5">
              Conexão automática em tempo real através da norma europeia Open Banking PSD2 / Enable Banking.
            </p>
          </div>
          <span
            className={`text-xs font-mono shrink-0 ${
              serverApiConfigured
                ? 'text-[#0C6B4D] dark:text-[#34D399] font-semibold'
                : 'text-[#6B6860] dark:text-[#9A968C]'
            }`}
          >
            {serverApiConfigured ? 'Montepio disponível' : 'Em breve / Configuração Servidor'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {SUPPORTED_BANKS.map((bank) => {
            const canConnect = bank.id === 'montepio' && serverApiConfigured && !!onConnectBank;

            if (canConnect) {
              return (
                <button
                  key={bank.id}
                  type="button"
                  onClick={() => onConnectBank!('Montepio')}
                  className="flex flex-col justify-between p-4 rounded-xl border border-[#0C6B4D]/45 dark:border-[#34D399]/40 bg-[#0C6B4D]/[0.04] dark:bg-[#34D399]/[0.07] hover:bg-[#0C6B4D]/[0.09] dark:hover:bg-[#34D399]/[0.12] text-left transition min-h-[100px]"
                >
                  <div className="flex items-center justify-between w-full gap-2">
                    <BankSymbol bankId={bank.id} bankName={bank.name} size={30} />
                    <span className="text-[11px] font-mono text-[#0C6B4D] dark:text-[#34D399]">{bank.country}</span>
                  </div>
                  <div className="mt-3">
                    <span className="text-xs font-semibold text-[#141513] dark:text-[#F2EFE9] line-clamp-1 block">
                      {bank.name}
                    </span>
                    <span className="text-[11px] font-semibold text-[#0C6B4D] dark:text-[#34D399] mt-0.5 block">
                      Ligar (só leitura)
                    </span>
                  </div>
                </button>
              );
            }

            return (
              <button
                key={bank.id}
                type="button"
                disabled
                className="flex flex-col justify-between p-4 rounded-xl border border-[#E4E0D8] dark:border-white/[0.07] bg-[#FAF9F6] dark:bg-[#101211] text-left cursor-not-allowed min-h-[100px]"
              >
                <div className="flex items-center justify-between w-full gap-2">
                  <BankSymbol bankId={bank.id} bankName={bank.name} size={30} />
                  <span className="text-[11px] font-mono text-[#8B877E] dark:text-[#7D7970]">{bank.country}</span>
                </div>
                <div className="mt-3">
                  <span className="text-xs font-semibold text-[#141513] dark:text-[#D5D1C8] line-clamp-1 block">
                    {bank.name}
                  </span>
                  <span className="text-[11px] text-[#7A766D] dark:text-[#7D7970] mt-0.5 block">Em breve</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Appearance & Reset Preferences */}
      <div className="space-y-3">
        {onToggleTheme && (
          <section className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-white dark:bg-[#151817] px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#141513] dark:text-[#F2EFE9]">Aparência da interface</h3>
              <p className="text-xs text-[#6B6860] dark:text-[#9A968C]">
                Alterna entre o modo claro em pedra quente e o modo escuro em carvão obsidiana.
              </p>
            </div>
            <button
              onClick={onToggleTheme}
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#1A1D1B] px-3.5 text-xs font-semibold text-[#141513] dark:text-[#F2EFE9] hover:bg-[#F0EDE5] dark:hover:bg-[#222623] transition shrink-0 self-start sm:self-auto"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-[#D4AF63]" />
                  <span>Mudar para modo claro</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-[#5A5750]" />
                  <span>Mudar para modo escuro</span>
                </>
              )}
            </button>
          </section>
        )}

        {onResetAllData && (
          <section className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-white dark:bg-[#151817] px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#141513] dark:text-[#F2EFE9]">Reiniciar dados locais</h3>
              <p className="text-xs text-[#6B6860] dark:text-[#9A968C]">
                Remove todas as contas, poupanças, regras e movimentos guardados neste navegador.
              </p>
            </div>

            {confirmReset ? (
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs text-[#6B6860] dark:text-[#9A968C]">Confirmar limpeza?</span>
                <button
                  onClick={() => setConfirmReset(false)}
                  className="rounded-xl px-3 py-1.5 text-xs font-medium text-[#6B6860] dark:text-[#9A968C] hover:bg-[#F0EDE5] dark:hover:bg-white/[0.06] transition"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => {
                    onResetAllData();
                    setConfirmReset(false);
                  }}
                  className="rounded-xl bg-[#C8372D]/15 dark:bg-rose-400/20 px-3 py-1.5 text-xs font-semibold text-[#C8372D] dark:text-rose-300 hover:bg-[#C8372D]/25 transition"
                >
                  Apagar tudo
                </button>
              </div>
            ) : (
              <button
                onClick={() => setConfirmReset(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#1A1D1B] px-3.5 text-xs font-semibold text-[#141513] dark:text-[#F2EFE9] hover:border-[#C8372D]/50 hover:text-[#C8372D] dark:hover:text-rose-400 transition shrink-0 self-start sm:self-auto"
              >
                <Trash2 className="h-3.5 w-3.5 text-[#C8372D] dark:text-rose-400" />
                <span>Limpar dados</span>
              </button>
            )}
          </section>
        )}
      </div>

      {/* Manual Account Modal */}
      {isManualModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141513]/65 dark:bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E4E0D8] dark:border-white/[0.12] bg-white dark:bg-[#151817] p-6 shadow-2xl">
            <h3 className="font-display text-xl font-semibold text-[#141513] dark:text-[#F2EFE9]">Adicionar conta manual</h3>
            <p className="text-xs text-[#6B6860] dark:text-[#9A968C] mt-1 mb-5">
              Cria uma conta à ordem ou carteira de numerário para gerires despesas.
            </p>

            <form onSubmit={handleCreateManual} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                  Nome da conta *
                </label>
                <input
                  type="text"
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder="Ex: Conta Principal, Carteira..."
                  className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3.5 text-xs text-[#141513] dark:text-[#F2EFE9] placeholder-[#8B877E] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                  Instituição / Banco
                </label>
                <div className="flex items-center gap-2 mb-2">
                  <BankSymbol bankId={manualBankId} bankName={manualBank} size={32} />
                  <select
                    value={manualBankId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setManualBankId(nextId);
                      const found = SUPPORTED_BANKS.find((b) => b.id === nextId);
                      if (found) setManualBank(found.name);
                      else if (nextId === 'manual') setManualBank('');
                    }}
                    className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none"
                  >
                    <option value="manual">Outro banco / Personalizado</option>
                    {SUPPORTED_BANKS.map((bank) => (
                      <option key={bank.id} value={bank.id}>
                        {bank.name}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  value={manualBank}
                  onChange={(e) => {
                    setManualBank(e.target.value);
                    setManualBankId(resolveBankId(undefined, e.target.value));
                  }}
                  placeholder="Ex: Banco Montepio, CGD, ActivoBank..."
                  className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3.5 text-xs text-[#141513] dark:text-[#F2EFE9] placeholder-[#8B877E] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                  IBAN / Identificador
                </label>
                <input
                  type="text"
                  value={manualIban}
                  onChange={(e) => setManualIban(e.target.value)}
                  placeholder="PT50 **** 1234"
                  className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3.5 text-xs text-[#141513] dark:text-[#F2EFE9] placeholder-[#8B877E] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                  Saldo inicial (€)
                </label>
                <input
                  type="text"
                  value={manualBalance}
                  onChange={(e) => setManualBalance(e.target.value)}
                  placeholder="0.00"
                  className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3.5 text-xs text-[#141513] dark:text-[#F2EFE9] placeholder-[#8B877E] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#F0EDE5] dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setIsManualModalOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-[#6B6860] dark:text-[#9A968C] hover:bg-[#F0EDE5] dark:hover:bg-white/[0.06] transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-5 py-2 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] hover:bg-[#272926] dark:hover:bg-white transition"
                >
                  Adicionar conta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import CSV Modal */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141513]/65 dark:bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl border border-[#E4E0D8] dark:border-white/[0.12] bg-white dark:bg-[#151817] p-6 my-8 shadow-2xl">
            <h3 className="font-display text-xl font-semibold text-[#141513] dark:text-[#F2EFE9]">Importar extrato bancário</h3>
            <p className="text-xs text-[#6B6860] dark:text-[#9A968C] mt-1 mb-5">
              Carrega o ficheiro CSV exportado do teu homebanking.
            </p>

            {importStatus?.error && (
              <div className="mb-4 p-3 rounded-xl bg-[#C8372D]/10 dark:bg-rose-400/15 border border-[#C8372D]/20 dark:border-rose-400/25 text-xs text-[#C8372D] dark:text-rose-300 font-medium">
                {importStatus.error}
              </div>
            )}

            {importStatus?.count !== undefined && (
              <div className="mb-4 p-3 rounded-xl bg-[#0C6B4D]/10 dark:bg-[#34D399]/15 border border-[#0C6B4D]/25 dark:border-[#34D399]/30 text-xs text-[#0C6B4D] dark:text-[#34D399] font-medium">
                {importStatus.count} movimentos importados com sucesso.
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                  Associar à conta bancária
                </label>
                {bankAccounts.length === 0 ? (
                  <p className="text-xs text-amber-700 dark:text-amber-400 font-medium">
                    Adiciona primeiro uma conta bancária antes de importares um extrato.
                  </p>
                ) : (
                  <select
                    value={importAccountId}
                    onChange={(e) => setImportAccountId(e.target.value)}
                    className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none"
                  >
                    {bankAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                  Ficheiro CSV
                </label>
                <label className="flex flex-col items-center justify-center p-6 border border-dashed border-[#C5BFB2] dark:border-white/[0.2] hover:border-[#0C6B4D] dark:hover:border-[#34D399] rounded-xl cursor-pointer bg-[#FAF9F6] dark:bg-[#0D0F0E] transition">
                  <Upload className="h-6 w-6 text-[#6B6860] dark:text-[#9A968C] mb-2" />
                  <span className="text-xs font-semibold text-[#141513] dark:text-[#F2EFE9]">
                    Selecionar ficheiro CSV
                  </span>
                  <span className="text-[11px] text-[#6B6860] dark:text-[#9A968C] mt-1">
                    Separador vírgula ou ponto-e-vírgula
                  </span>
                  <input
                    type="file"
                    accept=".csv,.txt"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>

              {csvContent && (
                <div>
                  <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                    Pré-visualização ({csvContent.split('\n').length} linhas)
                  </label>
                  <pre className="max-h-32 overflow-y-auto p-3 bg-[#FAF9F6] dark:bg-[#0D0F0E] rounded-xl text-[11px] font-mono text-[#5A5750] dark:text-[#9A968C] border border-[#E4E0D8] dark:border-white/[0.08]">
                    {csvContent.slice(0, 500)}
                  </pre>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#F0EDE5] dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setIsImportModalOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-[#6B6860] dark:text-[#9A968C] hover:bg-[#F0EDE5] dark:hover:bg-white/[0.06] transition"
                >
                  Fechar
                </button>
                <button
                  type="button"
                  onClick={handleProcessImport}
                  disabled={!csvContent || bankAccounts.length === 0}
                  className="rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-5 py-2 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] hover:bg-[#272926] dark:hover:bg-white transition disabled:opacity-40"
                >
                  Importar movimentos
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* iOS Safari Installation Guide Modal */}
      {showIOSModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141513]/65 dark:bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#E4E0D8] dark:border-white/[0.12] bg-white dark:bg-[#151817] p-6 shadow-2xl">
            <h3 className="font-display text-xl font-semibold text-[#141513] dark:text-[#F2EFE9]">Instalar no iPhone / iPad</h3>
            <p className="text-xs text-[#6B6860] dark:text-[#9A968C] mt-1 mb-4">
              Adiciona o Kofre ao ecrã principal no Safari.
            </p>

            <ol className="space-y-3 text-xs text-[#3E3C37] dark:text-[#D5D1C8] divide-y divide-[#F0EDE5] dark:divide-white/[0.06]">
              <li className="pt-1 leading-relaxed">
                1. No Safari do iPhone, toca em <strong>Partilhar</strong> na barra inferior.
              </li>
              <li className="pt-3 leading-relaxed">
                2. Desliza para baixo e seleciona <strong className="text-[#0C6B4D] dark:text-[#34D399]">"Ecrã principal"</strong>.
              </li>
              <li className="pt-3 leading-relaxed">
                3. Toca em <strong>"Adicionar"</strong> no canto superior direito.
              </li>
            </ol>

            <button
              onClick={() => setShowIOSModal(false)}
              className="mt-5 w-full rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#1A1D1B] py-2 text-xs font-semibold text-[#141513] dark:text-[#F2EFE9] hover:bg-[#F0EDE5] dark:hover:bg-[#222623] transition"
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
