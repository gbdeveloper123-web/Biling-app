import React, { useState, useEffect } from 'react';
import { ShopProvider, useShop, AppView } from './context/ShopContext';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { QuickPanel } from './components/QuickPanel';
import { NotificationDrawer } from './components/NotificationDrawer';
import { InvoicePrintModal } from './components/InvoicePrintModal';
import { OnboardingModal } from './components/OnboardingModal';
import { QuickAddModal } from './components/QuickAddModal';
import { DraggableQuickAddButton } from './components/DraggableQuickAddButton';
import { TaskCelebrationToast } from './components/TaskCelebrationToast';

// Views
import { DashboardView } from './views/DashboardView';
import { BillingView } from './views/BillingView';
import { InvoicesView } from './views/InvoicesView';
import { QuotationsView } from './views/QuotationsView';
import { InventoryView } from './views/InventoryView';
import { CustomersView } from './views/CustomersView';
import { SuppliersView } from './views/SuppliersView';
import { KhataView } from './views/KhataView';
import { PurchasesView } from './views/PurchasesView';
import { ExpensesView } from './views/ExpensesView';
import { ReturnsView } from './views/ReturnsView';
import { ReportsView } from './views/ReportsView';
import { GstView } from './views/GstView';
import { BarcodeManagementView } from './views/BarcodeManagementView';
import { AiAssistantView } from './views/AiAssistantView';
import { StaffView } from './views/StaffView';
import { SettingsView } from './views/SettingsView';
import { SuperAdminView } from './views/SuperAdminView';
import { CartView } from './views/CartView';
import { OrdersView } from './views/OrdersView';
import { SubscriptionView } from './views/SubscriptionView';
import { AddOnsView } from './views/AddOnsView';
import { UsageLimitsView } from './views/UsageLimitsView';
import { PaymentHistoryView } from './views/PaymentHistoryView';
import { SupportView } from './views/SupportView';
import { ReferralsView } from './views/ReferralsView';
import { LegalPoliciesView } from './views/LegalPoliciesView';
import { AuthView } from './views/auth/AuthView';
import { BusinessOnboardingView } from './views/auth/BusinessOnboardingView';
import { LandingView } from './views/LandingView';
import { AdditionalWorkView } from './views/AdditionalWorkView';
import { BranchManagementView } from './views/BranchManagementView';
import {
  resolveLegalPolicyFromPathname,
  CURRENT_LEGAL_POLICY_VERSION,
} from './data/legalPoliciesData';

// Mobile Bottom Nav Icons
import {
  LayoutDashboard,
  CreditCard,
  Boxes,
  BookOpen,
  BarChart3,
  Plus,
  Menu,
  ShoppingCart,
  X,
  Home,
  FileText,
  User,
} from 'lucide-react';

const AppContent: React.FC = () => {
  const {
    activeView,
    setActiveView,
    selectedInvoiceForPrint,
    setSelectedInvoiceForPrint,
    authUser,
    isAuthenticated,
    authChecked,
    loginUser,
    logoutUser,
    completeOnboardingUser,
    cartToast,
    dismissCartToast,
    activeNotificationToast,
    dismissNotificationToast,
    cartCount,
    isCurrentStaffOwner,
    hasPermission,
    currentStaff,
    staff,
    setCurrentStaff,
    business,
    updateBusiness,
    subscriptionLifecycle,
    openDataMigrationWorkspace,
  } = useShop();

  const [isSidebarMobileOpen, setIsSidebarMobileOpen] = useState(false);
  const [isNotifDrawerOpen, setIsNotifDrawerOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [publicAuthMode, setPublicAuthMode] = useState<'landing' | 'login' | 'signup'>('landing');
  const [currentPathname, setCurrentPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [pendingReconsentVersion, setPendingReconsentVersion] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      setPublicAuthMode('landing');
    }
  }, [isAuthenticated]);

  // Listen to browser URL changes (direct URL access, refresh, back/forward buttons)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncFromUrl = () => {
      const nextPathname = window.location.pathname;
      setCurrentPathname((prev) => (prev === nextPathname ? prev : nextPathname));
      if (!nextPathname.startsWith('/legal')) {
        const params = new URLSearchParams(window.location.search);
        const viewParam = params.get('view') as AppView | null;
        if (viewParam) {
          setActiveView(viewParam);
        }
      }
    };
    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, [setActiveView]);

  // Keep URL query parameter synchronized with activeView for bookmarking, refresh & back/forward navigation
  useEffect(() => {
    if (typeof window === 'undefined' || !isAuthenticated) return;
    if (window.location.pathname.startsWith('/legal')) return;
    const params = new URLSearchParams(window.location.search);
    const currentViewParam = params.get('view') || 'dashboard';
    if (currentViewParam !== activeView) {
      const nextUrl = activeView === 'dashboard' ? '/' : `/?view=${activeView}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [activeView, isAuthenticated]);

  // Check if material Terms & Conditions update requires re-consent for existing authenticated user
  useEffect(() => {
    if (!isAuthenticated) return;
    fetch('/api/compliance/bootstrap')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.requiresReconsent && data?.activePolicyVersion) {
          try {
            const saved = localStorage.getItem('vyaparrise_legal_consent_v2');
            const parsed = saved ? JSON.parse(saved) : null;
            const userAcceptedVer =
              parsed?.acceptedTermsVersion || parsed?.policyVersion || '';
            if (userAcceptedVer !== data.activePolicyVersion) {
              setPendingReconsentVersion(data.activePolicyVersion);
            }
          } catch {
            setPendingReconsentVersion(data.activePolicyVersion);
          }
        }
      })
      .catch(() => {});
  }, [isAuthenticated]);

  // Global Keyboard Shortcuts (Ctrl+N, Ctrl+K, Ctrl+P)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl/Cmd + N -> New Invoice
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setActiveView('billing');
      }
      // Ctrl/Cmd + P -> Print
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'p') {
        if (!selectedInvoiceForPrint) {
          // If invoice isn't open, default behavior or print window
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setActiveView, selectedInvoiceForPrint]);

  // View routing with Tenant-Scoped RBAC guard (Owner always has 100% access)
  const renderView = () => {
    const viewModuleMap: Partial<Record<AppView, any>> = {
      dashboard: 'dashboard',
      billing: 'billing',
      invoices: 'invoices',
      quotations: 'quotations',
      purchases: 'purchases',
      inventory: 'inventory',
      barcode_manager: 'inventory',
      customers: 'customers',
      suppliers: 'suppliers',
      khata: 'khata',
      expenses: 'expenses',
      returns: 'returns',
      orders: 'orders',
      reports: 'reports',
      gst: 'gst',
      cart: 'settings',
      subscription: 'settings',
      addons: 'settings',
      usage_limits: 'settings',
      payment_history: 'settings',
      referrals: 'settings',
      settings: 'settings',
      additional_work: 'settings',
      data_migration: 'settings',
      branches: 'settings',
      companies: 'settings',
    };

    const mappedMod = viewModuleMap[activeView];
    if (
      !isCurrentStaffOwner &&
      mappedMod &&
      !hasPermission(mappedMod, 'view')
    ) {
      const ownerProfile = staff.find((s) => s.isOwner || s.role === 'owner');
      const roleLabels = (currentStaff.roles || [currentStaff.role]).join(' + ');
      return (
        <div className="vy-view-container py-16 flex items-center justify-center">
          <div className="max-w-lg w-full p-6 rounded-3xl bg-white dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642] shadow-lg text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-rose-500/10 text-rose-600 flex items-center justify-center mx-auto font-black text-xl">
              !
            </div>
            <div className="space-y-1.5">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-rose-500/10 text-rose-600 dark:text-rose-400">
                Tenant RBAC Policy • {business.name} ({business.id})
              </span>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                Module Restricted for Role: {roleLabels.toUpperCase()}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Your current active staff session (<strong>{currentStaff.name}</strong>) does not have <strong>View</strong> permission for the <strong>{mappedMod.toUpperCase()}</strong> module under this tenant&apos;s RBAC configuration.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveView('dashboard')}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-white text-xs font-bold cursor-pointer"
              >
                Go to Dashboard
              </button>
              <button
                type="button"
                onClick={() => setActiveView('staff')}
                className="px-4 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-bold cursor-pointer"
              >
                Open RBAC &amp; Role Configurator
              </button>
              {ownerProfile && (
                <button
                  type="button"
                  onClick={() => setCurrentStaff(ownerProfile)}
                  className="px-4 py-2 rounded-xl bg-amber-500 text-white text-xs font-bold cursor-pointer"
                >
                  Switch to Owner ({ownerProfile.name})
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }

    switch (activeView) {
      case 'dashboard':
        return <DashboardView />;
      case 'billing':
        return <BillingView />;
      case 'invoices':
        return <InvoicesView />;
      case 'quotations':
        return <QuotationsView />;
      case 'inventory':
        return <InventoryView />;
      case 'customers':
        return <CustomersView />;
      case 'suppliers':
        return <SuppliersView />;
      case 'khata':
        return <KhataView />;
      case 'purchases':
        return <PurchasesView />;
      case 'expenses':
        return <ExpensesView />;
      case 'returns':
        return <ReturnsView />;
      case 'reports':
        return <ReportsView />;
      case 'gst':
        return <GstView />;
      case 'barcode_manager':
        return <BarcodeManagementView />;
      case 'ai_assistant':
        return <AiAssistantView />;
      case 'orders':
        return <OrdersView />;
      case 'staff':
        return <StaffView />;
      case 'settings':
        return <SettingsView />;
      case 'cart':
        return <CartView />;
      case 'subscription':
        return <SubscriptionView />;
      case 'addons':
        return <AddOnsView />;
      case 'usage_limits':
        return <UsageLimitsView />;
      case 'payment_history':
        return <PaymentHistoryView />;
      case 'additional_work':
        return <AdditionalWorkView />;
      case 'companies':
      case 'branches':
        return <BranchManagementView />;
      case 'support':
        return <SupportView />;
      case 'referrals':
        return <ReferralsView />;
      case 'legal':
        return <AdditionalWorkView forcedSection="legal" />;
      case 'data_migration':
        return <AdditionalWorkView forcedSection="data_migration" />;
      case 'super_admin':
        return <SuperAdminView />;
      case 'notifications':
        return <SupportView />;
      default:
        return <DashboardView />;
    }
  };

  // ===========================================================================
  // 0. 11-POLICY LEGAL ROUTE SKELETON
  // - /legal/terms-and-conditions -> Policy 01 (Fully functional 24-section Terms & Conditions)
  // - /legal/privacy-policy -> Policy 02 (Unpublished view)
  // - /legal/subscription-payment-policy -> Policy 03 (Unpublished view)
  // - /legal/cancellation-refund-policy -> Policy 04 (Unpublished view)
  // - /legal/acceptable-use-policy -> Policy 05 (Unpublished view)
  // - /legal/software-licence-ip-policy -> Policy 06 (Unpublished view)
  // - /legal/gst-accounting-ai-disclaimer -> Policy 07 (Unpublished view)
  // - /legal/grievance-policy -> Policy 08 (Unpublished view)
  // - /legal/data-processing-agreement -> Policy 09 (Unpublished view)
  // - /legal/cookie-policy -> Policy 10 (Unpublished view)
  // - /legal/service-availability-policy -> Policy 11 (Unpublished view)
  // - /legal -> Central 11-Policy Legal Directory Index
  // ===========================================================================
  const resolvedLegalRoute = resolveLegalPolicyFromPathname(currentPathname);
  if (resolvedLegalRoute.isLegalRoute) {
    return (
      <LegalPoliciesView
        initialPolicyId={resolvedLegalRoute.policy.id}
        onBack={() => {
          if (typeof window !== 'undefined') {
            window.history.pushState({}, '', '/');
            setCurrentPathname('/');
          }
          if (isAuthenticated && activeView === 'legal') {
            setActiveView('dashboard');
          }
        }}
        backLabel={
          isAuthenticated
            ? 'Back to VYAPARRISE Workspace'
            : publicAuthMode === 'signup'
            ? 'Back to Sign Up'
            : publicAuthMode === 'login'
            ? 'Back to Login'
            : 'Back to Home'
        }
        businessId={business.id}
        businessName={business.name}
        userName={business.ownerName}
        userEmail={business.email}
        userPhone={business.phone}
      />
    );
  }

  // 1. If user is not authenticated:
  // Show Public Landing Page by default. If user clicks Login or Get Started, render AuthView.
  if (!isAuthenticated) {
    if (publicAuthMode === 'landing') {
      return (
        <LandingView
          onLogin={() => setPublicAuthMode('login')}
          onSignUp={() => setPublicAuthMode('signup')}
        />
      );
    }

    return (
      <AuthView
        initialMode={publicAuthMode}
        onBackToLanding={() => setPublicAuthMode('landing')}
        onSuccess={(user, token) => {
          loginUser(user, token);
          if (user.role === 'super_admin') {
            setActiveView('super_admin');
          } else {
            setActiveView('dashboard');
          }
        }}
        onSuperAdminRoute={() => {
          setActiveView('super_admin');
        }}
      />
    );
  }

  // 2. If authenticated and business onboarding is incomplete, render the 5-step onboarding
  if (authUser && !authUser.onboardingComplete) {
    return (
      <BusinessOnboardingView
        user={authUser}
        onComplete={async (payload) => {
          await completeOnboardingUser(payload);
          if (payload.migrationPreference === 'import_data') {
            openDataMigrationWorkspace('import');
          } else if (payload.migrationPreference === 'opening_balances') {
            openDataMigrationWorkspace('opening_balances');
          } else {
            setActiveView('dashboard');
          }
        }}
      />
    );
  }

  // 3. If Super Admin Portal is active, render the dedicated, secure full-screen control center
  if (activeView === 'super_admin') {
    return <SuperAdminView onExit={() => setActiveView('dashboard')} />;
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#F5F6FA] dark:bg-[#0F1419] text-[#1E272E] dark:text-[#F5F6FA] font-sans relative">
      {/* 1. Left Sidebar */}
      <Sidebar
        isOpenMobile={isSidebarMobileOpen}
        onCloseMobile={() => setIsSidebarMobileOpen(false)}
      />

      {/* 2. Main Body (Header + Full-Width Content) */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative z-10 bg-transparent">
        {/* Top Header */}
        <Header
          onToggleSidebarMobile={() => setIsSidebarMobileOpen(true)}
          onOpenNotifications={() => setIsNotifDrawerOpen(true)}
        />

        {/* Material Policy 01 Update Re-Consent Banner */}
        {pendingReconsentVersion && (
          <div className="px-4 py-2.5 bg-[#0984E3] text-white text-xs font-bold flex flex-wrap items-center justify-between gap-2 shadow-xs z-20 print:hidden">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-white text-[#0984E3] text-[10px] font-black uppercase">
                Policy 01 Updated ({pendingReconsentVersion})
              </span>
              <span>
                We have published an updated version of the VYAPARRISE Terms &amp; Conditions ({pendingReconsentVersion}). Please review and accept the updated terms.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  window.history.pushState({}, '', '/legal/terms-and-conditions');
                  setCurrentPathname('/legal/terms-and-conditions');
                }}
                className="px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold cursor-pointer"
              >
                Read Updated Terms
              </button>
              <button
                type="button"
                onClick={() => {
                  const payload = {
                    userId: authUser?.id || business.id,
                    businessId: business.id,
                    identifier: business.email || business.phone || 'merchant',
                    accountReference: business.email || business.phone || 'merchant',
                    userName: business.ownerName,
                    policyVersion: pendingReconsentVersion || CURRENT_LEGAL_POLICY_VERSION,
                    acceptedTermsVersion: pendingReconsentVersion || CURRENT_LEGAL_POLICY_VERSION,
                    acceptedPrivacyVersion: 'unpublished',
                    acceptedTermsAndPrivacy: true,
                    confirmedMinimumAge18: true,
                    optionalMarketingConsent: false,
                    acceptanceMethod: 'policy_update_reconsent_banner',
                    acceptedAt: new Date().toISOString(),
                    source: 'policy_update_reconsent' as const,
                  };
                  try {
                    localStorage.setItem('vyaparrise_legal_consent_v2', JSON.stringify(payload));
                    fetch('/api/compliance/consents', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(payload),
                    }).catch(() => {});
                  } catch {
                    // ignore
                  }
                  setPendingReconsentVersion(null);
                }}
                className="px-3 py-1 rounded-lg bg-white text-[#0984E3] text-[11px] font-black hover:bg-slate-100 cursor-pointer"
              >
                Accept Updated Terms &amp; Conditions
              </button>
            </div>
          </div>
        )}

        {/* Global 1-Week (7-Day) Subscription Expiry Grace / Read-Only Access Banner (Hidden for Paid Active Plans & Dismissible) */}
        {subscriptionLifecycle.shouldShowExpiryBanner && !subscriptionLifecycle.isPaidPlan && (
          <div className="px-4 py-2 bg-amber-500 text-white text-xs font-bold flex flex-wrap items-center justify-between gap-2 shadow-xs z-20 print:hidden">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded bg-slate-900 text-white text-[10px] font-black uppercase tracking-wide">
                {subscriptionLifecycle.state === 'read_only_7d'
                  ? `${subscriptionLifecycle.readOnlyDaysRemaining} ${
                      subscriptionLifecycle.readOnlyDaysRemaining === 1 ? 'Day' : 'Days'
                    } Left (1 Week / 7 Days Grace)`
                  : 'Subscription Plan Expired (0 Days Left)'}
              </span>
              <span>
                {subscriptionLifecycle.state === 'read_only_7d'
                  ? `Plan Expired — 1 Week (7 Days) Grace Period Active: ${
                      subscriptionLifecycle.readOnlyDaysRemaining
                    } ${
                      subscriptionLifecycle.readOnlyDaysRemaining === 1 ? 'Day' : 'Days'
                    } Left to view and export invoices, ledgers, and GST reports. Renew anytime to restore full billing.`
                  : 'Your 1-Week (7 Days) post-expiry grace period has ended. Please renew your subscription plan to continue.'}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveView('subscription')}
                className="px-3 py-1 rounded-lg bg-white text-slate-900 text-[11px] font-black hover:bg-slate-100 cursor-pointer shrink-0 transition"
              >
                Renew Subscription →
              </button>
              <button
                type="button"
                onClick={() => subscriptionLifecycle.dismissExpiryBanner()}
                title="Hide this expiry notification banner"
                className="px-2.5 py-1 rounded-lg bg-slate-900/25 hover:bg-slate-900/40 text-white text-[11px] font-bold cursor-pointer shrink-0 transition"
              >
                ✕ Hide
              </button>
            </div>
          </div>
        )}

        {/* Global 30-Day No-Login Scheduled Account Deletion Banner */}
        {business.accountDeletionState?.status === 'scheduled_for_deletion' && (
          <div className="px-4 py-2 bg-rose-600 text-white text-xs font-bold flex flex-wrap items-center justify-between gap-2 shadow-xs z-20 print:hidden">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-white text-rose-700 text-[10px] font-black uppercase">
                Account Deletion Scheduled (30-Day No-Login Rule)
              </span>
              <span>
                If you do not log in within 30 days (before{' '}
                {new Date(
                  business.accountDeletionState.scheduledPermanentDeletionAt
                ).toLocaleDateString('en-IN')}
                ), this account will be permanently deleted.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const nowIso = new Date().toISOString();
                  updateBusiness({
                    accountDeletionState: {
                      ...business.accountDeletionState!,
                      status: 'active',
                      lastLoginAt: nowIso,
                      lastActivityAt: nowIso,
                      cancelledAt: nowIso,
                    },
                  });
                }}
                className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-black cursor-pointer"
              >
                Cancel Deletion &amp; Keep Active
              </button>
              <button
                type="button"
                onClick={logoutUser}
                className="px-3 py-1 rounded-lg bg-white text-rose-700 text-[11px] font-black hover:bg-rose-50 cursor-pointer"
              >
                Log Out
              </button>
            </div>
          </div>
        )}

        {/* Viewport Area — Full Width with Zero Clutter */}
        <div className="flex-1 flex min-h-0 overflow-hidden relative bg-transparent">
          {/* Main Scrollable View */}
          <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden bg-transparent">
            <div key={activeView} className="w-full min-h-full pb-20 lg:pb-2">
              {renderView()}
            </div>
          </main>
        </div>

        {/* Mobile Reference 5-Circle Floating White Pill Navigation Dock (Matches Images 1 & 3) */}
        <div className="fixed bottom-3 inset-x-4 z-40 lg:hidden flex justify-center pointer-events-none print:hidden">
          <nav className="pointer-events-auto max-w-[330px] w-full bg-white/95 dark:bg-[#172231]/95 backdrop-blur-xl border border-white dark:border-slate-700/80 rounded-full shadow-[0_12px_34px_rgba(15,23,42,0.12)] p-1.5 flex items-center justify-between">
            {/* 1. Home / Dashboard */}
            <button
              type="button"
              onClick={() => setActiveView('dashboard')}
              className={`w-11 h-11 rounded-full flex items-center justify-center transition-all duration-200 active:scale-95 cursor-pointer ${
                activeView === 'dashboard'
                  ? 'bg-[#181C24] dark:bg-[#2563EB] text-white shadow-md'
                  : 'bg-[#F8FAFC] dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
              aria-label="Dashboard"
              title="Home Dashboard"
            >
              <Home className="w-4.5 h-4.5 stroke-[2.2]" />
            </button>

            {/* 2. Analytics & Reports */}
            <button
              type="button"
              onClick={() => setActiveView('reports')}
              className={`w-11 h-11 rounded-full flex items-center justify-center transition-all duration-200 active:scale-95 cursor-pointer ${
                activeView === 'reports' || activeView === 'gst' || activeView === 'ai_assistant'
                  ? 'bg-[#181C24] dark:bg-[#2563EB] text-white shadow-md'
                  : 'bg-[#F8FAFC] dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
              aria-label="Analytics & Reports"
              title="Analytics & Reports"
            >
              <BarChart3 className="w-4.5 h-4.5 stroke-[2.2]" />
            </button>

            {/* 3. Billing & Orders / Invoices */}
            <button
              type="button"
              onClick={() => setActiveView('billing')}
              className={`w-11 h-11 rounded-full flex items-center justify-center transition-all duration-200 active:scale-95 cursor-pointer ${
                activeView === 'billing' || activeView === 'invoices' || activeView === 'quotations'
                  ? 'bg-[#181C24] dark:bg-[#2563EB] text-white shadow-md'
                  : 'bg-[#F8FAFC] dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
              aria-label="Quick Billing & Orders"
              title="Quick Billing & Orders"
            >
              <FileText className="w-4.5 h-4.5 stroke-[2.2]" />
            </button>

            {/* 4. Customers & Khata Profile */}
            <button
              type="button"
              onClick={() => setActiveView('customers')}
              className={`w-11 h-11 rounded-full flex items-center justify-center transition-all duration-200 active:scale-95 cursor-pointer ${
                activeView === 'customers' || activeView === 'khata' || activeView === 'suppliers'
                  ? 'bg-[#181C24] dark:bg-[#2563EB] text-white shadow-md'
                  : 'bg-[#F8FAFC] dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
              aria-label="Customers & Khata"
              title="Customers & Khata"
            >
              <User className="w-4.5 h-4.5 stroke-[2.2]" />
            </button>

            {/* 5. Menu / All Modules Drawer */}
            <button
              type="button"
              onClick={() => setIsSidebarMobileOpen(true)}
              className={`w-11 h-11 rounded-full flex items-center justify-center transition-all duration-200 active:scale-95 cursor-pointer ${
                isSidebarMobileOpen ||
                activeView === 'settings' ||
                activeView === 'inventory' ||
                activeView === 'additional_work' ||
                activeView === 'data_migration' ||
                activeView === 'branches' ||
                activeView === 'companies' ||
                activeView === 'legal'
                  ? 'bg-[#181C24] dark:bg-[#2563EB] text-white shadow-md'
                  : 'bg-[#F8FAFC] dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
              aria-label="All Modules Menu"
              title="All Modules Menu"
            >
              <Menu className="w-4.5 h-4.5 stroke-[2.2]" />
            </button>
          </nav>
        </div>
      </div>

      {/* Global Modals & Drawers */}
      {selectedInvoiceForPrint && (
        <InvoicePrintModal
          invoice={selectedInvoiceForPrint}
          onClose={() => setSelectedInvoiceForPrint(null)}
        />
      )}

      <NotificationDrawer
        isOpen={isNotifDrawerOpen}
        onClose={() => setIsNotifDrawerOpen(false)}
      />

      <OnboardingModal
        isOpen={isOnboardingOpen}
        onClose={() => setIsOnboardingOpen(false)}
      />

      {/* Free-floating draggable Quick Action button on desktop */}
      <DraggableQuickAddButton onClick={() => setIsQuickAddOpen(true)} />

      <QuickAddModal
        isOpen={isQuickAddOpen}
        onClose={() => setIsQuickAddOpen(false)}
        onOpenAddProduct={() => setActiveView('inventory')}
      />

      {/* Global Animated Cart Toast Notification */}
      {cartToast?.show && (
        <div className="fixed bottom-20 right-4 sm:bottom-6 sm:right-6 z-50 flex items-center gap-3 p-3.5 sm:p-4 rounded-2xl bg-[#182026] text-white border border-[#0984E3]/40 shadow-2xl animate-in slide-in-from-bottom-5">
          <div className="p-2 rounded-xl bg-gradient-to-r from-[#0984E3] to-[#00CEC9] text-white shrink-0">
            <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-white">{cartToast.message}</p>
            <p className="text-[11px] text-slate-400">Total items in cart: {cartCount}</p>
          </div>
          <button
            onClick={() => {
              dismissCartToast();
              setActiveView('cart');
            }}
            className="ml-2 px-3 py-1.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-xs font-bold text-white shadow-xs cursor-pointer whitespace-nowrap"
          >
            View Cart
          </button>
          <button
            onClick={dismissCartToast}
            className="p-1 text-slate-400 hover:text-white rounded-lg cursor-pointer"
            aria-label="Dismiss Notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Unobtrusive Real-Time Business Event Toast */}
      {activeNotificationToast && !cartToast?.show && (
        <div className="fixed top-14 right-3 sm:top-16 sm:right-5 z-50 max-w-xs sm:max-w-sm w-full p-2.5 sm:p-3 rounded-xl bg-[#182026]/95 backdrop-blur-md text-white border border-[#0984E3]/40 shadow-xl flex items-start gap-2.5 animate-in slide-in-from-top-3">
          <div
            className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
              activeNotificationToast.type === 'low_stock'
                ? 'bg-rose-500'
                : activeNotificationToast.type === 'payment_due'
                ? 'bg-amber-400'
                : activeNotificationToast.type === 'payment_received' ||
                  activeNotificationToast.type === 'invoice_created'
                ? 'bg-emerald-400'
                : 'bg-[#00CEC9]'
            }`}
          />
          <div
            onClick={() => {
              if (activeNotificationToast.link) {
                setActiveView(activeNotificationToast.link as AppView);
              }
              dismissNotificationToast();
            }}
            className="flex-1 min-w-0 cursor-pointer"
          >
            <p className="text-[11px] sm:text-xs font-bold text-white truncate">
              {activeNotificationToast.title}
            </p>
            <p className="text-[10px] sm:text-[11px] text-slate-300 line-clamp-2 mt-0.5">
              {activeNotificationToast.message}
            </p>
          </div>
          <button
            type="button"
            onClick={dismissNotificationToast}
            className="p-1 text-slate-400 hover:text-white rounded-lg cursor-pointer shrink-0"
            aria-label="Dismiss Alert"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Global Animated Task Verification Celebration Toast */}
      <TaskCelebrationToast />
    </div>
  );
};

export default function App() {
  return (
    <ShopProvider>
      <AppContent />
    </ShopProvider>
  );
}
