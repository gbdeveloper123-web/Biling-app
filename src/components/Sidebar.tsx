import React, { useState, useMemo } from 'react';
import {
  LayoutDashboard,
  Receipt,
  FileText,
  FileSpreadsheet,
  Boxes,
  Users,
  Truck,
  BookOpen,
  ShoppingBag,
  Wallet,
  RotateCcw,
  BarChart3,
  Scale,
  Sparkles,
  UserCheck,
  Settings,
  X,
  PlusCircle,
  Barcode,
  ShieldAlert,
  Lock,
  ShoppingCart,
  Crown,
  Puzzle,
  Gauge,
  CreditCard,
  Briefcase,
  Headphones,
  Gift,
  ClipboardList,
  Search,
  PanelLeftClose,
  GitBranch,
} from 'lucide-react';
import { useShop, AppView } from '../context/ShopContext';
import { VyapariseText, LOGO_FALLBACK_PATH, usePlatformBranding } from './VyapariseLogo';
import { PermissionModuleId } from '../shared/staffPermissions';

interface SidebarProps {
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

interface NavItemConfig {
  id: AppView;
  label: string;
  icon: React.FC<{ className?: string }>;
  count?: number;
  countTone?: 'primary' | 'warning' | 'danger';
  highlight?: boolean;
  moduleKey?: PermissionModuleId;
  keywords?: string[];
}

interface NavSectionConfig {
  title: string;
  items: NavItemConfig[];
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpenMobile, onCloseMobile }) => {
  const {
    activeView,
    setActiveView,
    openAdditionalWork,
    analytics,
    language,
    t,
    currentStaff,
    isCurrentStaffOwner,
    hasPermission,
    authUser,
    cartCount,
    customers,
    branches,
    desktopSidebarCollapsed,
    setDesktopSidebarCollapsed,
  } = useShop();

  const branding = usePlatformBranding();
  const [moduleFilter, setModuleFilter] = useState('');

  // Count customers with active credit balance for Khata indicator
  const activeKhataCount = useMemo(() => {
    return customers.filter((c) => (c.outstandingBalance || 0) > 0).length;
  }, [customers]);

  const sections: NavSectionConfig[] = useMemo(
    () => [
      {
        title: language === 'hi' ? 'मुख्य संचालन और POS' : 'Core & POS',
        items: [
          {
            id: 'dashboard',
            label: t('dashboard'),
            icon: LayoutDashboard,
            moduleKey: 'dashboard',
          },
          {
            id: 'billing',
            label: t('billing'),
            icon: Receipt,
            highlight: true,
            moduleKey: 'billing',
          },
          {
            id: 'cart',
            label: language === 'hi' ? 'POS कार्ट' : 'POS Cart',
            icon: ShoppingCart,
            count: cartCount > 0 ? cartCount : undefined,
            countTone: 'primary',
            moduleKey: 'billing',
          },
          {
            id: 'branches',
            label: language === 'hi' ? 'ब्रांच मैनेजमेंट' : 'Branch Management',
            icon: GitBranch,
            count: branches.length > 0 ? branches.length : undefined,
            countTone: 'primary',
            moduleKey: 'settings',
            keywords: ['branch', 'branches', 'stock transfer', 'multi-store', 'outlet', 'company'],
          },
        ],
      },
      {
        title: language === 'hi' ? 'बिक्री और ऑर्डर' : 'Sales & Orders',
        items: [
          {
            id: 'invoices',
            label: t('invoices'),
            icon: FileText,
            moduleKey: 'invoices',
          },
          {
            id: 'orders',
            label: language === 'hi' ? 'ऑर्डर और ऑफर्स' : 'Orders & Offers',
            icon: ClipboardList,
            moduleKey: 'invoices',
          },
          {
            id: 'quotations',
            label: t('quotations'),
            icon: FileSpreadsheet,
            moduleKey: 'invoices',
          },
          {
            id: 'returns',
            label: t('returns'),
            icon: RotateCcw,
            moduleKey: 'returns',
          },
        ],
      },
      {
        title: language === 'hi' ? 'इन्वेंटरी और पार्टियां' : 'Inventory & Parties',
        items: [
          {
            id: 'inventory',
            label: t('inventory'),
            icon: Boxes,
            count: analytics.lowStockCount > 0 ? analytics.lowStockCount : undefined,
            countTone: 'danger',
            moduleKey: 'inventory',
          },
          {
            id: 'barcode_manager',
            label: language === 'hi' ? 'बारकोड मैनेजर' : 'Barcode Manager',
            icon: Barcode,
            moduleKey: 'inventory',
          },
          {
            id: 'customers',
            label: t('customers'),
            icon: Users,
            moduleKey: 'customers',
          },
          {
            id: 'suppliers',
            label: t('suppliers'),
            icon: Truck,
            moduleKey: 'suppliers',
          },
        ],
      },
      {
        title: language === 'hi' ? 'खाता, GST और रिपोर्ट्स' : 'Accounting, GST & Reports',
        items: [
          {
            id: 'khata',
            label: t('khata'),
            icon: BookOpen,
            count: activeKhataCount > 0 ? activeKhataCount : undefined,
            countTone: 'warning',
            moduleKey: 'khata',
          },
          {
            id: 'purchases',
            label: t('purchases'),
            icon: ShoppingBag,
            moduleKey: 'purchases',
          },
          {
            id: 'expenses',
            label: t('expenses'),
            icon: Wallet,
            moduleKey: 'expenses',
          },
          {
            id: 'reports',
            label: t('reports'),
            icon: BarChart3,
            moduleKey: 'reports',
          },
          {
            id: 'gst',
            label: t('gst'),
            icon: Scale,
            moduleKey: 'gst',
          },
          {
            id: 'ai_assistant',
            label: t('ai_assistant'),
            icon: Sparkles,
            moduleKey: 'reports',
          },
        ],
      },
      {
        title: language === 'hi' ? 'टीम और सब्सक्रिप्शन' : 'Team & Subscription',
        items: [
          {
            id: 'staff',
            label: t('staff'),
            icon: UserCheck,
            moduleKey: 'staff',
          },
          {
            id: 'subscription',
            label: language === 'hi' ? 'सब्सक्रिप्शन प्लान' : 'Subscription Plans',
            icon: Crown,
            moduleKey: 'settings',
          },
          {
            id: 'addons',
            label: language === 'hi' ? 'ऐड-ऑन मार्केटप्लेस' : 'Add-Ons Marketplace',
            icon: Puzzle,
            moduleKey: 'settings',
          },
          {
            id: 'usage_limits',
            label: language === 'hi' ? 'उपयोग और सीमाएं' : 'Usage & Limits',
            icon: Gauge,
            moduleKey: 'settings',
          },
          {
            id: 'payment_history',
            label: language === 'hi' ? 'पेमेंट हिस्ट्री' : 'Payment History',
            icon: CreditCard,
            moduleKey: 'settings',
          },
          {
            id: 'referrals',
            label: language === 'hi' ? 'रेफरल प्रोग्राम' : 'Referral Program',
            icon: Gift,
            moduleKey: 'settings',
          },
        ],
      },
      {
        title: language === 'hi' ? 'अतिरिक्त कार्य, सहायता और सेटिंग्स' : 'Operations, Support & Settings',
        items: [
          {
            id: 'additional_work',
            label: language === 'hi' ? 'अतिरिक्त कार्य (Additional Work)' : 'Additional Work',
            icon: Briefcase,
            count: 4,
            countTone: 'primary',
            moduleKey: 'settings',
            keywords: [
              'data migration',
              'opening balances',
              'excel',
              'csv',
              'previous bills',
              'branch',
              'branches',
              'stock transfer',
              'multi-store',
              'backup',
              'json',
              'restore',
              'recovery',
              'legal',
              'privacy',
              'terms',
              'refund',
              'grievance',
              'dpa',
              'document centre',
            ],
          },
          {
            id: 'support',
            label: language === 'hi' ? 'सहायता और सपोर्ट' : 'Help & Support',
            icon: Headphones,
            moduleKey: 'dashboard',
          },
          {
            id: 'settings',
            label: t('settings'),
            icon: Settings,
            moduleKey: 'settings',
            keywords: [
              'business profile',
              'gst',
              'invoice template',
              'bank',
              'upi',
              'whatsapp',
              'firebase',
              'subscription',
              'account',
              'security',
              'delete account',
            ],
          },
        ],
      },
    ],
    [language, t, cartCount, branches.length, analytics.lowStockCount, activeKhataCount]
  );

  // Filter sections when user types in module filter box
  const filteredSections = useMemo(() => {
    const q = moduleFilter.trim().toLowerCase();
    if (!q) return sections;
    return sections
      .map((sec) => ({
        ...sec,
        items: sec.items.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            item.id.toLowerCase().includes(q) ||
            sec.title.toLowerCase().includes(q) ||
            (item.keywords && item.keywords.some((kw) => kw.toLowerCase().includes(q)))
        ),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [sections, moduleFilter]);

  const handleNav = (id: AppView) => {
    if (id === 'additional_work') {
      openAdditionalWork('overview');
    } else {
      setActiveView(id);
    }
    onCloseMobile();
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenMobile && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40 lg:hidden transition-opacity"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 bg-white dark:bg-[#151D24] border-r border-[#E2E8F0] dark:border-[#24303C] flex flex-col transition-all duration-200 ease-in-out shrink-0 ${
          isOpenMobile ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0'
        } ${
          desktopSidebarCollapsed
            ? 'lg:w-0 lg:overflow-hidden lg:border-r-0 lg:opacity-0 lg:pointer-events-none'
            : 'lg:w-64'
        }`}
        aria-label="Primary Workspace Navigation"
      >
        {/* Top Sidebar Header with Close / Collapse Button */}
        <div className="px-3.5 py-2.5 border-b border-[#E2E8F0] dark:border-[#24303C] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-white border border-slate-200/80 dark:border-slate-700 p-0.5 flex items-center justify-center shrink-0 lg:hidden overflow-hidden">
              <img
                src={branding.logoIconUrl}
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.src.endsWith(LOGO_FALLBACK_PATH)) {
                    img.src = LOGO_FALLBACK_PATH;
                  }
                }}
                alt={branding.appName}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="lg:hidden min-w-0">
              <VyapariseText size="sm" />
              <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                Har Business Ki Udaan
              </p>
            </div>
            <span className="hidden lg:inline text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
              {language === 'hi' ? 'नेविगेशन मेन्यू' : 'Navigation'}
            </span>
          </div>

          {/* Mobile Close Button */}
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 text-slate-500 hover:bg-[#F5F6FA] dark:hover:bg-slate-800 rounded-lg cursor-pointer"
            aria-label="Close navigation menu"
            title={language === 'hi' ? 'मेन्यू बंद करें' : 'Close Sidebar'}
          >
            <X className="w-4 h-4" />
          </button>

          {/* Desktop Close / Collapse Sidebar Button */}
          <button
            type="button"
            onClick={() => setDesktopSidebarCollapsed(true)}
            className="hidden lg:inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-[#0984E3] dark:hover:text-[#00CEC9] hover:bg-[#F5F6FA] dark:hover:bg-[#1E272E] rounded-lg border border-transparent hover:border-[#E2E8F0] dark:hover:border-[#24303C] transition cursor-pointer shrink-0"
            aria-label="Close Sidebar"
            title={language === 'hi' ? 'साइडबार बंद करें' : 'Close Sidebar'}
          >
            <PanelLeftClose className="w-4 h-4" />
            <span>{language === 'hi' ? 'बंद करें' : 'Hide'}</span>
          </button>
        </div>

        {/* Primary Action CTA & Module Filter */}
        <div className="p-3 space-y-2 border-b border-[#E2E8F0] dark:border-[#24303C]">
          <button
            type="button"
            onClick={() => handleNav('billing')}
            className="w-full py-2.5 px-3.5 rounded-lg bg-[#0984E3] hover:bg-[#0773C5] text-white font-bold text-xs shadow-2xs flex items-center justify-between transition cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <PlusCircle className="w-4 h-4 shrink-0" />
              <span>{t('newBill')}</span>
            </span>
            <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-white/15 rounded text-white/90">
              Ctrl+N
            </kbd>
          </button>

          {/* Instant Module Filter */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              placeholder={language === 'hi' ? 'मॉड्यूल खोजें...' : 'Filter modules...'}
              className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#24303C] text-xs text-[#1E272E] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#0984E3]"
            />
            {moduleFilter && (
              <button
                type="button"
                onClick={() => setModuleFilter('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label="Clear module filter"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Grouped Business Domain Navigation */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-2.5 space-y-4">
          {filteredSections.map((section) => (
            <div key={section.title} className="space-y-0.5">
              <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {section.title}
              </p>
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  activeView === item.id ||
                  (item.id === 'branches' && activeView === 'companies') ||
                  (item.id === 'additional_work' &&
                    (activeView === 'data_migration' || activeView === 'legal'));

                const isRestricted =
                  !isCurrentStaffOwner &&
                  item.moduleKey &&
                  !hasPermission(item.moduleKey, 'view');

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    title={
                      isRestricted
                        ? `${item.label} (Restricted for ${currentStaff.role.toUpperCase()})`
                        : item.label
                    }
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer group ${
                      isActive
                        ? 'bg-[#0984E3]/10 dark:bg-[#0984E3]/20 text-[#0984E3] dark:text-[#00CEC9] font-bold'
                        : isRestricted
                        ? 'text-slate-400 dark:text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        : 'text-[#1E272E] dark:text-slate-300 font-medium hover:bg-[#F5F6FA] dark:hover:bg-[#1E272E]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-1 h-4 rounded-full transition-opacity ${
                          isActive ? 'bg-[#0984E3] dark:bg-[#00CEC9] opacity-100' : 'opacity-0'
                        }`}
                        aria-hidden="true"
                      />
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive
                            ? 'text-[#0984E3] dark:text-[#00CEC9]'
                            : 'text-slate-500 dark:text-slate-400 group-hover:text-[#0984E3] dark:group-hover:text-[#00CEC9]'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </div>

                    {isRestricted ? (
                      <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    ) : typeof item.count === 'number' && item.count > 0 ? (
                      <span
                        className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded tabular-nums shrink-0 ${
                          item.countTone === 'danger'
                            ? 'bg-[#DC2626]/10 text-[#DC2626] dark:bg-[#DC2626]/20 dark:text-rose-300'
                            : item.countTone === 'warning'
                            ? 'bg-[#F59E0B]/15 text-amber-700 dark:text-amber-300'
                            : 'bg-[#0984E3]/12 text-[#0984E3] dark:text-[#00CEC9]'
                        }`}
                      >
                        {item.count}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ))}

          {/* Super Admin Console Link — Only shown for super_admin role */}
          {authUser?.role === 'super_admin' && (
            <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#24303C]">
              <button
                type="button"
                onClick={() => handleNav('super_admin')}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                  activeView === 'super_admin'
                    ? 'bg-[#1E272E] text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-[#F5F6FA] dark:hover:bg-[#1E272E]'
                }`}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <ShieldAlert className="w-4 h-4 shrink-0 text-[#0984E3]" />
                  <span className="truncate">Super Admin Console</span>
                </div>
              </button>
            </div>
          )}
        </nav>

        {/* Footer Brand Identity Lockup */}
        <div className="px-3.5 py-2.5 border-t border-[#E2E8F0] dark:border-[#24303C] bg-[#F5F6FA]/70 dark:bg-[#11181F] flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
          <div className="truncate">
            <span className="font-bold text-[#1E272E] dark:text-slate-200">VYAPARRISE</span>
            <span className="mx-1">•</span>
            <span>GOLDEN BAZAAR</span>
          </div>
          <span className="font-mono text-[9.5px] text-[#16A34A] font-bold shrink-0">
            GST Ready
          </span>
        </div>
      </aside>
    </>
  );
};
