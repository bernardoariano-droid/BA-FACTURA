import type { AttendanceRecord, Branch, Employee, PayrollEntry } from '../types/billing';

export interface IrtBracket {
  min: number;
  max: number | null;
  fixedParcel: number;
  rate: number; // percentage e.g. 13 = 13%
  excessOver: number;
  label: string;
}

/**
 * Tabela Progressiva Oficial do IRT — Grupo A (Angola, Código do IRT — Escalão Isento 100.000 Kz)
 */
export const IRT_BRACKETS_AO: IrtBracket[] = [
  { min: 0, max: 100000, fixedParcel: 0, rate: 0, excessOver: 0, label: 'Até 100.000 Kz (Isento)' },
  { min: 100001, max: 150000, fixedParcel: 0, rate: 13, excessOver: 100000, label: '100.001 a 150.000 Kz (13%)' },
  { min: 150001, max: 200000, fixedParcel: 6500, rate: 16, excessOver: 150000, label: '150.001 a 200.000 Kz (16%)' },
  { min: 200001, max: 300000, fixedParcel: 14500, rate: 18, excessOver: 200000, label: '200.001 a 300.000 Kz (18%)' },
  { min: 300001, max: 500000, fixedParcel: 32500, rate: 19, excessOver: 300000, label: '300.001 a 500.000 Kz (19%)' },
  { min: 500001, max: 1000000, fixedParcel: 70500, rate: 20, excessOver: 500000, label: '500.001 a 1.000.000 Kz (20%)' },
  { min: 1000001, max: 1500000, fixedParcel: 170500, rate: 21, excessOver: 1000000, label: '1.000.001 a 1.500.000 Kz (21%)' },
  { min: 1500001, max: 2000000, fixedParcel: 275500, rate: 22, excessOver: 1500000, label: '1.500.001 a 2.000.000 Kz (22%)' },
  { min: 2000001, max: 2500000, fixedParcel: 385500, rate: 23, excessOver: 2000000, label: '2.000.001 a 2.500.000 Kz (23%)' },
  { min: 2500001, max: 5000000, fixedParcel: 500500, rate: 24, excessOver: 2500000, label: '2.500.001 a 5.000.000 Kz (24%)' },
  { min: 5000001, max: null, fixedParcel: 1100500, rate: 25, excessOver: 5000000, label: 'Acima de 5.000.000 Kz (25%)' },
];

export const IRT_ALLOWANCE_EXEMPTION_LIMIT = 30000; // Kz/mês isento por subsídio (Alimentação / Transporte)

export function calculateAngolanIrt(taxableBase: number): number {
  if (!Number.isFinite(taxableBase) || taxableBase <= 100000) return 0;

  const bracket =
    IRT_BRACKETS_AO.find(
      (b) => taxableBase >= b.min && (b.max === null || taxableBase <= b.max)
    ) ?? IRT_BRACKETS_AO[IRT_BRACKETS_AO.length - 1];

  const excess = Math.max(0, taxableBase - bracket.excessOver);
  const irt = bracket.fixedParcel + (excess * bracket.rate) / 100;
  return Number(Math.max(0, irt).toFixed(2));
}

export function calculateEmployeePayroll(params: {
  employee: Employee;
  branchName?: string;
  unjustifiedAbsenceDays?: number;
  bonusOrCommission?: number;
  otherDeductions?: number;
  paid?: boolean;
}): PayrollEntry {
  const {
    employee,
    branchName,
    unjustifiedAbsenceDays = 0,
    bonusOrCommission = 0,
    otherDeductions = 0,
    paid = false,
  } = params;

  const baseSalary = Math.max(0, employee.baseSalary || 0);
  const foodAllowance = Math.max(0, employee.foodAllowance || 0);
  const transportAllowance = Math.max(0, employee.transportAllowance || 0);
  const otherAllowances = Math.max(0, employee.otherAllowances || 0);
  const bonus = Math.max(0, bonusOrCommission || 0);
  const absenceDays = Math.max(0, unjustifiedAbsenceDays || 0);

  // Lei Geral do Trabalho Angola: desconto proporcional de faltas injustificadas sobre vencimento base (base / 30 dias)
  const dailyRate = baseSalary / 30;
  const absenceDeduction = Number(Math.min(baseSalary, dailyRate * absenceDays).toFixed(2));

  const adjustedBase = Math.max(0, baseSalary - absenceDeduction);
  const grossSalary = Number(
    (baseSalary + foodAllowance + transportAllowance + otherAllowances + bonus).toFixed(2)
  );

  // Base de incidência INSS (Decreto Presidencial 227/18: remuneração base ajustada + subsídios/prémios)
  const inssTaxableBase = Number(
    (adjustedBase + foodAllowance + transportAllowance + otherAllowances + bonus).toFixed(2)
  );
  const inssEmployee3 = Number((inssTaxableBase * 0.03).toFixed(2));
  const inssEmployer8 = Number((inssTaxableBase * 0.08).toFixed(2));

  // Matéria colectável IRT:
  // Alimentação e Transporte são isentos até 30.000 Kz cada; excedente é tributável. Deduz INSS 3% do trabalhador.
  const taxableFood = Math.max(0, foodAllowance - IRT_ALLOWANCE_EXEMPTION_LIMIT);
  const taxableTransport = Math.max(0, transportAllowance - IRT_ALLOWANCE_EXEMPTION_LIMIT);
  const grossForIrt =
    adjustedBase + taxableFood + taxableTransport + otherAllowances + bonus;
  const irtTaxableBase = Number(Math.max(0, grossForIrt - inssEmployee3).toFixed(2));
  const irtAmount = calculateAngolanIrt(irtTaxableBase);

  const extraDed = Math.max(0, otherDeductions || 0);
  const totalEarnedAfterAbsence = Number(
    (adjustedBase + foodAllowance + transportAllowance + otherAllowances + bonus).toFixed(2)
  );
  const netSalary = Number(
    Math.max(0, totalEarnedAfterAbsence - inssEmployee3 - irtAmount - extraDed).toFixed(2)
  );

  return {
    employeeId: employee.id,
    employeeCode: employee.code,
    employeeName: employee.name,
    jobTitle: employee.jobTitle,
    department: employee.department,
    nif: employee.nif,
    inssNumber: employee.inssNumber,
    branchId: employee.branchId,
    branchName,
    baseSalary,
    foodAllowance,
    transportAllowance,
    otherAllowances,
    bonusOrCommission: bonus,
    unjustifiedAbsenceDays: absenceDays,
    absenceDeduction,
    otherDeductions: extraDed,
    grossSalary,
    inssTaxableBase,
    inssEmployee3,
    inssEmployer8,
    irtTaxableBase,
    irtAmount,
    netSalary,
    paid,
  };
}

const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export function formatPayrollPeriodLabel(period: string): string {
  const [y, m] = period.split('-');
  const idx = Number(m) - 1;
  if (idx >= 0 && idx < 12 && y) {
    return `${MONTH_NAMES_PT[idx]} ${y}`;
  }
  return period;
}

export function buildPayrollEntriesForPeriod(params: {
  employees: Employee[];
  branches: Branch[];
  attendanceRecords: AttendanceRecord[];
  period: string; // YYYY-MM
  overrides?: Record<string, { bonusOrCommission?: number; otherDeductions?: number }>;
}): PayrollEntry[] {
  const { employees, branches, attendanceRecords, period, overrides = {} } = params;
  const activeEmployees = employees.filter((e) => e.active);

  return activeEmployees.map((emp) => {
    const branchName = branches.find((b) => b.id === emp.branchId)?.name || 'Sede / Geral';
    const absenceDays = attendanceRecords
      .filter(
        (r) =>
          r.employeeId === emp.id &&
          r.date.startsWith(period) &&
          r.deductFromSalary &&
          (r.type === 'FALTA_INJUSTIFICADA' || r.type === 'ATRASO')
      )
      .reduce((sum, r) => sum + (r.type === 'ATRASO' ? r.daysOrHours / 8 : r.daysOrHours), 0);

    const ov = overrides[emp.id] || {};
    return calculateEmployeePayroll({
      employee: emp,
      branchName,
      unjustifiedAbsenceDays: Number(absenceDays.toFixed(2)),
      bonusOrCommission: ov.bonusOrCommission ?? 0,
      otherDeductions: ov.otherDeductions ?? 0,
    });
  });
}
