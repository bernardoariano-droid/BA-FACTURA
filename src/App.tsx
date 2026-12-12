import { Component, type ErrorInfo, type ReactNode, useEffect, useMemo, useState } from 'react';
import { AuthGateScreen } from './components/AuthGateScreen';
import { BranchesSellersView } from './components/BranchesSellersView';
import { ClientsView } from './components/ClientsView';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { CompanySettingsView } from './components/CompanySettingsView';
import { DashboardView } from './components/DashboardView';
import {
  KeyboardShortcutsModal,
  OfflineIndicator,
} from './components/DesktopControls';
import { FinanceView } from './components/FinanceView';
import { HrPayrollView } from './components/HrPayrollView';
import { InvoiceEditorModal } from './components/InvoiceEditorModal';
import { InvoicePreviewModal } from './components/InvoicePreviewModal';
import { InvoicesView } from './components/InvoicesView';
import { ProductsView } from './components/ProductsView';
import { PurchasesView } from './components/PurchasesView';
import { ReceiptModal } from './components/ReceiptModal';
import { ReceiptPreviewModal } from './components/ReceiptPreviewModal';
import { ReceiptsView } from './components/ReceiptsView';
import { ReportsExportView } from './components/ReportsExportView';
import { SaftExportView } from './components/SaftExportView';
import { MobileBottomNav, Sidebar } from './components/Sidebar';
import { StockView } from './components/StockView';
import { SuperAdminCompaniesView } from './components/SuperAdminCompaniesView';
import { SuppliersView } from './components/SuppliersView';
import { TopHeader } from './components/TopHeader';
import { useBillingStore } from './hooks/useBillingStore';
import type { ActiveRoute, Invoice, InvoiceDocType, Receipt } from './types/billing';
import { getTodayISO } from './utils/formatters';

class ModalErrorBoundary extends Component<
  { children: ReactNode; onClose: () => void },
  { hasError: boolean; errorMessage: string }
> {
  constructor(props: { children: ReactNode; onClose: () => void }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Erro inesperado ao apresentar o documento.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('BA FACTURA ModalErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 bg-[#1F1216]/60 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white border border-[#EADEE2] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl text-center">
            <h3 className="font-display font-bold text-lg text-[#4A0B1D]">
              Não foi possível abrir esta janela
            </h3>
            <p className="text-xs text-slate-600">
              {this.state.errorMessage}
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, errorMessage: '' })}
                className="px-4 py-2 text-xs font-semibold text-[#4A0B1D] bg-[#FAF7F8] border border-[#EADEE2] hover:bg-[#FDF2F5] rounded-lg cursor-pointer"
              >
                Tentar Novamente
              </button>
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, errorMessage: '' });
                  this.props.onClose();
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#6B122B] hover:bg-[#881637] rounded-lg cursor-pointer"
              >
                Fechar Janela
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const store = useBillingStore();
  const [activeRoute, setActiveRoute] = useState<ActiveRoute>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [editorState, setEditorState] = useState<{
    open: boolean;
    docType?: InvoiceDocType;
    creditSource?: Invoice | null;
  }>({ open: false });

  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);
  const [previewReceipt, setPreviewReceipt] = useState<Receipt | null>(null);
  const [receiptTarget, setReceiptTarget] = useState<Invoice | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  const isRouteAllowed = (route: ActiveRoute): boolean => {
    if (store.permissions.isSuperAdmin) {
      return route === 'super_admin_companies';
    }
    switch (route) {
      case 'super_admin_companies':
        return store.permissions.canManageCompanies;
      case 'dashboard':
        return store.permissions.canAccessDashboard;
      case 'purchases':
        return store.permissions.canOperatePurchases;
      case 'finance':
        return store.permissions.canAccessFinance;
      case 'products':
        return store.permissions.canManageProducts;
      case 'suppliers':
        return store.permissions.canAccessSuppliers;
      case 'hr':
        return store.permissions.canAccessHR;
      case 'reports':
        return store.permissions.canAccessReports;
      case 'branches_sellers':
        return store.permissions.canManageBranchesAndTeam;
      case 'saft':
        return store.permissions.canAccessSaft;
      case 'settings':
        return store.permissions.canAccessCompanySettings;
      default:
        return store.permissions.canOperateSales;
    }
  };

  const fallbackRoute: ActiveRoute = store.permissions.isSuperAdmin
    ? 'super_admin_companies'
    : store.permissions.canAccessDashboard
    ? 'dashboard'
    : 'invoices';

  const effectiveRoute: ActiveRoute = isRouteAllowed(activeRoute)
    ? activeRoute
    : fallbackRoute;

  useEffect(() => {
    if (store.currentUser) {
      setActiveRoute(
        store.permissions.isSuperAdmin
          ? 'super_admin_companies'
          : store.permissions.canAccessDashboard
          ? 'dashboard'
          : 'invoices'
      );
    }
  }, [
    store.currentUser?.id,
    store.permissions.isSuperAdmin,
    store.permissions.canAccessDashboard,
  ]);

  // Desktop keyboard shortcuts (F2 / Alt+N, Alt+1..6, Alt+K, Escape)
  useEffect(() => {
    if (!store.currentUser) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }

      if (e.key === 'Escape') {
        if (commandPaletteOpen) setCommandPaletteOpen(false);
        else if (shortcutsOpen) setShortcutsOpen(false);
        else if (receiptTarget) setReceiptTarget(null);
        else if (previewReceipt) setPreviewReceipt(null);
        else if (previewInvoice) setPreviewInvoice(null);
        else if (editorState.open) setEditorState({ open: false });
        else if (mobileMenuOpen) setMobileMenuOpen(false);
        return;
      }

      if (e.key === 'F2' || (e.altKey && e.key.toLowerCase() === 'n')) {
        if (!store.permissions.canOperateSales) return;
        e.preventDefault();
        if (!editorState.open && !previewInvoice && !receiptTarget) {
          setEditorState({ open: true, docType: 'FT', creditSource: null });
        }
        return;
      }

      if (isInputFocused) return;

      if (e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }

      if (e.altKey) {
        const shortcutRoutes: Record<string, ActiveRoute> = {
          '1': 'dashboard',
          '2': 'invoices',
          '3': 'receipts',
          '4': 'finance',
          '5': 'products',
          '6': 'stock',
          '7': 'purchases',
        };
        const targetRoute = shortcutRoutes[e.key];
        if (targetRoute && isRouteAllowed(targetRoute)) {
          e.preventDefault();
          setActiveRoute(targetRoute);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    store.currentUser,
    store.permissions,
    commandPaletteOpen,
    shortcutsOpen,
    editorState.open,
    previewInvoice,
    previewReceipt,
    receiptTarget,
    mobileMenuOpen,
  ]);

  const openInvoicesForReceipt = useMemo(
    () =>
      store.invoices.filter(
        (i) =>
          i.docType === 'FT' &&
          (i.status === 'EMITIDA' || i.status === 'PARCIAL' || i.status === 'VENCIDA')
      ),
    [store.invoices]
  );

  const lowStockCount = useMemo(
    () =>
      store.products.filter((p) => p.trackStock && p.stockQuantity <= p.minStock).length,
    [store.products]
  );

  const overdueInvoicesCount = useMemo(
    () => store.invoices.filter((i) => i.docType === 'FT' && i.status === 'VENCIDA').length,
    [store.invoices]
  );

  const [dismissedSchemaNotice, setDismissedSchemaNotice] = useState(false);

  if (store.authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF7F8] p-6">
        <div className="bg-white border border-[#EADEE2] rounded-2xl px-8 py-7 shadow-sm text-center space-y-2.5 max-w-sm w-full">
          <div className="font-display text-xl font-extrabold tracking-tight">
            <span className="text-[#6B122B]">BA</span>{' '}
            <span className="text-[#1F1216]">FACTURA</span>
          </div>
          <p className="text-xs text-slate-600">
            A verificar sessão segura e sincronização de dados...
          </p>
        </div>
      </div>
    );
  }

  if (!store.currentUser || store.passwordRecoveryMode) {
    return (
      <AuthGateScreen
        defaultCompany={store.activeCompany}
        passwordRecoveryMode={store.passwordRecoveryMode}
        onLogin={store.loginWithEmailPassword}
        onRegister={store.registerWithSupabase}
        onRequestPasswordReset={store.requestPasswordResetEmail}
        onCompletePasswordRecovery={store.completePasswordRecovery}
      />
    );
  }

  const defaultTaxRate =
    store.activeCompany.taxRegime === 'GERAL'
      ? 14
      : store.activeCompany.taxRegime === 'SIMPLIFICADO'
      ? 7
      : 0;

  const openNewInvoiceEditor = (docType: InvoiceDocType = 'FT') => {
    if (!store.permissions.canOperateSales) return;
    setEditorState({ open: true, docType, creditSource: null });
  };

  const openCreditNoteEditor = (sourceInvoice: Invoice) => {
    if (!store.permissions.canOperateSales) return;
    setEditorState({ open: true, docType: 'NC', creditSource: sourceInvoice });
  };

  const handleNavigate = (route: ActiveRoute) => {
    if (isRouteAllowed(route)) {
      setActiveRoute(route);
    }
  };

  return (
    <div className="min-h-screen flex bg-[#FAF7F8] text-[#1F1216] overflow-x-clip">
      <Sidebar
        currentUser={store.currentUser}
        permissions={store.permissions}
        activeRoute={effectiveRoute}
        counts={{
          pendingReceipts: openInvoicesForReceipt.length,
          lowStock: lowStockCount,
        }}
        onNavigate={handleNavigate}
        companies={store.companies}
        activeCompany={store.activeCompany}
        branches={store.branches}
        activeBranch={store.activeBranch}
        onSwitchCompany={store.switchCompany}
        onSwitchBranch={store.switchBranch}
        onLogout={store.logout}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopHeader
          activeRoute={effectiveRoute}
          isSuperAdmin={store.permissions.isSuperAdmin}
          canOperateSales={store.permissions.canOperateSales}
          userName={store.currentUser.name}
          companyName={store.activeCompany.name}
          branchName={store.activeBranch?.name}
          overdueCount={overdueInvoicesCount}
          lowStockCount={lowStockCount}
          onNavigate={handleNavigate}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenSearch={() => setCommandPaletteOpen(true)}
          onCreateInvoice={() => openNewInvoiceEditor('FT')}
        />

        <main className="flex-1 p-3.5 sm:p-6 lg:p-8 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto min-w-0 no-print">
          {store.permissions.isAdmin &&
            store.cloudSyncStatus === 'schema_missing' &&
            !dismissedSchemaNotice && (
              <div className="mb-5 p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
                <div className="min-w-0">
                  <strong className="font-semibold text-amber-950">
                    Configuração Supabase pendente:
                  </strong>{' '}
                  execute o script SQL de tabelas e Row Level Security (RLS) no Supabase SQL Editor para activar a sincronização em tempo real entre dispositivos.
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveRoute('settings')}
                    className="px-3 py-1.5 bg-[#6B122B] hover:bg-[#881637] text-white font-semibold rounded-lg cursor-pointer transition-colors"
                  >
                    Abrir Script SQL
                  </button>
                  <button
                    type="button"
                    onClick={() => setDismissedSchemaNotice(true)}
                    className="px-2 py-1.5 text-amber-800 hover:bg-amber-100 rounded-lg cursor-pointer"
                  >
                    Ocultar
                  </button>
                </div>
              </div>
            )}

          {effectiveRoute === 'super_admin_companies' &&
            store.permissions.canManageCompanies && (
              <SuperAdminCompaniesView
                superAdminEmail={store.currentUser.email}
                companies={store.companies}
                companyAdmins={store.allCompanyAdmins}
                cloudSyncStatus={store.cloudSyncStatus}
                cloudSyncError={store.cloudSyncError}
                onSyncNow={store.syncNowWithCloud}
                onCreateCompany={store.createNewCompany}
                onUpdateCompany={store.updateCompanyById}
                onDeleteCompany={store.deleteCompany}
                onSaveCompanyAdmin={store.saveCompanyAdmin}
                onDeleteCompanyAdmin={store.deleteCompanyAdmin}
              />
            )}

          {effectiveRoute === 'dashboard' && store.permissions.canAccessDashboard && (
            <DashboardView
              company={store.activeCompany}
              activeBranch={store.activeBranch}
              branches={store.branches}
              users={store.users}
              isAdmin={store.permissions.isAdmin}
              invoices={store.invoices}
              products={store.products}
              financialAccounts={store.financialAccounts}
              financialTransactions={store.financialTransactions}
              clientsCount={store.clients.length}
              suppliersCount={store.suppliers.length}
              branchesCount={store.branches.length}
              sellersCount={store.sellers.length}
              canAccessSuppliers={store.permissions.canAccessSuppliers}
              canAccessFinance={store.permissions.canAccessFinance}
              canAccessSaft={store.permissions.canAccessSaft}
              canAccessCompanySettings={store.permissions.canAccessCompanySettings}
              onNavigate={handleNavigate}
              onCreateInvoice={(docType) => openNewInvoiceEditor(docType || 'FT')}
              onPreviewInvoice={setPreviewInvoice}
              onIssueReceipt={setReceiptTarget}
            />
          )}

          {effectiveRoute === 'invoices' && store.permissions.canOperateSales && (
            <InvoicesView
              invoices={store.invoices}
              receipts={store.receipts}
              company={store.activeCompany}
              companyName={store.activeCompany.name}
              onCreateInvoice={openNewInvoiceEditor}
              onCreateCreditNote={openCreditNoteEditor}
              onConvertProforma={(inv, targetType) => {
                const converted = store.convertProformaToFiscal(inv.id, targetType);
                if (converted) setPreviewInvoice(converted);
              }}
              onPreviewInvoice={setPreviewInvoice}
              onIssueReceipt={setReceiptTarget}
              onFinalizeDraft={store.finalizeDraftInvoice}
              onCancelInvoice={store.cancelInvoice}
            />
          )}

          {effectiveRoute === 'purchases' && store.permissions.canOperatePurchases && (
            <PurchasesView
              currentUser={store.currentUser}
              company={store.activeCompany}
              branches={store.branches}
              activeBranch={store.activeBranch}
              suppliers={store.suppliers}
              products={store.products}
              purchases={store.purchases}
              onCreatePurchase={store.createPurchase}
              onCancelPurchase={store.cancelPurchase}
              onNavigateStock={() => setActiveRoute('stock')}
            />
          )}

          {effectiveRoute === 'receipts' && store.permissions.canOperateSales && (
            <ReceiptsView
              company={store.activeCompany}
              receipts={store.receipts}
              openInvoices={openInvoicesForReceipt}
              onIssueReceiptForInvoice={setReceiptTarget}
              onPreviewReceipt={setPreviewReceipt}
            />
          )}

          {effectiveRoute === 'finance' && store.permissions.canAccessFinance && (
            <FinanceView
              currentUser={store.currentUser}
              accounts={store.financialAccounts}
              transactions={store.financialTransactions}
              invoices={store.invoices}
              suppliers={store.suppliers}
              branches={store.branches}
              activeBranchId={store.activeBranch?.id}
              onSaveAccount={store.saveFinancialAccount}
              onDeleteAccount={store.deleteFinancialAccount}
              onSaveTransaction={store.saveFinancialTransaction}
              onSettleTransaction={store.settleFinancialTransaction}
              onDeleteTransaction={store.deleteFinancialTransaction}
              onIssueReceiptForInvoice={setReceiptTarget}
            />
          )}

          {effectiveRoute === 'clients' && store.permissions.canOperateSales && (
            <ClientsView
              clients={store.clients}
              invoices={store.invoices}
              canDeleteClient={store.permissions.canManageProducts}
              onSaveClient={store.saveClient}
              onDeleteClient={store.deleteClient}
            />
          )}

          {effectiveRoute === 'products' && store.permissions.canManageProducts && (
            <ProductsView
              currentUser={store.currentUser}
              products={store.products}
              branches={store.branches}
              suppliers={store.suppliers}
              defaultTaxRate={defaultTaxRate}
              canManageProducts={store.permissions.canManageProducts}
              onSaveProduct={store.saveProduct}
              onDeleteProduct={store.deleteProduct}
            />
          )}

          {effectiveRoute === 'stock' && store.permissions.canOperateSales && (
            <StockView
              products={store.products}
              suppliers={store.suppliers}
              branches={store.branches}
              movements={store.stockMovements}
              activeBranchId={store.activeBranch?.id}
              canAdjustStock={store.permissions.canAdjustStock}
              canRegisterEntry={store.permissions.canOperatePurchases}
              onNavigatePurchases={() => setActiveRoute('purchases')}
              onRecordMovement={store.recordStockMovement}
            />
          )}

          {effectiveRoute === 'suppliers' && store.permissions.canAccessSuppliers && (
            <SuppliersView
              suppliers={store.suppliers}
              onSaveSupplier={store.saveSupplier}
              onDeleteSupplier={store.deleteSupplier}
            />
          )}

          {effectiveRoute === 'hr' && store.permissions.canAccessHR && (
            <HrPayrollView
              currentUser={store.currentUser}
              company={store.activeCompany}
              branches={store.branches}
              activeBranchId={store.activeBranch?.id}
              employees={store.employees}
              attendanceRecords={store.attendanceRecords}
              payrollRuns={store.payrollRuns}
              financialAccounts={store.financialAccounts}
              onSaveEmployee={store.saveEmployee}
              onDeleteEmployee={store.deleteEmployee}
              onRecordAttendance={store.recordAttendance}
              onDeleteAttendance={store.deleteAttendance}
              onSavePayrollRun={store.savePayrollRun}
              onPayPayrollRun={store.payPayrollRun}
              onDeletePayrollRun={store.deletePayrollRun}
            />
          )}

          {effectiveRoute === 'reports' && store.permissions.canAccessReports && (
            <ReportsExportView
              currentUser={store.currentUser}
              company={store.activeCompany}
              branches={store.branches}
              activeBranchId={store.activeBranch?.id}
              invoices={store.invoices}
              products={store.products}
              stockMovements={store.stockMovements}
              financialTransactions={store.financialTransactions}
              suppliers={store.suppliers}
              payrollRuns={store.payrollRuns}
            />
          )}

          {effectiveRoute === 'branches_sellers' &&
            store.permissions.canManageBranchesAndTeam && (
              <BranchesSellersView
                currentUser={store.currentUser}
                branches={store.branches}
                users={store.users}
                invoices={store.invoices}
                activeBranchId={store.activeBranch?.id}
                onSwitchBranch={store.switchBranch}
                onSaveBranch={store.saveBranch}
                onDeleteBranch={store.deleteBranch}
                onSaveUser={store.saveUser}
                onDeleteUser={store.deleteUser}
              />
            )}

          {effectiveRoute === 'saft' && store.permissions.canAccessSaft && (
            <SaftExportView
              company={store.activeCompany}
              invoices={store.invoices}
              receipts={store.receipts}
              canAccessFinance={store.permissions.canAccessFinance}
              onCreateTaxPayable={({ description, amount, category, reference }) => {
                const defaultAcc = store.financialAccounts[0];
                store.saveFinancialTransaction({
                  branchId: store.activeBranch?.id,
                  accountId: defaultAcc?.id || '',
                  type: 'DESPESA',
                  category,
                  description,
                  entityName: category === 'SALARIOS' ? 'INSS Angola' : 'AGT — Administração Geral Tributária',
                  amount,
                  date: getTodayISO(),
                  status: 'PENDENTE',
                  paymentMethod: 'TRANSFERENCIA',
                  reference,
                });
              }}
            />
          )}

          {effectiveRoute === 'settings' && store.permissions.canAccessCompanySettings && (
            <CompanySettingsView
              company={store.activeCompany}
              companies={store.companies}
              canManageCompanies={store.permissions.canManageCompanies}
              onOpenSuperAdminCompanies={() => setActiveRoute('super_admin_companies')}
              cloudSyncStatus={store.cloudSyncStatus}
              cloudSyncError={store.cloudSyncError}
              hasLegacyLocalData={store.hasLegacyLocalData}
              onSyncNow={store.syncNowWithCloud}
              onImportLegacyLocal={store.importLegacyLocalDataToCloud}
              onUpdateCompany={store.updateActiveCompany}
              onCreateCompany={store.createNewCompany}
              onSwitchCompany={store.switchCompany}
              onExportBackup={store.exportFullBackupJson}
              onImportBackup={store.importFullBackupJson}
              onClearDocuments={store.clearCompanyDocuments}
              onResetDemo={store.resetToDemoData}
            />
          )}
        </main>
      </div>

      {store.permissions.canOperateSales && editorState.open && (
        <ModalErrorBoundary onClose={() => setEditorState({ open: false })}>
          <InvoiceEditorModal
            currentUser={store.currentUser}
            company={store.activeCompany}
            branches={store.branches}
            activeBranch={store.activeBranch}
            sellers={store.sellers}
            clients={store.clients}
            products={store.products}
            initialDocType={editorState.docType}
            creditNoteSource={editorState.creditSource}
            onClose={() => setEditorState({ open: false })}
            onQuickCreateClient={(data) => store.saveClient(data)}
            onSubmit={(payload) => {
              const created = store.createInvoice(payload);
              setEditorState({ open: false });
              if (created && created.status !== 'RASCUNHO') {
                setPreviewInvoice(created);
              }
              return created;
            }}
          />
        </ModalErrorBoundary>
      )}

      {store.permissions.canOperateSales && previewInvoice && (
        <ModalErrorBoundary onClose={() => setPreviewInvoice(null)}>
          <InvoicePreviewModal
            company={store.activeCompany}
            invoice={
              store.invoices.find((i) => i.id === previewInvoice.id) ?? previewInvoice
            }
            onClose={() => setPreviewInvoice(null)}
            onIssueReceipt={(inv) => {
              setPreviewInvoice(null);
              setReceiptTarget(inv);
            }}
            onConvertProforma={(inv, targetType) => {
              const converted = store.convertProformaToFiscal(inv.id, targetType);
              if (converted) setPreviewInvoice(converted);
            }}
          />
        </ModalErrorBoundary>
      )}

      {store.permissions.canOperateSales && previewReceipt && (
        <ModalErrorBoundary onClose={() => setPreviewReceipt(null)}>
          <ReceiptPreviewModal
            company={store.activeCompany}
            receipt={previewReceipt}
            onClose={() => setPreviewReceipt(null)}
          />
        </ModalErrorBoundary>
      )}

      {store.permissions.canOperateSales && receiptTarget && (
        <ModalErrorBoundary onClose={() => setReceiptTarget(null)}>
          <ReceiptModal
            invoice={receiptTarget}
            nextReceiptNumber={`RC ${store.activeCompany.invoiceSeries || '2026'}/${store.activeCompany.nextNumbers?.RC ?? 1}`}
            onClose={() => setReceiptTarget(null)}
            onSubmit={(params) => {
              const created = store.issueReceipt(params);
              setReceiptTarget(null);
              if (created) setPreviewReceipt(created);
            }}
          />
        </ModalErrorBoundary>
      )}

      <MobileBottomNav
        activeRoute={effectiveRoute}
        isSuperAdmin={store.permissions.isSuperAdmin}
        canAccessDashboard={store.permissions.canAccessDashboard}
        canOperatePurchases={store.permissions.canOperatePurchases}
        onNavigate={handleNavigate}
        onOpenMore={() => setMobileMenuOpen(true)}
      />

      <CommandPaletteModal
        open={commandPaletteOpen}
        permissions={store.permissions}
        companies={store.companies}
        companyAdmins={store.allCompanyAdmins}
        invoices={store.invoices}
        clients={store.clients}
        products={store.products}
        onClose={() => setCommandPaletteOpen(false)}
        onNavigate={handleNavigate}
        onCreateInvoice={openNewInvoiceEditor}
        onPreviewInvoice={setPreviewInvoice}
      />

      <KeyboardShortcutsModal
        open={shortcutsOpen}
        permissions={store.permissions}
        onClose={() => setShortcutsOpen(false)}
      />
      <OfflineIndicator />
    </div>
  );
}
