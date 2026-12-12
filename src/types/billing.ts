export type TaxRegime = 'GERAL' | 'SIMPLIFICADO' | 'EXCLUSAO';

export type InvoiceDocType = 'FT' | 'FR' | 'FP' | 'NC' | 'ND' | 'GR';

export type InvoiceStatus =
  | 'EMITIDA'
  | 'PAGA'
  | 'PARCIAL'
  | 'VENCIDA'
  | 'ANULADA'
  | 'RASCUNHO';

export type PaymentMethod =
  | 'MULTICAIXA'
  | 'TRANSFERENCIA'
  | 'TPA'
  | 'NUMERARIO'
  | 'CHEQUE';

export type UnitOfMeasure = 'UN' | 'HR' | 'DIA' | 'MES' | 'KG' | 'LT' | 'M2' | 'CX' | 'SERV';

export type ProductType = 'P' | 'S'; // P = Produto, S = Serviço (SAF-T AO)

export type UserRole =
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'GERENTE_FILIAL'
  | 'VENDEDOR'
  | 'FUNCIONARIO';

export interface SystemUser {
  id: string;
  companyId: string; // Empty or '*' only if multi-company global admin, otherwise primary company
  allowedCompanyIds?: string[]; // For ADMIN managing multiple companies
  branchId?: string; // Assigned branch for GERENTE_FILIAL, VENDEDOR, FUNCIONARIO
  code: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  phone: string;
  commissionPercent: number;
  active: boolean;
  createdAt: string;
}

export interface CompanyProfile {
  id: string;
  name: string;
  nif: string;
  taxRegime: TaxRegime;
  conservatoria: string;
  matricula: string;
  capitalSocial: string;
  province: string;
  municipality: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  bankName: string;
  iban: string;
  bankAccount: string;
  invoiceSeries: string;
  defaultPaymentDays: number;
  defaultNotes: string;
  logoDataUrl?: string;
  agtCertificateNumber?: string;
  exchangeRates?: {
    usdToAoa: number;
    eurToAoa: number;
  };
  nextNumbers: {
    FT: number;
    FR: number;
    FP: number;
    NC: number;
    ND: number;
    RC: number;
    GR?: number;
    CP?: number;
  };
}

export interface Branch {
  id: string;
  companyId: string;
  code: string;
  name: string;
  isHeadquarters: boolean;
  province: string;
  municipality: string;
  address: string;
  phone: string;
  email: string;
  seriesSuffix: string;
  managerName?: string;
  active: boolean;
  createdAt: string;
}

export interface Supplier {
  id: string;
  companyId: string;
  name: string;
  nif: string;
  category: string;
  contactPerson: string;
  phone: string;
  email: string;
  province: string;
  address: string;
  bankName: string;
  iban: string;
  notes?: string;
  createdAt: string;
}

export interface Client {
  id: string;
  companyId: string;
  name: string;
  nif: string;
  type: 'EMPRESA' | 'PARTICULAR';
  email: string;
  phone: string;
  address: string;
  province: string;
  city: string;
  notes?: string;
  createdAt: string;
}

export interface Product {
  id: string;
  companyId: string;
  branchId?: string; // undefined = Global (all branches), set = exclusive to that Branch
  code: string;
  name: string;
  description: string;
  type: ProductType;
  unit: UnitOfMeasure;
  unitPrice: number;
  costPrice: number;
  taxRate: number; // 14, 7, 5, 2, 0
  exemptionCode?: string; // Mandatory when taxRate === 0
  trackStock: boolean;
  stockQuantity: number;
  minStock: number;
  supplierId?: string;
  active: boolean;
}

export type StockMovementType = 'ENTRADA' | 'SAIDA' | 'VENDA' | 'DEVOLUCAO' | 'AJUSTE';

export interface StockMovement {
  id: string;
  companyId: string;
  productId: string;
  productCode: string;
  productName: string;
  branchId?: string;
  branchName?: string;
  supplierId?: string;
  supplierName?: string;
  type: StockMovementType;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  unitCost?: number;
  reference: string;
  notes: string;
  operatorName?: string;
  purchaseId?: string;
  purchaseFullNumber?: string;
  purchaseStatus?: PurchaseStatus;
  supplierDocNumber?: string;
  paymentMethod?: PaymentMethod;
  paymentStatus?: 'PAGO' | 'PENDENTE';
  purchaseCancelReason?: string;
  date: string;
  createdAt: string;
}

export type PurchaseStatus = 'RECEBIDA' | 'ANULADA';

export interface PurchaseLine {
  id: string;
  productId: string;
  productCode: string;
  productName: string;
  unit: UnitOfMeasure;
  quantity: number;
  unitCost: number;
  totalCost: number;
  previousStock: number;
  newStock: number;
}

export interface Purchase {
  id: string;
  companyId: string;
  branchId?: string;
  branchName?: string;
  operatorId?: string;
  operatorName?: string;
  supplierId?: string;
  supplierName: string;
  supplierNif?: string;
  supplierDocNumber?: string;
  series: string;
  number: number;
  fullNumber: string;
  issueDate: string;
  paymentMethod: PaymentMethod;
  paymentStatus: 'PAGO' | 'PENDENTE';
  financialTransactionId?: string;
  items: PurchaseLine[];
  totalAmount: number;
  status: PurchaseStatus;
  cancelReason?: string;
  notes: string;
  createdAt: string;
}

export interface InvoiceLine {
  id: string;
  productId?: string;
  code: string;
  description: string;
  type: ProductType;
  unit: UnitOfMeasure;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  taxRate: number;
  exemptionCode?: string;
  grossTotal: number;
  discountAmount: number;
  taxableBase: number;
  taxAmount: number;
  total: number;
}

export interface ClientSnapshot {
  name: string;
  nif: string;
  address: string;
  province: string;
  city: string;
  phone: string;
  email: string;
}

export interface Invoice {
  id: string;
  companyId: string;
  branchId?: string;
  branchName?: string;
  sellerId?: string;
  sellerName?: string;
  docType: InvoiceDocType;
  series: string;
  number: number;
  fullNumber: string;
  issueDate: string;
  dueDate: string;
  clientId: string;
  clientSnapshot: ClientSnapshot;
  lines: InvoiceLine[];
  currency: 'AOA';
  subtotalGross: number;
  totalDiscount: number;
  taxableBase: number;
  totalTax: number;
  withholdingTaxRate: number;
  withholdingTaxAmount: number;
  totalPayable: number;
  paidAmount: number;
  status: InvoiceStatus;
  paymentMethod: PaymentMethod;
  referenceDocNumber?: string;
  reason?: string;
  transportInfo?: {
    origin: string;
    destination: string;
    vehiclePlate: string;
    driverName: string;
  };
  notes: string;
  hashCode: string;
  createdAt: string;
}

export interface Receipt {
  id: string;
  companyId: string;
  branchId?: string;
  series: string;
  number: number;
  fullNumber: string;
  invoiceId: string;
  invoiceFullNumber: string;
  clientId: string;
  clientName: string;
  clientNif: string;
  issueDate: string;
  amount: number;
  paymentMethod: PaymentMethod;
  reference: string;
  notes: string;
  createdAt: string;
}

export type FinancialAccountType = 'BANCO' | 'CAIXA' | 'TPA_MULTICAIXA';

export interface FinancialAccount {
  id: string;
  companyId: string;
  branchId?: string;
  name: string;
  type: FinancialAccountType;
  bankName?: string;
  iban?: string;
  initialBalance: number;
  active: boolean;
  createdAt: string;
}

export type FinancialTransactionType = 'RECEITA' | 'DESPESA';

export type FinancialTransactionStatus = 'PAGO' | 'PENDENTE';

export type FinancialCategory =
  | 'VENDAS_RECEBIMENTOS'
  | 'OUTRAS_RECEITAS'
  | 'FORNECEDORES'
  | 'SALARIOS'
  | 'RENDA_ENERGIA'
  | 'IMPOSTOS_AGT'
  | 'LOGISTICA'
  | 'SERVICOS_TERCEIROS'
  | 'MARKETING'
  | 'OUTRAS_DESPESAS';

export interface FinancialTransaction {
  id: string;
  companyId: string;
  branchId?: string;
  branchName?: string;
  accountId: string;
  accountName: string;
  type: FinancialTransactionType;
  category: FinancialCategory;
  description: string;
  entityName?: string;
  supplierId?: string;
  invoiceId?: string;
  purchaseId?: string;
  amount: number;
  date: string;
  dueDate?: string;
  status: FinancialTransactionStatus;
  paymentMethod: PaymentMethod;
  reference: string;
  notes?: string;
  createdAt: string;
}

export type ContractType = 'INDETERMINADO' | 'TERMO_CERTO' | 'ESTAGIO' | 'PRESTACAO';

export interface Employee {
  id: string;
  companyId: string;
  branchId?: string;
  userId?: string;
  code: string;
  name: string;
  biNumber: string;
  nif: string;
  inssNumber: string;
  department: string;
  jobTitle: string;
  contractType: ContractType;
  admissionDate: string;
  phone: string;
  email: string;
  bankName?: string;
  iban?: string;
  baseSalary: number;
  foodAllowance: number;
  transportAllowance: number;
  otherAllowances: number;
  active: boolean;
  createdAt: string;
}

export type AttendanceType =
  | 'FALTA_INJUSTIFICADA'
  | 'FALTA_JUSTIFICADA'
  | 'ATRASO'
  | 'FERIAS'
  | 'LICENCA_MEDICA';

export interface AttendanceRecord {
  id: string;
  companyId: string;
  branchId?: string;
  employeeId: string;
  employeeName: string;
  date: string;
  type: AttendanceType;
  daysOrHours: number;
  deductFromSalary: boolean;
  reason: string;
  createdAt: string;
}

export type PayrollStatus = 'ABERTA' | 'PROCESSADA' | 'PAGA';

export interface PayrollEntry {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  jobTitle: string;
  department: string;
  nif: string;
  inssNumber: string;
  branchId?: string;
  branchName?: string;
  baseSalary: number;
  foodAllowance: number;
  transportAllowance: number;
  otherAllowances: number;
  bonusOrCommission: number;
  unjustifiedAbsenceDays: number;
  absenceDeduction: number;
  otherDeductions: number;
  grossSalary: number;
  inssTaxableBase: number;
  inssEmployee3: number;
  inssEmployer8: number;
  irtTaxableBase: number;
  irtAmount: number;
  netSalary: number;
  paid: boolean;
}

export interface PayrollRun {
  id: string;
  companyId: string;
  branchId?: string;
  period: string; // YYYY-MM
  periodLabel: string;
  issueDate: string;
  status: PayrollStatus;
  entries: PayrollEntry[];
  totalGross: number;
  totalAbsenceDeductions: number;
  totalInssEmployee: number;
  totalInssEmployer: number;
  totalIrt: number;
  totalNet: number;
  paidAccountId?: string;
  notes?: string;
  createdAt: string;
}

export interface BillingStoreState {
  activeCompanyId: string;
  activeBranchId?: string;
  companies: CompanyProfile[];
  users: SystemUser[];
  branches: Branch[];
  suppliers: Supplier[];
  clients: Client[];
  products: Product[];
  stockMovements: StockMovement[];
  purchases: Purchase[];
  invoices: Invoice[];
  receipts: Receipt[];
  financialAccounts: FinancialAccount[];
  financialTransactions: FinancialTransaction[];
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
  payrollRuns: PayrollRun[];
}

export type ActiveRoute =
  | 'super_admin_companies'
  | 'dashboard'
  | 'invoices'
  | 'purchases'
  | 'receipts'
  | 'finance'
  | 'clients'
  | 'products'
  | 'stock'
  | 'suppliers'
  | 'hr'
  | 'reports'
  | 'branches_sellers'
  | 'saft'
  | 'settings';
