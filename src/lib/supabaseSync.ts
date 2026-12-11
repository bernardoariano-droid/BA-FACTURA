import type { RealtimeChannel, RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import type {
  AttendanceRecord,
  BillingStoreState,
  Branch,
  Client,
  CompanyProfile,
  Employee,
  FinancialAccount,
  FinancialTransaction,
  Invoice,
  PayrollRun,
  Product,
  Receipt,
  StockMovement,
  Supplier,
  SystemUser,
  UserRole,
} from '../types/billing';
import { supabase, translateSupabaseError } from './supabaseClient';

export type SyncTableKey =
  | 'companies'
  | 'branches'
  | 'team_members'
  | 'suppliers'
  | 'clients'
  | 'products'
  | 'stock_movements'
  | 'invoices'
  | 'receipts'
  | 'financial_accounts'
  | 'financial_transactions'
  | 'employees'
  | 'attendance_records'
  | 'payroll_runs';

export type StateCollectionKey =
  | 'companies'
  | 'branches'
  | 'users'
  | 'suppliers'
  | 'clients'
  | 'products'
  | 'stockMovements'
  | 'invoices'
  | 'receipts'
  | 'financialAccounts'
  | 'financialTransactions'
  | 'employees'
  | 'attendanceRecords'
  | 'payrollRuns';

export interface SupabaseProfileRow {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  phone: string;
  active_company_id: string | null;
  active_branch_id: string | null;
}

export interface SupabaseFetchResult {
  status: 'ok' | 'empty' | 'schema_missing' | 'error';
  state?: Partial<BillingStoreState>;
  profile?: SupabaseProfileRow | null;
  error?: string;
}

const TABLE_TO_STATE_KEY: Record<SyncTableKey, StateCollectionKey> = {
  companies: 'companies',
  branches: 'branches',
  team_members: 'users',
  suppliers: 'suppliers',
  clients: 'clients',
  products: 'products',
  stock_movements: 'stockMovements',
  invoices: 'invoices',
  receipts: 'receipts',
  financial_accounts: 'financialAccounts',
  financial_transactions: 'financialTransactions',
  employees: 'employees',
  attendance_records: 'attendanceRecords',
  payroll_runs: 'payrollRuns',
};

const ALL_BUSINESS_TABLES: SyncTableKey[] = Object.keys(TABLE_TO_STATE_KEY) as SyncTableKey[];

// Super Admin strictly manages companies, headquarters branches, and company ADMIN accounts (no products, employees, or operational data)
const SUPER_ADMIN_TABLES: SyncTableKey[] = ['companies', 'branches', 'team_members'];

function isMissingSchemaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as { code?: unknown }).code || '') : '';
  const message = 'message' in err ? String((err as { message?: unknown }).message || '') : '';
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    message.toLowerCase().includes('could not find the table') ||
    message.toLowerCase().includes('does not exist')
  );
}

function safeNumber(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function safeNonNegative(val: unknown): number {
  return Math.max(0, safeNumber(val, 0));
}

function toDbRow(table: SyncTableKey, ownerId: string, item: unknown): Record<string, unknown> {
  switch (table) {
    case 'companies': {
      const c = item as CompanyProfile;
      return {
        owner_id: ownerId,
        id: c.id,
        name: c.name?.trim() || 'Empresa',
        nif: c.nif?.trim() || '999999999',
        tax_regime: c.taxRegime || 'GERAL',
        province: c.province || 'Luanda',
        payload: c,
      };
    }
    case 'branches': {
      const b = item as Branch;
      return {
        owner_id: ownerId,
        id: b.id,
        company_id: b.companyId,
        code: b.code || 'SEDE',
        name: b.name?.trim() || 'Filial',
        is_headquarters: Boolean(b.isHeadquarters),
        province: b.province || 'Luanda',
        active: b.active !== false,
        payload: b,
      };
    }
    case 'team_members': {
      const u = item as SystemUser;
      // Strip password hashes from synced payload to minimize exposure
      const sanitized: SystemUser = { ...u, passwordHash: '' };
      return {
        owner_id: ownerId,
        id: u.id,
        company_id: u.companyId,
        branch_id: u.branchId ?? null,
        code: u.code || '',
        name: u.name?.trim() || 'Utilizador',
        email: u.email?.trim().toLowerCase() || '',
        role: u.role || 'VENDEDOR',
        active: u.active !== false,
        payload: sanitized,
      };
    }
    case 'suppliers': {
      const s = item as Supplier;
      return {
        owner_id: ownerId,
        id: s.id,
        company_id: s.companyId,
        name: s.name?.trim() || 'Fornecedor',
        nif: s.nif || '',
        category: s.category || '',
        province: s.province || 'Luanda',
        payload: s,
      };
    }
    case 'clients': {
      const c = item as Client;
      return {
        owner_id: ownerId,
        id: c.id,
        company_id: c.companyId,
        name: c.name?.trim() || 'Cliente',
        nif: c.nif || '999999999',
        client_type: c.type || 'EMPRESA',
        province: c.province || 'Luanda',
        payload: c,
      };
    }
    case 'products': {
      const p = item as Product;
      return {
        owner_id: ownerId,
        id: p.id,
        company_id: p.companyId,
        branch_id: p.branchId ?? null,
        code: p.code || '',
        name: p.name?.trim() || 'Artigo',
        product_type: p.type === 'S' ? 'S' : 'P',
        unit_price: safeNonNegative(p.unitPrice),
        cost_price: safeNonNegative(p.costPrice),
        tax_rate: Math.min(100, safeNonNegative(p.taxRate)),
        stock_quantity: safeNumber(p.stockQuantity, 0),
        min_stock: safeNumber(p.minStock, 0),
        active: p.active !== false,
        payload: p,
      };
    }
    case 'stock_movements': {
      const m = item as StockMovement;
      return {
        owner_id: ownerId,
        id: m.id,
        company_id: m.companyId,
        product_id: m.productId,
        branch_id: m.branchId ?? null,
        movement_type: m.type,
        quantity_delta: safeNumber(m.quantityDelta, 0),
        movement_date: m.date,
        reference: m.reference || '',
        payload: m,
      };
    }
    case 'invoices': {
      const i = item as Invoice;
      return {
        owner_id: ownerId,
        id: i.id,
        company_id: i.companyId,
        branch_id: i.branchId ?? null,
        seller_id: i.sellerId ?? null,
        doc_type: i.docType,
        full_number: i.fullNumber,
        issue_date: i.issueDate,
        due_date: i.dueDate,
        client_id: i.clientId,
        total_payable: safeNonNegative(i.totalPayable),
        paid_amount: safeNonNegative(i.paidAmount),
        status: i.status,
        payload: i,
      };
    }
    case 'receipts': {
      const r = item as Receipt;
      return {
        owner_id: ownerId,
        id: r.id,
        company_id: r.companyId,
        branch_id: r.branchId ?? null,
        full_number: r.fullNumber,
        invoice_id: r.invoiceId,
        client_id: r.clientId,
        issue_date: r.issueDate,
        amount: safeNonNegative(r.amount),
        payment_method: r.paymentMethod,
        payload: r,
      };
    }
    case 'financial_accounts': {
      const a = item as FinancialAccount;
      return {
        owner_id: ownerId,
        id: a.id,
        company_id: a.companyId,
        branch_id: a.branchId ?? null,
        name: a.name?.trim() || 'Conta',
        account_type: a.type,
        initial_balance: safeNumber(a.initialBalance, 0),
        active: a.active !== false,
        payload: a,
      };
    }
    case 'financial_transactions': {
      const t = item as FinancialTransaction;
      return {
        owner_id: ownerId,
        id: t.id,
        company_id: t.companyId,
        branch_id: t.branchId ?? null,
        account_id: t.accountId,
        tx_type: t.type,
        category: t.category,
        amount: safeNonNegative(t.amount),
        tx_date: t.date,
        status: t.status,
        payload: t,
      };
    }
    case 'employees': {
      const e = item as Employee;
      return {
        owner_id: ownerId,
        id: e.id,
        company_id: e.companyId,
        branch_id: e.branchId ?? null,
        code: e.code || '',
        name: e.name?.trim() || 'Colaborador',
        nif: e.nif || '',
        inss_number: e.inssNumber || '',
        department: e.department || '',
        job_title: e.jobTitle || '',
        base_salary: safeNonNegative(e.baseSalary),
        active: e.active !== false,
        payload: e,
      };
    }
    case 'attendance_records': {
      const a = item as AttendanceRecord;
      return {
        owner_id: ownerId,
        id: a.id,
        company_id: a.companyId,
        branch_id: a.branchId ?? null,
        employee_id: a.employeeId,
        record_date: a.date,
        attendance_type: a.type,
        days_or_hours: Math.max(0.1, safeNumber(a.daysOrHours, 1)),
        deduct_from_salary: Boolean(a.deductFromSalary),
        payload: a,
      };
    }
    case 'payroll_runs': {
      const p = item as PayrollRun;
      return {
        owner_id: ownerId,
        id: p.id,
        company_id: p.companyId,
        branch_id: p.branchId ?? null,
        period: p.period,
        status: p.status,
        total_gross: safeNonNegative(p.totalGross),
        total_inss_employee: safeNonNegative(p.totalInssEmployee),
        total_inss_employer: safeNonNegative(p.totalInssEmployer),
        total_irt: safeNonNegative(p.totalIrt),
        total_net: safeNonNegative(p.totalNet),
        payload: p,
      };
    }
  }
}

export async function upsertUserProfile(
  ownerId: string,
  profile: {
    email: string;
    fullName: string;
    role?: UserRole;
    phone?: string;
    activeCompanyId?: string;
    activeBranchId?: string;
  }
): Promise<{ ok: boolean; schemaMissing?: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase não configurado.' };

  const { error } = await supabase.from('user_profiles').upsert(
    {
      id: ownerId,
      email: profile.email,
      full_name: profile.fullName || 'Administrador',
      role: profile.role || 'ADMIN',
      phone: profile.phone || '',
      active_company_id: profile.activeCompanyId ?? null,
      active_branch_id: profile.activeBranchId ?? null,
    },
    { onConflict: 'id' }
  );

  if (error) {
    return {
      ok: false,
      schemaMissing: isMissingSchemaError(error),
      error: translateSupabaseError(error),
    };
  }
  return { ok: true };
}

export async function fetchUserWorkspaceFromSupabase(
  ownerId: string,
  options?: { isSuperAdmin?: boolean }
): Promise<SupabaseFetchResult> {
  if (!supabase) {
    return { status: 'error', error: 'Cliente Supabase não configurado.' };
  }
  const client = supabase;
  const tablesToFetch = options?.isSuperAdmin ? SUPER_ADMIN_TABLES : ALL_BUSINESS_TABLES;

  try {
    const profilePromise = client
      .from('user_profiles')
      .select('id, email, full_name, role, phone, active_company_id, active_branch_id')
      .eq('id', ownerId)
      .maybeSingle();

    const tablePromises = tablesToFetch.map((table) => {
      let query = client.from(table).select('id, payload').eq('owner_id', ownerId);
      if (options?.isSuperAdmin && table === 'team_members') {
        query = query.eq('role', 'ADMIN');
      }
      return query.then((res) => ({ table, res }));
    });

    const [profileRes, ...tableResults] = await Promise.all([
      profilePromise,
      ...tablePromises,
    ]);

    if (profileRes.error && isMissingSchemaError(profileRes.error)) {
      return { status: 'schema_missing' };
    }

    for (const { res } of tableResults) {
      if (res.error) {
        if (isMissingSchemaError(res.error)) {
          return { status: 'schema_missing' };
        }
        return { status: 'error', error: translateSupabaseError(res.error) };
      }
    }

    const partial: Partial<BillingStoreState> = {};
    for (const { table, res } of tableResults) {
      const stateKey = TABLE_TO_STATE_KEY[table];
      const rows = (res.data || []) as { id: string; payload: unknown }[];
      (partial as Record<string, unknown>)[stateKey] = rows
        .map((r) => r.payload)
        .filter(Boolean);
    }

    const profile = (profileRes.data as SupabaseProfileRow | null) ?? null;

    if (!partial.companies || partial.companies.length === 0) {
      return { status: 'empty', profile };
    }

    partial.activeCompanyId =
      profile?.active_company_id &&
      partial.companies.some((c) => c.id === profile.active_company_id)
        ? profile.active_company_id
        : partial.companies[0].id;

    partial.activeBranchId =
      profile?.active_branch_id &&
      (partial.branches || []).some((b) => b.id === profile.active_branch_id)
        ? profile.active_branch_id
        : (partial.branches || []).find((b) => b.companyId === partial.activeCompanyId)?.id;

    return {
      status: 'ok',
      state: partial,
      profile,
    };
  } catch (err) {
    return { status: 'error', error: translateSupabaseError(err) };
  }
}

export async function pushFullWorkspaceToSupabase(
  ownerId: string,
  state: BillingStoreState,
  userMeta: { email: string; fullName: string; role?: UserRole }
): Promise<{ ok: boolean; schemaMissing?: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase não configurado.' };

  const profRes = await upsertUserProfile(ownerId, {
    email: userMeta.email,
    fullName: userMeta.fullName,
    role: userMeta.role || 'ADMIN',
    activeCompanyId: state.activeCompanyId,
    activeBranchId: state.activeBranchId,
  });
  if (!profRes.ok) {
    return profRes;
  }

  const isSuper = userMeta.role === 'SUPER_ADMIN';
  const tablesToPush = isSuper ? SUPER_ADMIN_TABLES : ALL_BUSINESS_TABLES;

  for (const table of tablesToPush) {
    const stateKey = TABLE_TO_STATE_KEY[table];
    let items = (state[stateKey] as { id: string }[] | undefined) || [];
    if (isSuper && table === 'team_members') {
      items = (items as SystemUser[]).filter((u) => u.role === 'ADMIN');
    }
    if (items.length === 0) continue;

    const rows = items.map((item) => toDbRow(table, ownerId, item));
    const { error } = await supabase
      .from(table)
      .upsert(rows, { onConflict: 'owner_id,id' });

    if (error) {
      return {
        ok: false,
        schemaMissing: isMissingSchemaError(error),
        error: translateSupabaseError(error),
      };
    }
  }

  return { ok: true };
}

export async function syncWorkspaceDeltaToSupabase(
  ownerId: string,
  prevState: BillingStoreState,
  nextState: BillingStoreState,
  userMeta: { email: string; fullName: string; role?: UserRole }
): Promise<{ ok: boolean; schemaMissing?: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase não configurado.' };

  // Sync active company / branch preference on profile if changed
  if (
    prevState.activeCompanyId !== nextState.activeCompanyId ||
    prevState.activeBranchId !== nextState.activeBranchId
  ) {
    const profRes = await upsertUserProfile(ownerId, {
      email: userMeta.email,
      fullName: userMeta.fullName,
      role: userMeta.role || 'ADMIN',
      activeCompanyId: nextState.activeCompanyId,
      activeBranchId: nextState.activeBranchId,
    });
    if (!profRes.ok) return profRes;
  }

  const isSuper = userMeta.role === 'SUPER_ADMIN';
  const tablesToSync = isSuper ? SUPER_ADMIN_TABLES : ALL_BUSINESS_TABLES;

  for (const table of tablesToSync) {
    const stateKey = TABLE_TO_STATE_KEY[table];
    let prevItems = (prevState[stateKey] as { id: string }[] | undefined) || [];
    let nextItems = (nextState[stateKey] as { id: string }[] | undefined) || [];

    if (isSuper && table === 'team_members') {
      prevItems = (prevItems as SystemUser[]).filter((u) => u.role === 'ADMIN');
      nextItems = (nextItems as SystemUser[]).filter((u) => u.role === 'ADMIN');
    }

    if (prevItems === nextItems) continue;

    const prevMap = new Map<string, string>();
    for (const item of prevItems) {
      prevMap.set(item.id, JSON.stringify(item));
    }

    const nextIds = new Set<string>();
    const toUpsert: Record<string, unknown>[] = [];

    for (const item of nextItems) {
      nextIds.add(item.id);
      const serialized = JSON.stringify(item);
      if (prevMap.get(item.id) !== serialized) {
        toUpsert.push(toDbRow(table, ownerId, item));
      }
    }

    const toDeleteIds: string[] = [];
    for (const prevItem of prevItems) {
      if (!nextIds.has(prevItem.id)) {
        toDeleteIds.push(prevItem.id);
      }
    }

    if (toUpsert.length > 0) {
      const { error } = await supabase
        .from(table)
        .upsert(toUpsert, { onConflict: 'owner_id,id' });
      if (error) {
        return {
          ok: false,
          schemaMissing: isMissingSchemaError(error),
          error: translateSupabaseError(error),
        };
      }
    }

    if (toDeleteIds.length > 0) {
      const { error } = await supabase
        .from(table)
        .delete()
        .eq('owner_id', ownerId)
        .in('id', toDeleteIds);
      if (error) {
        return {
          ok: false,
          schemaMissing: isMissingSchemaError(error),
          error: translateSupabaseError(error),
        };
      }
    }
  }

  return { ok: true };
}

export interface RemoteDeltaEvent {
  table: SyncTableKey;
  stateKey: StateCollectionKey;
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  id: string;
  payload?: unknown;
}

export function subscribeToWorkspaceRealtime(
  ownerId: string,
  onDelta: (event: RemoteDeltaEvent) => void,
  onStatusChange?: (status: 'SUBSCRIBED' | 'CLOSED' | 'CHANNEL_ERROR' | 'TIMED_OUT') => void,
  options?: { isSuperAdmin?: boolean }
): () => void {
  if (!supabase) return () => {};

  const channelName = `ba-factura-sync-${ownerId}`;
  let channel: RealtimeChannel = supabase.channel(channelName);
  const tablesToWatch = options?.isSuperAdmin ? SUPER_ADMIN_TABLES : ALL_BUSINESS_TABLES;

  for (const table of tablesToWatch) {
    channel = channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table,
        filter: `owner_id=eq.${ownerId}`,
      },
      (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => {
        const stateKey = TABLE_TO_STATE_KEY[table];
        if (payload.eventType === 'DELETE') {
          const oldId = String(payload.old?.id || '');
          if (oldId) {
            onDelta({
              table,
              stateKey,
              eventType: 'DELETE',
              id: oldId,
            });
          }
          return;
        }

        const newRow = payload.new as { id?: string; payload?: unknown } | undefined;
        if (newRow?.id && newRow.payload) {
          onDelta({
            table,
            stateKey,
            eventType: payload.eventType === 'INSERT' ? 'INSERT' : 'UPDATE',
            id: String(newRow.id),
            payload: newRow.payload,
          });
        }
      }
    );
  }

  channel.subscribe((status) => {
    if (
      status === 'SUBSCRIBED' ||
      status === 'CLOSED' ||
      status === 'CHANNEL_ERROR' ||
      status === 'TIMED_OUT'
    ) {
      onStatusChange?.(status);
    }
  });

  return () => {
    supabase?.removeChannel(channel);
  };
}
