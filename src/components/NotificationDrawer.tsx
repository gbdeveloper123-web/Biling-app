import React, { useState, useMemo } from 'react';
import {
  X,
  CheckCheck,
  Bell,
  AlertTriangle,
  CreditCard,
  FileText,
  ShoppingCart,
  LifeBuoy,
  Megaphone,
  Settings,
  UserCheck,
  IndianRupee,
  Trash2,
  Zap,
  ChevronRight,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { formatDate } from '../utils/formatters';
import { NotificationPreferences } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

type FilterTab = 'all' | 'unread' | 'stock' | 'payments' | 'invoices' | 'staff';

export const NotificationDrawer: React.FC<Props> = ({ isOpen, onClose }) => {
  const {
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    clearAllNotifications,
    notificationPreferences,
    updateNotificationPreferences,
    addNotification,
    setActiveView,
  } = useShop();

  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [showPreferences, setShowPreferences] = useState(false);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const filteredNotifications = useMemo(() => {
    return notifications.filter((n) => {
      if (activeTab === 'unread') return !n.read;
      if (activeTab === 'stock') return n.type === 'low_stock' || n.type === 'purchase_added';
      if (activeTab === 'payments') return n.type === 'payment_due' || n.type === 'payment_received';
      if (activeTab === 'invoices') return n.type === 'invoice_created' || n.type === 'return_created';
      if (activeTab === 'staff') return n.type === 'staff_activity';
      return true;
    });
  }, [notifications, activeTab]);

  if (!isOpen) return null;

  const preferenceItems: {
    key: keyof NotificationPreferences;
    label: string;
    desc: string;
  }[] = [
    {
      key: 'low_stock',
      label: 'Low Stock Alerts',
      desc: 'Notify when product stock drops at or below minimum level',
    },
    {
      key: 'payment_due',
      label: 'Upcoming & Overdue Payment Dues',
      desc: 'Alerts for customer invoices nearing or past due dates',
    },
    {
      key: 'payment_received',
      label: 'New Incoming Payments',
      desc: 'Instant alerts for UPI, Cash, or Khata customer collections',
    },
    {
      key: 'invoice_created',
      label: 'Successful Invoice Creation',
      desc: 'Confirmation alerts when new GST bills are generated',
    },
    {
      key: 'staff_activity',
      label: 'Significant Staff Activities',
      desc: 'Alerts for staff account changes, role updates, and audits',
    },
    {
      key: 'enableToastPopups',
      label: 'Real-Time Toast Popups',
      desc: 'Show unobtrusive floating toast banners when events occur',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-[#1E272E]/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-8 sm:pl-10">
        <div className="w-screen max-w-md bg-white dark:bg-[#1E272E] shadow-2xl border-l border-[#DFE6E9] dark:border-[#485460] flex flex-col animate-drawer-right">
          {/* Header */}
          <div className="p-3 sm:p-4 border-b border-[#DFE6E9] dark:border-[#485460] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-[#0984E3]/10 text-[#0984E3] dark:text-[#00CEC9]">
                <Bell className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-[#2D3436] dark:text-[#F5F6FA] flex items-center gap-1.5">
                  <span>Notification Center</span>
                  {unreadCount > 0 && (
                    <span className="px-1.5 py-0.5 text-[10px] font-black rounded-full bg-rose-500 text-white">
                      {unreadCount}
                    </span>
                  )}
                </h3>
                <p className="text-[11px] text-[#636E72] dark:text-[#B2BEC3]">
                  Real-time alerts for stock, payments, invoices &amp; staff
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowPreferences((prev) => !prev)}
                className={`p-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  showPreferences
                    ? 'bg-[#0984E3] text-white'
                    : 'text-[#636E72] hover:bg-[#F5F6FA] dark:text-[#B2BEC3] dark:hover:bg-[#26343D]'
                }`}
                title="Notification Preferences"
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="p-1.5 text-xs text-[#0984E3] hover:bg-[#F5F6FA] rounded-lg dark:text-[#00CEC9] dark:hover:bg-[#26343D] font-medium cursor-pointer"
                title="Mark all as read"
              >
                <CheckCheck className="w-4 h-4" />
              </button>
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={clearAllNotifications}
                  className="p-1.5 text-xs text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg cursor-pointer"
                  title="Clear all notifications"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 text-[#636E72] hover:text-[#2D3436] dark:hover:text-[#F5F6FA] rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>
          </div>

          {/* Filter Tabs Bar */}
          {!showPreferences && (
            <div className="px-3 py-2 border-b border-[#DFE6E9] dark:border-[#485460] bg-slate-50/70 dark:bg-[#182026] flex items-center gap-1 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'unread', label: `Unread (${unreadCount})` },
                  { id: 'stock', label: 'Low Stock' },
                  { id: 'payments', label: 'Payments' },
                  { id: 'invoices', label: 'Invoices' },
                  { id: 'staff', label: 'Staff' },
                ] as { id: FilterTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-[#0984E3] text-white shadow-xs'
                      : 'text-[#636E72] dark:text-[#B2BEC3] hover:bg-white dark:hover:bg-[#26343D]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {/* Preferences Panel or Notification List */}
          {showPreferences ? (
            <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-[#0984E3] dark:text-[#00CEC9]">
                    Alert Preferences
                  </h4>
                  <p className="text-[11px] text-[#636E72] dark:text-[#B2BEC3]">
                    Control which real-time business events trigger alerts
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPreferences(false)}
                  className="px-2.5 py-1 rounded-lg bg-[#0984E3]/10 text-[#0984E3] dark:text-[#00CEC9] text-[11px] font-bold cursor-pointer"
                >
                  Back to Feed
                </button>
              </div>

              <div className="space-y-2">
                {preferenceItems.map((item) => {
                  const enabled = Boolean(notificationPreferences[item.key]);
                  return (
                    <div
                      key={item.key}
                      className="p-3 rounded-xl border border-[#DFE6E9] dark:border-[#485460] bg-[#F5F6FA]/60 dark:bg-[#26343D]/60 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#2D3436] dark:text-[#F5F6FA]">
                          {item.label}
                        </p>
                        <p className="text-[10px] text-[#636E72] dark:text-[#B2BEC3] leading-snug mt-0.5">
                          {item.desc}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        onClick={() =>
                          updateNotificationPreferences({ [item.key]: !enabled })
                        }
                        className={`w-10 h-5.5 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer ${
                          enabled ? 'bg-[#00B894]' : 'bg-slate-300 dark:bg-slate-600'
                        }`}
                      >
                        <span
                          className={`block w-4.5 h-4.5 rounded-full bg-white shadow-xs transition-transform ${
                            enabled ? 'translate-x-4.5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2.5 bg-gradient-to-b from-[#DCEBFE]/40 via-[#F6F9FC] to-[#F8FAFC] dark:from-[#0F1B2E] dark:to-[#0B111A] sm:bg-none">
              {filteredNotifications.length === 0 ? (
                <div className="py-14 text-center text-[#636E72] dark:text-[#B2BEC3]">
                  <Bell className="w-9 h-9 mx-auto text-[#DFE6E9] dark:text-[#485460] mb-2.5" />
                  <p className="text-xs font-bold">No matching alerts</p>
                  <p className="text-[11px] mt-0.5">
                    Real-time alerts for stock, payments, invoices &amp; staff will appear here.
                  </p>
                </div>
              ) : (
                filteredNotifications.map((n) => {
                  const isUnread = !n.read;
                  return (
                    <div
                      key={n.id}
                      onClick={() => {
                        markNotificationRead(n.id);
                        if (n.link) {
                          setActiveView(n.link as any);
                          onClose();
                        }
                      }}
                      className={`p-3.5 rounded-[18px] border transition cursor-pointer flex items-center gap-3 shadow-[0_4px_14px_rgba(15,23,42,0.04)] ${
                        isUnread
                          ? 'bg-white dark:bg-[#1E293B] border-[#2563EB]/30 ring-1 ring-[#2563EB]/15'
                          : 'bg-white/95 dark:bg-[#162032] border-slate-100 dark:border-slate-800/80'
                      }`}
                    >
                      {/* Left Circular Icon (Reference Image 4 Right) */}
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 border ${
                          n.type === 'low_stock'
                            ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-100 dark:border-rose-900/50 text-rose-600'
                            : n.type === 'payment_due'
                            ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-100 dark:border-amber-900/50 text-amber-600'
                            : n.type === 'payment_received'
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-100 dark:border-emerald-900/50 text-emerald-600'
                            : n.type === 'invoice_created'
                            ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-100 dark:border-blue-900/50 text-[#2563EB]'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {n.type === 'low_stock' && <AlertTriangle className="w-4 h-4" />}
                        {n.type === 'payment_due' && <CreditCard className="w-4 h-4" />}
                        {n.type === 'payment_received' && <IndianRupee className="w-4 h-4" />}
                        {n.type === 'invoice_created' && <CheckCircle2 className="w-4 h-4" />}
                        {n.type === 'staff_activity' && <UserCheck className="w-4 h-4" />}
                        {n.type === 'purchase_added' && <ShoppingCart className="w-4 h-4" />}
                        {n.type === 'support_ticket' && <LifeBuoy className="w-4 h-4" />}
                        {n.type === 'broadcast_alert' && <Megaphone className="w-4 h-4" />}
                      </div>

                      {/* Middle Title + 2-Line Description */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[13px] font-bold text-[#0F172A] dark:text-white truncate">
                            {n.title}
                          </p>
                          <span className="text-[10px] text-[#94A3B8] font-medium shrink-0">
                            {formatDate(n.createdAt, true)}
                          </span>
                        </div>
                        <p className="text-[#64748B] dark:text-[#94A3B8] text-[11.5px] leading-snug line-clamp-2 mt-0.5">
                          {n.message}
                        </p>
                      </div>

                      {/* Right Chevron */}
                      <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Footer with Quick Test & Support */}
          <div className="p-3 border-t border-[#DFE6E9] dark:border-[#485460] bg-[#F5F6FA]/70 dark:bg-[#182026] flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                addNotification(
                  'Low Stock Alert: Wireless Mouse',
                  'Stock dropped to 3 PCS (Minimum required: 10 PCS). Tap to reorder.',
                  'low_stock',
                  'inventory'
                );
              }}
              className="py-2 px-2.5 rounded-xl border border-[#0984E3]/30 bg-[#0984E3]/10 text-[#0984E3] dark:text-[#00CEC9] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer shrink-0"
              title="Trigger a sample real-time alert"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Test Alert</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveView('support');
                onClose();
              }}
              className="flex-1 py-2 px-3 rounded-xl bg-[#0984E3] hover:bg-[#0873c4] text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
            >
              <LifeBuoy className="w-3.5 h-3.5" />
              <span>Support Desk</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
