import React from 'react';
import {
  LayoutDashboard,
  CreditCard,
  TrendingUp,
  ShoppingCart,
  ShoppingBag,
  Boxes,
  Users,
  Building2,
  BookOpen,
  Receipt,
  RotateCcw,
  BarChart3,
  FileCheck2,
  ShieldCheck,
  ShieldAlert,
  Bell,
  Sparkles,
  Settings,
  Database,
  X,
  Layers,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Barcode,
  Crown,
  FileSpreadsheet,
  Activity,
  History,
} from 'lucide-react';
import { useShop, AppView } from '../context/ShopContext';
import { playClickSound, triggerHaptic } from '../utils/motion';
import { VyapariseText, LOGO_IMAGE_PATH, LOGO_FALLBACK_PATH } from './VyapariseLogo';
import { mapViewToPermissionModule } from '../shared/staffPermissions';

interface Props {
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<Props> = ({ isOpenMobile, onCloseMobile }) => {
  const {
    activeView,
    setActiveView,
    analytics,
    notifications,
    business,
    resetToDemoData,
    desktopSidebarCollapsed,
    setDesktopSidebarCollapsed,
    logoutUser,
    authUser,
    language,
    t,
    cartCount,
    quotations,
    isCurrentStaffOwner,
    hasPermission,
  } = useShop();

  const unreadNotifs = notifications.filter((n) => !n.read).length;

  const allNavItems: {
    id: AppView;
    label: string;
    icon: React.ElementType;
    badge?: string | number;
    badgeColor?: string;
  }[] = [
    { id: 'dashboard', label: t('dashboard') || 'Dashboard', icon: LayoutDashboard },
    { id: 'billing', label: t('billing') || 'Quick Billing / POS', icon: CreditCard, badge: 'Fast', badgeColor: 'bg-emerald-500' },
    { id: 'invoices', label: t('invoices') || 'Invoices & Sales', icon: TrendingUp },
    {
      id: 'quotations',
      label: 'Quotations & Estimates',
      icon: FileSpreadsheet,
      badge: quotations.length > 0 ? quotations.length : 'Quote',
      badgeColor: 'bg-indigo-600',
    },
    { id: 'purchases', label: t('purchases') || 'Purchases & Bills', icon: ShoppingBag },
    {
      id: 'inventory',
      label: t('inventory') || 'Inventory & Stock',
      icon: Boxes,
      badge: analytics.lowStockCount > 0 ? `${analytics.lowStockCount} Low` : undefined,
      badgeColor: 'bg-rose-500',
    },
    { id: 'customers', label: t('customers') || 'Customers', icon: Users },
    { id: 'suppliers', label: t('suppliers') || 'Suppliers', icon: Building2 },
    {
      id: 'khata',
      label: t('khata') || 'Khata / Udhaar',
      icon: BookOpen,
      badge: analytics.pendingPayments > 0 ? 'Dues' : undefined,
      badgeColor: 'bg-amber-500',
    },
    { id: 'expenses', label: t('expenses') || 'Expenses', icon: Receipt },
    { id: 'returns', label: 'Returns & Credit Notes', icon: RotateCcw, badge: 'CN', badgeColor: 'bg-cyan-600' },
    { id: 'reports', label: t('reports') || 'Reports & P&L', icon: BarChart3 },
    { id: 'gst', label: t('gst') || 'GST Reports & ITC', icon: FileCheck2 },
    {
      id: 'barcode_manager',
      label: 'GENERATE BARCODE & BARCODE INFO',
      icon: Barcode,
      badge: 'POS',
      badgeColor: 'bg-blue-600',
    },
    { id: 'ai_assistant', label: t('ai_assistant') || 'Goldnifi AI', icon: Sparkles, badge: 'AI', badgeColor: 'bg-purple-600' },
    {
      id: 'cart',
      label: 'Cart & Plans',
      icon: ShoppingCart,
      badge: cartCount > 0 ? cartCount : undefined,
      badgeColor: 'bg-gradient-to-r from-[#0984E3] to-[#00CEC9]',
    },
    { id: 'staff', label: t('staff') || 'Staff & Roles', icon: ShieldCheck },
    {
      id: 'subscription',
      label: 'Subscription Plans',
      icon: Crown,
      badge: 'PRO',
      badgeColor: 'bg-gradient-to-r from-amber-500 to-orange-500',
    },
    {
      id: 'usage_limits',
      label: 'My Usage & Limits',
      icon: Activity,
    },
    {
      id: 'addons',
      label: 'Add-ons',
      icon: Layers,
      badge: 'Store',
      badgeColor: 'bg-indigo-600',
    },
    {
      id: 'payment_history',
      label: 'Payment History',
      icon: History,
    },
    {
      id: 'notifications',
      label: t('notifications') || 'Notifications',
      icon: Bell,
      badge: unreadNotifs > 0 ? unreadNotifs : undefined,
      badgeColor: 'bg-rose-500',
    },
    { id: 'settings', label: t('settings') || 'Settings & Profile', icon: Settings },
    { id: 'super_admin', label: 'Super Admin (Owner Only)', icon: ShieldAlert, badge: 'Owner', badgeColor: 'bg-amber-600' },
  ];

  // Owner always sees every module ("owner ke pass sab acces ho sab kar sakta hai").
  // Non-owner staff only see modules for which they have 'view' permission.
  const navItems = allNavItems.filter((item) => {
    if (isCurrentStaffOwner) return true;
    if (item.id === 'super_admin') return false;
    const modId = mapViewToPermissionModule(item.id);
    if (!modId) return true;
    return hasPermission(modId, 'view');
  });

  const handleSelect = (view: AppView) => {
    playClickSound();
    triggerHaptic('light');
    setActiveView(view);
    onCloseMobile();
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenMobile && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-[#12181F]/70 backdrop-blur-xs transition-opacity animate-in fade-in duration-200 lg:hidden"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 h-screen bg-white dark:bg-[#182026] text-[#2D3436] dark:text-[#F5F6FA] flex flex-col border-r border-[#DFE6E9] dark:border-[#2A3642] transition-all duration-300 ease-in-out print:hidden no-scrollbar ${
          desktopSidebarCollapsed ? 'lg:w-[72px]' : 'lg:w-64'
        } ${
          isOpenMobile ? 'w-72 max-w-[85vw] translate-x-0 shadow-2xl animate-drawer-left' : 'max-lg:-translate-x-full'
        } lg:static lg:translate-x-0`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between h-16 px-3 sm:px-3.5 border-b border-[#DFE6E9] dark:border-[#2A3642] shrink-0 bg-white dark:bg-[#182026]">
          <div className="flex items-center gap-2 overflow-hidden">
            <button
              onClick={() => setActiveView('dashboard')}
              className="flex items-center gap-2.5 text-left cursor-pointer transition hover:opacity-90"
              title="VYAPARRISE Business"
            >
              <div className="w-9 h-9 rounded-xl overflow-hidden bg-white p-0.5 border border-slate-200 dark:border-slate-700 shadow-2xs shrink-0 flex items-center justify-center">
                <img
                  src={LOGO_IMAGE_PATH}
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = LOGO_FALLBACK_PATH;
                  }}
                  alt="VYAPARRISE"
                  className="w-full h-full object-contain"
                />
              </div>
              
              {/* Brand text (hidden on desktop if collapsed) */}
              <div className={`overflow-hidden transition-opacity duration-200 ${desktopSidebarCollapsed ? 'lg:hidden' : 'block'}`}>
                <div className="flex items-center gap-1.5 leading-tight">
                  <VyapariseText size="sm" />
                  <span className="text-[9px] font-black px-1 py-0.2 bg-blue-500/10 text-blue-600 dark:text-cyan-400 rounded">
                    BIZ
                  </span>
                </div>
                <p className="text-[9.5px] text-[#636E72] dark:text-[#B2BEC3] font-bold uppercase tracking-wider leading-none truncate mt-0.5">
                  {language === 'hi' ? 'HAR BUSINESS KI UDAAN' : 'SMART GST BILLING & POS'}
                </p>
              </div>
            </button>
          </div>

          {/* Desktop Collapse / Expand Toggle & Mobile Close */}
          <div className="flex items-center gap-1">
            {/* Desktop Toggle Button */}
            <button
              onClick={() => setDesktopSidebarCollapsed(!desktopSidebarCollapsed)}
              className="hidden lg:flex items-center justify-center w-7 h-7 rounded-lg bg-[#F5F6FA] dark:bg-[#202B33] hover:bg-[#E9ECEF] dark:hover:bg-[#2A3642] text-[#636E72] hover:text-[#2D3436] dark:text-[#B2BEC3] dark:hover:text-white transition cursor-pointer"
              title={desktopSidebarCollapsed ? 'Expand Sidebar (240px)' : 'Collapse Sidebar (72px)'}
              aria-label={desktopSidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            >
              {desktopSidebarCollapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>

            {/* Mobile Close Button */}
            <button
              onClick={onCloseMobile}
              className="flex lg:hidden items-center justify-center w-8 h-8 rounded-xl bg-[#F5F6FA] dark:bg-[#202B33] hover:bg-[#FDEAEA] dark:hover:bg-[#D63031]/20 border border-[#DFE6E9] dark:border-[#2A3642] text-[#636E72] hover:text-[#D63031] dark:text-[#B2BEC3] dark:hover:text-[#FF7675] active:scale-90 transition shadow-2xs"
              title="Close Menu"
              aria-label="Close Sidebar"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>
        </div>

        {/* Scrollable Navigation (no black scrollbar when scrolling up/down) */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden px-2.5 py-3 space-y-1 no-scrollbar">
          {!desktopSidebarCollapsed && (
            <p className="text-[10px] font-bold text-[#636E72] dark:text-[#B2BEC3] uppercase tracking-wider px-2.5 mb-1.5 hidden lg:block">
              Main Menu
            </p>
          )}

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            const isAi = item.id === 'ai_assistant';
            return (
              <button
                key={item.id}
                onClick={() => handleSelect(item.id)}
                title={desktopSidebarCollapsed ? item.label : undefined}
                className={`w-full flex items-center rounded-xl text-xs font-semibold transition active:scale-[0.98] relative ${
                  desktopSidebarCollapsed
                    ? 'lg:justify-center lg:px-0 lg:py-2.5 px-3 py-2 justify-between'
                    : 'justify-between px-3 py-2'
                } ${
                  isActive
                    ? 'bg-[#0984E3] text-white shadow-xs'
                    : 'text-[#636E72] dark:text-[#B2BEC3] hover:bg-[#F5F6FA] dark:hover:bg-[#202B33] hover:text-[#2D3436] dark:hover:text-white'
                }`}
              >
                <div className={`flex items-center gap-2.5 min-w-0 ${desktopSidebarCollapsed ? 'lg:gap-0' : ''}`}>
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive
                        ? 'text-white'
                        : isAi
                        ? 'text-[#00CEC9]'
                        : 'text-[#636E72] dark:text-[#B2BEC3]'
                    }`}
                  />
                  <span
                    className={`truncate text-[13px] ${
                      desktopSidebarCollapsed ? 'lg:hidden' : 'block'
                    }`}
                  >
                    {item.label}
                  </span>
                </div>

                {/* Badge for Expanded Sidebar */}
                {item.badge && !desktopSidebarCollapsed && (
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                      isAi
                        ? 'bg-[#00CEC9] text-[#1E272E]'
                        : item.id === 'inventory' || item.id === 'notifications'
                        ? 'bg-[#D63031] text-white'
                        : item.id === 'khata'
                        ? 'bg-[#FDCB6E] text-[#1E272E]'
                        : item.id === 'billing'
                        ? 'bg-[#00B894] text-white'
                        : 'bg-[#0984E3] text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}

                {/* Dot Badge for Collapsed Desktop Sidebar */}
                {item.badge && desktopSidebarCollapsed && (
                  <span className="hidden lg:block absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#00CEC9] ring-2 ring-white dark:ring-[#182026]" />
                )}
              </button>
            );
          })}
        </div>
      </aside>
    </>
  );
};

