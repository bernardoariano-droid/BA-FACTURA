import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  CreditCard,
  Edit2,
  Landmark,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { ANGOLA_BANKS, FINANCIAL_CATEGORIES } from '../data/angolaConstants';
import type {
  Branch,
  FinancialAccount,
  FinancialAccountType,
  FinancialCategory,
  FinancialTransaction,
  FinancialTransactionStatus,
  FinancialTransactionType,
  Invoice,
  PaymentMethod,
  Supplier,
  SystemUser,
} from '../types/billing';
import {
  formatDateAO,
  formatKz,
  getPaymentMethodLabel,
  getTodayISO,
} from '../utils/formatters';

interface FinanceViewProps {
  currentUser: SystemUser;
  accounts: FinancialAccount[];
  transactions: FinancialTransaction[];
  invoices: Invoice[];
  suppliers: Supplier[];
  branches: Branch[];
  activeBranchId?: string;
  onSaveAccount: (
    data: Omit<FinancialAccount, 'id' | 'companyId' | 'createdAt'> & { id?: string }
  ) => void;
  onDeleteAccount: (accountId: string) => void;
  onSaveTransaction: (
    data: Omit<
      FinancialTransaction,
      'id' | 'companyId' | 'branchName' | 'accountName' | 'createdAt'
    > & { id?: string }
  ) => void;
  onSettleTransaction: (params: {
    transactionId: string;
    accountId: string;
    paymentMethod: PaymentMethod;
    reference: string;
    date: string;
  }) => void;
  onDeleteTransaction: (transactionId: string) => void;
  onIssueReceiptForInvoice: (invoice: Invoice) => void;
}

type FinanceTab = 'ledger' | 'receivables_payables' | 'accounts' | 'dre';

function getCategoryLabel(cat: FinancialCategory): string {
  return FINANCIAL_CATEGORIES.find((c) => c.value === cat)?.label ?? cat;
}

function getAccountTypeLabel(type: FinancialAccountType): string {
  if (type === 'BANCO') return 'Conta Bancária';
  if (type === 'TPA_MULTICAIXA') return 'TPA / Multicaixa';
  return 'Caixa Físico';
}

export function FinanceView({
  currentUser,
  accounts,
  transactions,
  invoices,
  suppliers,
  branches,
  activeBranchId,
  onSaveAccount,
  onDeleteAccount,
  onSaveTransaction,
  onSettleTransaction,
  onDeleteTransaction,
  onIssueReceiptForInvoice,
}: FinanceViewProps) {
  const isAdmin = currentUser.role === 'ADMIN';
  const [tab, setTab] = useState<FinanceTab>('ledger');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'RECEITA' | 'DESPESA' | 'PENDENTE'>('ALL');
  const [search, setSearch] = useState('');

  // Transaction Modal
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txForm, setTxForm] = useState<{
    id?: string;
    type: FinancialTransactionType;
    category: FinancialCategory;
    accountId: string;
    branchId: string;
    supplierId: string;
    entityName: string;
    description: string;
    amount: string;
    date: string;
    dueDate: string;
    status: FinancialTransactionStatus;
    paymentMethod: PaymentMethod;
    reference: string;
    notes: string;
  }>({
    type: 'DESPESA',
    category: 'FORNECEDORES',
    accountId: accounts[0]?.id ?? '',
    branchId: currentUser.branchId ?? activeBranchId ?? '',
    supplierId: '',
    entityName: '',
    description: '',
    amount: '',
    date: getTodayISO(),
    dueDate: getTodayISO(),
    status: 'PAGO',
    paymentMethod: 'TRANSFERENCIA',
    reference: '',
    notes: '',
  });
  const [txError, setTxError] = useState('');

  // Account Modal
  const [accModalOpen, setAccModalOpen] = useState(false);
  const [accForm, setAccForm] = useState<{
    id?: string;
    name: string;
    type: FinancialAccountType;
    bankName: string;
    iban: string;
    branchId: string;
    initialBalance: string;
    active: boolean;
  }>({
    name: '',
    type: 'BANCO',
    bankName: ANGOLA_BANKS[0],
    iban: '',
    branchId: currentUser.branchId ?? '',
    initialBalance: '0',
    active: true,
  });
  const [accError, setAccError] = useState('');

  // Settle Modal
  const [settleTarget, setSettleTarget] = useState<FinancialTransaction | null>(null);
  const [settleAccountId, setSettleAccountId] = useState('');
  const [settleMethod, setSettleMethod] = useState<PaymentMethod>('TRANSFERENCIA');
  const [settleRef, setSettleRef] = useState('');
  const [settleDate, setSettleDate] = useState(getTodayISO());

  // Calculated balances per account
  const accountBalances = useMemo(() => {
    const map = new Map<string, { balance: number; inflows: number; outflows: number }>();
    for (const acc of accounts) {
      map.set(acc.id, { balance: acc.initialBalance, inflows: 0, outflows: 0 });
    }
    for (const tx of transactions) {
      if (tx.status !== 'PAGO') continue;
      const entry = map.get(tx.accountId);
      if (!entry) continue;
      if (tx.type === 'RECEITA') {
        entry.inflows += tx.amount;
        entry.balance += tx.amount;
      } else {
        entry.outflows += tx.amount;
        entry.balance -= tx.amount;
      }
    }
    return map;
  }, [accounts, transactions]);

  // Open receivable invoices (FT / ND not fully paid)
  const openReceivableInvoices = useMemo(
    () =>
      invoices.filter(
        (i) =>
          (i.docType === 'FT' || i.docType === 'ND') &&
          (i.status === 'EMITIDA' || i.status === 'PARCIAL' || i.status === 'VENCIDA') &&
          i.totalPayable - i.paidAmount > 0.01
      ),
    [invoices]
  );

  const pendingPayables = useMemo(
    () =>
      transactions.filter((t) => t.type === 'DESPESA' && t.status === 'PENDENTE'),
    [transactions]
  );

  const pendingReceivablesManual = useMemo(
    () =>
      transactions.filter((t) => t.type === 'RECEITA' && t.status === 'PENDENTE'),
    [transactions]
  );

  // Headline KPI summary
  const summary = useMemo(() => {
    let treasuryTotal = 0;
    for (const acc of accounts) {
      if (!acc.active) continue;
      treasuryTotal += accountBalances.get(acc.id)?.balance ?? acc.initialBalance;
    }

    let paidRevenue = 0;
    let paidExpense = 0;
    let pendingExpense = 0;
    let pendingManualRevenue = 0;

    for (const tx of transactions) {
      if (tx.status === 'PAGO') {
        if (tx.type === 'RECEITA') paidRevenue += tx.amount;
        else paidExpense += tx.amount;
      } else {
        if (tx.type === 'DESPESA') pendingExpense += tx.amount;
        else pendingManualRevenue += tx.amount;
      }
    }

    const invoiceReceivables = openReceivableInvoices.reduce(
      (sum, inv) => sum + Math.max(0, inv.totalPayable - inv.paidAmount),
      0
    );

    const netResult = paidRevenue - paidExpense;
    const totalToReceive = invoiceReceivables + pendingManualRevenue;

    return {
      treasuryTotal,
      paidRevenue,
      paidExpense,
      netResult,
      pendingExpense,
      totalToReceive,
    };
  }, [accounts, accountBalances, transactions, openReceivableInvoices]);

  // Filtered ledger rows
  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter === 'RECEITA' && tx.type !== 'RECEITA') return false;
      if (typeFilter === 'DESPESA' && tx.type !== 'DESPESA') return false;
      if (typeFilter === 'PENDENTE' && tx.status !== 'PENDENTE') return false;
      if (!q) return true;
      return (
        tx.description.toLowerCase().includes(q) ||
        (tx.entityName || '').toLowerCase().includes(q) ||
        tx.accountName.toLowerCase().includes(q) ||
        tx.reference.toLowerCase().includes(q) ||
        getCategoryLabel(tx.category).toLowerCase().includes(q)
      );
    });
  }, [transactions, typeFilter, search]);

  // DRE & Monthly Cashflow Series (Last 6 months)
  const dreData = useMemo(() => {
    const fiscalDocs = invoices.filter(
      (i) =>
        i.docType !== 'FP' &&
        i.docType !== 'GR' &&
        i.status !== 'ANULADA' &&
        i.status !== 'RASCUNHO'
    );
    const totalBilled = fiscalDocs.reduce(
      (sum, inv) => sum + (inv.docType === 'NC' ? -inv.taxableBase : inv.taxableBase),
      0
    );
    const totalIva = fiscalDocs.reduce(
      (sum, inv) => sum + (inv.docType === 'NC' ? -inv.totalTax : inv.totalTax),
      0
    );

    const expensesByCategory = new Map<FinancialCategory, number>();
    for (const tx of transactions) {
      if (tx.type !== 'DESPESA' || tx.status !== 'PAGO') continue;
      expensesByCategory.set(
        tx.category,
        (expensesByCategory.get(tx.category) ?? 0) + tx.amount
      );
    }

    const sortedExpenseCategories = Array.from(expensesByCategory.entries())
      .map(([category, amount]) => ({
        category,
        label: getCategoryLabel(category),
        amount,
      }))
      .sort((a, b) => b.amount - a.amount);

    const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const now = new Date();
    const monthlyBuckets: { key: string; label: string; inflows: number; outflows: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      monthlyBuckets.push({
        key: `${y}-${m}`,
        label: monthNames[d.getMonth()],
        inflows: 0,
        outflows: 0,
      });
    }

    for (const tx of transactions) {
      if (tx.status !== 'PAGO') continue;
      const key = tx.date.slice(0, 7);
      const b = monthlyBuckets.find((item) => item.key === key);
      if (b) {
        if (tx.type === 'RECEITA') b.inflows += tx.amount;
        else b.outflows += tx.amount;
      }
    }

    const maxMonth = Math.max(
      100000,
      ...monthlyBuckets.map((b) => Math.max(b.inflows, b.outflows))
    );

    return {
      totalBilled,
      totalIva,
      sortedExpenseCategories,
      monthlyBuckets,
      maxMonth,
    };
  }, [invoices, transactions]);

  const openNewTxModal = (defaultType: FinancialTransactionType, defaultStatus: FinancialTransactionStatus = 'PAGO') => {
    const defaultCategory: FinancialCategory =
      defaultType === 'RECEITA' ? 'OUTRAS_RECEITAS' : 'FORNECEDORES';
    setTxForm({
      id: undefined,
      type: defaultType,
      category: defaultCategory,
      accountId: accounts[0]?.id ?? '',
      branchId: currentUser.branchId ?? activeBranchId ?? '',
      supplierId: '',
      entityName: '',
      description: '',
      amount: '',
      date: getTodayISO(),
      dueDate: getTodayISO(),
      status: defaultStatus,
      paymentMethod: 'TRANSFERENCIA',
      reference: '',
      notes: '',
    });
    setTxError('');
    setTxModalOpen(true);
  };

  const openEditTxModal = (tx: FinancialTransaction) => {
    setTxForm({
      id: tx.id,
      type: tx.type,
      category: tx.category,
      accountId: tx.accountId,
      branchId: tx.branchId ?? '',
      supplierId: tx.supplierId ?? '',
      entityName: tx.entityName ?? '',
      description: tx.description,
      amount: String(tx.amount),
      date: tx.date,
      dueDate: tx.dueDate ?? tx.date,
      status: tx.status,
      paymentMethod: tx.paymentMethod,
      reference: tx.reference,
      notes: tx.notes ?? '',
    });
    setTxError('');
    setTxModalOpen(true);
  };

  const handleSaveTx = (e: React.FormEvent) => {
    e.preventDefault();
    if (!txForm.description.trim()) {
      setTxError('Indique a descrição do movimento financeiro.');
      return;
    }
    const parsedAmount = Number(txForm.amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setTxError('Indique um montante válido superior a 0 Kz.');
      return;
    }
    if (!txForm.accountId) {
      setTxError('Seleccione uma conta de tesouraria (ou crie uma em Contas & Bancos).');
      return;
    }

    onSaveTransaction({
      id: txForm.id,
      type: txForm.type,
      category: txForm.category,
      accountId: txForm.accountId,
      branchId: txForm.branchId || undefined,
      supplierId: txForm.supplierId || undefined,
      entityName: txForm.entityName.trim() || undefined,
      description: txForm.description.trim(),
      amount: Number(parsedAmount.toFixed(2)),
      date: txForm.date,
      dueDate: txForm.status === 'PENDENTE' ? txForm.dueDate || txForm.date : undefined,
      status: txForm.status,
      paymentMethod: txForm.paymentMethod,
      reference: txForm.reference.trim() || 'LANÇ-MANUAL',
      notes: txForm.notes.trim() || undefined,
    });
    setTxModalOpen(false);
  };

  const openNewAccountModal = () => {
    setAccForm({
      id: undefined,
      name: '',
      type: 'BANCO',
      bankName: ANGOLA_BANKS[0],
      iban: '',
      branchId: currentUser.branchId ?? '',
      initialBalance: '0',
      active: true,
    });
    setAccError('');
    setAccModalOpen(true);
  };

  const openEditAccountModal = (acc: FinancialAccount) => {
    setAccForm({
      id: acc.id,
      name: acc.name,
      type: acc.type,
      bankName: acc.bankName ?? ANGOLA_BANKS[0],
      iban: acc.iban ?? '',
      branchId: acc.branchId ?? '',
      initialBalance: String(acc.initialBalance),
      active: acc.active,
    });
    setAccError('');
    setAccModalOpen(true);
  };

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accForm.name.trim()) {
      setAccError('Indique o nome da conta, caixa ou TPA.');
      return;
    }
    const initBal = Number(accForm.initialBalance);
    if (!Number.isFinite(initBal)) {
      setAccError('Saldo inicial inválido.');
      return;
    }

    onSaveAccount({
      id: accForm.id,
      name: accForm.name.trim(),
      type: accForm.type,
      bankName: accForm.type !== 'CAIXA' ? accForm.bankName.trim() : undefined,
      iban: accForm.type === 'BANCO' ? accForm.iban.trim() : undefined,
      branchId: accForm.branchId || undefined,
      initialBalance: Number(initBal.toFixed(2)),
      active: accForm.active,
    });
    setAccModalOpen(false);
  };

  const openSettleModal = (tx: FinancialTransaction) => {
    setSettleTarget(tx);
    setSettleAccountId(tx.accountId || accounts[0]?.id || '');
    setSettleMethod(tx.paymentMethod || 'TRANSFERENCIA');
    setSettleRef(tx.reference || '');
    setSettleDate(getTodayISO());
  };

  const handleConfirmSettle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleTarget) return;
    onSettleTransaction({
      transactionId: settleTarget.id,
      accountId: settleAccountId,
      paymentMethod: settleMethod,
      reference: settleRef.trim(),
      date: settleDate,
    });
    setSettleTarget(null);
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#1F1216]">
            Gestão Financeira e Tesouraria
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Fluxo de caixa em Kwanzas, contas bancárias, contas a pagar e a receber e apuramento operacional
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openNewTxModal('RECEITA', 'PAGO')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-[#EADEE2] hover:bg-[#FDF2F5] text-[#4A0B1D] text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowDownLeft className="w-4 h-4 text-emerald-700" />
            <span>Registar Receita</span>
          </button>
          <button
            type="button"
            onClick={() => openNewTxModal('DESPESA', 'PAGO')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#6B122B] hover:bg-[#881637] text-white text-xs sm:text-sm font-semibold rounded-lg shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nova Despesa / Pagamento</span>
          </button>
        </div>
      </div>

      {/* 4-Column Financial KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#EADEE2] rounded-xl p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Saldo em Tesouraria</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#4A0B1D] tabular-nums">
            {formatKz(summary.treasuryTotal)}
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            {accounts.filter((a) => a.active).length}{' '}
            {accounts.filter((a) => a.active).length === 1
              ? 'conta activa'
              : 'contas activas'}
          </div>
        </div>

        <div className="bg-white border border-[#EADEE2] rounded-xl p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Entradas / Receitas Pagas</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {formatKz(summary.paidRevenue)}
          </div>
          <div className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
            Por receber: {formatKz(summary.totalToReceive)}
          </div>
        </div>

        <div className="bg-white border border-[#EADEE2] rounded-xl p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Saídas / Despesas Pagas</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-red-700 tabular-nums">
            {formatKz(summary.paidExpense)}
          </div>
          <div className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
            Por pagar: {formatKz(summary.pendingExpense)}
          </div>
        </div>

        <div className="bg-white border border-[#EADEE2] rounded-xl p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Resultado Líquido de Caixa</div>
          <div
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              summary.netResult >= 0 ? 'text-[#1F1216]' : 'text-red-700'
            }`}
          >
            {formatKz(summary.netResult)}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Diferença entre entradas e saídas liquidadas
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-1 p-1 bg-white border border-[#EADEE2] rounded-xl overflow-x-auto app-scroll shadow-2xs w-fit max-w-full">
        <button
          type="button"
          onClick={() => setTab('ledger')}
          className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'ledger'
              ? 'bg-[#6B122B] text-white shadow-xs'
              : 'text-slate-600 hover:text-[#6B122B] hover:bg-[#FDF2F5]'
          }`}
        >
          Fluxo de Caixa ({transactions.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('receivables_payables')}
          className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'receivables_payables'
              ? 'bg-[#6B122B] text-white shadow-xs'
              : 'text-slate-600 hover:text-[#6B122B] hover:bg-[#FDF2F5]'
          }`}
        >
          Contas a Receber & Pagar ({openReceivableInvoices.length + pendingPayables.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('accounts')}
          className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'accounts'
              ? 'bg-[#6B122B] text-white shadow-xs'
              : 'text-slate-600 hover:text-[#6B122B] hover:bg-[#FDF2F5]'
          }`}
        >
          Caixas, Bancos & TPA ({accounts.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('dre')}
          className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'dre'
              ? 'bg-[#6B122B] text-white shadow-xs'
              : 'text-slate-600 hover:text-[#6B122B] hover:bg-[#FDF2F5]'
          }`}
        >
          DRE & Categorias
        </button>
      </div>

      {/* TAB 1: FLUXO DE CAIXA */}
      {tab === 'ledger' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-white border border-[#EADEE2] rounded-xl overflow-x-auto app-scroll shadow-2xs w-fit max-w-full">
              {(
                [
                  { id: 'ALL', label: 'Todos' },
                  { id: 'RECEITA', label: 'Entradas' },
                  { id: 'DESPESA', label: 'Saídas' },
                  { id: 'PENDENTE', label: 'Pendentes' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTypeFilter(f.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    typeFilter === f.id
                      ? 'bg-[#6B122B] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#6B122B] hover:bg-[#FDF2F5]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-auto">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Pesquisar descrição, entidade, conta ou referência..."
                className="w-full sm:w-80 pl-9 pr-3 py-2 bg-white border border-[#EADEE2] rounded-lg text-sm text-[#1F1216] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
              />
            </div>
          </div>

          <div className="bg-white border border-[#EADEE2] rounded-xl overflow-hidden shadow-2xs">
            {filteredTransactions.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-medium text-[#1F1216]">
                  Nenhum movimento financeiro encontrado.
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Registe despesas operacionais, pagamentos a fornecedores ou receitas para acompanhar a tesouraria.
                </p>
                <button
                  type="button"
                  onClick={() => openNewTxModal('DESPESA', 'PAGO')}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-[#6B122B] hover:bg-[#881637] text-white text-sm font-semibold rounded-lg shadow-xs cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Registar Lançamento</span>
                </button>
              </div>
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="divide-y divide-[#F2E7EB] md:hidden">
                  {filteredTransactions.map((tx) => {
                    const isInflow = tx.type === 'RECEITA';
                    const isPaid = tx.status === 'PAGO';
                    return (
                      <div key={tx.id} className="p-4 space-y-2 hover:bg-[#FDF2F5]/35 transition-colors">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-medium text-sm text-[#1F1216] truncate">
                              {tx.description}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5 truncate">
                              {getCategoryLabel(tx.category)}
                              {tx.entityName ? ` · ${tx.entityName}` : ''}
                            </div>
                          </div>
                          <div
                            className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                              isInflow ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {isInflow ? '+' : '-'} {formatKz(tx.amount)}
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                          <span className="font-mono truncate">
                            {formatDateAO(tx.date)} · {tx.accountName}
                          </span>
                          <span
                            className={`font-medium shrink-0 ${
                              isPaid ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {isPaid ? 'Liquidado' : 'Pendente'}
                          </span>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                          {!isPaid && (
                            <button
                              type="button"
                              onClick={() => openSettleModal(tx)}
                              className="px-2.5 py-1.5 text-xs font-semibold text-[#6B122B] bg-[#FDF2F5] border border-[#E8C5D0] hover:bg-[#F9E4EA] rounded-lg cursor-pointer transition-colors"
                            >
                              Liquidar
                            </button>
                          )}
                          {!tx.invoiceId && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditTxModal(tx)}
                                className="p-1.5 text-[#6B122B] hover:bg-[#FDF2F5] rounded-lg cursor-pointer transition-colors"
                                title="Editar"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteTransaction(tx.id)}
                                className="p-1.5 text-red-700 hover:bg-red-50 rounded-lg cursor-pointer transition-colors"
                                title="Eliminar"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto app-scroll">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#EADEE2] bg-[#FAF7F8] text-xs font-semibold text-[#4A0B1D]/80">
                        <th className="py-3 px-4 whitespace-nowrap">Data</th>
                        <th className="py-3 px-4 whitespace-nowrap">Descrição / Entidade</th>
                        <th className="py-3 px-4 whitespace-nowrap">Categoria</th>
                        <th className="py-3 px-4 whitespace-nowrap">Conta / Meio</th>
                        <th className="py-3 px-4 whitespace-nowrap">Estado</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Montante</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Acções</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2E7EB] text-sm">
                      {filteredTransactions.map((tx) => {
                        const isInflow = tx.type === 'RECEITA';
                        const isPaid = tx.status === 'PAGO';
                        return (
                          <tr key={tx.id} className="hover:bg-[#FDF2F5]/45 transition-colors">
                            <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                              <div>{formatDateAO(tx.date)}</div>
                              {tx.dueDate && !isPaid && (
                                <div className="text-[11px] text-amber-700">
                                  Venc. {formatDateAO(tx.dueDate)}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4 min-w-[220px]">
                              <div className="font-medium text-[#1F1216]">{tx.description}</div>
                              <div className="text-xs text-slate-500">
                                {tx.entityName || 'Sem entidade'}
                                {tx.branchName ? ` · ${tx.branchName}` : ''}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600">
                              {getCategoryLabel(tx.category)}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600">
                              <div className="font-medium text-[#1F1216]">{tx.accountName}</div>
                              <div className="text-slate-500">
                                {getPaymentMethodLabel(tx.paymentMethod)}
                                {tx.reference ? ` · ${tx.reference}` : ''}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-xs whitespace-nowrap">
                              {isPaid ? (
                                <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Liquidado</span>
                                </span>
                              ) : (
                                <span className="font-medium text-amber-700">Pendente</span>
                              )}
                            </td>
                            <td
                              className={`py-3 px-4 text-right font-mono text-sm font-semibold tabular-nums whitespace-nowrap ${
                                isInflow ? 'text-emerald-700' : 'text-red-700'
                              }`}
                            >
                              {isInflow ? '+' : '-'} {formatKz(tx.amount)}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                {!isPaid && (
                                  <button
                                    type="button"
                                    onClick={() => openSettleModal(tx)}
                                    className="px-2.5 py-1 text-xs font-semibold text-[#6B122B] hover:bg-[#FDF2F5] rounded-md cursor-pointer transition-colors"
                                  >
                                    Liquidar
                                  </button>
                                )}
                                {!tx.invoiceId && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => openEditTxModal(tx)}
                                      className="p-1.5 text-slate-500 hover:text-[#6B122B] hover:bg-[#FDF2F5] rounded-md cursor-pointer transition-colors"
                                      title="Editar lançamento"
                                    >
                                      <Edit2 className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onDeleteTransaction(tx.id)}
                                      className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md cursor-pointer transition-colors"
                                      title="Remover lançamento"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: CONTAS A RECEBER & A PAGAR */}
      {tab === 'receivables_payables' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Contas a Receber */}
          <div className="bg-white border border-[#EADEE2] rounded-xl overflow-hidden flex flex-col shadow-2xs">
            <div className="px-5 py-4 border-b border-[#EADEE2] bg-[#FAF7F8] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-semibold text-base text-[#1F1216]">
                  Contas a Receber ({openReceivableInvoices.length + pendingReceivablesManual.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Faturas em aberto e recebimentos agendados
                </p>
              </div>
              <div className="font-mono text-sm font-semibold text-emerald-700 tabular-nums">
                {formatKz(summary.totalToReceive)}
              </div>
            </div>

            {openReceivableInvoices.length === 0 && pendingReceivablesManual.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-slate-500">
                Sem contas a receber pendentes no momento.
              </div>
            ) : (
              <div className="divide-y divide-[#F2E7EB]">
                {openReceivableInvoices.map((inv) => {
                  const remaining = Math.max(0, inv.totalPayable - inv.paidAmount);
                  const isOverdue = inv.status === 'VENCIDA';
                  return (
                    <div
                      key={inv.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FDF2F5]/45 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm">
                          <span className="font-mono font-semibold text-[#6B122B] shrink-0">
                            {inv.fullNumber}
                          </span>
                          <span className="text-slate-400" aria-hidden="true">·</span>
                          <span className="font-medium text-[#1F1216] truncate">
                            {inv.clientSnapshot?.name || 'Consumidor Final'}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                          <span className={isOverdue ? 'text-red-700 font-semibold' : ''}>
                            Venc. {formatDateAO(inv.dueDate)}
                            {isOverdue ? ' (Vencida)' : ''}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span>Saldo: {formatKz(remaining)}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onIssueReceiptForInvoice(inv)}
                        className="px-3 py-1.5 bg-[#6B122B] hover:bg-[#881637] text-white text-xs font-semibold rounded-lg shadow-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        Receber
                      </button>
                    </div>
                  );
                })}

                {pendingReceivablesManual.map((tx) => (
                  <div
                    key={tx.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FDF2F5]/45 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#1F1216] truncate">
                        {tx.description}
                      </div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                        {tx.entityName || 'Receita'} · Venc.{' '}
                        {formatDateAO(tx.dueDate || tx.date)} · {formatKz(tx.amount)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openSettleModal(tx)}
                      className="px-3 py-1.5 bg-[#6B122B] hover:bg-[#881637] text-white text-xs font-semibold rounded-lg shadow-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      Confirmar
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Contas a Pagar */}
          <div className="bg-white border border-[#EADEE2] rounded-xl overflow-hidden flex flex-col shadow-2xs">
            <div className="px-5 py-4 border-b border-[#EADEE2] bg-[#FAF7F8] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-semibold text-base text-[#1F1216]">
                  Contas a Pagar ({pendingPayables.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Fornecedores, impostos AGT, rendas e obrigações pendentes
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono text-sm font-semibold text-red-700 tabular-nums">
                  {formatKz(summary.pendingExpense)}
                </span>
                <button
                  type="button"
                  onClick={() => openNewTxModal('DESPESA', 'PENDENTE')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#6B122B] bg-[#FDF2F5] border border-[#E8C5D0] hover:bg-[#F9E4EA] rounded-lg cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Agendar</span>
                </button>
              </div>
            </div>

            {pendingPayables.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-slate-500">
                Sem contas a pagar agendadas.
              </div>
            ) : (
              <div className="divide-y divide-[#F2E7EB]">
                {pendingPayables.map((tx) => {
                  const overdue = (tx.dueDate || tx.date) < getTodayISO();
                  return (
                    <div
                      key={tx.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FDF2F5]/45 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#1F1216] truncate">
                          {tx.description}
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                          <span>{tx.entityName || getCategoryLabel(tx.category)}</span>
                          <span aria-hidden="true"> · </span>
                          <span className={overdue ? 'text-red-700 font-semibold' : ''}>
                            Venc. {formatDateAO(tx.dueDate || tx.date)}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-semibold text-[#1F1216]">
                            {formatKz(tx.amount)}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openSettleModal(tx)}
                        className="px-3 py-1.5 bg-[#4A0B1D] hover:bg-[#6B122B] text-white text-xs font-semibold rounded-lg shadow-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        Pagar
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CAIXAS, BANCOS & TPA */}
      {tab === 'accounts' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-slate-600">
              Cada recebimento em Fatura-Recibo (FR) ou Recibo (RC) actualiza automaticamente o saldo da conta correspondente.
            </p>
            <button
              type="button"
              onClick={openNewAccountModal}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#6B122B] hover:bg-[#881637] text-white text-xs font-semibold rounded-lg shadow-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Nova Conta / Caixa</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {accounts.map((acc) => {
              const stats = accountBalances.get(acc.id) ?? {
                balance: acc.initialBalance,
                inflows: 0,
                outflows: 0,
              };
              const branch = branches.find((b) => b.id === acc.branchId);
              const Icon =
                acc.type === 'BANCO'
                  ? Landmark
                  : acc.type === 'TPA_MULTICAIXA'
                  ? CreditCard
                  : Wallet;

              return (
                <div
                  key={acc.id}
                  className="bg-white border border-[#EADEE2] rounded-xl p-5 flex flex-col justify-between gap-4 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <Icon className="w-3.5 h-3.5 text-[#6B122B] shrink-0" />
                        <span>{getAccountTypeLabel(acc.type)}</span>
                        {!acc.active && (
                          <span className="text-red-700 font-medium">· Inactiva</span>
                        )}
                      </div>
                      <h3 className="font-display font-semibold text-base text-[#1F1216] mt-1 truncate">
                        {acc.name}
                      </h3>
                      {acc.bankName && (
                        <div className="text-xs text-slate-500 truncate mt-0.5">
                          {acc.bankName}
                        </div>
                      )}
                      {acc.iban && (
                        <div className="text-[11px] font-mono text-slate-500 mt-0.5 truncate">
                          {acc.iban}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditAccountModal(acc)}
                        className="p-1.5 text-slate-500 hover:text-[#6B122B] hover:bg-[#FDF2F5] rounded-md cursor-pointer transition-colors"
                        title="Editar conta"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      {accounts.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteAccount(acc.id)}
                          className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md cursor-pointer transition-colors"
                          title="Remover conta"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] text-slate-500">Saldo Actual</div>
                    <div className="font-mono text-xl font-bold text-[#4A0B1D] tabular-nums mt-0.5">
                      {formatKz(stats.balance)}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#F2E7EB] flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums">
                    <span className="text-emerald-700">+{formatKz(stats.inflows)}</span>
                    <span className="text-red-700">-{formatKz(stats.outflows)}</span>
                    <span className="font-sans text-slate-600 truncate max-w-[110px]">
                      {branch ? branch.code : 'Empresa'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: DRE & CATEGORIAS */}
      {tab === 'dre' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-[#EADEE2] rounded-xl p-5 flex flex-col justify-between shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
              <div>
                <h3 className="font-display font-semibold text-base text-[#1F1216]">
                  Entradas vs. Saídas Pagas (6 Meses)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Movimentação de tesouraria liquidada por mês em Kwanzas
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-600 shrink-0">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
                  Entradas
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#6B122B] inline-block" />
                  Saídas
                </span>
              </div>
            </div>

            <div className="w-full pt-2">
              <div className="grid grid-cols-6 gap-2 sm:gap-5 items-end h-48 border-b border-[#EADEE2] pb-3">
                {dreData.monthlyBuckets.map((b) => {
                  const inH = Math.max(
                    b.inflows > 0 ? 6 : 0,
                    Math.round((b.inflows / dreData.maxMonth) * 100)
                  );
                  const outH = Math.max(
                    b.outflows > 0 ? 6 : 0,
                    Math.round((b.outflows / dreData.maxMonth) * 100)
                  );
                  return (
                    <div key={b.key} className="flex flex-col items-center h-full justify-end">
                      <div className="w-full flex items-end justify-center gap-1.5 h-full">
                        <div
                          className="w-3.5 sm:w-6 bg-emerald-600 rounded-t"
                          style={{ height: `${inH}%` }}
                          title={`Entradas: ${formatKz(b.inflows)}`}
                        />
                        <div
                          className="w-3.5 sm:w-6 bg-[#6B122B] rounded-t"
                          style={{ height: `${outH}%` }}
                          title={`Saídas: ${formatKz(b.outflows)}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="grid grid-cols-6 gap-2 sm:gap-5 pt-2.5">
                {dreData.monthlyBuckets.map((b) => (
                  <div key={b.key} className="text-center">
                    <div className="text-xs font-medium text-[#1F1216]">{b.label}</div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-500 truncate">
                      {b.inflows - b.outflows >= 0 ? '+' : ''}
                      {Math.round((b.inflows - b.outflows) / 1000)}k
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#EADEE2] rounded-xl p-5 space-y-5 shadow-2xs">
            <div>
              <h3 className="font-display font-semibold text-base text-[#1F1216]">
                Resumo de Resultados e Despesas
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Base tributável facturada, IVA e distribuição de custos
              </p>
            </div>

            <div className="space-y-2 text-sm border-b border-[#EADEE2] pb-4">
              <div className="flex items-center justify-between text-slate-600">
                <span>Receita Facturada (Base s/ IVA)</span>
                <span className="font-mono tabular-nums font-medium text-[#1F1216]">
                  {formatKz(dreData.totalBilled)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>IVA Liquidado em Documentos</span>
                <span className="font-mono tabular-nums font-medium text-[#1F1216]">
                  {formatKz(dreData.totalIva)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Receitas Efectivamente Recebidas</span>
                <span className="font-mono tabular-nums font-semibold text-emerald-700">
                  {formatKz(summary.paidRevenue)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Total de Despesas Pagas</span>
                <span className="font-mono tabular-nums font-semibold text-red-700">
                  - {formatKz(summary.paidExpense)}
                </span>
              </div>
              <div className="pt-2 border-t border-[#F2E7EB] flex items-center justify-between font-bold text-[#4A0B1D]">
                <span>Resultado Operacional de Caixa</span>
                <span className="font-mono tabular-nums">
                  {formatKz(summary.netResult)}
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-[#4A0B1D]">
                Despesas Pagas por Categoria
              </div>
              {dreData.sortedExpenseCategories.length === 0 ? (
                <p className="text-xs text-slate-500">Sem despesas liquidadas ainda.</p>
              ) : (
                <div className="space-y-2.5">
                  {dreData.sortedExpenseCategories.map((item) => {
                    const pct =
                      summary.paidExpense > 0
                        ? Math.round((item.amount / summary.paidExpense) * 100)
                        : 0;
                    return (
                      <div key={item.category} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-700 truncate pr-2">{item.label}</span>
                          <span className="font-mono tabular-nums font-medium text-[#1F1216] shrink-0">
                            {formatKz(item.amount)} ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-[#F2E7EB] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#6B122B]"
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: NOVA MOVIMENTAÇÃO FINANCEIRA */}
      {txModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#1F1216]/55 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-[#EADEE2] rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl my-auto">
            <div className="px-5 sm:px-6 py-4 bg-[#4A0B1D] text-white flex items-center justify-between gap-3">
              <h3 className="font-display font-semibold text-base sm:text-lg text-white">
                {txForm.id ? 'Editar Lançamento Financeiro' : 'Novo Lançamento Financeiro'}
              </h3>
              <button
                type="button"
                onClick={() => setTxModalOpen(false)}
                className="p-1.5 text-rose-100/80 hover:text-white hover:bg-white/10 rounded-md cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTx} className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto app-scroll">
              {txError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg">
                  {txError}
                </div>
              )}

              {/* Type Selector */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#FAF7F8] border border-[#EADEE2] rounded-xl">
                <button
                  type="button"
                  onClick={() =>
                    setTxForm({
                      ...txForm,
                      type: 'DESPESA',
                      category: 'FORNECEDORES',
                    })
                  }
                  className={`py-2 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                    txForm.type === 'DESPESA'
                      ? 'bg-[#6B122B] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#6B122B]'
                  }`}
                >
                  <ArrowUpRight className="w-4 h-4" />
                  <span>Despesa / Pagamento</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setTxForm({
                      ...txForm,
                      type: 'RECEITA',
                      category: 'OUTRAS_RECEITAS',
                    })
                  }
                  className={`py-2 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                    txForm.type === 'RECEITA'
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-emerald-700'
                  }`}
                >
                  <ArrowDownLeft className="w-4 h-4" />
                  <span>Receita / Entrada</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Descrição *
                  </label>
                  <input
                    type="text"
                    required
                    value={txForm.description}
                    onChange={(e) => setTxForm({ ...txForm, description: e.target.value })}
                    placeholder={
                      txForm.type === 'DESPESA'
                        ? 'Ex.: Pagamento de renda, salários ou factura de fornecedor'
                        : 'Ex.: Aporte de capital ou receita de comissão'
                    }
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Categoria
                  </label>
                  <select
                    value={txForm.category}
                    onChange={(e) =>
                      setTxForm({ ...txForm, category: e.target.value as FinancialCategory })
                    }
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    {FINANCIAL_CATEGORIES.filter((c) => c.type === txForm.type).map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Montante (Kz) *
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={txForm.amount}
                    onChange={(e) => setTxForm({ ...txForm, amount: e.target.value })}
                    placeholder="0.00"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono tabular-nums text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                {txForm.type === 'DESPESA' && suppliers.length > 0 && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Associar Fornecedor Registado (opcional)
                    </label>
                    <select
                      value={txForm.supplierId}
                      onChange={(e) => {
                        const sup = suppliers.find((s) => s.id === e.target.value);
                        setTxForm({
                          ...txForm,
                          supplierId: e.target.value,
                          entityName: sup ? sup.name : txForm.entityName,
                        });
                      }}
                      className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                    >
                      <option value="">Sem fornecedor associado / Outro beneficiário</option>
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} (NIF {s.nif})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Entidade / Beneficiário
                  </label>
                  <input
                    type="text"
                    value={txForm.entityName}
                    onChange={(e) => setTxForm({ ...txForm, entityName: e.target.value })}
                    placeholder="Ex.: AGT, ENDE, Fornecedor..."
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Conta / Caixa *
                  </label>
                  <select
                    value={txForm.accountId}
                    onChange={(e) => setTxForm({ ...txForm, accountId: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Estado do Pagamento
                  </label>
                  <select
                    value={txForm.status}
                    onChange={(e) =>
                      setTxForm({
                        ...txForm,
                        status: e.target.value as FinancialTransactionStatus,
                      })
                    }
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    <option value="PAGO">Liquidado / Pago</option>
                    <option value="PENDENTE">Pendente (Agendado)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {txForm.status === 'PENDENTE' ? 'Data de Vencimento' : 'Data do Movimento'}
                  </label>
                  <input
                    type="date"
                    value={txForm.status === 'PENDENTE' ? txForm.dueDate : txForm.date}
                    onChange={(e) =>
                      txForm.status === 'PENDENTE'
                        ? setTxForm({ ...txForm, dueDate: e.target.value })
                        : setTxForm({ ...txForm, date: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Meio de Pagamento
                  </label>
                  <select
                    value={txForm.paymentMethod}
                    onChange={(e) =>
                      setTxForm({ ...txForm, paymentMethod: e.target.value as PaymentMethod })
                    }
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    <option value="TRANSFERENCIA">Transferência Bancária</option>
                    <option value="MULTICAIXA">Multicaixa Express</option>
                    <option value="TPA">TPA / Cartão</option>
                    <option value="NUMERARIO">Numerário (Kwanzas)</option>
                    <option value="CHEQUE">Cheque</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Filial
                  </label>
                  <select
                    value={txForm.branchId}
                    disabled={!isAdmin && Boolean(currentUser.branchId)}
                    onChange={(e) => setTxForm({ ...txForm, branchId: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] disabled:bg-[#FAF7F8] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    {isAdmin && <option value="">Sede / Geral da Empresa</option>}
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Referência / N.º Comprovativo
                  </label>
                  <input
                    type="text"
                    value={txForm.reference}
                    onChange={(e) => setTxForm({ ...txForm, reference: e.target.value })}
                    placeholder="Ex.: TRF-BAI-8821, RUPE-2026..."
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-[#F2E7EB]">
                <button
                  type="button"
                  onClick={() => setTxModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-[#4A0B1D] bg-white border border-[#EADEE2] hover:bg-[#FDF2F5] rounded-lg cursor-pointer transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#6B122B] hover:bg-[#881637] rounded-lg shadow-xs cursor-pointer transition-colors"
                >
                  {txForm.id ? 'Guardar Alterações' : 'Registar Lançamento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: NOVA / EDITAR CONTA FINANCEIRA */}
      {accModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#1F1216]/55 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-[#EADEE2] rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl my-auto">
            <div className="px-5 sm:px-6 py-4 bg-[#4A0B1D] text-white flex items-center justify-between gap-3">
              <h3 className="font-display font-semibold text-base sm:text-lg text-white">
                {accForm.id ? 'Editar Conta Financeira' : 'Nova Conta / Caixa / TPA'}
              </h3>
              <button
                type="button"
                onClick={() => setAccModalOpen(false)}
                className="p-1.5 text-rose-100/80 hover:text-white hover:bg-white/10 rounded-md cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAccount} className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto app-scroll">
              {accError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg">
                  {accError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nome da Conta *
                  </label>
                  <input
                    type="text"
                    required
                    value={accForm.name}
                    onChange={(e) => setAccForm({ ...accForm, name: e.target.value })}
                    placeholder="Ex.: BFA — Conta Operacional, Caixa Filial Benguela"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tipo
                  </label>
                  <select
                    value={accForm.type}
                    onChange={(e) =>
                      setAccForm({ ...accForm, type: e.target.value as FinancialAccountType })
                    }
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    <option value="BANCO">Conta Bancária</option>
                    <option value="CAIXA">Caixa Físico (Numerário)</option>
                    <option value="TPA_MULTICAIXA">TPA / Multicaixa</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Saldo Inicial (Kz)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={accForm.initialBalance}
                    onChange={(e) =>
                      setAccForm({ ...accForm, initialBalance: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono tabular-nums text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                {accForm.type !== 'CAIXA' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Instituição Bancária
                    </label>
                    <select
                      value={accForm.bankName}
                      onChange={(e) => setAccForm({ ...accForm, bankName: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                    >
                      {ANGOLA_BANKS.map((bank) => (
                        <option key={bank} value={bank}>
                          {bank}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {accForm.type === 'BANCO' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      IBAN
                    </label>
                    <input
                      type="text"
                      value={accForm.iban}
                      onChange={(e) => setAccForm({ ...accForm, iban: e.target.value })}
                      placeholder="AO06 0040 ..."
                      className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                    />
                  </div>
                )}

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Filial Associada
                  </label>
                  <select
                    value={accForm.branchId}
                    disabled={!isAdmin && Boolean(currentUser.branchId)}
                    onChange={(e) => setAccForm({ ...accForm, branchId: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] disabled:bg-[#FAF7F8] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    {isAdmin && <option value="">Todas as Filiais (Empresa Global)</option>}
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={accForm.active}
                      onChange={(e) => setAccForm({ ...accForm, active: e.target.checked })}
                      className="rounded border-[#DFCFD4] accent-[#6B122B] text-[#6B122B] focus:ring-[#6B122B]"
                    />
                    <span>Conta activa para movimentos</span>
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-[#F2E7EB]">
                <button
                  type="button"
                  onClick={() => setAccModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-[#4A0B1D] bg-white border border-[#EADEE2] hover:bg-[#FDF2F5] rounded-lg cursor-pointer transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#6B122B] hover:bg-[#881637] rounded-lg shadow-xs cursor-pointer transition-colors"
                >
                  {accForm.id ? 'Guardar Alterações' : 'Criar Conta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: LIQUIDAR CONTA PENDENTE */}
      {settleTarget && (
        <div className="fixed inset-0 z-50 bg-[#1F1216]/55 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-[#EADEE2] rounded-2xl max-w-md w-full overflow-hidden shadow-2xl my-auto">
            <div className="px-5 sm:px-6 py-4 bg-[#4A0B1D] text-white flex items-center justify-between gap-3">
              <h3 className="font-display font-semibold text-base text-white">
                Confirmar Liquidação
              </h3>
              <button
                type="button"
                onClick={() => setSettleTarget(null)}
                className="p-1.5 text-rose-100/80 hover:text-white hover:bg-white/10 rounded-md cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmSettle} className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto app-scroll">
              <div className="p-3.5 bg-[#FDF2F5] border border-[#E8C5D0] rounded-lg space-y-1">
                <div className="text-sm font-medium text-[#1F1216]">
                  {settleTarget.description}
                </div>
                <div className="text-xs text-slate-600 flex items-center justify-between gap-2">
                  <span className="truncate">{settleTarget.entityName || getCategoryLabel(settleTarget.category)}</span>
                  <span className="font-mono font-bold text-[#4A0B1D] shrink-0">
                    {formatKz(settleTarget.amount)}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Conta de Tesouraria
                </label>
                <select
                  value={settleAccountId}
                  onChange={(e) => setSettleAccountId(e.target.value)}
                  className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Meio
                  </label>
                  <select
                    value={settleMethod}
                    onChange={(e) => setSettleMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    <option value="TRANSFERENCIA">Transferência</option>
                    <option value="MULTICAIXA">Multicaixa Express</option>
                    <option value="TPA">TPA</option>
                    <option value="NUMERARIO">Numerário</option>
                    <option value="CHEQUE">Cheque</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Data de Liquidação
                  </label>
                  <input
                    type="date"
                    value={settleDate}
                    onChange={(e) => setSettleDate(e.target.value)}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Referência do Pagamento / RUPE
                </label>
                <input
                  type="text"
                  value={settleRef}
                  onChange={(e) => setSettleRef(e.target.value)}
                  placeholder="Ex.: TRF-2026-901"
                  className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[#F2E7EB]">
                <button
                  type="button"
                  onClick={() => setSettleTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-[#4A0B1D] bg-white border border-[#EADEE2] hover:bg-[#FDF2F5] rounded-lg cursor-pointer transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#6B122B] hover:bg-[#881637] rounded-lg shadow-xs cursor-pointer transition-colors"
                >
                  Confirmar Pagamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
