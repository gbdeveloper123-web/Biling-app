import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Bell,
  Sun,
  Moon,
  Plus,
  Menu,
  UserCheck,
  ChevronDown,
  FileText,
  Boxes,
  Users,
  X,
  LogOut,
  Shield,
  ShoppingCart,
  Cloud,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  PanelLeftOpen,
  PanelLeftClose,
  GitBranch,
  Lock,
  MapPin,
} from 'lucide-react';
import { useShop, AppView } from '../context/ShopContext';
import { formatCurrency } from '../utils/formatters';
import { VyapariseText, LOGO_FALLBACK_PATH, usePlatformBranding } from './VyapariseLogo';

interface HeaderProps {
  onToggleSidebarMobile: () => void;
  onOpenNotifications: () => void;
}

const VIEW_METADATA: Record<AppView, { section: string; label: string }> = {
  dashboard: { section: 'Core & POS', label: 'Business Overview' },
  billing: { section: 'Core & POS', label: 'GST Billing & POS' },
  cart: { section: 'Core & POS', label: 'POS Shopping Cart' },
  branches: { section: 'Core & POS', label: 'Branch Management & Stock Transfers' },
  companies: { section: 'Core & POS', label: 'Branch Management & Stock Transfers' },
  invoices: { section: 'Sales & Orders', label: 'Sales Invoices' },
  orders: { section: 'Sales & Orders', label: 'Orders & Promotional Offers' },
  quotations: { section: 'Sales & Orders', label: 'Quotations & Estimates' },
  returns: { section: 'Sales & Orders', label: 'Sales & Purchase Returns' },
  inventory: { section: 'Inventory & Parties', label: 'Inventory & Stock Control' },
  barcode_manager: { section: 'Inventory & Parties', label: 'Barcode Studio & Scanner' },
  customers: { section: 'Inventory & Parties', label: 'Customer Directory' },
  suppliers: { section: 'Inventory & Parties', label: 'Supplier Directory' },
  khata: { section: 'Accounting & GST', label: 'Khata & Udhaar Ledger' },
  purchases: { section: 'Accounting & GST', label: 'Purchase Bills & ITC' },
  expenses: { section: 'Accounting & GST', label: 'Business Expenses' },
  reports: { section: 'Accounting & GST', label: 'Financial Reports & Analytics' },
  gst: { section: 'Accounting & GST', label: 'GST Returns (GSTR-1 / 3B)' },
  ai_assistant: { section: 'Accounting & GST', label: 'Goldnifi Business Intelligence' },
  staff: { section: 'Team & Subscription', label: 'Staff & RBAC Permissions' },
  subscription: { section: 'Team & Subscription', label: 'Subscription Plans' },
  addons: { section: 'Team & Subscription', label: 'Add-Ons Marketplace' },
  usage_limits: { section: 'Team & Subscription', label: 'Plan Usage & Quotas' },
  payment_history: { section: 'Team & Subscription', label: 'Billing & Payment History' },
  referrals: { section: 'Team & Subscription', label: 'Partner Referral Program' },
  support: { section: 'Support & Settings', label: 'Help Center & Support' },
  legal: { section: 'Additional Work', label: '04. Legal & Document Centre' },
  settings: { section: 'Support & Settings', label: 'Business Settings (14 Sections)' },
  additional_work: { section: 'Additional Work', label: 'Additional Work & Business Operations' },
  data_migration: { section: 'Additional Work', label: '01. Data Migration & Opening Balances' },
  super_admin: { section: 'Platform Administration', label: 'Super Admin Control Center' },
  notifications: { section: 'Support & Settings', label: 'Notifications' },
};

export const Header: React.FC<HeaderProps> = ({
  onToggleSidebarMobile,
  onOpenNotifications,
}) => {
  const {
    activeView,
    darkMode,
    toggleDarkMode,
    language,
    setLanguage,
    t,
    setActiveView,
    notifications,
    currentStaff,
    staff,
    setCurrentStaff,
    products,
    customers,
    invoices,
    setSelectedInvoiceForPrint,
    authUser,
    logoutUser,
    cartCount,
    isOnline,
    isSyncing,
    lastSyncedAt,
    triggerManualSync,
    desktopSidebarCollapsed,
    setDesktopSidebarCollapsed,
    branches,
    activeBranch,
    canAccessBranch,
    selectBranch,
    getBranchStock,
  } = useShop();

  const branding = usePlatformBranding();
  const [globalSearch, setGlobalSearch] = useState('');
  const [showStaffDropdown, setShowStaffDropdown] = useState(false);
  const [showBranchDropdown, setShowBranchDropdown] = useState(false);
  const [pendingBranchSwitchId, setPendingBranchSwitchId] = useState<string | null>(null);
  const [branchSwitchNotice, setBranchSwitchNotice] = useState<string | null>(null);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const staffContainerRef = useRef<HTMLDivElement | null>(null);
  const branchContainerRef = useRef<HTMLDivElement | null>(null);

  const unreadNotifs = notifications.filter((n) => !n.read).length;
  const activeMeta = VIEW_METADATA[activeView] || {
    section: 'Workspace',
    label: 'Dashboard',
  };

  // Global Ctrl+K / Cmd+K shortcut to focus the live search input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowSearchResults(true);
        setTimeout(() => {
          searchInputRef.current?.focus();
        }, 20);
      } else if (e.key === 'Escape') {
        setShowSearchResults(false);
        setShowStaffDropdown(false);
        setShowBranchDropdown(false);
        setPendingBranchSwitchId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setShowSearchResults(false);
      }
      if (
        staffContainerRef.current &&
        !staffContainerRef.current.contains(e.target as Node)
      ) {
        setShowStaffDropdown(false);
      }
      if (
        branchContainerRef.current &&
        !branchContainerRef.current.contains(e.target as Node)
      ) {
        setShowBranchDropdown(false);
        setPendingBranchSwitchId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Quick Global Search Filter
  const searchQuery = globalSearch.trim().toLowerCase();
  const matchedProducts = searchQuery
    ? products
        .filter(
          (p) =>
            p.name.toLowerCase().includes(searchQuery) ||
            p.sku.toLowerCase().includes(searchQuery)
        )
        .slice(0, 4)
    : [];
  const matchedCustomers = searchQuery
    ? customers
        .filter(
          (c) =>
            c.name.toLowerCase().includes(searchQuery) ||
            c.phone.includes(searchQuery)
        )
        .slice(0, 4)
    : [];
  const matchedInvoices = searchQuery
    ? invoices
        .filter(
          (i) =>
            i.invoiceNo.toLowerCase().includes(searchQuery) ||
            i.customerName.toLowerCase().includes(searchQuery)
        )
        .slice(0, 4)
    : [];

  return (
    <header className="sticky top-0 z-30 h-14 bg-white dark:bg-[#151D24] border-b border-[#E2E8F0] dark:border-[#24303C] px-3 sm:px-5 flex items-center justify-between gap-3 transition-colors">
      {/* Left: Brand Identity + Workspace Context Breadcrumb */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebarMobile}
          className="lg:hidden p-2 rounded-lg text-[#1E272E] dark:text-[#F5F6FA] hover:bg-[#F5F6FA] dark:hover:bg-[#1E272E] transition cursor-pointer shrink-0"
          aria-label="Toggle Menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Desktop Sidebar Open / Close Toggle Button */}
        <button
          type="button"
          onClick={() => setDesktopSidebarCollapsed(!desktopSidebarCollapsed)}
          className="hidden lg:inline-flex items-center justify-center p-2 rounded-lg bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#24303C] text-[#1E272E] dark:text-[#F5F6FA] hover:text-[#0984E3] hover:border-[#0984E3]/50 transition cursor-pointer shrink-0"
          aria-label={desktopSidebarCollapsed ? 'Open Sidebar' : 'Close Sidebar'}
          title={
            desktopSidebarCollapsed
              ? language === 'hi'
                ? 'साइडबार खोलें'
                : 'Open Sidebar'
              : language === 'hi'
              ? 'साइडबार बंद करें'
              : 'Close Sidebar'
          }
        >
          {desktopSidebarCollapsed ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>

        <div
          onClick={() => setActiveView('dashboard')}
          className="flex items-center gap-2.5 cursor-pointer group shrink-0"
        >
          <div className="w-9 h-9 rounded-lg bg-white border border-slate-200/80 dark:border-slate-700 p-0.5 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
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

          <div className="flex flex-col justify-center leading-none">
            <VyapariseText size="sm" />
            <span className="text-[9.5px] font-semibold text-slate-500 dark:text-slate-400 tracking-tight mt-0.5">
              Powered by GOLDEN BAZAAR
            </span>
          </div>
        </div>

        {/* Contextual Workspace Breadcrumb Trail (Desktop) */}
        <div className="hidden xl:flex items-center gap-1.5 pl-3 ml-1 border-l border-[#E2E8F0] dark:border-[#24303C] text-xs min-w-0">
          <span className="text-slate-400 dark:text-slate-500 font-medium truncate">
            {activeMeta.section}
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="font-bold text-[#1E272E] dark:text-white truncate">
            {activeMeta.label}
          </span>
        </div>
      </div>

      {/* Center: Command Search Bar (Ctrl+K) */}
      <div ref={searchContainerRef} className="relative flex-1 max-w-md hidden md:block">
        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={globalSearch}
            onFocus={() => setShowSearchResults(true)}
            onChange={(e) => {
              setGlobalSearch(e.target.value);
              setShowSearchResults(true);
            }}
            placeholder={
              language === 'hi'
                ? 'चालान, उत्पाद या ग्राहक खोजें...'
                : 'Search invoices, products, customers...'
            }
            className="w-full pl-9 pr-16 py-1.5 rounded-lg bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#24303C] text-xs text-[#1E272E] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#0984E3] focus:bg-white dark:focus:bg-[#151D24] transition"
          />
          {globalSearch ? (
            <button
              type="button"
              onClick={() => {
                setGlobalSearch('');
                searchInputRef.current?.focus();
              }}
              className="absolute right-2.5 p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd className="absolute right-2.5 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-slate-400 bg-white dark:bg-[#151D24] border border-[#E2E8F0] dark:border-slate-700 rounded pointer-events-none">
              Ctrl+K
            </kbd>
          )}
        </div>

        {/* Search Results Dropdown */}
        {showSearchResults && (
          <div className="absolute left-0 right-0 top-10 bg-white dark:bg-[#151D24] rounded-xl shadow-xl border border-[#E2E8F0] dark:border-[#24303C] overflow-hidden z-50">
            {!searchQuery ? (
              <div className="p-3 space-y-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Quick Navigation
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { id: 'billing' as AppView, label: 'New GST Bill (Ctrl+N)' },
                    { id: 'inventory' as AppView, label: 'Inventory & Stock' },
                    { id: 'invoices' as AppView, label: 'Sales Invoices' },
                    { id: 'khata' as AppView, label: 'Khata & Customer Dues' },
                    { id: 'gst' as AppView, label: 'GST Return Reports' },
                    { id: 'additional_work' as AppView, label: 'Additional Work (4 Modules)' },
                  ].map((qItem) => (
                    <button
                      key={qItem.id}
                      type="button"
                      onClick={() => {
                        setActiveView(qItem.id);
                        setShowSearchResults(false);
                      }}
                      className="text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#1E272E] dark:text-slate-200 hover:bg-[#F5F6FA] dark:hover:bg-[#1E272E] transition cursor-pointer"
                    >
                      {qItem.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : matchedProducts.length === 0 &&
              matchedCustomers.length === 0 &&
              matchedInvoices.length === 0 ? (
              <div className="p-5 text-center text-xs text-slate-500">
                No matching records found for &ldquo;{globalSearch}&rdquo;
              </div>
            ) : (
              <div className="max-h-80 overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-[#24303C]">
                {matchedInvoices.length > 0 && (
                  <div className="p-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 py-1">
                      Invoices
                    </p>
                    {matchedInvoices.map((inv) => (
                      <button
                        key={inv.id}
                        type="button"
                        onClick={() => {
                          setSelectedInvoiceForPrint(inv);
                          setShowSearchResults(false);
                        }}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 hover:bg-[#F5F6FA] dark:hover:bg-[#1E272E] rounded-lg text-left transition cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-3.5 h-3.5 text-[#0984E3] shrink-0" />
                          <div className="truncate">
                            <p className="text-xs font-bold text-[#1E272E] dark:text-white">
                              {inv.invoiceNo} • {inv.customerName}
                            </p>
                            <p className="text-[10px] text-slate-400">{inv.invoiceDate}</p>
                          </div>
                        </div>
                        <span className="text-xs font-mono font-bold text-[#0984E3] dark:text-[#00CEC9] tabular-nums">
                          {formatCurrency(inv.grandTotal)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {matchedProducts.length > 0 && (
                  <div className="p-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 py-1">
                      Inventory Items
                    </p>
                    {matchedProducts.map((prod) => (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => {
                          setActiveView('inventory');
                          setShowSearchResults(false);
                        }}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 hover:bg-[#F5F6FA] dark:hover:bg-[#1E272E] rounded-lg text-left transition cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Boxes className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                          <div className="truncate">
                            <p className="text-xs font-bold text-[#1E272E] dark:text-white truncate">
                              {prod.name}
                            </p>
                            <p className="text-[10px] text-slate-400">
                              SKU: {prod.sku} • {activeBranch.branchCode} Stock:{' '}
                              {getBranchStock(prod.id, activeBranch.branchId)} {prod.unit}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-mono font-bold text-[#1E272E] dark:text-slate-200 tabular-nums">
                          {formatCurrency(prod.sellingPrice)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {matchedCustomers.length > 0 && (
                  <div className="p-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 py-1">
                      Customers
                    </p>
                    {matchedCustomers.map((cust) => (
                      <button
                        key={cust.id}
                        type="button"
                        onClick={() => {
                          setActiveView('customers');
                          setShowSearchResults(false);
                        }}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 hover:bg-[#F5F6FA] dark:hover:bg-[#1E272E] rounded-lg text-left transition cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Users className="w-3.5 h-3.5 text-[#0984E3] shrink-0" />
                          <div className="truncate">
                            <p className="text-xs font-bold text-[#1E272E] dark:text-white truncate">
                              {cust.name}
                            </p>
                            <p className="text-[10px] text-slate-400">{cust.phone}</p>
                          </div>
                        </div>
                        <span className="text-xs font-mono font-bold text-[#DC2626] tabular-nums">
                          {cust.outstandingBalance > 0
                            ? `Due: ${formatCurrency(cust.outstandingBalance)}`
                            : 'Settled'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right Action Bar */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Global Active Branch Selector / Switcher */}
        <div ref={branchContainerRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setShowBranchDropdown((v) => !v);
              setPendingBranchSwitchId(null);
              setBranchSwitchNotice(null);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0984E3]/10 dark:bg-[#0984E3]/20 border border-[#0984E3]/30 hover:border-[#0984E3] text-[#1E272E] dark:text-white transition cursor-pointer"
            title={`Active Branch Workspace: ${activeBranch.branchCode} – ${activeBranch.branchName}`}
          >
            <GitBranch className="w-3.5 h-3.5 text-[#0984E3] dark:text-[#00CEC9] shrink-0" />
            <span className="px-1.5 py-0.5 rounded bg-[#0984E3] text-white font-mono text-[10px] font-extrabold tracking-tight">
              {activeBranch.branchCode}
            </span>
            <span className="hidden lg:inline text-xs font-bold truncate max-w-[120px]">
              {activeBranch.branchName}
            </span>
            <ChevronDown className="w-3 h-3 text-slate-500 dark:text-slate-400 shrink-0" />
          </button>

          {showBranchDropdown && (
            <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-[#151D24] rounded-xl shadow-2xl border border-[#E2E8F0] dark:border-[#24303C] py-2.5 z-50">
              <div className="px-3.5 pb-2 border-b border-[#E2E8F0] dark:border-[#24303C]">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0984E3] dark:text-[#00CEC9]">
                    Active Branch Workspace
                  </span>
                  <span className="text-[10px] font-mono font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded">
                    {activeBranch.branchCode}
                  </span>
                </div>
                <p className="text-xs font-extrabold text-[#1E272E] dark:text-white mt-0.5">
                  {activeBranch.branchName}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Purchase, Stock &amp; Inventory operate strictly inside this branch.
                </p>
              </div>

              {branchSwitchNotice && (
                <div className="mx-3 mt-2 p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                  {branchSwitchNotice}
                </div>
              )}

              {pendingBranchSwitchId && (
                <div className="mx-3 mt-2 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 space-y-2">
                  <p className="text-[11px] font-bold text-amber-900 dark:text-amber-200">
                    You have unsaved changes in a branch form. Discard unsaved changes and switch branch?
                  </p>
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPendingBranchSwitchId(null)}
                      className="px-2.5 py-1 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-[11px] font-bold cursor-pointer"
                    >
                      Stay Here
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const res = selectBranch(pendingBranchSwitchId, { force: true });
                        setPendingBranchSwitchId(null);
                        if (res.ok) {
                          setShowBranchDropdown(false);
                        } else {
                          setBranchSwitchNotice(res.message || res.error || null);
                        }
                      }}
                      className="px-2.5 py-1 rounded bg-[#DC2626] text-white text-[11px] font-bold cursor-pointer"
                    >
                      Discard &amp; Switch
                    </button>
                  </div>
                </div>
              )}

              <div className="px-3 pt-2 pb-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Select Branch ({branches.filter((b) => b.branchStatus === 'active').length} Active)
                </p>
              </div>

              <div className="max-h-60 overflow-y-auto divide-y divide-[#E2E8F0]/60 dark:divide-[#24303C]">
                {branches
                  .filter((b) => b.branchStatus === 'active')
                  .map((b) => {
                    const isCurrent = b.branchId === activeBranch.branchId;
                    const permitted = canAccessBranch(b.branchId);
                    return (
                      <button
                        key={b.branchId}
                        type="button"
                        onClick={() => {
                          setBranchSwitchNotice(null);
                          if (!permitted) {
                            setBranchSwitchNotice(
                              `${currentStaff.name} (${currentStaff.role}) is not assigned to ${b.branchCode} – ${b.branchName}.`
                            );
                            return;
                          }
                          const res = selectBranch(b.branchId);
                          if (res.requiresConfirmation) {
                            setPendingBranchSwitchId(b.branchId);
                            return;
                          }
                          if (!res.ok) {
                            setBranchSwitchNotice(res.message || res.error || null);
                            return;
                          }
                          setShowBranchDropdown(false);
                        }}
                        className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between transition cursor-pointer ${
                          isCurrent
                            ? 'bg-[#0984E3]/10 dark:bg-[#0984E3]/20'
                            : permitted
                            ? 'hover:bg-[#F5F6FA] dark:hover:bg-[#1E272E]'
                            : 'opacity-60 hover:bg-rose-50/40 dark:hover:bg-rose-950/20'
                        }`}
                      >
                        <div className="min-w-0 pr-2">
                          <div className="flex items-center gap-1.5">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[#0984E3] dark:text-[#00CEC9] font-mono text-[10px] font-extrabold">
                              {b.branchCode}
                            </span>
                            <span className="text-xs font-bold text-[#1E272E] dark:text-white truncate">
                              {b.branchName}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                            <span className="flex items-center gap-0.5">
                              <MapPin className="w-2.5 h-2.5" />
                              {b.address.city}, {b.address.stateCode}
                            </span>
                            <span>•</span>
                            <span>Mgr: {b.management.managerName}</span>
                          </div>
                        </div>
                        {isCurrent ? (
                          <span className="px-2 py-0.5 rounded-full bg-[#16A34A]/15 text-[#16A34A] text-[10px] font-extrabold shrink-0">
                            Selected
                          </span>
                        ) : !permitted ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 text-[10px] font-bold shrink-0">
                            <Lock className="w-3 h-3" />
                            Restricted
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-[#0984E3] dark:text-[#00CEC9] shrink-0">
                            Open →
                          </span>
                        )}
                      </button>
                    );
                  })}
              </div>

              <div className="mt-1.5 pt-2 border-t border-[#E2E8F0] dark:border-[#24303C] px-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowBranchDropdown(false);
                    setActiveView('branches');
                  }}
                  className="w-full py-1.5 px-3 rounded-lg bg-[#F5F6FA] dark:bg-[#1E272E] hover:bg-[#0984E3] hover:text-white text-[#1E272E] dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  <span>Manage Branches &amp; Codes</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Quick New Bill CTA */}
        <button
          type="button"
          onClick={() => setActiveView('billing')}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0984E3] hover:bg-[#0773C5] text-white font-bold text-xs shadow-2xs transition cursor-pointer"
          title="Shortcut: Ctrl + N"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          <span className="hidden sm:inline">{t('newBill')}</span>
        </button>

        {/* Mobile Search Button */}
        <button
          type="button"
          onClick={() => setShowSearchResults((prev) => !prev)}
          className="md:hidden p-2 rounded-lg bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#24303C] text-[#1E272E] dark:text-slate-200 cursor-pointer"
          aria-label="Search Workspace"
        >
          <Search className="w-4 h-4" />
        </button>

        {/* POS Cart Quick Counter */}
        <button
          type="button"
          onClick={() => setActiveView('cart')}
          className={`relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition cursor-pointer ${
            cartCount > 0
              ? 'bg-[#0984E3]/10 border-[#0984E3]/40 text-[#0984E3] dark:text-[#00CEC9]'
              : 'bg-[#F5F6FA] dark:bg-[#1E272E] border-[#E2E8F0] dark:border-[#24303C] text-[#1E272E] dark:text-slate-200 hover:border-[#0984E3]/50'
          }`}
          title="Open POS Cart"
        >
          <ShoppingCart className="w-3.5 h-3.5" />
          <span className="font-mono text-[11px] tabular-nums">{cartCount}</span>
        </button>

        {/* Cloud Sync Indicator */}
        <button
          type="button"
          onClick={() => triggerManualSync()}
          title={
            lastSyncedAt
              ? `Cloud Synced (${new Date(lastSyncedAt).toLocaleTimeString()}) — Click to sync now`
              : 'Sync data to Firebase Cloud'
          }
          className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
            isSyncing
              ? 'bg-blue-50 dark:bg-blue-950/40 text-[#0984E3] border-blue-200 dark:border-blue-800'
              : !isOnline
              ? 'bg-amber-50 dark:bg-amber-950/40 text-[#F59E0B] border-amber-200 dark:border-amber-800'
              : 'bg-[#F5F6FA] dark:bg-[#1E272E] text-slate-600 dark:text-slate-300 border-[#E2E8F0] dark:border-[#24303C] hover:border-[#0984E3]/40'
          }`}
        >
          {isSyncing ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#0984E3]" />
          ) : !isOnline ? (
            <AlertCircle className="w-3.5 h-3.5 text-[#F59E0B]" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" />
          )}
          <span className="hidden lg:inline">
            {isSyncing ? 'Syncing...' : !isOnline ? 'Offline' : 'Synced'}
          </span>
        </button>

        {/* Language Toggle (EN / HI) */}
        <button
          type="button"
          onClick={() => setLanguage(language === 'en' ? 'hi' : 'en')}
          className="px-2.5 py-1.5 rounded-lg bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#24303C] text-[11px] font-bold text-[#1E272E] dark:text-slate-200 hover:border-[#0984E3] transition cursor-pointer"
          title="Switch Language (English / हिंदी)"
        >
          {language === 'en' ? 'हिंदी' : 'EN'}
        </button>

        {/* Theme Switcher */}
        <button
          type="button"
          onClick={toggleDarkMode}
          className="p-2 rounded-lg bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#24303C] text-[#1E272E] dark:text-slate-200 hover:text-[#0984E3] transition cursor-pointer"
          aria-label="Toggle Theme"
          title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {darkMode ? <Sun className="w-4 h-4 text-[#F59E0B]" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* Notifications Bell */}
        <button
          type="button"
          onClick={onOpenNotifications}
          className="relative p-2 rounded-lg bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#24303C] text-[#1E272E] dark:text-slate-200 hover:text-[#0984E3] transition cursor-pointer"
          aria-label="Notifications"
        >
          <Bell className="w-4 h-4" />
          {unreadNotifs > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-[#DC2626] text-white text-[9.5px] font-mono font-bold rounded-full flex items-center justify-center tabular-nums">
              {unreadNotifs}
            </span>
          )}
        </button>

        {/* Active Staff / Role Switcher */}
        <div ref={staffContainerRef} className="relative">
          <button
            type="button"
            onClick={() => setShowStaffDropdown(!showStaffDropdown)}
            className="flex items-center gap-2 pl-2 pr-2.5 py-1 rounded-lg bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#24303C] hover:border-[#0984E3]/50 transition cursor-pointer"
          >
            <div className="w-6 h-6 rounded-md bg-[#0984E3] text-white font-bold text-xs flex items-center justify-center">
              {(authUser?.name || currentStaff.name).charAt(0)}
            </div>
            <div className="hidden xl:block text-left">
              <p className="text-xs font-bold text-[#1E272E] dark:text-white leading-none truncate max-w-[105px]">
                {currentStaff.name}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 capitalize leading-tight">
                {currentStaff.role}
              </p>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {showStaffDropdown && (
            <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-[#151D24] rounded-xl shadow-xl border border-[#E2E8F0] dark:border-[#24303C] py-2 z-50">
              {authUser && (
                <div className="px-3 py-2 border-b border-[#E2E8F0] dark:border-[#24303C] mb-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#0984E3] dark:text-[#00CEC9]">
                      Authenticated Account
                    </span>
                    <span className="text-[9px] font-mono bg-[#16A34A]/10 text-[#16A34A] px-1.5 py-0.5 rounded font-bold uppercase">
                      {authUser.role}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-[#1E272E] dark:text-white truncate mt-0.5">
                    {authUser.name}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {authUser.email || authUser.phone}
                  </p>
                </div>
              )}

              <div className="px-3 py-1 border-b border-[#E2E8F0] dark:border-[#24303C]">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Switch Active Staff Session
                </p>
              </div>
              {staff.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => {
                    setCurrentStaff(member);
                    setShowStaffDropdown(false);
                  }}
                  className={`w-full px-3 py-2 text-left flex items-center justify-between hover:bg-[#F5F6FA] dark:hover:bg-[#1E272E] transition cursor-pointer ${
                    currentStaff.id === member.id
                      ? 'bg-[#0984E3]/10 dark:bg-[#0984E3]/20 font-semibold'
                      : ''
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold text-[#1E272E] dark:text-white">
                      {member.name}
                    </p>
                    <p className="text-[10px] text-slate-400 capitalize">{member.role}</p>
                  </div>
                  {currentStaff.id === member.id && (
                    <UserCheck className="w-4 h-4 text-[#0984E3] dark:text-[#00CEC9]" />
                  )}
                </button>
              ))}

              <div className="mt-1 pt-1 border-t border-[#E2E8F0] dark:border-[#24303C] px-2 space-y-1">
                {authUser?.role === 'super_admin' && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowStaffDropdown(false);
                      setActiveView('super_admin');
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-bold text-[#0984E3] hover:bg-blue-50 dark:hover:bg-blue-950/30 transition cursor-pointer"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>Super Admin Console</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowStaffDropdown(false);
                    logoutUser();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-bold text-[#DC2626] hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Search Modal Drawer */}
      {showSearchResults && (
        <div className="md:hidden fixed inset-x-3 top-15 bg-white dark:bg-[#151D24] rounded-xl shadow-2xl border border-[#E2E8F0] dark:border-[#24303C] p-3 z-50 space-y-2">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search invoices, products, customers..."
              className="w-full pl-9 pr-8 py-2 rounded-lg bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#24303C] text-xs text-[#1E272E] dark:text-white focus:outline-none focus:border-[#0984E3]"
              autoFocus
            />
            <button
              type="button"
              onClick={() => setShowSearchResults(false)}
              className="absolute right-2.5 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
