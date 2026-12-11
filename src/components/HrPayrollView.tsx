import {
  AlertCircle,
  Banknote,
  Calculator,
  CalendarX2,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  ANGOLA_BANKS,
  ATTENDANCE_TYPE_INFO,
  CONTRACT_TYPE_LABELS,
  HR_DEPARTMENTS,
  PAYMENT_METHODS,
} from '../data/angolaConstants';
import type {
  AttendanceRecord,
  AttendanceType,
  Branch,
  CompanyProfile,
  ContractType,
  Employee,
  FinancialAccount,
  PaymentMethod,
  PayrollEntry,
  PayrollRun,
  SystemUser,
} from '../types/billing';
import {
  buildPayrollEntriesForPeriod,
  calculateEmployeePayroll,
  formatPayrollPeriodLabel,
  IRT_ALLOWANCE_EXEMPTION_LIMIT,
  IRT_BRACKETS_AO,
} from '../utils/angolaPayroll';
import { formatDateAO, formatKz, getTodayISO } from '../utils/formatters';
import { exportPayrollSheetPdf, exportPayslipPdf } from '../utils/pdfExport';

interface HrPayrollViewProps {
  currentUser: SystemUser;
  company: CompanyProfile;
  branches: Branch[];
  activeBranchId?: string;
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
  payrollRuns: PayrollRun[];
  financialAccounts: FinancialAccount[];
  onSaveEmployee: (
    data: Omit<Employee, 'id' | 'companyId' | 'createdAt'> & { id?: string }
  ) => Employee | null;
  onDeleteEmployee: (employeeId: string) => void;
  onRecordAttendance: (
    data: Omit<AttendanceRecord, 'id' | 'companyId' | 'employeeName' | 'branchId' | 'createdAt'>
  ) => AttendanceRecord | null;
  onDeleteAttendance: (recordId: string) => void;
  onSavePayrollRun: (params: {
    id?: string;
    period: string;
    issueDate: string;
    branchId?: string;
    entries: PayrollEntry[];
    notes?: string;
  }) => PayrollRun | null;
  onPayPayrollRun: (params: {
    payrollRunId: string;
    accountId: string;
    paymentMethod: PaymentMethod;
    paymentDate: string;
    launchTaxesAsPayables: boolean;
  }) => void;
  onDeletePayrollRun: (payrollRunId: string) => void;
}

type HrTab = 'employees' | 'attendance' | 'payroll' | 'taxes';

export function HrPayrollView({
  currentUser,
  company,
  branches,
  activeBranchId,
  employees,
  attendanceRecords,
  payrollRuns,
  financialAccounts,
  onSaveEmployee,
  onDeleteEmployee,
  onRecordAttendance,
  onDeleteAttendance,
  onSavePayrollRun,
  onPayPayrollRun,
  onDeletePayrollRun,
}: HrPayrollViewProps) {
  const isAdmin = currentUser.role === 'ADMIN';
  const defaultBranchId = isAdmin
    ? activeBranchId || branches[0]?.id || ''
    : currentUser.branchId || activeBranchId || '';

  const [tab, setTab] = useState<HrTab>('employees');
  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState<string>(isAdmin ? 'ALL' : defaultBranchId);

  // Employee Modal State
  const [empModalOpen, setEmpModalOpen] = useState(false);
  const [editingEmpId, setEditingEmpId] = useState<string | undefined>(undefined);
  const [empCode, setEmpCode] = useState('');
  const [empName, setEmpName] = useState('');
  const [empBi, setEmpBi] = useState('');
  const [empNif, setEmpNif] = useState('');
  const [empInss, setEmpInss] = useState('');
  const [empDept, setEmpDept] = useState<string>(HR_DEPARTMENTS[1]);
  const [empJob, setEmpJob] = useState('');
  const [empContract, setEmpContract] = useState<ContractType>('INDETERMINADO');
  const [empAdmission, setEmpAdmission] = useState(getTodayISO());
  const [empBranchId, setEmpBranchId] = useState(defaultBranchId);
  const [empPhone, setEmpPhone] = useState('');
  const [empEmail, setEmpEmail] = useState('');
  const [empBank, setEmpBank] = useState<string>(ANGOLA_BANKS[0]);
  const [empIban, setEmpIban] = useState('');
  const [empBaseSalary, setEmpBaseSalary] = useState('250000');
  const [empFoodAllowance, setEmpFoodAllowance] = useState('30000');
  const [empTransportAllowance, setEmpTransportAllowance] = useState('25000');
  const [empOtherAllowances, setEmpOtherAllowances] = useState('0');
  const [empActive, setEmpActive] = useState(true);
  const [empError, setEmpError] = useState('');

  // Attendance Modal State
  const [attModalOpen, setAttModalOpen] = useState(false);
  const [attEmpId, setAttEmpId] = useState('');
  const [attDate, setAttDate] = useState(getTodayISO());
  const [attType, setAttType] = useState<AttendanceType>('FALTA_INJUSTIFICADA');
  const [attAmount, setAttAmount] = useState('1');
  const [attDeduct, setAttDeduct] = useState(true);
  const [attReason, setAttReason] = useState('');
  const [attMonthFilter, setAttMonthFilter] = useState(getTodayISO().slice(0, 7));

  // Payroll Editor State
  const [payrollPeriod, setPayrollPeriod] = useState(getTodayISO().slice(0, 7));
  const [payrollBranchScope, setPayrollBranchScope] = useState<string>(
    isAdmin ? 'ALL' : defaultBranchId
  );
  const [payrollOverrides, setPayrollOverrides] = useState<
    Record<string, { bonusOrCommission?: number; otherDeductions?: number }>
  >({});
  const [payrollNotes, setPayrollNotes] = useState('');
  const [editingRunId, setEditingRunId] = useState<string | undefined>(undefined);
  const [expandedRunId, setExpandedRunId] = useState<string | null>(
    payrollRuns[0]?.id ?? null
  );
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Pay Payroll Run Modal
  const [payModalRun, setPayModalRun] = useState<PayrollRun | null>(null);
  const [payAccountId, setPayAccountId] = useState(financialAccounts[0]?.id || '');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('TRANSFERENCIA');
  const [payDate, setPayDate] = useState(getTodayISO());
  const [launchTaxes, setLaunchTaxes] = useState(true);

  const branchMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const b of branches) m.set(b.id, b.name);
    return m;
  }, [branches]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (branchFilter !== 'ALL' && e.branchId !== branchFilter) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.code.toLowerCase().includes(q) ||
        e.jobTitle.toLowerCase().includes(q) ||
        e.department.toLowerCase().includes(q) ||
        e.nif.toLowerCase().includes(q) ||
        e.inssNumber.toLowerCase().includes(q)
      );
    });
  }, [employees, search, branchFilter]);

  const filteredAttendance = useMemo(() => {
    return attendanceRecords.filter((rec) => {
      if (attMonthFilter && !rec.date.startsWith(attMonthFilter)) return false;
      if (branchFilter !== 'ALL' && rec.branchId !== branchFilter) return false;
      return true;
    });
  }, [attendanceRecords, attMonthFilter, branchFilter]);

  // Live preview inside employee modal
  const empSalaryPreview = useMemo(() => {
    const mockEmp: Employee = {
      id: 'preview',
      companyId: company.id,
      code: empCode || 'FUNC',
      name: empName || 'Colaborador',
      biNumber: empBi,
      nif: empNif,
      inssNumber: empInss,
      department: empDept,
      jobTitle: empJob,
      contractType: empContract,
      admissionDate: empAdmission,
      phone: empPhone,
      email: empEmail,
      baseSalary: Number(empBaseSalary) || 0,
      foodAllowance: Number(empFoodAllowance) || 0,
      transportAllowance: Number(empTransportAllowance) || 0,
      otherAllowances: Number(empOtherAllowances) || 0,
      active: true,
      createdAt: '',
    };
    return calculateEmployeePayroll({ employee: mockEmp });
  }, [
    company.id,
    empCode,
    empName,
    empBi,
    empNif,
    empInss,
    empDept,
    empJob,
    empContract,
    empAdmission,
    empPhone,
    empEmail,
    empBaseSalary,
    empFoodAllowance,
    empTransportAllowance,
    empOtherAllowances,
  ]);

  // Live payroll worksheet entries
  const scopedEmployeesForPayroll = useMemo(() => {
    return employees.filter((e) => {
      if (!e.active) return false;
      if (payrollBranchScope !== 'ALL' && e.branchId !== payrollBranchScope) return false;
      return true;
    });
  }, [employees, payrollBranchScope]);

  const workingEntries = useMemo(() => {
    return buildPayrollEntriesForPeriod({
      employees: scopedEmployeesForPayroll,
      branches,
      attendanceRecords,
      period: payrollPeriod,
      overrides: payrollOverrides,
    });
  }, [scopedEmployeesForPayroll, branches, attendanceRecords, payrollPeriod, payrollOverrides]);

  const workingTotals = useMemo(() => {
    return workingEntries.reduce(
      (acc, e) => ({
        gross: acc.gross + e.grossSalary,
        absences: acc.absences + e.absenceDeduction,
        inss3: acc.inss3 + e.inssEmployee3,
        inss8: acc.inss8 + e.inssEmployer8,
        irt: acc.irt + e.irtAmount,
        net: acc.net + e.netSalary,
      }),
      { gross: 0, absences: 0, inss3: 0, inss8: 0, irt: 0, net: 0 }
    );
  }, [workingEntries]);

  // Summary KPIs
  const hrKpis = useMemo(() => {
    const active = employees.filter((e) => e.active);
    const totalBase = active.reduce((s, e) => s + e.baseSalary, 0);
    const totalGrossEst = active.reduce(
      (s, e) => s + e.baseSalary + e.foodAllowance + e.transportAllowance + e.otherAllowances,
      0
    );
    const estEmployerInss = totalGrossEst * 0.08;
    const currentMonth = getTodayISO().slice(0, 7);
    const absencesMonth = attendanceRecords.filter(
      (r) => r.date.startsWith(currentMonth) && r.deductFromSalary
    ).length;

    return {
      activeCount: active.length,
      totalCount: employees.length,
      totalBase,
      estEmployerInss,
      absencesMonth,
    };
  }, [employees, attendanceRecords]);

  const showToast = (msg: string) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(null), 4000);
  };

  const openNewEmployeeModal = () => {
    setEditingEmpId(undefined);
    setEmpCode(`FUNC-${String(employees.length + 1).padStart(3, '0')}`);
    setEmpName('');
    setEmpBi('');
    setEmpNif('');
    setEmpInss('');
    setEmpDept(HR_DEPARTMENTS[1]);
    setEmpJob('');
    setEmpContract('INDETERMINADO');
    setEmpAdmission(getTodayISO());
    setEmpBranchId(defaultBranchId);
    setEmpPhone('');
    setEmpEmail('');
    setEmpBank(ANGOLA_BANKS[0]);
    setEmpIban('');
    setEmpBaseSalary('250000');
    setEmpFoodAllowance('30000');
    setEmpTransportAllowance('25000');
    setEmpOtherAllowances('0');
    setEmpActive(true);
    setEmpError('');
    setEmpModalOpen(true);
  };

  const openEditEmployeeModal = (emp: Employee) => {
    setEditingEmpId(emp.id);
    setEmpCode(emp.code);
    setEmpName(emp.name);
    setEmpBi(emp.biNumber);
    setEmpNif(emp.nif);
    setEmpInss(emp.inssNumber);
    setEmpDept(emp.department);
    setEmpJob(emp.jobTitle);
    setEmpContract(emp.contractType);
    setEmpAdmission(emp.admissionDate);
    setEmpBranchId(emp.branchId || defaultBranchId);
    setEmpPhone(emp.phone);
    setEmpEmail(emp.email);
    setEmpBank(emp.bankName || ANGOLA_BANKS[0]);
    setEmpIban(emp.iban || '');
    setEmpBaseSalary(String(emp.baseSalary));
    setEmpFoodAllowance(String(emp.foodAllowance));
    setEmpTransportAllowance(String(emp.transportAllowance));
    setEmpOtherAllowances(String(emp.otherAllowances));
    setEmpActive(emp.active);
    setEmpError('');
    setEmpModalOpen(true);
  };

  const handleSaveEmployeeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!empName.trim() || !empJob.trim()) {
      setEmpError('Informe o nome completo e o cargo do colaborador.');
      return;
    }
    const base = Number(empBaseSalary);
    if (!Number.isFinite(base) || base <= 0) {
      setEmpError('O salário base deve ser superior a 0 Kz.');
      return;
    }

    onSaveEmployee({
      id: editingEmpId,
      branchId: empBranchId || undefined,
      code: empCode.trim() || `FUNC-${employees.length + 1}`,
      name: empName.trim(),
      biNumber: empBi.trim(),
      nif: empNif.trim() || empBi.trim(),
      inssNumber: empInss.trim(),
      department: empDept,
      jobTitle: empJob.trim(),
      contractType: empContract,
      admissionDate: empAdmission,
      phone: empPhone.trim(),
      email: empEmail.trim(),
      bankName: empBank,
      iban: empIban.trim(),
      baseSalary: base,
      foodAllowance: Math.max(0, Number(empFoodAllowance) || 0),
      transportAllowance: Math.max(0, Number(empTransportAllowance) || 0),
      otherAllowances: Math.max(0, Number(empOtherAllowances) || 0),
      active: empActive,
    });
    setEmpModalOpen(false);
    showToast(editingEmpId ? 'Ficha do colaborador actualizada.' : 'Colaborador registado com sucesso.');
  };

  const openAttendanceModal = () => {
    const firstActive = employees.find((e) => e.active) || employees[0];
    setAttEmpId(firstActive?.id || '');
    setAttDate(getTodayISO());
    setAttType('FALTA_INJUSTIFICADA');
    setAttAmount('1');
    setAttDeduct(true);
    setAttReason('');
    setAttModalOpen(true);
  };

  const handleAttendanceTypeChange = (nextType: AttendanceType) => {
    setAttType(nextType);
    setAttDeduct(ATTENDANCE_TYPE_INFO[nextType].defaultDeduct);
  };

  const handleSaveAttendanceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!attEmpId) return;
    onRecordAttendance({
      employeeId: attEmpId,
      date: attDate,
      type: attType,
      daysOrHours: Math.max(0.5, Number(attAmount) || 1),
      deductFromSalary: attDeduct,
      reason: attReason.trim() || ATTENDANCE_TYPE_INFO[attType].label,
    });
    setAttModalOpen(false);
    showToast('Registo de assiduidade/falta gravado.');
  };

  const handleSavePayrollWorksheet = () => {
    if (workingEntries.length === 0) return;
    const saved = onSavePayrollRun({
      id: editingRunId,
      period: payrollPeriod,
      issueDate: getTodayISO(),
      branchId: payrollBranchScope === 'ALL' ? undefined : payrollBranchScope,
      entries: workingEntries,
      notes: payrollNotes.trim() || `Processamento salarial de ${formatPayrollPeriodLabel(payrollPeriod)}.`,
    });
    if (saved) {
      setEditingRunId(saved.id);
      setExpandedRunId(saved.id);
      showToast(`Folha salarial de ${saved.periodLabel} guardada com sucesso.`);
    }
  };

  const buildPreviewRun = (): PayrollRun => ({
    id: editingRunId || 'preview-run',
    companyId: company.id,
    branchId: payrollBranchScope === 'ALL' ? undefined : payrollBranchScope,
    period: payrollPeriod,
    periodLabel: formatPayrollPeriodLabel(payrollPeriod),
    issueDate: getTodayISO(),
    status: 'PROCESSADA',
    entries: workingEntries,
    totalGross: Number(workingTotals.gross.toFixed(2)),
    totalAbsenceDeductions: Number(workingTotals.absences.toFixed(2)),
    totalInssEmployee: Number(workingTotals.inss3.toFixed(2)),
    totalInssEmployer: Number(workingTotals.inss8.toFixed(2)),
    totalIrt: Number(workingTotals.irt.toFixed(2)),
    totalNet: Number(workingTotals.net.toFixed(2)),
    createdAt: new Date().toISOString(),
  });

  const handleLoadRunIntoEditor = (run: PayrollRun) => {
    setPayrollPeriod(run.period);
    setPayrollBranchScope(run.branchId || (isAdmin ? 'ALL' : defaultBranchId));
    const ov: Record<string, { bonusOrCommission?: number; otherDeductions?: number }> = {};
    for (const entry of run.entries) {
      ov[entry.employeeId] = {
        bonusOrCommission: entry.bonusOrCommission,
        otherDeductions: entry.otherDeductions,
      };
    }
    setPayrollOverrides(ov);
    setPayrollNotes(run.notes || '');
    setEditingRunId(run.status === 'PAGA' ? undefined : run.id);
    showToast(`Dados da folha ${run.periodLabel} carregados no processador.`);
  };

  const handleOpenPayModal = (run: PayrollRun) => {
    setPayModalRun(run);
    setPayAccountId(financialAccounts.find((a) => a.active)?.id || financialAccounts[0]?.id || '');
    setPayMethod('TRANSFERENCIA');
    setPayDate(getTodayISO());
    setLaunchTaxes(true);
  };

  const handleConfirmPayRun = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalRun || !payAccountId) return;
    onPayPayrollRun({
      payrollRunId: payModalRun.id,
      accountId: payAccountId,
      paymentMethod: payMethod,
      paymentDate: payDate,
      launchTaxesAsPayables: launchTaxes,
    });
    setPayModalRun(null);
    showToast('Pagamento salarial registado e lançado na Gestão Financeira.');
  };

  return (
    <div className="space-y-6">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#4A0B1D] text-white rounded-xl p-5 flex items-start justify-between gap-3 shadow-sm">
          <div>
            <div className="text-xs font-medium text-rose-100/80">Colaboradores Activos</div>
            <div className="font-mono text-2xl font-bold mt-1.5 tabular-nums">
              {hrKpis.activeCount}
              <span className="text-sm font-normal text-rose-200/70"> / {hrKpis.totalCount}</span>
            </div>
            <div className="text-[11px] text-rose-200 mt-1">Equipa inscrita no INSS</div>
          </div>
          <div className="p-2.5 rounded-lg bg-white/10 text-rose-200 shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[#EADEE2] rounded-xl p-5 flex items-start justify-between gap-3 shadow-xs">
          <div>
            <div className="text-xs font-medium text-slate-500">Massa Salarial Base</div>
            <div className="font-mono text-xl font-bold text-[#1F1216] mt-1.5 tabular-nums">
              {formatKz(hrKpis.totalBase)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Sem subsídios nem prémios</div>
          </div>
          <div className="p-2.5 rounded-lg bg-[#FDF2F5] text-[#6B122B] shrink-0">
            <Banknote className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[#EADEE2] rounded-xl p-5 flex items-start justify-between gap-3 shadow-xs">
          <div>
            <div className="text-xs font-medium text-slate-500">Encargo INSS Patronal (8%)</div>
            <div className="font-mono text-xl font-bold text-[#1F1216] mt-1.5 tabular-nums">
              {formatKz(hrKpis.estEmployerInss)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Estimativa mensal entidade</div>
          </div>
          <div className="p-2.5 rounded-lg bg-[#FDF2F5] text-[#6B122B] shrink-0">
            <Calculator className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[#EADEE2] rounded-xl p-5 flex items-start justify-between gap-3 shadow-xs">
          <div>
            <div className="text-xs font-medium text-slate-500">Faltas c/ Desconto (Mês)</div>
            <div className="font-mono text-2xl font-bold text-amber-700 mt-1.5 tabular-nums">
              {hrKpis.absencesMonth}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Ocorrências em {formatPayrollPeriodLabel(getTodayISO().slice(0, 7))}</div>
          </div>
          <div className="p-2.5 rounded-lg bg-amber-50 text-amber-700 shrink-0">
            <CalendarX2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {feedbackMsg && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-sm">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{feedbackMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Sub-navigation Tabs + Action Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#F3E6EA] border border-[#EADEE2] rounded-xl overflow-x-auto app-scroll">
          {(
            [
              { id: 'employees', label: 'Colaboradores', icon: Users },
              { id: 'attendance', label: 'Faltas & Assiduidade', icon: CalendarX2 },
              { id: 'payroll', label: 'Folha Salarial (INSS / IRT)', icon: FileSpreadsheet },
              { id: 'taxes', label: 'Escalões IRT & INSS', icon: Calculator },
            ] as { id: HrTab; label: string; icon: typeof Users }[]
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#6B122B] text-white shadow-xs'
                    : 'text-[#4A0B1D]/80 hover:text-[#4A0B1D] hover:bg-white/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === 'employees' && (
            <button
              type="button"
              onClick={openNewEmployeeModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#6B122B] hover:bg-[#881637] text-white text-xs font-medium rounded-lg cursor-pointer shadow-xs transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              <span>Novo Colaborador</span>
            </button>
          )}
          {tab === 'attendance' && (
            <button
              type="button"
              onClick={openAttendanceModal}
              disabled={employees.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#6B122B] hover:bg-[#881637] disabled:opacity-50 text-white text-xs font-medium rounded-lg cursor-pointer shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Registar Falta / Ocorrência</span>
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: EMPLOYEES */}
      {tab === 'employees' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Pesquisar colaborador por nome, código, cargo, NIF ou n.º INSS..."
                className="w-full pl-9 pr-3 py-2 bg-white border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
              />
            </div>

            {isAdmin && (
              <select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                aria-label="Filtrar por filial"
                className="px-3 py-2 bg-white border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B] cursor-pointer"
              >
                <option value="ALL">Todas as Filiais</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="bg-white border border-[#EADEE2] rounded-xl overflow-hidden shadow-xs">
            {filteredEmployees.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-medium text-[#1F1216]">
                  Nenhum colaborador encontrado.
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Registe os funcionários da empresa para controlar faltas e processar folhas salariais.
                </p>
                <button
                  type="button"
                  onClick={openNewEmployeeModal}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-[#6B122B] hover:bg-[#881637] text-white text-xs font-medium rounded-lg cursor-pointer transition-colors"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Adicionar Colaborador</span>
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto app-scroll">
                <table className="w-full text-left border-collapse min-w-[820px]">
                  <thead>
                    <tr className="border-b border-[#EADEE2] bg-[#FAF7F8] text-xs font-medium text-slate-600">
                      <th className="py-3 px-4">Colaborador / NIF / INSS</th>
                      <th className="py-3 px-4">Cargo / Departamento</th>
                      <th className="py-3 px-4">Filial / Contrato</th>
                      <th className="py-3 px-4 text-right">Salário Base</th>
                      <th className="py-3 px-4 text-right">Subsídios</th>
                      <th className="py-3 px-4 text-right">Líquido Est.</th>
                      <th className="py-3 px-4">Estado</th>
                      <th className="py-3 px-4 text-right">Acções</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2E7EB] text-sm">
                    {filteredEmployees.map((emp) => {
                      const calc = calculateEmployeePayroll({ employee: emp });
                      const totalSubs =
                        emp.foodAllowance + emp.transportAllowance + emp.otherAllowances;
                      return (
                        <tr key={emp.id} className="hover:bg-[#FDF2F5]/50 transition-colors">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[11px] font-semibold text-[#6B122B]">
                                {emp.code}
                              </span>
                              <span className="font-semibold text-[#1F1216]">{emp.name}</span>
                            </div>
                            <div className="text-xs text-slate-500 font-mono mt-0.5">
                              NIF: {emp.nif || '—'} · INSS: {emp.inssNumber || '—'}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-[#1F1216] font-medium">{emp.jobTitle}</div>
                            <div className="text-xs text-slate-500">{emp.department}</div>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600">
                            <div>{(emp.branchId && branchMap.get(emp.branchId)) || 'Sede'}</div>
                            <div className="text-slate-400">
                              {CONTRACT_TYPE_LABELS[emp.contractType].split('(')[0].trim()}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-[#1F1216] tabular-nums whitespace-nowrap">
                            {formatKz(emp.baseSalary)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                            {formatKz(totalSubs)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                            <div>{formatKz(calc.netSalary)}</div>
                            <div className="text-[10px] font-normal text-slate-400">
                              INSS {formatKz(calc.inssEmployee3)} · IRT {formatKz(calc.irtAmount)}
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`text-xs font-medium ${
                                emp.active ? 'text-emerald-700' : 'text-slate-400'
                              }`}
                            >
                              {emp.active ? '● Activo' : '○ Inactivo'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditEmployeeModal(emp)}
                                className="p-1.5 text-slate-600 hover:text-[#6B122B] hover:bg-[#FDF2F5] rounded-md cursor-pointer transition-colors"
                                title="Editar Colaborador"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteEmployee(emp.id)}
                                className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md cursor-pointer transition-colors"
                                title="Remover Colaborador"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ATTENDANCE & ABSENCES */}
      {tab === 'attendance' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#EADEE2] rounded-xl p-4 shadow-xs">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Filtrar por Mês
                </label>
                <input
                  type="month"
                  value={attMonthFilter}
                  onChange={(e) => setAttMonthFilter(e.target.value)}
                  className="px-3 py-1.5 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                />
              </div>
              {attMonthFilter && (
                <button
                  type="button"
                  onClick={() => setAttMonthFilter('')}
                  className="mt-4 text-xs text-[#6B122B] font-medium hover:underline cursor-pointer"
                >
                  Ver todos os meses
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500 max-w-md">
              As faltas injustificadas e atrasos marcados para desconto são automaticamente deduzidos no processamento da folha salarial do mês respectivo (base ÷ 30 dias).
            </p>
          </div>

          <div className="bg-white border border-[#EADEE2] rounded-xl overflow-hidden shadow-xs">
            {filteredAttendance.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-medium text-[#1F1216]">
                  Sem registos de faltas ou ocorrências neste filtro.
                </p>
                <button
                  type="button"
                  onClick={openAttendanceModal}
                  disabled={employees.length === 0}
                  className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 bg-[#6B122B] hover:bg-[#881637] text-white text-xs font-medium rounded-lg cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Registar Falta / Ocorrência</span>
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto app-scroll">
                <table className="w-full text-left border-collapse min-w-[720px]">
                  <thead>
                    <tr className="border-b border-[#EADEE2] bg-[#FAF7F8] text-xs font-medium text-slate-600">
                      <th className="py-3 px-4">Data</th>
                      <th className="py-3 px-4">Colaborador</th>
                      <th className="py-3 px-4">Tipo de Ocorrência</th>
                      <th className="py-3 px-4 text-right">Duração</th>
                      <th className="py-3 px-4">Impacto Salarial</th>
                      <th className="py-3 px-4">Observação / Justificativo</th>
                      <th className="py-3 px-4 text-right">Acções</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2E7EB] text-sm">
                    {filteredAttendance.map((rec) => {
                      const info = ATTENDANCE_TYPE_INFO[rec.type];
                      const emp = employees.find((e) => e.id === rec.employeeId);
                      const estDeduct =
                        rec.deductFromSalary && emp
                          ? rec.type === 'ATRASO'
                            ? (emp.baseSalary / 240) * rec.daysOrHours
                            : (emp.baseSalary / 30) * rec.daysOrHours
                          : 0;

                      return (
                        <tr key={rec.id} className="hover:bg-[#FDF2F5]/50 transition-colors">
                          <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                            {formatDateAO(rec.date)}
                          </td>
                          <td className="py-3 px-4 font-medium text-[#1F1216]">
                            {rec.employeeName}
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <span
                              className={`font-medium ${
                                rec.type === 'FALTA_INJUSTIFICADA'
                                  ? 'text-red-700'
                                  : rec.type === 'ATRASO'
                                  ? 'text-amber-700'
                                  : 'text-slate-700'
                              }`}
                            >
                              {info.label}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                            {rec.daysOrHours} {info.unit}
                          </td>
                          <td className="py-3 px-4 text-xs font-mono tabular-nums whitespace-nowrap">
                            {rec.deductFromSalary ? (
                              <span className="text-red-700 font-semibold">
                                -{formatKz(estDeduct)}
                              </span>
                            ) : (
                              <span className="text-emerald-700">Sem desconto</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 max-w-xs truncate">
                            {rec.reason}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => onDeleteAttendance(rec.id)}
                              className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md cursor-pointer transition-colors"
                              title="Eliminar Registo"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: PAYROLL WORKSHEET & RUNS */}
      {tab === 'payroll' && (
        <div className="space-y-6">
          {/* Worksheet Header & Controls */}
          <div className="bg-white border border-[#EADEE2] rounded-xl p-4 sm:p-5 space-y-4 shadow-xs">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Mês de Referência
                  </label>
                  <input
                    type="month"
                    value={payrollPeriod}
                    onChange={(e) => {
                      setPayrollPeriod(e.target.value);
                      setEditingRunId(undefined);
                    }}
                    className="px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                {isAdmin && (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Âmbito da Folha
                    </label>
                    <select
                      value={payrollBranchScope}
                      onChange={(e) => setPayrollBranchScope(e.target.value)}
                      className="px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B] cursor-pointer"
                    >
                      <option value="ALL">Toda a Empresa</option>
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="min-w-[200px] flex-1">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Observações da Folha
                  </label>
                  <input
                    type="text"
                    value={payrollNotes}
                    onChange={(e) => setPayrollNotes(e.target.value)}
                    placeholder="Ex.: Processamento regular de salários"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={workingEntries.length === 0}
                  onClick={() => exportPayrollSheetPdf(company, buildPreviewRun())}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FDF2F5] border border-[#E8C5D0] hover:bg-[#F9E4EA] disabled:opacity-50 text-[#6B122B] text-xs font-medium rounded-lg cursor-pointer transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Exportar Folha PDF</span>
                </button>
                <button
                  type="button"
                  disabled={workingEntries.length === 0}
                  onClick={handleSavePayrollWorksheet}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#6B122B] hover:bg-[#881637] disabled:opacity-50 text-white text-xs font-medium rounded-lg cursor-pointer shadow-xs transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{editingRunId ? 'Actualizar Folha' : 'Processar e Guardar Folha'}</span>
                </button>
              </div>
            </div>

            {/* Totals Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-3 border-t border-[#F2E7EB]">
              <div className="p-3 bg-[#FAF7F8] rounded-lg border border-[#EADEE2]">
                <div className="text-[11px] text-slate-500">Total Ilíquido</div>
                <div className="font-mono text-sm font-bold text-[#1F1216] mt-0.5 tabular-nums">
                  {formatKz(workingTotals.gross)}
                </div>
              </div>
              <div className="p-3 bg-[#FAF7F8] rounded-lg border border-[#EADEE2]">
                <div className="text-[11px] text-slate-500">Desc. Faltas</div>
                <div className="font-mono text-sm font-bold text-red-700 mt-0.5 tabular-nums">
                  {formatKz(workingTotals.absences)}
                </div>
              </div>
              <div className="p-3 bg-[#FAF7F8] rounded-lg border border-[#EADEE2]">
                <div className="text-[11px] text-slate-500">INSS Trab. (3%)</div>
                <div className="font-mono text-sm font-bold text-[#1F1216] mt-0.5 tabular-nums">
                  {formatKz(workingTotals.inss3)}
                </div>
              </div>
              <div className="p-3 bg-[#FAF7F8] rounded-lg border border-[#EADEE2]">
                <div className="text-[11px] text-slate-500">INSS Ent. (8%) / 11%</div>
                <div className="font-mono text-sm font-bold text-[#6B122B] mt-0.5 tabular-nums">
                  {formatKz(workingTotals.inss8)}
                </div>
                <div className="text-[10px] text-slate-400 font-mono">
                  Guia: {formatKz(workingTotals.inss3 + workingTotals.inss8)}
                </div>
              </div>
              <div className="p-3 bg-[#FAF7F8] rounded-lg border border-[#EADEE2]">
                <div className="text-[11px] text-slate-500">IRT Retido (AGT)</div>
                <div className="font-mono text-sm font-bold text-amber-700 mt-0.5 tabular-nums">
                  {formatKz(workingTotals.irt)}
                </div>
              </div>
              <div className="p-3 bg-[#FDF2F5] rounded-lg border border-[#E8C5D0]">
                <div className="text-[11px] text-[#6B122B] font-medium">Líquido a Pagar</div>
                <div className="font-mono text-sm font-bold text-[#4A0B1D] mt-0.5 tabular-nums">
                  {formatKz(workingTotals.net)}
                </div>
              </div>
            </div>

            {/* Interactive Worksheet Table */}
            <div className="overflow-x-auto border border-[#EADEE2] rounded-xl app-scroll">
              <table className="w-full text-left border-collapse text-xs min-w-[920px]">
                <thead>
                  <tr className="bg-[#FAF7F8] border-b border-[#EADEE2] text-slate-600 font-medium">
                    <th className="py-2.5 px-3">Colaborador</th>
                    <th className="py-2.5 px-3 text-right">Base (Kz)</th>
                    <th className="py-2.5 px-3 text-right">Subsídios</th>
                    <th className="py-2.5 px-3 text-right">Prémios/Com.</th>
                    <th className="py-2.5 px-3 text-right">Faltas</th>
                    <th className="py-2.5 px-3 text-right">Outros Desc.</th>
                    <th className="py-2.5 px-3 text-right">INSS 3%</th>
                    <th className="py-2.5 px-3 text-right">IRT</th>
                    <th className="py-2.5 px-3 text-right">Líquido (Kz)</th>
                    <th className="py-2.5 px-3 text-right">Recibo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2E7EB]">
                  {workingEntries.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-slate-500">
                        Sem colaboradores activos para este âmbito.
                      </td>
                    </tr>
                  ) : (
                    workingEntries.map((entry) => {
                      const subs =
                        entry.foodAllowance + entry.transportAllowance + entry.otherAllowances;
                      const ov = payrollOverrides[entry.employeeId] || {};
                      return (
                        <tr key={entry.employeeId} className="hover:bg-[#FDF2F5]/40">
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-[#1F1216]">{entry.employeeName}</div>
                            <div className="text-[11px] text-slate-500">
                              {entry.employeeCode} · {entry.jobTitle}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {formatKz(entry.baseSalary)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap text-slate-600">
                            {formatKz(subs)}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <input
                              type="number"
                              min="0"
                              step="500"
                              value={ov.bonusOrCommission ?? 0}
                              onChange={(e) =>
                                setPayrollOverrides((prev) => ({
                                  ...prev,
                                  [entry.employeeId]: {
                                    ...prev[entry.employeeId],
                                    bonusOrCommission: Math.max(0, Number(e.target.value) || 0),
                                  },
                                }))
                              }
                              aria-label={`Prémios de ${entry.employeeName}`}
                              className="w-24 px-2 py-1 text-right font-mono border border-[#DFCFD4] rounded bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                            />
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {entry.absenceDeduction > 0 ? (
                              <span className="text-red-700 font-medium">
                                -{formatKz(entry.absenceDeduction)} ({entry.unjustifiedAbsenceDays}d)
                              </span>
                            ) : (
                              <span className="text-slate-400">0,00</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <input
                              type="number"
                              min="0"
                              step="500"
                              value={ov.otherDeductions ?? 0}
                              onChange={(e) =>
                                setPayrollOverrides((prev) => ({
                                  ...prev,
                                  [entry.employeeId]: {
                                    ...prev[entry.employeeId],
                                    otherDeductions: Math.max(0, Number(e.target.value) || 0),
                                  },
                                }))
                              }
                              aria-label={`Outros descontos de ${entry.employeeName}`}
                              className="w-24 px-2 py-1 text-right font-mono border border-[#DFCFD4] rounded bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                            />
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap text-slate-700">
                            {formatKz(entry.inssEmployee3)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap text-amber-700">
                            {formatKz(entry.irtAmount)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                            {formatKz(entry.netSalary)}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => exportPayslipPdf(company, buildPreviewRun(), entry)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#6B122B] bg-[#FDF2F5] border border-[#E8C5D0] hover:bg-[#F9E4EA] rounded cursor-pointer whitespace-nowrap transition-colors"
                              title="Exportar Recibo de Vencimento PDF"
                            >
                              <FileText className="w-3 h-3" />
                              <span>PDF</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Saved Payroll Runs History */}
          <div className="bg-white border border-[#EADEE2] rounded-xl overflow-hidden shadow-xs">
            <div className="px-4 sm:px-5 py-4 border-b border-[#EADEE2] bg-[#FAF7F8] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display font-semibold text-base text-[#1F1216]">
                  Histórico de Folhas Salariais Processadas
                </h3>
                <p className="text-xs text-slate-500">
                  Exporte a folha geral ou recibos individuais em PDF e liquide salários na Tesouraria
                </p>
              </div>
              <span className="font-mono text-xs text-slate-500">
                {payrollRuns.length} {payrollRuns.length === 1 ? 'folha' : 'folhas'}
              </span>
            </div>

            {payrollRuns.length === 0 ? (
              <div className="px-6 py-10 text-center text-sm text-slate-500">
                Ainda não existem folhas processadas guardadas. Utilize o processador acima e clique em "Processar e Guardar Folha".
              </div>
            ) : (
              <div className="divide-y divide-[#F2E7EB]">
                {payrollRuns.map((run) => {
                  const isExpanded = expandedRunId === run.id;
                  return (
                    <div key={run.id} className="p-4 sm:p-5 space-y-3">
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="font-display font-bold text-sm text-[#1F1216]">
                              Folha Salarial — {run.periodLabel}
                            </span>
                            <span
                              className={`text-xs font-semibold ${
                                run.status === 'PAGA' ? 'text-emerald-700' : 'text-amber-700'
                              }`}
                            >
                              ● {run.status === 'PAGA' ? 'Paga & Lançada' : 'Processada (Por Pagar)'}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 font-mono break-words">
                            Emitida em {formatDateAO(run.issueDate)} · {run.entries.length} trabalhadores · INSS Total (11%):{' '}
                            {formatKz(run.totalInssEmployee + run.totalInssEmployer)} · IRT: {formatKz(run.totalIrt)}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <div className="text-left sm:text-right mr-2">
                            <div className="text-[11px] text-slate-500">Total Líquido</div>
                            <div className="font-mono text-base font-bold text-[#1F1216] tabular-nums">
                              {formatKz(run.totalNet)}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => exportPayrollSheetPdf(company, run)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FDF2F5] border border-[#E8C5D0] hover:bg-[#F9E4EA] text-[#6B122B] text-xs font-medium rounded-lg cursor-pointer transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Folha PDF</span>
                          </button>

                          {run.status !== 'PAGA' && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleLoadRunIntoEditor(run)}
                                className="px-3 py-1.5 bg-white border border-[#DFCFD4] hover:bg-[#FAF7F8] text-slate-700 text-xs font-medium rounded-lg cursor-pointer transition-colors"
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenPayModal(run)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#6B122B] hover:bg-[#881637] text-white text-xs font-medium rounded-lg cursor-pointer transition-colors"
                              >
                                <Banknote className="w-3.5 h-3.5" />
                                <span>Pagar Salários</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeletePayrollRun(run.id)}
                                className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md cursor-pointer transition-colors"
                                title="Eliminar Folha"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}

                          <button
                            type="button"
                            onClick={() => setExpandedRunId(isExpanded ? null : run.id)}
                            className="px-3 py-1.5 text-xs font-medium text-[#6B122B] hover:bg-[#FDF2F5] rounded-lg cursor-pointer transition-colors"
                          >
                            {isExpanded ? 'Ocultar Recibos' : 'Ver Recibos'}
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="pt-2 overflow-x-auto app-scroll">
                          <table className="w-full text-left border-collapse text-xs bg-[#FAF7F8] rounded-lg overflow-hidden min-w-[680px]">
                            <thead>
                              <tr className="border-b border-[#EADEE2] text-slate-600">
                                <th className="py-2 px-3">Colaborador</th>
                                <th className="py-2 px-3 text-right">Ilíquido</th>
                                <th className="py-2 px-3 text-right">Faltas</th>
                                <th className="py-2 px-3 text-right">INSS 3%</th>
                                <th className="py-2 px-3 text-right">IRT</th>
                                <th className="py-2 px-3 text-right">Líquido</th>
                                <th className="py-2 px-3 text-right">Recibo Individual</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F2E7EB]">
                              {run.entries.map((entry) => (
                                <tr key={entry.employeeId} className="hover:bg-white/70">
                                  <td className="py-2 px-3 font-medium text-[#1F1216]">
                                    {entry.employeeCode} — {entry.employeeName}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono tabular-nums">
                                    {formatKz(entry.grossSalary)}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono tabular-nums text-red-700">
                                    {entry.absenceDeduction > 0
                                      ? `-${formatKz(entry.absenceDeduction)}`
                                      : '—'}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono tabular-nums">
                                    {formatKz(entry.inssEmployee3)}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono tabular-nums text-amber-700">
                                    {formatKz(entry.irtAmount)}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700 tabular-nums">
                                    {formatKz(entry.netSalary)}
                                  </td>
                                  <td className="py-2 px-3 text-right">
                                    <button
                                      type="button"
                                      onClick={() => exportPayslipPdf(company, run, entry)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#E8C5D0] hover:bg-[#FDF2F5] text-[#6B122B] rounded text-[11px] font-medium cursor-pointer transition-colors"
                                    >
                                      <Download className="w-3 h-3" />
                                      <span>Recibo PDF</span>
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: ANGOLA IRT & INSS REFERENCE TABLE */}
      {tab === 'taxes' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white border border-[#EADEE2] rounded-xl overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-[#EADEE2] bg-[#FAF7F8]">
              <h3 className="font-display font-semibold text-base text-[#1F1216]">
                Tabela Progressiva Oficial do IRT — Grupo A (Angola)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Escalão isento até 100.000,00 Kz de matéria colectável (após dedução do INSS 3% e isenções de subsídios)
              </p>
            </div>
            <div className="overflow-x-auto app-scroll">
              <table className="w-full text-left border-collapse text-xs min-w-[540px]">
                <thead>
                  <tr className="bg-[#FAF7F8] border-b border-[#EADEE2] text-slate-600 font-medium">
                    <th className="py-2.5 px-4">Escalão de Rendimento Colectável</th>
                    <th className="py-2.5 px-4 text-right">Parcela Fixa</th>
                    <th className="py-2.5 px-4 text-right">Taxa</th>
                    <th className="py-2.5 px-4 text-right">Sobre o Excesso de</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2E7EB]">
                  {IRT_BRACKETS_AO.map((b) => (
                    <tr key={b.label} className="hover:bg-[#FDF2F5]/50">
                      <td className="py-2.5 px-4 font-medium text-[#1F1216]">{b.label}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {formatKz(b.fixedParcel)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold text-[#6B122B] tabular-nums">
                        {b.rate}%
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                        {formatKz(b.excessOver)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-[#4A0B1D] text-white rounded-xl p-5 space-y-3 shadow-sm">
              <div className="flex items-center gap-2 text-rose-200 text-xs font-semibold uppercase tracking-wider">
                <UserCheck className="w-4 h-4" />
                <span>Segurança Social (INSS)</span>
              </div>
              <div className="space-y-2 text-xs text-rose-100/90">
                <div className="flex justify-between py-1.5 border-b border-white/15">
                  <span>Contribuição do Trabalhador</span>
                  <span className="font-mono font-bold text-white">3%</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-white/15">
                  <span>Contribuição da Entidade Empregadora</span>
                  <span className="font-mono font-bold text-white">8%</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="font-semibold text-white">Total Guia INSS Mensal</span>
                  <span className="font-mono font-bold text-rose-200">11%</span>
                </div>
              </div>
              <p className="text-[11px] text-rose-100/75 leading-relaxed">
                O pagamento da guia de contribuições do INSS deve ser efectuado até ao dia 10 do mês seguinte ao pagamento dos salários.
              </p>
            </div>

            <div className="bg-white border border-[#EADEE2] rounded-xl p-5 space-y-2.5 text-xs text-slate-600 shadow-xs">
              <div className="font-display font-semibold text-sm text-[#1F1216]">
                Regras de Subsídios & Faltas (LGT Angola)
              </div>
              <p>
                • <strong>Subsídio de Alimentação e Transporte:</strong> Isentos de IRT até{' '}
                <span className="font-mono font-semibold text-[#1F1216]">
                  {formatKz(IRT_ALLOWANCE_EXEMPTION_LIMIT)}
                </span>{' '}
                cada por mês; apenas o valor excedente integra a base tributável do IRT.
              </p>
              <p>
                • <strong>Faltas Injustificadas:</strong> Descontadas proporcionalmente sobre o salário base diário (Vencimento Base ÷ 30 dias), reduzindo a base contributiva e tributável.
              </p>
              <p>
                • <strong>Entrega de IRT à AGT:</strong> Até ao último dia útil do mês seguinte via Portal do Contribuinte / RUPE.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* EMPLOYEE MODAL */}
      {empModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#1F1216]/55 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-[#EADEE2] rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl my-auto">
            <div className="px-5 sm:px-6 py-4 bg-[#4A0B1D] text-white flex items-center justify-between gap-3">
              <h3 className="font-display font-semibold text-base sm:text-lg">
                {editingEmpId ? 'Editar Colaborador' : 'Registar Novo Colaborador'}
              </h3>
              <button
                type="button"
                onClick={() => setEmpModalOpen(false)}
                className="p-1.5 text-rose-100/80 hover:text-white hover:bg-white/10 rounded-md cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEmployeeSubmit} className="p-5 sm:p-6 space-y-5 max-h-[82vh] overflow-y-auto app-scroll">
              {empError && (
                <div className="flex items-center gap-2 px-3 py-2 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{empError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Código Interno</label>
                  <input
                    type="text"
                    value={empCode}
                    onChange={(e) => setEmpCode(e.target.value)}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                    required
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nome Completo *</label>
                  <input
                    type="text"
                    value={empName}
                    onChange={(e) => setEmpName(e.target.value)}
                    placeholder="Ex.: António Manuel Cassule"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Bilhete de Identidade (BI)</label>
                  <input
                    type="text"
                    value={empBi}
                    onChange={(e) => setEmpBi(e.target.value)}
                    placeholder="004182930LA042"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">NIF do Trabalhador</label>
                  <input
                    type="text"
                    value={empNif}
                    onChange={(e) => setEmpNif(e.target.value)}
                    placeholder="Igual ao BI ou NIF AGT"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">N.º Segurança Social (INSS)</label>
                  <input
                    type="text"
                    value={empInss}
                    onChange={(e) => setEmpInss(e.target.value)}
                    placeholder="INSS-AO-..."
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Departamento</label>
                  <select
                    value={empDept}
                    onChange={(e) => setEmpDept(e.target.value)}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    {HR_DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Cargo / Função *</label>
                  <input
                    type="text"
                    value={empJob}
                    onChange={(e) => setEmpJob(e.target.value)}
                    placeholder="Ex.: Contabilista / Vendedor"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tipo de Contrato</label>
                  <select
                    value={empContract}
                    onChange={(e) => setEmpContract(e.target.value as ContractType)}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    {Object.entries(CONTRACT_TYPE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Filial</label>
                  <select
                    value={empBranchId}
                    onChange={(e) => setEmpBranchId(e.target.value)}
                    disabled={!isAdmin}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] disabled:bg-[#FAF7F8] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Data de Admissão</label>
                  <input
                    type="date"
                    value={empAdmission}
                    onChange={(e) => setEmpAdmission(e.target.value)}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Telefone</label>
                  <input
                    type="text"
                    value={empPhone}
                    onChange={(e) => setEmpPhone(e.target.value)}
                    placeholder="+244 923 ..."
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={empEmail}
                    onChange={(e) => setEmpEmail(e.target.value)}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Banco</label>
                  <select
                    value={empBank}
                    onChange={(e) => setEmpBank(e.target.value)}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    {ANGOLA_BANKS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">IBAN para Pagamento</label>
                  <input
                    type="text"
                    value={empIban}
                    onChange={(e) => setEmpIban(e.target.value)}
                    placeholder="AO06 ..."
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
              </div>

              {/* Salary & Subsidies */}
              <div className="p-4 bg-[#FAF7F8] border border-[#EADEE2] rounded-xl space-y-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#6B122B]">
                  Remuneração e Subsídios Mensais (AOA / Kz)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Salário Base *</label>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      value={empBaseSalary}
                      onChange={(e) => setEmpBaseSalary(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Sub. Alimentação
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      value={empFoodAllowance}
                      onChange={(e) => setEmpFoodAllowance(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Sub. Transporte
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      value={empTransportAllowance}
                      onChange={(e) => setEmpTransportAllowance(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Outros Subsídios
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      value={empOtherAllowances}
                      onChange={(e) => setEmpOtherAllowances(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                    />
                  </div>
                </div>

                {/* Live INSS + IRT simulation */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#EADEE2] text-xs">
                  <div>
                    <span className="text-slate-500">Salário Bruto</span>
                    <div className="font-mono font-semibold text-[#1F1216]">
                      {formatKz(empSalaryPreview.grossSalary)}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500">INSS Trab. (3%) / Ent. (8%)</span>
                    <div className="font-mono font-semibold text-[#1F1216]">
                      {formatKz(empSalaryPreview.inssEmployee3)} / {formatKz(empSalaryPreview.inssEmployer8)}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500">IRT Estimado</span>
                    <div className="font-mono font-semibold text-amber-700">
                      {formatKz(empSalaryPreview.irtAmount)}
                    </div>
                  </div>
                  <div>
                    <span className="text-emerald-700 font-medium">Líquido Estimado</span>
                    <div className="font-mono font-bold text-emerald-700">
                      {formatKz(empSalaryPreview.netSalary)}
                    </div>
                  </div>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={empActive}
                  onChange={(e) => setEmpActive(e.target.checked)}
                  className="rounded border-[#DFCFD4] accent-[#6B122B] text-[#6B122B] focus:ring-[#6B122B]"
                />
                <span>Colaborador activo no processamento salarial</span>
              </label>

              <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-[#EADEE2]">
                <button
                  type="button"
                  onClick={() => setEmpModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-[#FAF7F8] rounded-lg cursor-pointer transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#6B122B] hover:bg-[#881637] text-white text-sm font-medium rounded-lg cursor-pointer transition-colors"
                >
                  Guardar Colaborador
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ATTENDANCE MODAL */}
      {attModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#1F1216]/55 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-[#EADEE2] rounded-2xl max-w-md w-full overflow-hidden shadow-2xl my-auto">
            <div className="px-5 sm:px-6 py-4 bg-[#4A0B1D] text-white flex items-center justify-between gap-3">
              <h3 className="font-display font-semibold text-base">
                Registar Falta / Assiduidade
              </h3>
              <button
                type="button"
                onClick={() => setAttModalOpen(false)}
                className="p-1.5 text-rose-100/80 hover:text-white hover:bg-white/10 rounded-md cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAttendanceSubmit} className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto app-scroll">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Colaborador</label>
                <select
                  value={attEmpId}
                  onChange={(e) => setAttEmpId(e.target.value)}
                  className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  required
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.code} — {emp.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Data</label>
                  <input
                    type="date"
                    value={attDate}
                    onChange={(e) => setAttDate(e.target.value)}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Qtd. ({ATTENDANCE_TYPE_INFO[attType].unit})
                  </label>
                  <input
                    type="number"
                    min="0.5"
                    step="0.5"
                    value={attAmount}
                    onChange={(e) => setAttAmount(e.target.value)}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tipo de Registo</label>
                <select
                  value={attType}
                  onChange={(e) => handleAttendanceTypeChange(e.target.value as AttendanceType)}
                  className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                >
                  {Object.entries(ATTENDANCE_TYPE_INFO).map(([k, info]) => (
                    <option key={k} value={k}>
                      {info.label}
                    </option>
                  ))}
                </select>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={attDeduct}
                  onChange={(e) => setAttDeduct(e.target.checked)}
                  className="rounded border-[#DFCFD4] accent-[#6B122B] text-[#6B122B] focus:ring-[#6B122B]"
                />
                <span>Descontar proporcionalmente no vencimento do mês</span>
              </label>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Motivo / Justificação</label>
                <input
                  type="text"
                  value={attReason}
                  onChange={(e) => setAttReason(e.target.value)}
                  placeholder="Ex.: Atestado médico / Ausência sem aviso prévio"
                  className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                />
              </div>

              <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-[#EADEE2]">
                <button
                  type="button"
                  onClick={() => setAttModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-[#FAF7F8] rounded-lg cursor-pointer transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#6B122B] hover:bg-[#881637] text-white text-sm font-medium rounded-lg cursor-pointer transition-colors"
                >
                  Registar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PAY PAYROLL MODAL */}
      {payModalRun && (
        <div className="fixed inset-0 z-50 bg-[#1F1216]/55 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-[#EADEE2] rounded-2xl max-w-md w-full overflow-hidden shadow-2xl my-auto">
            <div className="px-5 sm:px-6 py-4 bg-[#4A0B1D] text-white flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-semibold text-base">
                  Pagar Folha — {payModalRun.periodLabel}
                </h3>
                <p className="text-xs text-rose-100/80">
                  Lançamento automático na Tesouraria & Contas a Pagar
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayModalRun(null)}
                className="p-1.5 text-rose-100/80 hover:text-white hover:bg-white/10 rounded-md cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmPayRun} className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto app-scroll">
              <div className="p-3.5 bg-[#FDF2F5] border border-[#E8C5D0] rounded-lg space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#6B122B] font-medium">Salários Líquidos a Pagar:</span>
                  <span className="font-mono font-bold text-[#4A0B1D]">
                    {formatKz(payModalRun.totalNet)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Guia INSS (3% + 8% = 11%):</span>
                  <span className="font-mono">
                    {formatKz(payModalRun.totalInssEmployee + payModalRun.totalInssEmployer)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Retenção IRT (AGT):</span>
                  <span className="font-mono">{formatKz(payModalRun.totalIrt)}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Conta Bancária / Caixa de Origem
                </label>
                <select
                  value={payAccountId}
                  onChange={(e) => setPayAccountId(e.target.value)}
                  className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  required
                >
                  {financialAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Meio de Pagamento</label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm.value} value={pm.value}>
                        {pm.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Data do Pagamento</label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                    required
                  />
                </div>
              </div>

              <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={launchTaxes}
                  onChange={(e) => setLaunchTaxes(e.target.checked)}
                  className="mt-0.5 rounded border-[#DFCFD4] accent-[#6B122B] text-[#6B122B] focus:ring-[#6B122B]"
                />
                <span>
                  Lançar também as guias de <strong>INSS (11%)</strong> e <strong>IRT (AGT)</strong> como Contas a Pagar (Pendentes) no módulo Financeiro.
                </span>
              </label>

              <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-[#EADEE2]">
                <button
                  type="button"
                  onClick={() => setPayModalRun(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-[#FAF7F8] rounded-lg cursor-pointer transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#6B122B] hover:bg-[#881637] text-white text-sm font-medium rounded-lg cursor-pointer transition-colors"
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
