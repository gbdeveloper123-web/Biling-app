import React, { useState } from 'react';
import {
  LayoutDashboard,
  Building,
  Users,
  Eye,
  CreditCard,
  Layers,
  CircleDollarSign,
  TicketPercent,
  LifeBuoy,
  Sparkles,
  BarChart3,
  TrendingUp,
  Megaphone,
  Share2,
  BellRing,
  ToggleLeft,
  Server,
  ShieldAlert,
  History,
  Database,
  Sliders,
  ShieldCheck,
  UserCheck,
  Search,
  ChevronLeft,
  ChevronRight,
  X,
  MessageSquare,
  PackageCheck,
  Puzzle,
  Scale,
} from 'lucide-react';
import { SuperAdminTab } from '../../types/superAdmin';
import { LOGO_IMAGE_PATH, LOGO_FALLBACK_PATH } from '../../components/VyapariseLogo';

interface SuperAdminSidebarProps {
  activeTab: SuperAdminTab;
  onSelectTab: (tab: SuperAdminTab) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  badgeCounts?: {
    openTickets?: number;
    riskAlerts?: number;
    activeCoupons?: number;
    newAnnouncements?: number;
  };
}

interface NavItem {
  id: SuperAdminTab;
  label: string;
  icon: React.ElementType;
  badge?: string | number;
  badgeColor?: string;
}

interface NavCategory {
  title: string;
  items: NavItem[];
}

export const SuperAdminSidebar: React.FC<SuperAdminSidebarProps> = ({
  activeTab,
  onSelectTab,
  isOpenMobile,
  onCloseMobile,
  collapsed,
  onToggleCollapse,
  badgeCounts = {},
}) => {
  const [filterQuery, setFilterQuery] = useState('');

  const categories: NavCategory[] = [
    {
      title: 'CORE OVERVIEW',
      items: [
        { id: 'dashboard', label: '1. Dashboard', icon: LayoutDashboard },
        { id: 'businesses', label: '2. Businesses', icon: Building },
        { id: 'users', label: '3. Users', icon: Users },
        { id: 'orders_admin', label: '4. Orders', icon: PackageCheck },
        { id: 'business_360', label: '5. Business 360°', icon: Eye },
      ],
    },
    {
      title: 'MONETIZATION & BILLING',
      items: [
        { id: 'subscriptions', label: '6. Subscriptions', icon: CreditCard },
        { id: 'plans_pricing', label: '7. Plans & Pricing', icon: Layers },
        { id: 'payments_revenue', label: '8. Payments & Revenue', icon: CircleDollarSign },
        {
          id: 'coupons_offers',
          label: '9. Coupons & Offers',
          icon: TicketPercent,
          badge: badgeCounts.activeCoupons,
          badgeColor: 'bg-emerald-600',
        },
        {
          id: 'addons_admin',
          label: '10. Add-ons Management',
          icon: Puzzle,
          badge: 'Free Access',
          badgeColor: 'bg-[#0984E3]',
        },
      ],
    },
    {
      title: 'OPERATIONS & INTELLIGENCE',
      items: [
        {
          id: 'customer_support',
          label: '11. Customer Support',
          icon: LifeBuoy,
          badge: badgeCounts.openTickets ? `${badgeCounts.openTickets} Open` : undefined,
          badgeColor: 'bg-rose-600',
        },
        {
          id: 'goldnifi_ai',
          label: '12. GOLDNIFI AI',
          icon: Sparkles,
          badge: 'Gemini',
          badgeColor: 'bg-purple-600',
        },
        {
          id: 'whatsapp_admin',
          label: '13. WhatsApp Platform & Quotas',
          icon: MessageSquare,
          badge: 'WABA',
          badgeColor: 'bg-emerald-600',
        },
      ],
    },
    {
      title: 'GROWTH & TELEMETRY',
      items: [
        { id: 'usage_analytics', label: '14. Usage & Analytics', icon: BarChart3 },
        { id: 'growth_analytics', label: '15. Growth Analytics', icon: TrendingUp },
        {
          id: 'marketing_campaigns',
          label: '16. Marketing Campaigns',
          icon: Megaphone,
          badge: 'Banners',
          badgeColor: 'bg-amber-600',
        },
        {
          id: 'referrals',
          label: '17. Referral Management',
          icon: Share2,
          badge: '1x Comm.',
          badgeColor: 'bg-[#16A34A]',
        },
        {
          id: 'notifications_announcements',
          label: '18. Announcements',
          icon: BellRing,
          badge: badgeCounts.newAnnouncements,
          badgeColor: 'bg-sky-600',
        },
      ],
    },
    {
      title: 'GOVERNANCE & SECURITY',
      items: [
        { id: 'beta_features', label: '19. Beta Features & Flags', icon: ToggleLeft },
        { id: 'system_health', label: '20. System Health', icon: Server },
        {
          id: 'fraud_risk',
          label: '21. Fraud & Risk Alerts',
          icon: ShieldAlert,
          badge: badgeCounts.riskAlerts ? `${badgeCounts.riskAlerts} Alert` : undefined,
          badgeColor: 'bg-amber-600',
        },
        { id: 'audit_logs', label: '22. Audit Logs', icon: History },
        { id: 'data_backup', label: '23. Data & Backup', icon: Database },
        { id: 'platform_settings', label: '24. Platform Settings', icon: Sliders },
        { id: 'admin_security', label: '25. Admin Security', icon: ShieldCheck },
        { id: 'admin_profile', label: '26. Super Admin Profile', icon: UserCheck },
        {
          id: 'legal_compliance',
          label: '27. Legal & DPDP Compliance',
          icon: Scale,
          badge: '11 Docs',
          badgeColor: 'bg-[#0984E3]',
        },
      ],
    },
  ];

  const handleSelect = (tab: SuperAdminTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  const filteredCategories = categories
    .map((cat) => ({
      ...cat,
      items: cat.items.filter((item) =>
        item.label.toLowerCase().includes(filterQuery.toLowerCase())
      ),
    }))
    .filter((cat) => cat.items.length > 0);

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenMobile && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Sidebar Container - Crisp White Theme */}
      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-50 h-screen bg-white text-slate-800 border-r border-slate-200 flex flex-col transition-all duration-300 ease-in-out font-sans shadow-xs ${
          collapsed ? 'lg:w-[72px]' : 'lg:w-64'
        } ${isOpenMobile ? 'translate-x-0 w-72' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Sidebar Header with Full VYAPARRISE Logo */}
        <div className="h-16 px-3.5 border-b border-slate-200 flex items-center justify-between shrink-0 bg-white">
          {!collapsed ? (
            <div className="flex items-center gap-2 overflow-hidden">
              <div className="h-11 px-1.5 py-0.5 bg-white rounded-xl flex items-center justify-center shrink-0">
                <img
                  src={LOGO_IMAGE_PATH}
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = LOGO_FALLBACK_PATH;
                  }}
                  alt="VYAPARRISE"
                  className="h-full w-auto max-w-[155px] object-contain"
                />
              </div>
              <span className="text-[10px] font-black text-[#0984E3] px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 shrink-0">
                ADMIN
              </span>
            </div>
          ) : (
            <div className="mx-auto w-10 h-10 rounded-xl bg-white p-1 flex items-center justify-center shrink-0">
              <img
                src={LOGO_IMAGE_PATH}
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = LOGO_FALLBACK_PATH;
                }}
                alt="VR"
                className="w-full h-full object-contain"
              />
            </div>
          )}

          {/* Desktop collapse toggle */}
          <button
            onClick={onToggleCollapse}
            className="hidden lg:flex p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
            title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>

          {/* Mobile close button */}
          <button
            onClick={onCloseMobile}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 lg:hidden cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Search Filter (Hidden when collapsed) */}
        {!collapsed && (
          <div className="p-3 border-b border-slate-100 shrink-0 bg-slate-50/60">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder="Filter 26 modules..."
                className="w-full pl-8 pr-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#0984E3]"
              />
            </div>
          </div>
        )}

        {/* Scrollable Navigation Items */}
        <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4 custom-scrollbar">
          {filteredCategories.map((cat, idx) => (
            <div key={idx} className="space-y-1">
              {!collapsed && (
                <p className="px-2.5 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">
                  {cat.title}
                </p>
              )}

              {cat.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;

                return (
                  <button
                    key={item.id}
                    onClick={() => handleSelect(item.id)}
                    title={collapsed ? item.label : undefined}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition group relative cursor-pointer ${
                      isActive
                        ? 'bg-[#0984E3] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    } ${collapsed ? 'justify-center px-0' : ''}`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 transition-transform ${
                        isActive ? 'text-white' : 'text-slate-500 group-hover:text-[#0984E3]'
                      }`}
                    />

                    {!collapsed && (
                      <span className="truncate flex-1 text-left">{item.label}</span>
                    )}

                    {!collapsed && item.badge !== undefined && (
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md text-white ${
                          item.badgeColor || 'bg-[#0984E3]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}

                    {/* Tooltip for collapsed desktop */}
                    {collapsed && (
                      <div className="absolute left-full ml-2 px-2.5 py-1 bg-slate-900 text-white text-xs font-medium rounded-lg shadow-xl whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition z-50">
                        {item.label}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {/* Bottom Platform Branding Tag */}
        <div className="p-3 border-t border-slate-200 bg-slate-50/70 text-[10px] text-slate-500 text-center shrink-0">
          {!collapsed ? (
            <p>
              VYAPARRISE Control Center <br />
              <span className="text-slate-700 font-bold">26 Owner Modules</span>
            </p>
          ) : (
            <span className="font-bold text-slate-600">v2.6</span>
          )}
        </div>
      </aside>
    </>
  );
};
