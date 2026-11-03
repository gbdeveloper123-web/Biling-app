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
import { SubscriptionView } from './views/SubscriptionView';
import { AddOnsView } from './views/AddOnsView';
import { UsageLimitsView } from './views/UsageLimitsView';
import { PaymentHistoryView } from './views/PaymentHistoryView';
import { AuthView } from './views/auth/AuthView';
import { BusinessOnboardingView } from './views/auth/BusinessOnboardingView';
import { LandingView } from './views/LandingView';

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
    cartCount,
    isCurrentStaffOwner,
    hasPermission,
    currentStaff,
    staff,
    setCurrentStaff,
  } = useShop();

  const [isSidebarMobileOpen, setIsSidebarMobileOpen] = useState(false);
  const [isNotifDrawerOpen, setIsNotifDrawerOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [publicAuthMode, setPublicAuthMode] = useState<'landing' | 'login' | 'signup'>('landing');

  useEffect(() => {
    if (!isAuthenticated) {
      setPublicAuthMode('landing');
    }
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

  // View routing with RBAC guard (Owner always has 100% access)
  const renderView = () => {
    const viewModuleMap: Partial<Record<AppView, any>> = {
      dashboard: 'dashboard',
      billing: 'billing',
      invoices: 'invoices',
      quotations: 'invoices',
      purchases: 'purchases',
      inventory: 'inventory',
      barcode_manager: 'barcode_manager',
      customers: 'customers',
      suppliers: 'suppliers',
      khata: 'khata',
      expenses: 'expenses',
      returns: 'returns',
      reports: 'reports',
      gst: 'gst',
      cart: 'subscription',
      subscription: 'subscription',
      addons: 'subscription',
      usage_limits: 'subscription',
      payment_history: 'subscription',
      staff: 'staff',
      settings: 'settings',
      ai_assistant: 'ai_assistant',
    };

    const mappedMod = viewModuleMap[activeView];
    if (
      !isCurrentStaffOwner &&
      mappedMod &&
      mappedMod !== 'staff' &&
      !hasPermission(mappedMod, 'view')
    ) {
      const ownerProfile = staff.find((s) => s.isOwner || s.role === 'owner');
      return (
        <div className="vy-view-container py-16 flex items-center justify-center">
          <div className="max-w-md w-full p-6 rounded-3xl bg-white dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642] shadow-lg text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-rose-500/10 text-rose-600 flex items-center justify-center mx-auto font-black text-xl">
              !
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                Module Restricted for Your Role
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Your current active staff profile (<strong>{currentStaff.name}</strong>) does not have permission to view this module. Contact the Business Owner to request access.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveView('billing')}
                className="px-4 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-bold cursor-pointer"
              >
                Go to POS / Billing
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
      case 'super_admin':
        return <SuperAdminView />;
      case 'notifications':
        return <DashboardView />;
      default:
        return <DashboardView />;
    }
  };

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

  // 2. If authenticated and business onboarding is incomplete, render the 4-step onboarding
  if (authUser && !authUser.onboardingComplete) {
    return (
      <BusinessOnboardingView
        user={authUser}
        onComplete={async (payload) => {
          await completeOnboardingUser(payload);
          setActiveView('dashboard');
        }}
      />
    );
  }

  // 3. If Super Admin Portal is active, render the dedicated, secure full-screen control center
  if (activeView === 'super_admin') {
    return <SuperAdminView onExit={() => setActiveView('dashboard')} />;
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-white dark:bg-[#12181F] text-[#2D3436] dark:text-[#F5F6FA] font-sans">
      {/* 1. Left Sidebar */}
      <Sidebar
        isOpenMobile={isSidebarMobileOpen}
        onCloseMobile={() => setIsSidebarMobileOpen(false)}
      />

      {/* 2. Main Body (Header + Full-Width Content) */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-white dark:bg-[#12181F]">
        {/* Top Header */}
        <Header
          onToggleSidebarMobile={() => setIsSidebarMobileOpen(true)}
          onOpenNotifications={() => setIsNotifDrawerOpen(true)}
        />

        {/* Viewport Area — Full Width with Zero Clutter */}
        <div className="flex-1 flex min-h-0 overflow-hidden relative bg-white dark:bg-[#12181F]">
          {/* Main Scrollable View without up-down slide animation */}
          <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden pb-24 lg:pb-6 bg-white dark:bg-[#12181F]">
            <div key={activeView} className="w-full min-h-full">
              {renderView()}
            </div>
          </main>
        </div>

        {/* Mobile Bottom Navigation Bar */}
        <nav className="fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#182026]/95 backdrop-blur-md border-t border-[#DFE6E9] dark:border-[#2A3642] lg:hidden flex items-center justify-around py-1.5 px-1 text-[10px] font-semibold text-[#636E72] dark:text-[#B2BEC3] print:hidden shadow-lg">
          <button
            onClick={() => setActiveView('dashboard')}
            className={`flex flex-col items-center justify-center min-w-[52px] min-h-[48px] py-1 gap-0.5 transition active:scale-95 cursor-pointer ${
              activeView === 'dashboard' ? 'text-[#0984E3] dark:text-[#00CEC9] font-bold' : 'text-[#636E72] dark:text-[#B2BEC3]'
            }`}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span>Home</span>
          </button>

          <button
            onClick={() => setActiveView('billing')}
            className={`flex flex-col items-center justify-center min-w-[52px] min-h-[48px] py-1 gap-0.5 transition active:scale-95 cursor-pointer ${
              activeView === 'billing' ? 'text-[#0984E3] dark:text-[#00CEC9] font-bold' : 'text-[#636E72] dark:text-[#B2BEC3]'
            }`}
          >
            <CreditCard className="w-5 h-5" />
            <span>Billing</span>
          </button>

          {/* Floating Quick Add "+" in Mobile Bottom Nav */}
          <button
            onClick={() => setIsQuickAddOpen(true)}
            className="w-12 h-12 -mt-5 rounded-full bg-linear-to-tr from-[#0984E3] to-[#00CEC9] hover:from-[#0770C2] hover:to-[#00B5B0] text-white flex items-center justify-center shadow-lg active:scale-90 transition border-2 border-white dark:border-[#1E272E] cursor-pointer"
            aria-label="Quick Add"
          >
            <Plus className="w-6 h-6 stroke-[2.5]" />
          </button>

          <button
            onClick={() => setActiveView('inventory')}
            className={`flex flex-col items-center justify-center min-w-[52px] min-h-[48px] py-1 gap-0.5 transition active:scale-95 cursor-pointer ${
              activeView === 'inventory' ? 'text-[#0984E3] dark:text-[#00CEC9] font-bold' : 'text-[#636E72] dark:text-[#B2BEC3]'
            }`}
          >
            <Boxes className="w-5 h-5" />
            <span>Stock</span>
          </button>

          {/* Menu button to open sidebar on mobile */}
          <button
            onClick={() => setIsSidebarMobileOpen(true)}
            className={`flex flex-col items-center justify-center min-w-[52px] min-h-[48px] py-1 gap-0.5 transition active:scale-95 cursor-pointer ${
              isSidebarMobileOpen ? 'text-[#0984E3] dark:text-[#00CEC9] font-bold' : 'text-[#636E72] dark:text-[#B2BEC3]'
            }`}
            aria-label="Open Sidebar Menu"
          >
            <Menu className="w-5 h-5" />
            <span>Menu</span>
          </button>
        </nav>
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
