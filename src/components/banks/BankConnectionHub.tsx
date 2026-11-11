import React, { useState, useEffect } from 'react';
import {
  Landmark,
  ShieldCheck,
  RefreshCw,
  Plus,
  Upload,
  CheckCircle2,
  Lock,
  ExternalLink,
  Info,
  Smartphone,
  Zap,
  Trash2,
} from 'lucide-react';
import { BankAccount, SupportedBank, BankSyncConnection } from '../../types/finance';
import { SUPPORTED_BANKS, parseBankCSV } from '../../services/bankSync';

interface BankConnectionHubProps {
  bankAccounts: BankAccount[];
  connections: BankSyncConnection[];
  onAddManualAccount: (account: Omit<BankAccount, 'id'>) => void;
  onImportTransactions: (transactions: any[], accountId: string) => void;
  onConnectBank?: (bankName: string) => void;
  onCloudSyncPush?: (code: string) => Promise<boolean>;
  onCloudSyncPull?: (code: string) => Promise<boolean>;
  onResetAllData?: () => void;
  isSyncing: boolean;
}

export const BankConnectionHub: React.FC<BankConnectionHubProps> = ({
  bankAccounts,
  connections,
  onAddManualAccount,
  onImportTransactions,
  onConnectBank,
  onCloudSyncPush,
  onCloudSyncPull,
  onResetAllData,
  isSyncing,
}) => {
  // Manual Account Modal
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualBank, setManualBank] = useState('');
  const [manualIban, setManualIban] = useState('');
  const [manualBalance, setManualBalance] = useState('');

  // Import Statement Modal
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importAccountId, setImportAccountId] = useState(bankAccounts[0]?.id || '');
  const [csvContent, setCsvContent] = useState('');
  const [importStatus, setImportStatus] = useState<{ error?: string; count?: number } | null>(null);

  // Server-side Enable Banking status (read-only from server env)
  const [serverApiConfigured, setServerApiConfigured] = useState<boolean>(false);

  // Cross-device sync (Desktop <-> iPhone)
  const [syncCode, setSyncCode] = useState(() => {
    return localStorage.getItem('kofre_sync_code') || Math.random().toString(36).substring(2, 8).toUpperCase();
  });
  const [inputSyncCode, setInputSyncCode] = useState('');
  const [syncStatusMsg, setSyncStatusMsg] = useState<{ success?: boolean; text: string } | null>(null);

  useEffect(() => {
    // Check if server has Enable Banking env variables configured
    fetch('/api/enablebanking/status')
      .then((res) => res.json())
      .then((data) => {
        setServerApiConfigured(!!data.configured);
      })
      .catch(() => {
        setServerApiConfigured(false);
      });
  }, []);

  const formatEuro = (val: number) => {
    return new Intl.NumberFormat('pt-PT', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 2,
    }).format(val);
  };

  const handleCreateManual = (e: React.FormEvent) => {
    e.preventDefault();
    const balanceNum = parseFloat(manualBalance.replace(',', '.')) || 0;
    if (!manualName.trim()) return;

    onAddManualAccount({
      name: manualName.trim(),
      bankName: manualBank.trim() || 'Conta Bancária',
      bankId: 'manual',
      accountNumberMasked: manualIban.trim() || 'Conta Manual',
      balance: balanceNum,
      type: 'checking',
      currency: 'EUR',
      color: '#3b82f6',
      isLinkedToBank: false,
    });

    setManualName('');
    setManualBank('');
    setManualIban('');
    setManualBalance('');
    setIsManualModalOpen(false);
  };

  const handleProcessImport = () => {
    if (!csvContent.trim() || !importAccountId) return;
    const result = parseBankCSV(csvContent, importAccountId);

    if (result.error) {
      setImportStatus({ error: result.error });
      return;
    }

    if (result.transactions.length === 0) {
      setImportStatus({ error: 'Nenhum movimento válido foi detetado no ficheiro.' });
      return;
    }

    onImportTransactions(result.transactions, importAccountId);
    setImportStatus({ count: result.transactions.length });

    setTimeout(() => {
      setIsImportModalOpen(false);
      setCsvContent('');
      setImportStatus(null);
    }, 1500);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setCsvContent(text);
    };
    reader.readAsText(file);
  };

  // Cloud sync: Push data to cloud with sync code
  const handlePushToCloud = async () => {
    if (!onCloudSyncPush) return;
    localStorage.setItem('kofre_sync_code', syncCode);
    const success = await onCloudSyncPush(syncCode);
    if (success) {
      setSyncStatusMsg({ success: true, text: `Dados sincronizados! Usa o código ${syncCode} no iPhone.` });
    } else {
      setSyncStatusMsg({ success: false, text: 'Erro ao enviar dados para a nuvem.' });
    }
  };

  // Cloud sync: Pull data from cloud with code
  const handlePullFromCloud = async () => {
    if (!onCloudSyncPull || !inputSyncCode.trim()) return;
    const success = await onCloudSyncPull(inputSyncCode.trim().toUpperCase());
    if (success) {
      setSyncStatusMsg({ success: true, text: 'Dados importados e sincronizados com sucesso!' });
      setInputSyncCode('');
    } else {
      setSyncStatusMsg({ success: false, text: 'Código não encontrado ou expirado.' });
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Contas & Extratos Bancários</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Gere as tuas contas bancárias, importa extratos reais e sincroniza entre dispositivos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onResetAllData && (
            <button
              onClick={onResetAllData}
              title="Apagar todos os dados e reiniciar com a app vazia"
              className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 text-xs font-medium text-slate-400 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300 transition"
            >
              <Trash2 className="h-3.5 w-3.5 text-rose-400" />
              <span>Limpar Dados</span>
            </button>
          )}

          <button
            onClick={() => setIsManualModalOpen(true)}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition"
          >
            <Plus className="h-3.5 w-3.5 text-emerald-400" />
            <span>Adicionar Conta Manual</span>
          </button>

          <button
            onClick={() => setIsImportModalOpen(true)}
            className="flex h-9 items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Importar Extrato (CSV)</span>
          </button>
        </div>
      </div>

      {/* Information Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Method 1: CSV Statement Import (100% Ready Today) */}
        <div className="rounded-2xl border border-cyan-500/30 bg-cyan-950/20 p-5 flex flex-col justify-between hover:border-cyan-500/50 transition">
          <div>
            <div className="flex items-center justify-between text-xs mb-3">
              <span className="font-bold text-cyan-400 uppercase tracking-wider text-[10px]">
                Importação Direta
              </span>
              <span className="bg-cyan-500/20 text-cyan-300 px-2 py-0.5 rounded text-[10px] font-medium border border-cyan-500/30">
                100% Funcional
              </span>
            </div>
            <h3 className="text-sm font-bold text-white mb-1.5">
              Extratos do Teu Banco (CSV / Excel)
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed mb-4">
              Acede ao homebanking da CGD, Millennium, Santander, ActivoBank, Novo Banco ou Revolut, descarrega o ficheiro CSV e importa-o aqui. As despesas são classificadas automaticamente por palavras-chave (Continente, Galp, EDP, etc.).
            </p>
          </div>
          <button
            onClick={() => setIsImportModalOpen(true)}
            className="w-full rounded-xl bg-cyan-500 hover:bg-cyan-400 py-2 text-xs font-semibold text-slate-950 transition flex items-center justify-center gap-1.5"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Carregar Extrato CSV</span>
          </button>
        </div>

        {/* Method 2: Cross-device Cloud Sync (PC <-> iPhone) */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 flex flex-col justify-between hover:border-slate-700 transition">
          <div>
            <div className="flex items-center justify-between text-xs mb-3">
              <span className="font-bold text-amber-400 uppercase tracking-wider text-[10px]">
                Desktop + iPhone
              </span>
              <span className="bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded text-[10px] font-medium border border-amber-500/20">
                PWA Sync
              </span>
            </div>
            <h3 className="text-sm font-bold text-white mb-1.5">
              Sincronizar entre Dispositivos
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              Guarda os dados do teu cofre na nuvem e carrega-os instantaneamente no Safari do iPhone através de um código de sincronização.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={syncCode}
              className="flex-1 h-8 rounded-lg border border-slate-800 bg-slate-950 px-2 text-center text-xs font-bold font-mono text-emerald-400"
            />
            <button
              onClick={handlePushToCloud}
              className="rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 transition"
            >
              Guardar na Nuvem
            </button>
          </div>
        </div>
      </div>

      {/* Sync Status Feedback */}
      {syncStatusMsg && (
        <div
          className={`p-3 rounded-xl border text-xs font-medium ${
            syncStatusMsg.success
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          {syncStatusMsg.text}
        </div>
      )}

      {/* Sincronização entre Dispositivos Input Panel */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-400">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Carregar dados no iPhone ou noutro dispositivo</h3>
              <p className="text-xs text-slate-400">
                No teu outro dispositivo, insere o código do teu cofre para sincronizar tudo imediatamente.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={inputSyncCode}
              onChange={(e) => setInputSyncCode(e.target.value)}
              placeholder="Inserir Código (ex: AB12CD)"
              className="h-9 w-44 rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-center font-mono font-bold text-white uppercase placeholder-slate-600 focus:border-emerald-500 focus:outline-none"
            />
            <button
              onClick={handlePullFromCloud}
              className="h-9 rounded-xl bg-slate-800 hover:bg-slate-700 px-3.5 text-xs font-medium text-slate-200 transition"
            >
              Carregar Dados
            </button>
          </div>
        </div>
      </div>

      {/* Active Bank Accounts */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 sm:p-6 shadow-lg">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Landmark className="h-5 w-5 text-emerald-400" />
            <h2 className="text-base font-semibold text-white">Contas Bancárias Ativas</h2>
          </div>
          <button
            onClick={() => setIsManualModalOpen(true)}
            className="text-xs text-emerald-400 hover:text-emerald-300 transition flex items-center gap-1 font-medium"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Adicionar Conta</span>
          </button>
        </div>

        {bankAccounts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/40 p-8 text-center space-y-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-400 mx-auto">
              <Landmark className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-semibold text-white">Adiciona a tua primeira conta</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Regista uma conta à ordem manualmente ou importa um extrato CSV descarregado do teu homebanking.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={() => setIsManualModalOpen(true)}
                className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition"
              >
                Adicionar Conta Manual
              </button>
              <button
                onClick={() => setIsImportModalOpen(true)}
                className="rounded-lg border border-slate-800 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition"
              >
                Importar Extrato CSV
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {bankAccounts.map((acc) => (
              <div
                key={acc.id}
                className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-slate-300 truncate max-w-[160px]">
                      {acc.bankName}
                    </span>
                    <span className="text-[10px] text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded">
                      {acc.isLinkedToBank ? 'PSD2' : 'Manual'}
                    </span>
                  </div>

                  <p className="text-sm font-bold text-white mb-0.5">{acc.name}</p>
                  <p className="text-xs text-slate-400 font-mono mb-3">{acc.accountNumberMasked}</p>

                  <div className="border-t border-slate-800/80 pt-3 flex items-baseline justify-between">
                    <span className="text-xs text-slate-400">Saldo Atual</span>
                    <span className="text-lg font-bold text-white font-mono tabular-nums">
                      {formatEuro(acc.balance)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Directory of Supported Banks (Disabled with "Em breve") */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 sm:p-6 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold text-white">Ligação Direta por API Bancária</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Conexão automática em tempo real através da norma europeia Open Banking PSD2 / SIBS.
            </p>
          </div>
          <span className="text-[11px] font-medium text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/20 shrink-0 self-start sm:self-auto">
            {serverApiConfigured ? 'Montepio disponível' : 'Em breve / Configuração Servidor'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {SUPPORTED_BANKS.map((bank) => {
            const canConnect = bank.id === 'montepio' && serverApiConfigured && !!onConnectBank;
            if (canConnect) {
              return (
                <button
                  key={bank.id}
                  onClick={() => onConnectBank!('Montepio')}
                  className="flex flex-col items-center justify-center p-4 rounded-xl border border-emerald-500/40 bg-emerald-500/5 text-center hover:bg-emerald-500/10 transition min-h-[120px]"
                >
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-xl font-bold text-xs mb-2.5"
                    style={{ backgroundColor: bank.logoBg, color: bank.logoText }}
                  >
                    {bank.shortName.substring(0, 3)}
                  </div>
                  <span className="text-xs font-medium text-slate-100 line-clamp-1">{bank.name}</span>
                  <span className="text-[10px] font-semibold text-emerald-300 mt-1 bg-emerald-500/10 px-2 py-0.5 rounded">
                    Ligar (só leitura)
                  </span>
                </button>
              );
            }
            return (
            <div
              key={bank.id}
              className="flex flex-col items-center justify-center p-4 rounded-xl border border-slate-800/60 bg-slate-950/40 text-center opacity-70 cursor-not-allowed min-h-[120px]"
            >
              <div
                className="flex h-11 w-11 items-center justify-center rounded-xl font-bold text-xs mb-2.5 opacity-80"
                style={{ backgroundColor: bank.logoBg, color: bank.logoText }}
              >
                {bank.shortName.substring(0, 3)}
              </div>
              <span className="text-xs font-medium text-slate-300 line-clamp-1">
                {bank.name}
              </span>
              <span className="text-[10px] font-semibold text-amber-400/90 mt-1 bg-amber-500/10 px-2 py-0.5 rounded">
                Em breve
              </span>
            </div>
            );
          })}
        </div>

        <p className="text-[11px] text-slate-400 mt-4 leading-relaxed">
          * A ligação direta aos bancos é operada em conformidade com as diretivas do Banco de Portugal via servidor seguro. Enquanto a autorização direta está em preparação, podes carregar todos os teus movimentos instantaneamente através do botão <strong>"Importar Extrato (CSV)"</strong>.
        </p>
      </div>

      {/* Manual Account Modal */}
      {isManualModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0f172a] p-6 shadow-2xl">
            <h3 className="text-base font-bold text-white mb-1">Adicionar Conta Manual</h3>
            <p className="text-xs text-slate-400 mb-4">
              Cria uma conta à ordem ou uma carteira de numerário para começares a gerir despesas.
            </p>

            <form onSubmit={handleCreateManual} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Nome da Conta *
                </label>
                <input
                  type="text"
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder="Ex: Conta Principal CGD, ActivoBank, Carteira..."
                  className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3.5 text-xs text-white placeholder-slate-600 focus:border-emerald-500 focus:outline-none"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Instituição / Banco
                </label>
                <input
                  type="text"
                  value={manualBank}
                  onChange={(e) => setManualBank(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3.5 text-xs text-white placeholder-slate-600 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  IBAN / Identificador
                </label>
                <input
                  type="text"
                  value={manualIban}
                  onChange={(e) => setManualIban(e.target.value)}
                  placeholder="PT50 **** 1234"
                  className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3.5 text-xs text-white placeholder-slate-600 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Saldo Inicial (€)
                </label>
                <input
                  type="text"
                  value={manualBalance}
                  onChange={(e) => setManualBalance(e.target.value)}
                  placeholder="0.00"
                  className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3.5 text-xs text-white placeholder-slate-600 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsManualModalOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-slate-400 hover:bg-slate-800 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-500 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition"
                >
                  Adicionar Conta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import CSV / Statement Modal */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#0f172a] p-6 shadow-2xl my-8">
            <h3 className="text-base font-bold text-white mb-1">Importar Extrato Bancário</h3>
            <p className="text-xs text-slate-400 mb-4">
              Carrega o ficheiro CSV descarregado do homebanking da Caixa, Millennium, Santander, ActivoBank, Revolut, etc.
            </p>

            {importStatus?.error && (
              <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300">
                {importStatus.error}
              </div>
            )}

            {importStatus?.count !== undefined && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300">
                ✓ {importStatus.count} movimentos importados com sucesso!
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Associar à Conta Bancária
                </label>
                {bankAccounts.length === 0 ? (
                  <p className="text-xs text-amber-400">
                    Por favor adiciona primeiro uma conta bancária (ou cria uma com o nome do teu banco) antes de importar o extrato.
                  </p>
                ) : (
                  <select
                    value={importAccountId}
                    onChange={(e) => setImportAccountId(e.target.value)}
                    className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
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
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Ficheiro CSV
                </label>
                <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-800 hover:border-slate-700 rounded-xl cursor-pointer bg-slate-950/50 transition">
                  <Upload className="h-8 w-8 text-slate-500 mb-2" />
                  <span className="text-xs font-medium text-slate-300">
                    Clica para selecionar o ficheiro CSV
                  </span>
                  <span className="text-[10px] text-slate-500 mt-1">
                    Formatos suportados: CSV com separador vírgula ou ponto-e-vírgula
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
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">
                    Pré-visualização do Ficheiro ({csvContent.split('\n').length} linhas)
                  </label>
                  <pre className="max-h-32 overflow-y-auto p-3 bg-slate-950 rounded-xl text-[10px] font-mono text-slate-400 border border-slate-800">
                    {csvContent.slice(0, 500)}...
                  </pre>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsImportModalOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-slate-400 hover:bg-slate-800 transition"
                >
                  Fechar
                </button>
                <button
                  type="button"
                  onClick={handleProcessImport}
                  disabled={!csvContent || bankAccounts.length === 0}
                  className="rounded-xl bg-emerald-500 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition disabled:opacity-40"
                >
                  Processar e Importar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
