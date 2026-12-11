-- =============================================================================
-- BA FACTURA — Esquema Completo PostgreSQL / Supabase
-- Inclui: Tabelas Relacionais, Validações, Row Level Security (RLS) rigoroso,
-- Trigger de Perfil Automático e Publicação Realtime entre dispositivos.
-- Execute este script uma única vez no SQL Editor do seu projecto Supabase.
-- =============================================================================

-- 1. Função auxiliar para actualizar updated_at automaticamente
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 2. Perfis de Utilizador (ligados a auth.users)
create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default 'Administrador',
  role text not null default 'ADMIN' check (role in ('SUPER_ADMIN', 'ADMIN', 'GERENTE_FILIAL', 'VENDEDOR', 'FUNCIONARIO')),
  phone text not null default '',
  active_company_id text,
  active_branch_id text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Garante compatibilidade ao re-executar o script em bases de dados existentes
alter table public.user_profiles drop constraint if exists user_profiles_role_check;
alter table public.user_profiles
  add constraint user_profiles_role_check
  check (role in ('SUPER_ADMIN', 'ADMIN', 'GERENTE_FILIAL', 'VENDEDOR', 'FUNCIONARIO'));

-- 3. Empresas
create table if not exists public.companies (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (char_length(id) > 0),
  name text not null check (char_length(trim(name)) > 0),
  nif text not null check (char_length(trim(nif)) >= 5),
  tax_regime text not null default 'GERAL' check (tax_regime in ('GERAL', 'SIMPLIFICADO', 'EXCLUSAO')),
  province text not null default 'Luanda',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (owner_id, id)
);

-- 4. Filiais
create table if not exists public.branches (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (char_length(id) > 0),
  company_id text not null,
  code text not null default 'SEDE',
  name text not null check (char_length(trim(name)) > 0),
  is_headquarters boolean not null default false,
  province text not null default 'Luanda',
  active boolean not null default true,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (owner_id, id)
);

-- 5. Equipa / Utilizadores Internos da Empresa
create table if not exists public.team_members (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (char_length(id) > 0),
  company_id text not null,
  branch_id text,
  code text not null default '',
  name text not null check (char_length(trim(name)) > 0),
  email text not null,
  role text not null default 'VENDEDOR' check (role in ('SUPER_ADMIN', 'ADMIN', 'GERENTE_FILIAL', 'VENDEDOR', 'FUNCIONARIO')),
  active boolean not null default true,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (owner_id, id)
);

alter table public.team_members drop constraint if exists team_members_role_check;
alter table public.team_members
  add constraint team_members_role_check
  check (role in ('SUPER_ADMIN', 'ADMIN', 'GERENTE_FILIAL', 'VENDEDOR', 'FUNCIONARIO'));

-- 6. Fornecedores
create table if not exists public.suppliers (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (char_length(id) > 0),
  company_id text not null,
  name text not null check (char_length(trim(name)) > 0),
  nif text not null default '',
  category text not null default '',
  province text not null default 'Luanda',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (owner_id, id)
);

-- 7. Clientes
create table if not exists public.clients (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (char_length(id) > 0),
  company_id text not null,
  name text not null check (char_length(trim(name)) > 0),
  nif text not null default '999999999',
  client_type text not null default 'EMPRESA' check (client_type in ('EMPRESA', 'PARTICULAR')),
  province text not null default 'Luanda',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (owner_id, id)
);

-- 8. Produtos e Serviços
create table if not exists public.products (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (char_length(id) > 0),
  company_id text not null,
  branch_id text,
  code text not null default '',
  name text not null check (char_length(trim(name)) > 0),
  product_type text not null default 'P' check (product_type in ('P', 'S')),
  unit_price numeric(18, 2) not null default 0 check (unit_price >= 0),
  cost_price numeric(18, 2) not null default 0 check (cost_price >= 0),
  tax_rate numeric(5, 2) not null default 14 check (tax_rate >= 0 and tax_rate <= 100),
  stock_quantity numeric(18, 2) not null default 0,
  min_stock numeric(18, 2) not null default 0,
  active boolean not null default true,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (owner_id, id)
);

-- 9. Movimentos de Stock
create table if not exists public.stock_movements (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (char_length(id) > 0),
  company_id text not null,
  product_id text not null,
  branch_id text,
  movement_type text not null check (movement_type in ('ENTRADA', 'SAIDA', 'VENDA', 'DEVOLUCAO', 'AJUSTE')),
  quantity_delta numeric(18, 2) not null default 0,
  movement_date text not null,
  reference text not null default '',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (owner_id, id)
);

-- 10. Faturas e Documentos Comerciais
create table if not exists public.invoices (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (char_length(id) > 0),
  company_id text not null,
  branch_id text,
  seller_id text,
  doc_type text not null check (doc_type in ('FT', 'FR', 'FP', 'NC', 'ND', 'GR')),
  full_number text not null,
  issue_date text not null,
  due_date text not null,
  client_id text not null,
  total_payable numeric(18, 2) not null default 0 check (total_payable >= 0),
  paid_amount numeric(18, 2) not null default 0 check (paid_amount >= 0),
  status text not null check (status in ('EMITIDA', 'PAGA', 'PARCIAL', 'VENCIDA', 'ANULADA', 'RASCUNHO')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (owner_id, id)
);

-- 11. Recibos
create table if not exists public.receipts (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (char_length(id) > 0),
  company_id text not null,
  branch_id text,
  full_number text not null,
  invoice_id text not null,
  client_id text not null,
  issue_date text not null,
  amount numeric(18, 2) not null default 0 check (amount >= 0),
  payment_method text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (owner_id, id)
);

-- 12. Contas Financeiras (Caixa, Bancos, TPA)
create table if not exists public.financial_accounts (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (char_length(id) > 0),
  company_id text not null,
  branch_id text,
  name text not null check (char_length(trim(name)) > 0),
  account_type text not null check (account_type in ('BANCO', 'CAIXA', 'TPA_MULTICAIXA')),
  initial_balance numeric(18, 2) not null default 0,
  active boolean not null default true,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (owner_id, id)
);

-- 13. Movimentos Financeiros (Receitas e Despesas)
create table if not exists public.financial_transactions (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (char_length(id) > 0),
  company_id text not null,
  branch_id text,
  account_id text not null,
  tx_type text not null check (tx_type in ('RECEITA', 'DESPESA')),
  category text not null,
  amount numeric(18, 2) not null default 0 check (amount >= 0),
  tx_date text not null,
  status text not null check (status in ('PAGO', 'PENDENTE')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (owner_id, id)
);

-- 14. Colaboradores (Recursos Humanos)
create table if not exists public.employees (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (char_length(id) > 0),
  company_id text not null,
  branch_id text,
  code text not null default '',
  name text not null check (char_length(trim(name)) > 0),
  nif text not null default '',
  inss_number text not null default '',
  department text not null default '',
  job_title text not null default '',
  base_salary numeric(18, 2) not null default 0 check (base_salary >= 0),
  active boolean not null default true,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (owner_id, id)
);

-- 15. Faltas e Assiduidade
create table if not exists public.attendance_records (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (char_length(id) > 0),
  company_id text not null,
  branch_id text,
  employee_id text not null,
  record_date text not null,
  attendance_type text not null check (
    attendance_type in ('FALTA_INJUSTIFICADA', 'FALTA_JUSTIFICADA', 'ATRASO', 'FERIAS', 'LICENCA_MEDICA')
  ),
  days_or_hours numeric(10, 2) not null default 1 check (days_or_hours > 0),
  deduct_from_salary boolean not null default false,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (owner_id, id)
);

-- 16. Folhas Salariais (INSS / IRT)
create table if not exists public.payroll_runs (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (char_length(id) > 0),
  company_id text not null,
  branch_id text,
  period text not null,
  status text not null check (status in ('ABERTA', 'PROCESSADA', 'PAGA')),
  total_gross numeric(18, 2) not null default 0 check (total_gross >= 0),
  total_inss_employee numeric(18, 2) not null default 0 check (total_inss_employee >= 0),
  total_inss_employer numeric(18, 2) not null default 0 check (total_inss_employer >= 0),
  total_irt numeric(18, 2) not null default 0 check (total_irt >= 0),
  total_net numeric(18, 2) not null default 0 check (total_net >= 0),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (owner_id, id)
);

-- =============================================================================
-- ÍNDICES DE DESEMPENHO
-- =============================================================================
create index if not exists idx_branches_owner_company on public.branches (owner_id, company_id);
create index if not exists idx_team_members_owner_company on public.team_members (owner_id, company_id);
create index if not exists idx_suppliers_owner_company on public.suppliers (owner_id, company_id);
create index if not exists idx_clients_owner_company on public.clients (owner_id, company_id);
create index if not exists idx_products_owner_company on public.products (owner_id, company_id);
create index if not exists idx_stock_movements_owner_company on public.stock_movements (owner_id, company_id, movement_date desc);
create index if not exists idx_invoices_owner_company on public.invoices (owner_id, company_id, issue_date desc);
create index if not exists idx_receipts_owner_company on public.receipts (owner_id, company_id, issue_date desc);
create index if not exists idx_financial_accounts_owner_company on public.financial_accounts (owner_id, company_id);
create index if not exists idx_financial_tx_owner_company on public.financial_transactions (owner_id, company_id, tx_date desc);
create index if not exists idx_employees_owner_company on public.employees (owner_id, company_id);
create index if not exists idx_attendance_owner_company on public.attendance_records (owner_id, company_id, record_date desc);
create index if not exists idx_payroll_owner_company on public.payroll_runs (owner_id, company_id, period desc);

-- =============================================================================
-- TRIGGERS: updated_at & Criação Automática de Perfil ao Registar no Auth
-- =============================================================================
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'user_profiles', 'companies', 'branches', 'team_members', 'suppliers',
    'clients', 'products', 'invoices', 'financial_accounts',
    'financial_transactions', 'employees', 'payroll_runs'
  ]
  loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I;', tbl, tbl);
    execute format(
      'create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at();',
      tbl, tbl
    );
  end loop;
end $$;

-- Função segura no servidor para validar se a sessão autenticada pertence ao Super Administrador
create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from auth.users u
    where u.id = (select auth.uid())
      and lower(coalesce(u.email, '')) = 'bernardoariano@gmail.com'
  );
$$;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  assigned_role text;
  v_full_name text;
  v_phone text;
  v_company_id text;
  v_branch_id text;
  v_company_name text;
  v_company_nif text;
  v_tax_regime text;
  v_province text;
  v_municipality text;
  v_address text;
  v_company_phone text;
  v_company_email text;
  v_series text;
  v_now_iso text;
begin
  if lower(coalesce(new.email, '')) = 'bernardoariano@gmail.com' then
    assigned_role := 'SUPER_ADMIN';
  else
    assigned_role := 'ADMIN';
  end if;

  v_full_name := coalesce(
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), ''),
    split_part(coalesce(new.email, 'Administrador'), '@', 1)
  );
  v_phone := trim(coalesce(new.raw_user_meta_data ->> 'phone', ''));
  v_company_id := nullif(trim(coalesce(new.raw_user_meta_data ->> 'assigned_company_id', '')), '');
  v_branch_id := case when v_company_id is not null then 'br-' || v_company_id else null end;

  insert into public.user_profiles (id, email, full_name, role, phone, active_company_id, active_branch_id)
  values (
    new.id,
    coalesce(new.email, ''),
    v_full_name,
    assigned_role,
    v_phone,
    case when assigned_role = 'SUPER_ADMIN' then null else v_company_id end,
    case when assigned_role = 'SUPER_ADMIN' then null else v_branch_id end
  )
  on conflict (id) do update
    set role = case
      when lower(coalesce(excluded.email, '')) = 'bernardoariano@gmail.com' then 'SUPER_ADMIN'
      else public.user_profiles.role
    end,
    active_company_id = coalesce(public.user_profiles.active_company_id, excluded.active_company_id),
    active_branch_id = coalesce(public.user_profiles.active_branch_id, excluded.active_branch_id);

  -- Quando criado pelo Super Administrador, associa automaticamente a empresa e a sede ao novo Administrador
  if assigned_role <> 'SUPER_ADMIN' and v_company_id is not null then
    begin
      v_company_name := trim(coalesce(new.raw_user_meta_data ->> 'company_name', ''));
      v_company_nif := trim(coalesce(new.raw_user_meta_data ->> 'company_nif', ''));
      v_tax_regime := upper(trim(coalesce(new.raw_user_meta_data ->> 'company_tax_regime', 'GERAL')));
      if v_tax_regime not in ('GERAL', 'SIMPLIFICADO', 'EXCLUSAO') then
        v_tax_regime := 'GERAL';
      end if;
      v_province := coalesce(nullif(trim(coalesce(new.raw_user_meta_data ->> 'company_province', '')), ''), 'Luanda');
      v_municipality := coalesce(nullif(trim(coalesce(new.raw_user_meta_data ->> 'company_municipality', '')), ''), v_province);
      v_address := trim(coalesce(new.raw_user_meta_data ->> 'company_address', v_province));
      v_company_phone := trim(coalesce(new.raw_user_meta_data ->> 'company_phone', v_phone));
      v_company_email := coalesce(nullif(trim(coalesce(new.raw_user_meta_data ->> 'company_email', '')), ''), coalesce(new.email, ''));
      v_series := coalesce(nullif(trim(coalesce(new.raw_user_meta_data ->> 'company_invoice_series', '')), ''), to_char(timezone('utc', now()), 'YYYY'));
      v_now_iso := to_char(timezone('utc', now()), 'YYYY-MM-DD"T"HH24:MI:SS"Z"');

      if char_length(v_company_name) > 0 and char_length(v_company_nif) >= 5 then
        insert into public.companies (owner_id, id, name, nif, tax_regime, province, payload)
        values (
          new.id,
          v_company_id,
          v_company_name,
          v_company_nif,
          v_tax_regime,
          v_province,
          jsonb_build_object(
            'id', v_company_id,
            'name', v_company_name,
            'nif', v_company_nif,
            'taxRegime', v_tax_regime,
            'conservatoria', coalesce(new.raw_user_meta_data ->> 'company_conservatoria', ''),
            'matricula', coalesce(new.raw_user_meta_data ->> 'company_matricula', ''),
            'capitalSocial', coalesce(new.raw_user_meta_data ->> 'company_capital_social', ''),
            'province', v_province,
            'municipality', v_municipality,
            'address', v_address,
            'phone', v_company_phone,
            'email', v_company_email,
            'website', '',
            'bankName', coalesce(new.raw_user_meta_data ->> 'company_bank_name', ''),
            'iban', coalesce(new.raw_user_meta_data ->> 'company_iban', ''),
            'bankAccount', '',
            'invoiceSeries', v_series,
            'defaultPaymentDays', coalesce((new.raw_user_meta_data ->> 'company_default_payment_days')::int, 15),
            'defaultNotes', coalesce(new.raw_user_meta_data ->> 'company_default_notes', 'Pagamento por transferência bancária para o IBAN indicado.'),
            'nextNumbers', jsonb_build_object('FT', 1, 'FR', 1, 'FP', 1, 'NC', 1, 'ND', 1, 'RC', 1, 'GR', 1)
          )
        )
        on conflict (owner_id, id) do nothing;

        insert into public.branches (owner_id, id, company_id, code, name, is_headquarters, province, active, payload)
        values (
          new.id,
          v_branch_id,
          v_company_id,
          'SEDE',
          'Sede ' || v_province,
          true,
          v_province,
          true,
          jsonb_build_object(
            'id', v_branch_id,
            'companyId', v_company_id,
            'code', 'SEDE',
            'name', 'Sede ' || v_province,
            'isHeadquarters', true,
            'province', v_province,
            'municipality', v_municipality,
            'address', v_address,
            'phone', v_company_phone,
            'email', v_company_email,
            'seriesSuffix', v_series,
            'active', true,
            'createdAt', v_now_iso
          )
        )
        on conflict (owner_id, id) do nothing;

        insert into public.team_members (owner_id, id, company_id, branch_id, code, name, email, role, active, payload)
        values (
          new.id,
          'usr-adm-' || new.id::text,
          v_company_id,
          null,
          'ADM-01',
          v_full_name,
          lower(coalesce(new.email, '')),
          'ADMIN',
          true,
          jsonb_build_object(
            'id', 'usr-adm-' || new.id::text,
            'companyId', v_company_id,
            'code', 'ADM-01',
            'name', v_full_name,
            'email', lower(coalesce(new.email, '')),
            'passwordHash', '',
            'role', 'ADMIN',
            'phone', v_phone,
            'commissionPercent', 0,
            'active', true,
            'createdAt', v_now_iso
          )
        )
        on conflict (owner_id, id) do nothing;
      end if;
    exception when others then
      -- Nunca bloqueia o registo de autenticação caso algum metadado opcional falhe
      null;
    end;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Promove automaticamente a conta do Super Administrador caso já exista em auth.users
insert into public.user_profiles (id, email, full_name, role)
select
  u.id,
  u.email,
  coalesce(u.raw_user_meta_data ->> 'full_name', 'Bernardo Ariano'),
  'SUPER_ADMIN'
from auth.users u
where lower(coalesce(u.email, '')) = 'bernardoariano@gmail.com'
on conflict (id) do update set role = 'SUPER_ADMIN';

-- =============================================================================
-- SEGURANÇA: REVOGAR ACESSO ANÓNIMO E ACTIVAR ROW LEVEL SECURITY (RLS) EM TODAS AS TABELAS
-- =============================================================================
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- RLS para user_profiles (cada utilizador só acede ao seu próprio perfil e não pode auto-promover-se a SUPER_ADMIN)
alter table public.user_profiles enable row level security;
alter table public.user_profiles force row level security;

drop policy if exists "user_profiles_select_own" on public.user_profiles;
create policy "user_profiles_select_own"
  on public.user_profiles for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "user_profiles_insert_own" on public.user_profiles;
create policy "user_profiles_insert_own"
  on public.user_profiles for insert to authenticated
  with check (
    (select auth.uid()) = id
    and (role <> 'SUPER_ADMIN' or public.is_super_admin())
  );

drop policy if exists "user_profiles_update_own" on public.user_profiles;
create policy "user_profiles_update_own"
  on public.user_profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check (
    (select auth.uid()) = id
    and (role <> 'SUPER_ADMIN' or public.is_super_admin())
  );

drop policy if exists "user_profiles_delete_own" on public.user_profiles;
create policy "user_profiles_delete_own"
  on public.user_profiles for delete to authenticated
  using ((select auth.uid()) = id);

-- RLS estrito (SELECT, INSERT, UPDATE, DELETE) separado por responsabilidade:
-- 1) Tabelas de gestão de empresas (companies, branches): acessíveis ao proprietário autenticado (inclui Super Administrador).
do $$
declare
  tbl text;
begin
  foreach tbl in array array['companies', 'branches']
  loop
    execute format('alter table public.%I enable row level security;', tbl);
    execute format('alter table public.%I force row level security;', tbl);
    execute format('alter table public.%I replica identity full;', tbl);

    execute format('drop policy if exists "%I_select_own" on public.%I;', tbl, tbl);
    execute format(
      'create policy "%I_select_own" on public.%I for select to authenticated using ((select auth.uid()) = owner_id);',
      tbl, tbl
    );

    execute format('drop policy if exists "%I_insert_own" on public.%I;', tbl, tbl);
    execute format(
      'create policy "%I_insert_own" on public.%I for insert to authenticated with check ((select auth.uid()) = owner_id);',
      tbl, tbl
    );

    execute format('drop policy if exists "%I_update_own" on public.%I;', tbl, tbl);
    execute format(
      'create policy "%I_update_own" on public.%I for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);',
      tbl, tbl
    );

    execute format('drop policy if exists "%I_delete_own" on public.%I;', tbl, tbl);
    execute format(
      'create policy "%I_delete_own" on public.%I for delete to authenticated using ((select auth.uid()) = owner_id);',
      tbl, tbl
    );
  end loop;
end $$;

-- 2) Tabela team_members: Super Administrador SÓ pode gerir Administradores das empresas (role = 'ADMIN');
--    Administradores de empresa podem gerir a sua equipa interna (sem nunca atribuir SUPER_ADMIN).
alter table public.team_members enable row level security;
alter table public.team_members force row level security;
alter table public.team_members replica identity full;

drop policy if exists "team_members_select_own" on public.team_members;
create policy "team_members_select_own"
  on public.team_members for select to authenticated
  using (
    (select auth.uid()) = owner_id
    and (not public.is_super_admin() or role = 'ADMIN')
  );

drop policy if exists "team_members_insert_own" on public.team_members;
create policy "team_members_insert_own"
  on public.team_members for insert to authenticated
  with check (
    (select auth.uid()) = owner_id
    and (
      (public.is_super_admin() and role = 'ADMIN')
      or (not public.is_super_admin() and role <> 'SUPER_ADMIN')
    )
  );

drop policy if exists "team_members_update_own" on public.team_members;
create policy "team_members_update_own"
  on public.team_members for update to authenticated
  using (
    (select auth.uid()) = owner_id
    and (not public.is_super_admin() or role = 'ADMIN')
  )
  with check (
    (select auth.uid()) = owner_id
    and (
      (public.is_super_admin() and role = 'ADMIN')
      or (not public.is_super_admin() and role <> 'SUPER_ADMIN')
    )
  );

drop policy if exists "team_members_delete_own" on public.team_members;
create policy "team_members_delete_own"
  on public.team_members for delete to authenticated
  using (
    (select auth.uid()) = owner_id
    and (not public.is_super_admin() or role = 'ADMIN')
  );

-- 3) Tabelas operacionais (produtos, funcionários/RH, stock, clientes, fornecedores, faturas, recibos, financeiro):
--    BLOQUEADAS ao Super Administrador ao nível da base de dados (apenas o Administrador da empresa e a sua equipa operam estes dados).
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'suppliers', 'clients', 'products', 'stock_movements', 'invoices', 'receipts',
    'financial_accounts', 'financial_transactions', 'employees',
    'attendance_records', 'payroll_runs'
  ]
  loop
    execute format('alter table public.%I enable row level security;', tbl);
    execute format('alter table public.%I force row level security;', tbl);
    execute format('alter table public.%I replica identity full;', tbl);

    execute format('drop policy if exists "%I_select_own" on public.%I;', tbl, tbl);
    execute format(
      'create policy "%I_select_own" on public.%I for select to authenticated using ((select auth.uid()) = owner_id and not public.is_super_admin());',
      tbl, tbl
    );

    execute format('drop policy if exists "%I_insert_own" on public.%I;', tbl, tbl);
    execute format(
      'create policy "%I_insert_own" on public.%I for insert to authenticated with check ((select auth.uid()) = owner_id and not public.is_super_admin());',
      tbl, tbl
    );

    execute format('drop policy if exists "%I_update_own" on public.%I;', tbl, tbl);
    execute format(
      'create policy "%I_update_own" on public.%I for update to authenticated using ((select auth.uid()) = owner_id and not public.is_super_admin()) with check ((select auth.uid()) = owner_id and not public.is_super_admin());',
      tbl, tbl
    );

    execute format('drop policy if exists "%I_delete_own" on public.%I;', tbl, tbl);
    execute format(
      'create policy "%I_delete_own" on public.%I for delete to authenticated using ((select auth.uid()) = owner_id and not public.is_super_admin());',
      tbl, tbl
    );
  end loop;
end $$;

alter table public.user_profiles replica identity full;

-- =============================================================================
-- SINCRONIZAÇÃO EM TEMPO REAL (SUPABASE REALTIME)
-- =============================================================================
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'user_profiles', 'companies', 'branches', 'team_members', 'suppliers',
    'clients', 'products', 'stock_movements', 'invoices', 'receipts',
    'financial_accounts', 'financial_transactions', 'employees',
    'attendance_records', 'payroll_runs'
  ]
  loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I;', tbl);
    end if;
  end loop;
end $$;
