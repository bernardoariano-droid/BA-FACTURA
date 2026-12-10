import { useEffect, useMemo, useState } from 'react';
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
import { InvoiceEditorModal } from './components/InvoiceEditorModal';
import { InvoicePreviewModal } from './components/InvoicePreviewModal';
import { InvoicesView } from './components/InvoicesView';
import { ProductsView } from './components/ProductsView';
import { ReceiptModal } from './components/ReceiptModal';
import { ReceiptPreviewModal } from './components/ReceiptPreviewModal';
import { ReceiptsView } from './components/ReceiptsView';
import { SaftExportView } from './components/SaftExportView';
import { MobileBottomNav, Sidebar } from './components/Sidebar';
import { StockView } from './components/StockView';
import { SuppliersView } from './components/SuppliersView';
import { TopHeader } from './components/TopHeader';
import { useBillingStore } from './hooks/useBillingStore';
import type { ActiveRoute, Invoice, InvoiceDocType, Receipt } from './types/billing';
import { getTodayISO } from './utils/formatters';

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
    switch (route) {
      case 'dashboard':
        return store.permissions.canAccessDashboard;
      case 'finance':
        return store.permissions.canAccessFinance;
      case 'products':
        return store.permissions.canManageProducts;
      case 'suppliers':
        return store.permissions.canAccessSuppliers;
      case 'branches_sellers':
        return store.permissions.canManageBranchesAndTeam;
      case 'saft':
        return store.permissions.canAccessSaft;
      case 'settings':
        return store.permissions.canAccessCompanySettings;
      default:
        return true;
    }
  };

  const fallbackRoute: ActiveRoute = store.permissions.canAccessDashboard
    ? 'dashboard'
    : 'invoices';

  const effectiveRoute: ActiveRoute = isRouteAllowed(activeRoute)
    ? activeRoute
    : fallbackRoute;

  useEffect(() => {
    if (store.currentUser) {
      setActiveRoute(
        store.permissions.canAccessDashboard ? 'dashboard' : 'invoices'
      );
    }
  }, [store.currentUser?.id, store.permissions.canAccessDashboard]);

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

  if (!store.currentUser) {
    return (
      <AuthGateScreen
        hasAdminAccount={store.hasAdminAccount}
        defaultCompany={store.activeCompany}
        onSetupAdmin={store.setupInitialAdmin}
        onLogin={store.loginWithEmailPassword}
        onResetAdminPassword={store.resetAdminPasswordByNif}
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
    setEditorState({ open: true, docType, creditSource: null });
  };

  const openCreditNoteEditor = (sourceInvoice: Invoice) => {
    setEditorState({ open: true, docType: 'NC', creditSource: sourceInvoice });
  };

  const handleNavigate = (route: ActiveRoute) => {
    if (isRouteAllowed(route)) {
      setActiveRoute(route);
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F1F5F9] text-slate-900">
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

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-20 lg:pb-8 max-w-[1440px] w-full mx-auto no-print">
          {effectiveRoute === 'dashboard' && store.permissions.canAccessDashboard && (
            <DashboardView
              company={store.activeCompany}
              activeBranch={store.activeBranch}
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

          {effectiveRoute === 'invoices' && (
            <InvoicesView
              invoices={store.invoices}
              receipts={store.receipts}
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

          {effectiveRoute === 'receipts' && (
            <ReceiptsView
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

          {effectiveRoute === 'clients' && (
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

          {effectiveRoute === 'stock' && (
            <StockView
              products={store.products}
              suppliers={store.suppliers}
              branches={store.branches}
              movements={store.stockMovements}
              activeBranchId={store.activeBranch?.id}
              canAdjustStock={store.permissions.canAdjustStock}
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

      {editorState.open && (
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
            if (created.status !== 'RASCUNHO') {
              setPreviewInvoice(created);
            }
            return created;
          }}
        />
      )}

      {previewInvoice && (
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
      )}

      {previewReceipt && (
        <ReceiptPreviewModal
          company={store.activeCompany}
          receipt={previewReceipt}
          onClose={() => setPreviewReceipt(null)}
        />
      )}

      {receiptTarget && (
        <ReceiptModal
          invoice={receiptTarget}
          nextReceiptNumber={`RC ${store.activeCompany.invoiceSeries}/${store.activeCompany.nextNumbers.RC ?? 1}`}
          onClose={() => setReceiptTarget(null)}
          onSubmit={(params) => {
            const created = store.issueReceipt(params);
            setReceiptTarget(null);
            if (created) setPreviewReceipt(created);
          }}
        />
      )}

      <MobileBottomNav
        activeRoute={effectiveRoute}
        canAccessDashboard={store.permissions.canAccessDashboard}
        onNavigate={handleNavigate}
        onOpenMore={() => setMobileMenuOpen(true)}
      />

      <CommandPaletteModal
        open={commandPaletteOpen}
        permissions={store.permissions}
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
        onClose={() => setShortcutsOpen(false)}
      />
      <OfflineIndicator />
    </div>
  );
}
