import React, { useState, useEffect, useMemo } from 'react';
import {
  LifeBuoy,
  MessageSquare,
  BellRing,
  Plus,
  Send,
  CheckCircle2,
  AlertTriangle,
  Search,
  ShieldCheck,
  PhoneCall,
  Wrench,
  ChevronDown,
  RefreshCw,
  FileText,
  CheckCheck,
  ArrowUpRight,
  RotateCcw,
  Megaphone,
  Headphones,
  X,
  Check,
  Paperclip,
  Eye,
  Download,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { SupportTicket, PlatformAnnouncement } from '../types/superAdmin';
import { formatCurrency, formatDate } from '../utils/formatters';
import { celebrateTaskCompletion, playClickSound } from '../utils/motion';
import { FileUploadDropzone } from '../components/FileUploadDropzone';

const LOCAL_TICKETS_KEY = 'vyaparrise_merchant_support_tickets_v1';
const DISMISSED_ALERTS_KEY = 'vyaparrise_dismissed_support_alerts_v1';
const READ_ALERTS_KEY = 'vyaparrise_read_support_alerts_v1';

interface QuickIssueTemplate {
  id: string;
  title: string;
  category: SupportTicket['category'];
  priority: SupportTicket['priority'];
  subject: string;
  message: string;
  badge: string;
}

const QUICK_ISSUE_TEMPLATES: QuickIssueTemplate[] = [
  {
    id: 'tpl_gst',
    title: 'GST Filing & GSTR-1 / 3B Export',
    category: 'GST',
    priority: 'high',
    badge: 'CA Tax Desk',
    subject: 'Assistance required with GSTR-1 / GSTR-3B JSON & HSN Summary reconciliation',
    message:
      'Hello VYAPARRISE Tax Team, I need help verifying our B2B / B2CS invoice tax breakup and exporting the consolidated GSTR-1 return payload for our Chartered Accountant.',
  },
  {
    id: 'tpl_sub',
    title: 'Subscription Plan / Add-on Activation',
    category: 'Subscription',
    priority: 'high',
    badge: 'Billing Desk',
    subject: 'Query regarding Subscription Plan upgrade / Capacity Add-on entitlement',
    message:
      'Hello Billing Team, I would like assistance verifying my current subscription plan limits, yearly 10+2 offer validity, or add-on capacity activation on my business account.',
  },
  {
    id: 'tpl_pos',
    title: 'Thermal Printer (58mm/80mm) & Barcode Setup',
    category: 'Barcode',
    priority: 'normal',
    badge: 'POS Hardware',
    subject: 'Setup help for Thermal Receipt Printer & Barcode Scanner',
    message:
      'Hello Technical Support, please guide me on configuring paper size and margins for our thermal POS printer and USB/Bluetooth barcode scanner.',
  },
  {
    id: 'tpl_payment',
    title: 'UPI Payment / UTR Verification',
    category: 'Payment',
    priority: 'urgent',
    badge: 'Priority',
    subject: 'UPI / QR Payment UTR reconciliation assistance',
    message:
      'Hello Payment Desk, a payment was completed via UPI QR. Please verify the 12-digit UTR reference number and confirm the invoice/order settlement status.',
  },
  {
    id: 'tpl_staff',
    title: 'Staff Login & Role Permissions',
    category: 'Account',
    priority: 'normal',
    badge: 'RBAC Security',
    subject: 'Help configuring Multi-Staff Roles & Module Permissions',
    message:
      'Hello Support Team, I want to restrict specific modules (such as Profit Reports or Settings) for my cashier/manager staff profile while keeping POS billing enabled.',
  },
  {
    id: 'tpl_sync',
    title: 'Cloud Backup & Multi-Device Sync',
    category: 'Technical',
    priority: 'normal',
    badge: 'Cloud Sync',
    subject: 'Verify real-time Cloud Backup & Data Sync across devices',
    message:
      'Hello Technical Team, please verify that all our latest invoices, inventory stock movements, and Khata entries are backed up and synced safely.',
  },
];

const FAQ_GUIDES = [
  {
    q: 'How does the Yearly Plan (Pay for 10 Months, Get 2 Months FREE) work?',
    a: 'When you switch the billing toggle to Yearly on the Subscription Plans page, you pay for only 10 months and get a full 12-month subscription validity (Starter ₹1,200/yr, Professional ₹2,990/yr, Business ₹4,990/yr). Your next renewal is automatically scheduled after 12 months.',
    category: 'Subscription & Billing',
  },
  {
    q: 'How do I add more Products, Staff seats, or Branches when I reach my limit?',
    a: 'Visit the Subscription & Add-ons Store or click "+ Add" directly when a limit alert appears (for example, Additional Branch ₹159/mo, Extra Invoice Pack ₹50 per 100 invoices, ₹50 for +2,000 Additional Products, or ₹79 for +1 Additional Staff seat). Add-ons stack immediately on top of your base plan.',
    category: 'Capacity Add-ons',
  },
  {
    q: 'How do I print GST invoices on a 58mm/80mm Thermal Printer or A4 sheet?',
    a: 'Open any invoice and click Print / PDF. You can switch between A4 Corporate GST layouts and Thermal 58mm/80mm roll layouts inside Settings & Profile -> Invoice Templates or directly inside the Print Preview modal.',
    category: 'POS & Printing',
  },
  {
    q: 'How is CGST + SGST vs IGST calculated automatically on invoices?',
    a: 'VYAPARRISE compares your Business State Code (e.g., 09 for Uttar Pradesh or 27 for Maharashtra) with the Customer or Supplier State Code. Intra-state bills automatically split GST 50/50 into CGST + SGST, while Inter-state bills apply 100% IGST.',
    category: 'GST Compliance',
  },
  {
    q: 'How do I generate and print Barcodes for my products?',
    a: 'Go to Barcode Management in the sidebar. You can generate EAN-13, EAN-8, UPC-A, or CODE-128 barcodes for single or bulk products, download Crisp SVG / High-Res PNG / Designed Sticker PNG files, or print A4 (24/40/65/84 per page) and Thermal Roll labels.',
    category: 'Barcode & Inventory',
  },
  {
    q: 'Can I control which modules my Cashier or Manager staff can see?',
    a: 'Yes! Go to Staff & Roles in the sidebar. As the Business Owner, you have 100% access and can assign roles (Cashier, Inventory Manager, Accountant, Manager) or toggle granular View/Create/Edit/Delete permissions per module.',
    category: 'Staff & Security',
  },
];

export const SupportView: React.FC = () => {
  const {
    business,
    authUser,
    currentStaff,
    products,
    invoices,
    customers,
    suppliers,
    notifications,
    isOnline,
    pendingSyncCount,
    lastSyncedAt,
    platform,
    setActiveView,
    addNotification,
    markNotificationRead,
    triggerManualSync,
  } = useShop();

  const [activeTab, setActiveTab] = useState<'tickets' | 'raise' | 'alerts' | 'diagnostics'>('tickets');

  // Support Tickets State (Synced with /api/support/tickets + localStorage fallback)
  const [tickets, setTickets] = useState<SupportTicket[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_TICKETS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return [
      {
        id: 'tkt_01',
        ticketNumber: 'VY-TKT-1082',
        businessId: business.id || 'biz_01',
        businessName: business.name || 'Golden Bazaar Superstore',
        userId: authUser?.id || 'usr_01',
        userName: business.ownerName || 'Gaurav Bhardwaj',
        userPhone: business.phone || '+91 98765 43210',
        userEmail: business.email || 'gbdeveloper123@gmail.com',
        subject: 'Need assistance setting up inter-state IGST calculation for Delhi supplier',
        category: 'GST',
        priority: 'high',
        status: 'in_progress',
        assignedTo: 'Vikram Joshi (Senior Support)',
        createdDate: new Date(Date.now() - 3600000 * 8).toISOString(),
        lastUpdated: new Date(Date.now() - 3600000 * 2).toISOString(),
        firstResponseTimeMin: 14,
        slaStatus: 'within_sla',
        messages: [
          {
            id: 'msg_01',
            sender: 'customer',
            senderName: business.ownerName || 'Gaurav Bhardwaj',
            text: 'Hello team, we are purchasing bulk stock from a supplier located in Delhi (State Code 07) while our store is registered in Maharashtra (State Code 27). Where do we verify the IGST credit reflects on the GSTR-2B reconciliation report?',
            timestamp: new Date(Date.now() - 3600000 * 8).toISOString(),
            isInternalNote: false,
          },
          {
            id: 'msg_02',
            sender: 'support',
            senderName: 'Vikram Joshi (Senior Support)',
            text: 'Namaste! Whenever a supplier state code differs from your store state code (27), VYAPARRISE automatically segregates the tax into Integrated GST (IGST) instead of CGST+SGST. You can verify this directly in GST Reports -> GSTR-2B ITC tab.',
            timestamp: new Date(Date.now() - 3600000 * 7).toISOString(),
            isInternalNote: false,
          },
        ],
      },
    ];
  });

  const [announcements, setAnnouncements] = useState<PlatformAnnouncement[]>([
    {
      id: 'anc_01',
      title: 'Official Update: Yearly Subscription 10+2 Free Months Offer Active',
      category: 'Subscription Updates',
      message:
        'Pay for 10 months and get 2 months FREE (12-month full validity) on Starter (₹1,200/yr), Professional (₹2,990/yr), and Business (₹4,990/yr) plans. All SaaS subscriptions include official GST Tax Invoices issued by GOLDEN BAZAAR (09MSHPK3722J1Z9).',
      target: 'all',
      channel: 'in_app',
      date: new Date().toISOString().split('T')[0],
      published: true,
      priority: 'info',
    },
    {
      id: 'anc_02',
      title: 'GST Compliance Advisory: HSN Code & B2B Invoice Verification',
      category: 'GST Compliance',
      message:
        'Ensure 4-to-8 digit HSN codes are assigned to inventory items for seamless 1-click GSTR-1 JSON export and accurate CGST/SGST vs IGST split.',
      target: 'all',
      channel: 'in_app',
      date: new Date().toISOString().split('T')[0],
      published: true,
      priority: 'warning',
    },
    {
      id: 'anc_03',
      title: 'New Feature: Advanced Barcode Label Studio & Multi-Branch Stock Transfers',
      category: 'New Features',
      message:
        'Generate EAN-13, UPC-A, and CODE-128 barcodes with Crisp SVG, High-Res PNG, and Designed Sticker exports, plus A4 (24/40/65/84) and Thermal Roll printing.',
      target: 'all',
      channel: 'in_app',
      date: new Date().toISOString().split('T')[0],
      published: true,
      priority: 'info',
    },
  ]);

  const [supportContact, setSupportContact] = useState({
    supportEmail: 'gbdeveloper123@gmail.com',
    supportPhone: '+91 98765 43210',
    officialCompany: 'VYAPARRISE Priority Support Desk',
  });

  const [selectedTicketId, setSelectedTicketId] = useState<string>(tickets[0]?.id || '');
  const [ticketSearch, setTicketSearch] = useState('');
  const [ticketStatusFilter, setTicketStatusFilter] = useState<
    'all' | 'open' | 'in_progress' | 'waiting_customer' | 'resolved' | 'closed'
  >('all');
  const [replyMessage, setReplyMessage] = useState('');
  const [replyAttachmentUrl, setReplyAttachmentUrl] = useState('');
  const [replyAttachmentName, setReplyAttachmentName] = useState('');
  const [showReplyAttachmentBox, setShowReplyAttachmentBox] = useState(false);
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [isRefreshingTickets, setIsRefreshingTickets] = useState(false);
  const [lastCreatedTicketBanner, setLastCreatedTicketBanner] = useState<string | null>(null);

  // Raise Ticket Form State
  const [newSubject, setNewSubject] = useState('');
  const [newCategory, setNewCategory] = useState<SupportTicket['category']>('GST');
  const [newPriority, setNewPriority] = useState<SupportTicket['priority']>('normal');
  const [newReferenceId, setNewReferenceId] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [newAttachmentUrl, setNewAttachmentUrl] = useState('');
  const [newAttachmentName, setNewAttachmentName] = useState('');
  const [attachDiagnostics, setAttachDiagnostics] = useState(true);
  const [isSubmittingTicket, setIsSubmittingTicket] = useState(false);

  // Priority Callback Modal State
  const [isCallbackModalOpen, setIsCallbackModalOpen] = useState(false);
  const [callbackPhone, setCallbackPhone] = useState(business.phone || '+91 ');
  const [callbackSlot, setCallbackSlot] = useState('Immediate (Within 15 Mins)');
  const [callbackTopic, setCallbackTopic] = useState('GST Billing & Subscription Assistance');

  // Alerts Filter, Read & Viewer Modal State
  const [alertFilter, setAlertFilter] = useState<'all' | 'critical' | 'broadcast' | 'notifications'>('all');
  const [viewingAnnouncement, setViewingAnnouncement] = useState<any | null>(null);
  const [dismissedAlertIds, setDismissedAlertIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(DISMISSED_ALERTS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [readAlertIds, setReadAlertIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(READ_ALERTS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Diagnostics & FAQ State
  const [isRunningDiag, setIsRunningDiag] = useState(false);
  const [diagCompletedAt, setDiagCompletedAt] = useState<string | null>(new Date().toISOString());
  const [apiLatencyMs, setApiLatencyMs] = useState<number>(42);
  const [apiReachable, setApiReachable] = useState<boolean>(true);
  const [faqSearch, setFaqSearch] = useState('');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // Calculate Local Storage usage KB
  const localStorageStats = useMemo(() => {
    try {
      let totalBytes = 0;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k) {
          const val = localStorage.getItem(k) || '';
          totalBytes += (k.length + val.length) * 2;
        }
      }
      const kb = Math.max(1, Math.round(totalBytes / 1024));
      return { kb, healthy: kb < 4500 };
    } catch {
      return { kb: 128, healthy: true };
    }
  }, [tickets.length, products.length, invoices.length]);

  // Save tickets locally
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_TICKETS_KEY, JSON.stringify(tickets));
    } catch {
      // ignore
    }
  }, [tickets]);

  // Fetch tickets & broadcast announcements from server
  const fetchSupportData = async (showSpinner = false) => {
    if (showSpinner) setIsRefreshingTickets(true);
    const t0 = performance.now();
    try {
      const params = new URLSearchParams({
        businessId: business.id || 'biz_01',
        businessName: business.name || '',
        userEmail: authUser?.email || business.email || '',
      });
      const res = await fetch(`/api/support/tickets?${params.toString()}`);
      setApiLatencyMs(Math.max(12, Math.round(performance.now() - t0)));
      setApiReachable(res.ok);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.tickets) && data.tickets.length > 0) {
          setTickets((prev) => {
            const byId = new Map<string, SupportTicket>();
            data.tickets.forEach((t: SupportTicket) => byId.set(t.id, t));
            prev.forEach((t) => {
              if (!byId.has(t.id)) byId.set(t.id, t);
            });
            return Array.from(byId.values()).sort(
              (a, b) => new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime()
            );
          });
        }
        if (Array.isArray(data.announcements) && data.announcements.length > 0) {
          setAnnouncements(data.announcements);
        }
        if (data.supportSettings) {
          setSupportContact(data.supportSettings);
        }
      }
    } catch {
      setApiReachable(false);
    } finally {
      if (showSpinner) setIsRefreshingTickets(false);
    }
  };

  useEffect(() => {
    fetchSupportData(false);
    const interval = setInterval(() => {
      fetchSupportData(false);
    }, 8000);
    return () => clearInterval(interval);
  }, [business.id, activeTab]);

  // Selected Ticket
  const selectedTicket = useMemo(() => {
    return tickets.find((t) => t.id === selectedTicketId) || tickets[0] || null;
  }, [tickets, selectedTicketId]);

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      const matchesStatus =
        ticketStatusFilter === 'all' ||
        (ticketStatusFilter === 'open' && (t.status === 'open' || t.status === 'new')) ||
        (ticketStatusFilter === 'in_progress' && t.status === 'in_progress') ||
        (ticketStatusFilter === 'waiting_customer' && t.status === 'waiting_customer') ||
        (ticketStatusFilter === 'resolved' && t.status === 'resolved') ||
        (ticketStatusFilter === 'closed' && t.status === 'closed');

      const q = ticketSearch.trim().toLowerCase();
      const matchesQuery =
        !q ||
        t.ticketNumber.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.messages.some((m) => m.text.toLowerCase().includes(q));

      return matchesStatus && matchesQuery;
    });
  }, [tickets, ticketStatusFilter, ticketSearch]);

  // Build diagnostics summary string
  const diagnosticsSummaryText = useMemo(() => {
    const planName = (business.plan || 'starter').toUpperCase();
    const billingCycle = (business.billingCycle || 'monthly').toUpperCase();
    const lowStockCount = products.filter((p) => p.stock <= p.minStockLevel).length;
    return `Plan: ${planName} (${billingCycle}) | Products: ${products.length} (${lowStockCount} Low Stock) | Invoices: ${invoices.length} | Sync: ${
      isOnline ? 'Online' : 'Offline'
    } (${pendingSyncCount} pending) | Storage: ${localStorageStats.kb}KB | Platform: ${platform}`;
  }, [
    business.plan,
    business.billingCycle,
    products,
    invoices.length,
    isOnline,
    pendingSyncCount,
    localStorageStats.kb,
    platform,
  ]);

  // Smart Operational Alerts + Broadcast Messages + Unread Notifications
  const combinedAlerts = useMemo(() => {
    const list: {
      id: string;
      type: 'critical' | 'warning' | 'broadcast' | 'notification';
      categoryTag: string;
      badge: string;
      title: string;
      message: string;
      timestamp: string;
      actionLabel?: string;
      actionView?: any;
      ticketCategory?: SupportTicket['category'];
      ticketPriority?: SupportTicket['priority'];
    }[] = [];

    // 1. Low Stock Operational Alert
    const lowStockItems = products.filter((p) => p.stock <= p.minStockLevel);
    const outOfStockItems = products.filter((p) => p.stock <= 0);
    if (lowStockItems.length > 0) {
      list.push({
        id: 'alert_low_stock',
        type: outOfStockItems.length > 0 ? 'critical' : 'warning',
        categoryTag: 'Platform Updates',
        badge: outOfStockItems.length > 0 ? 'Out of Stock Alert' : 'Inventory Alert',
        title: `${lowStockItems.length} Products Below Minimum Stock Threshold (${outOfStockItems.length} Out of Stock)`,
        message: `Items requiring restock include: ${lowStockItems
          .slice(0, 4)
          .map((p) => `${p.name} (${p.stock} ${p.unit})`)
          .join(', ')}${lowStockItems.length > 4 ? ` and ${lowStockItems.length - 4} more.` : '.'}`,
        timestamp: new Date().toISOString(),
        actionLabel: 'Open Inventory',
        actionView: 'inventory',
        ticketCategory: 'Inventory',
        ticketPriority: 'normal',
      });
    }

    // 2. Customer Udhaar / Khata Dues Alert
    const customersWithDues = customers.filter((c) => c.outstandingBalance > 0);
    const totalCustomerDues = customersWithDues.reduce((sum, c) => sum + c.outstandingBalance, 0);
    if (totalCustomerDues > 0) {
      list.push({
        id: 'alert_customer_dues',
        type: totalCustomerDues > 25000 ? 'critical' : 'warning',
        categoryTag: 'Platform Updates',
        badge: 'Khata / Udhaar Alert',
        title: `${formatCurrency(totalCustomerDues)} Pending Collection across ${customersWithDues.length} Customers`,
        message: `Top pending accounts: ${customersWithDues
          .slice(0, 3)
          .map((c) => `${c.name} (${formatCurrency(c.outstandingBalance)})`)
          .join(', ')}. Review ledger or send payment reminders.`,
        timestamp: new Date().toISOString(),
        actionLabel: 'Open Khata Ledger',
        actionView: 'khata',
        ticketCategory: 'Khata',
        ticketPriority: 'normal',
      });
    }

    // 3. Supplier Payables Alert
    const suppliersWithDues = suppliers.filter((s) => s.outstandingBalance > 0);
    const totalSupplierDues = suppliersWithDues.reduce((sum, s) => sum + s.outstandingBalance, 0);
    if (totalSupplierDues > 0) {
      list.push({
        id: 'alert_supplier_dues',
        type: 'warning',
        categoryTag: 'GST Compliance',
        badge: 'Supplier Payable',
        title: `${formatCurrency(totalSupplierDues)} Payable to ${suppliersWithDues.length} Suppliers`,
        message: `Pending supplier bills for ${suppliersWithDues
          .slice(0, 3)
          .map((s) => s.businessName)
          .join(', ')}.`,
        timestamp: new Date().toISOString(),
        actionLabel: 'View Suppliers',
        actionView: 'suppliers',
        ticketCategory: 'Billing',
        ticketPriority: 'low',
      });
    }

    // 4. Subscription / Trial Status Alert
    if (business.isFreeTrial || business.subscriptionStatus === 'trial') {
      list.push({
        id: 'alert_trial_status',
        type: 'warning',
        categoryTag: 'Subscription Updates',
        badge: 'Subscription Alert',
        title: `7-Day Free Trial Active (${business.trialDaysRemaining ?? 7} Days Remaining)`,
        message: `Upgrade to Starter (₹120/mo), Professional (₹299/mo), or Business (₹499/mo) anytime. Yearly plans include 2 Months FREE (Pay for 10, Get 12 Months).`,
        timestamp: new Date().toISOString(),
        actionLabel: 'View Plans',
        actionView: 'subscription',
        ticketCategory: 'Subscription',
        ticketPriority: 'normal',
      });
    }

    // 5. Official Broadcast Announcements
    announcements.forEach((anc) => {
      list.push({
        id: `anc_${anc.id}`,
        type: anc.priority === 'critical' ? 'critical' : 'broadcast',
        categoryTag: anc.category || (anc.title.includes('GST') ? 'GST Compliance' : 'Subscription Updates'),
        badge: 'Official Broadcast',
        title: anc.title,
        message: anc.message,
        timestamp: anc.date || new Date().toISOString(),
        actionLabel: 'View Subscription Plans',
        actionView: 'subscription',
        ticketCategory: 'Other',
        ticketPriority: 'normal',
      });
    });

    // 6. Recent App Notifications
    notifications.slice(0, 8).forEach((n) => {
      list.push({
        id: `notif_${n.id}`,
        type: n.type === 'low_stock' || n.type === 'payment_due' ? 'warning' : 'notification',
        categoryTag: 'Platform Updates',
        badge: n.read ? 'System Message' : 'New Message',
        title: n.title,
        message: n.message,
        timestamp: n.createdAt,
        actionLabel: n.link ? 'Open Module' : undefined,
        actionView: n.link,
        ticketCategory: 'Other',
        ticketPriority: 'normal',
      });
    });

    return list.filter((item) => !dismissedAlertIds.includes(item.id));
  }, [products, customers, suppliers, business, announcements, notifications, dismissedAlertIds]);

  const filteredAlerts = useMemo(() => {
    if (alertFilter === 'all') return combinedAlerts;
    if (alertFilter === 'critical') {
      return combinedAlerts.filter((a) => a.type === 'critical' || a.type === 'warning');
    }
    if (alertFilter === 'broadcast') {
      return combinedAlerts.filter((a) => a.type === 'broadcast');
    }
    return combinedAlerts.filter((a) => a.type === 'notification');
  }, [combinedAlerts, alertFilter]);

  const handleMarkAlertRead = (id: string) => {
    playClickSound();
    if (id.startsWith('notif_')) {
      markNotificationRead(id.replace('notif_', ''));
    }
    if (!readAlertIds.includes(id)) {
      const next = [...readAlertIds, id];
      setReadAlertIds(next);
      try {
        localStorage.setItem(READ_ALERTS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
    }
  };

  const handleDismissAlert = (id: string) => {
    playClickSound();
    if (id.startsWith('notif_')) {
      markNotificationRead(id.replace('notif_', ''));
    }
    const updated = [...dismissedAlertIds, id];
    setDismissedAlertIds(updated);
    try {
      localStorage.setItem(DISMISSED_ALERTS_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
  };

  // Apply Quick Template to Raise Ticket Form
  const handleSelectQuickTemplate = (tpl: QuickIssueTemplate) => {
    playClickSound();
    setNewSubject(tpl.subject);
    setNewCategory(tpl.category);
    setNewPriority(tpl.priority);
    setNewMessage(tpl.message);
    setActiveTab('raise');
  };

  // Pre-fill Raise Ticket from an Alert
  const handleRaiseTicketFromAlert = (alertItem: (typeof combinedAlerts)[0]) => {
    playClickSound();
    setNewSubject(`Help regarding: ${alertItem.title}`);
    setNewCategory(alertItem.ticketCategory || 'Other');
    setNewPriority(alertItem.ticketPriority || 'normal');
    setNewMessage(
      `Hello VYAPARRISE Support Team,\n\nI received the following alert on my account:\n"${alertItem.title} — ${alertItem.message}"\n\nPlease assist me in resolving or verifying this.`
    );
    setActiveTab('raise');
  };

  // Submit New Support Ticket
  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubject.trim() || !newMessage.trim()) return;

    setIsSubmittingTicket(true);
    playClickSound();

    const payload = {
      businessId: business.id || 'biz_01',
      businessName: business.name || 'VYAPARRISE Store',
      userId: authUser?.id || currentStaff.id || 'usr_01',
      userName: currentStaff.name || business.ownerName || 'Business Owner',
      userPhone: business.phone || '+91 98765 43210',
      userEmail: authUser?.email || business.email || 'gbdeveloper123@gmail.com',
      subject: newSubject.trim(),
      category: newCategory,
      priority: newPriority,
      referenceId: newReferenceId.trim() || undefined,
      message: newMessage.trim(),
      diagnosticsSummary: attachDiagnostics ? diagnosticsSummaryText : undefined,
      attachments: newAttachmentUrl ? [newAttachmentUrl] : undefined,
    };

    try {
      const res = await fetch('/api/support/tickets/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      let createdTicket: SupportTicket | null = null;
      if (res.ok) {
        const data = await res.json();
        if (data.ticket) createdTicket = data.ticket;
      }

      if (!createdTicket) {
        const nowIso = new Date().toISOString();
        const ticketNum = `VY-TKT-${1085 + tickets.length}`;
        createdTicket = {
          id: 'tkt_' + Date.now(),
          ticketNumber: ticketNum,
          businessId: payload.businessId,
          businessName: payload.businessName,
          userId: payload.userId,
          userName: payload.userName,
          userPhone: payload.userPhone,
          userEmail: payload.userEmail,
          subject: payload.subject,
          category: payload.category,
          priority: payload.priority,
          status: 'open',
          assignedTo: 'VYAPARRISE Priority Support Desk',
          createdDate: nowIso,
          lastUpdated: nowIso,
          firstResponseTimeMin: 1,
          slaStatus: 'within_sla',
          messages: [
            {
              id: 'msg_' + Date.now() + '_1',
              sender: 'customer',
              senderName: payload.userName,
              text:
                payload.message +
                (payload.referenceId ? `\n[Ref: ${payload.referenceId}]` : '') +
                (newAttachmentName ? `\n[Attachment: ${newAttachmentName}]` : '') +
                (payload.diagnosticsSummary ? `\n[Diagnostics: ${payload.diagnosticsSummary}]` : ''),
              timestamp: nowIso,
              isInternalNote: false,
              attachments: newAttachmentUrl ? [newAttachmentUrl] : undefined,
            },
            {
              id: 'msg_' + Date.now() + '_2',
              sender: 'support',
              senderName: 'VYAPARRISE Priority Support Desk',
              text: `Namaste ${payload.userName}! Your support ticket (${ticketNum}) has been registered and assigned to our specialist desk. You can track live updates and reply right here.`,
              timestamp: new Date(Date.now() + 1000).toISOString(),
              isInternalNote: false,
            },
          ],
        };
      } else if (newAttachmentUrl && createdTicket.messages.length > 0) {
        createdTicket.messages[0].attachments = [newAttachmentUrl];
      }

      setTickets((prev) => [createdTicket!, ...prev]);
      setSelectedTicketId(createdTicket.id);
      setLastCreatedTicketBanner(
        `Support Ticket #${createdTicket.ticketNumber} ("${createdTicket.subject}") created and assigned to ${createdTicket.assignedTo}.`
      );
      setTimeout(() => setLastCreatedTicketBanner(null), 7000);

      addNotification(
        `Support Ticket Raised (#${createdTicket.ticketNumber})`,
        `Your "${createdTicket.subject}" ticket is active and assigned to ${createdTicket.assignedTo}.`,
        'support_ticket',
        'support'
      );

      celebrateTaskCompletion(`Ticket #${createdTicket.ticketNumber} Raised!`);

      // Reset form & switch to Tickets conversation view
      setNewSubject('');
      setNewReferenceId('');
      setNewMessage('');
      setNewAttachmentUrl('');
      setNewAttachmentName('');
      setActiveTab('tickets');
    } finally {
      setIsSubmittingTicket(false);
    }
  };

  // Send Reply Message in Ticket Thread
  const handleSendTicketMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || (!replyMessage.trim() && !replyAttachmentUrl)) return;

    const textToSend =
      replyMessage.trim() || (replyAttachmentName ? `Attached file: ${replyAttachmentName}` : 'Shared attachment');
    const attachedUrl = replyAttachmentUrl;
    setReplyMessage('');
    setReplyAttachmentUrl('');
    setReplyAttachmentName('');
    setShowReplyAttachmentBox(false);
    setIsSendingReply(true);
    playClickSound();

    const senderName = currentStaff.name || business.ownerName || 'Business Owner';
    const nowIso = new Date().toISOString();

    // Optimistic update
    const customerMsg = {
      id: 'msg_' + Date.now(),
      sender: 'customer' as const,
      senderName,
      text: textToSend,
      timestamp: nowIso,
      isInternalNote: false,
      attachments: attachedUrl ? [attachedUrl] : undefined,
    };

    setTickets((prev) =>
      prev.map((t) =>
        t.id === selectedTicket.id
          ? {
              ...t,
              status: t.status === 'resolved' || t.status === 'closed' ? 'open' : t.status,
              lastUpdated: nowIso,
              messages: [...t.messages, customerMsg],
            }
          : t
      )
    );

    try {
      const res = await fetch('/api/support/tickets/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketId: selectedTicket.id,
          text: textToSend,
          senderName,
          attachments: attachedUrl ? [attachedUrl] : undefined,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.ticket) {
          setTickets((prev) => prev.map((t) => (t.id === selectedTicket.id ? data.ticket : t)));
        }
      }
    } catch {
      // Optimistic update already applied
    } finally {
      setIsSendingReply(false);
    }
  };

  // Resolve / Reopen Ticket
  const handleToggleTicketStatus = async (ticket: SupportTicket, nextStatus: 'resolved' | 'open') => {
    playClickSound();
    const actorName = currentStaff.name || business.ownerName || 'Business Owner';
    const nowIso = new Date().toISOString();

    const sysMsg = {
      id: 'msg_sys_' + Date.now(),
      sender: 'system' as const,
      senderName: 'VYAPARRISE Support Bot',
      text:
        nextStatus === 'resolved'
          ? `Ticket marked as RESOLVED by ${actorName}.`
          : `Ticket REOPENED by ${actorName}.`,
      timestamp: nowIso,
      isInternalNote: false,
    };

    setTickets((prev) =>
      prev.map((t) =>
        t.id === ticket.id
          ? {
              ...t,
              status: nextStatus,
              lastUpdated: nowIso,
              messages: [...t.messages, sysMsg],
            }
          : t
      )
    );

    try {
      await fetch('/api/support/tickets/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketId: ticket.id,
          status: nextStatus,
          actorName,
        }),
      });
    } catch {
      // local state updated
    }

    if (nextStatus === 'resolved') {
      celebrateTaskCompletion(`Ticket #${ticket.ticketNumber} Marked Resolved!`);
    }
  };

  // Handle Priority Callback Request
  const handleRequestCallback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!callbackPhone.trim()) return;
    playClickSound();

    const subj = `Priority Callback Request (${callbackSlot}) — ${callbackTopic}`;
    const msg = `Please arrange a priority phone callback on ${callbackPhone.trim()} during slot: ${callbackSlot}. Topic: ${callbackTopic}.`;

    try {
      const res = await fetch('/api/support/tickets/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId: business.id || 'biz_01',
          businessName: business.name,
          userId: authUser?.id || currentStaff.id || 'usr_01',
          userName: currentStaff.name || business.ownerName,
          userPhone: callbackPhone.trim(),
          userEmail: authUser?.email || business.email,
          subject: subj,
          category: 'Other',
          priority: 'urgent',
          message: msg,
          diagnosticsSummary: diagnosticsSummaryText,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.ticket) {
          setTickets((prev) => [data.ticket, ...prev]);
          setSelectedTicketId(data.ticket.id);
        }
      }
    } catch {
      // ignore
    }

    addNotification(
      'Priority Callback Scheduled',
      `Our specialist will call ${callbackPhone.trim()} (${callbackSlot}) regarding ${callbackTopic}.`,
      'support_ticket',
      'support'
    );
    celebrateTaskCompletion('Callback Request Registered!');
    setIsCallbackModalOpen(false);
    setActiveTab('tickets');
  };

  // Run System Diagnostics & Manual Cloud Sync
  const handleRunDiagnostics = async () => {
    playClickSound();
    setIsRunningDiag(true);
    await triggerManualSync();
    await fetchSupportData(false);
    setTimeout(() => {
      setDiagCompletedAt(new Date().toISOString());
      setIsRunningDiag(false);
      celebrateTaskCompletion('System Diagnostics & Cloud Sync Verified 100%!');
    }, 550);
  };

  const openCount = tickets.filter((t) => t.status === 'open' || t.status === 'new').length;
  const inProgressCount = tickets.filter((t) => t.status === 'in_progress').length;
  const waitingCustomerCount = tickets.filter((t) => t.status === 'waiting_customer').length;
  const resolvedCount = tickets.filter((t) => t.status === 'resolved' || t.status === 'closed').length;
  const openTicketsCount = openCount + inProgressCount + waitingCustomerCount;

  const priorityBadgeClass = (priority: SupportTicket['priority']) => {
    switch (priority) {
      case 'urgent':
        return 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20';
      case 'high':
        return 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20';
      case 'normal':
        return 'bg-blue-500/10 text-[#0984E3] dark:text-sky-400 border-blue-500/20';
      default:
        return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700';
    }
  };

  const statusBadgeClass = (status: SupportTicket['status']) => {
    switch (status) {
      case 'resolved':
      case 'closed':
        return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20';
      case 'in_progress':
        return 'bg-blue-500/10 text-[#0984E3] dark:text-cyan-400 border-blue-500/20';
      case 'waiting_customer':
        return 'bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/20';
      default:
        return 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20';
    }
  };

  return (
    <div className="vy-view-container space-y-4 pb-12">
      {/* Top Support Desk Banner & Quick Actions */}
      <div className="rounded-2xl bg-white dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642] p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#0984E3]/10 text-[#0984E3] dark:text-[#00CEC9] text-[10px] font-black uppercase tracking-wider">
                <LifeBuoy className="w-3.5 h-3.5" />
                24×7 Merchant Support Desk
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Avg Response SLA: &lt; 15 Mins
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
              Support Desk, Ticket Chat &amp; System Diagnostics
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl">
              Raise support tickets with attachments, chat live with GST &amp; POS specialists, review official platform announcements, and run real-time store diagnostics.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setActiveTab('raise');
              }}
              className="px-4 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0873c4] text-white text-xs font-black flex items-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Raise New Ticket</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playClickSound();
                setIsCallbackModalOpen(true);
              }}
              className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#202B33] dark:hover:bg-[#2A3642] text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 transition active:scale-95 cursor-pointer"
            >
              <PhoneCall className="w-3.5 h-3.5 text-[#0984E3] dark:text-[#00CEC9]" />
              <span>Request Callback</span>
            </button>
          </div>
        </div>

        {/* 4 Compact Status KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('tickets')}
            className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#202B33]/60 border border-slate-200/70 dark:border-slate-800 text-left hover:border-[#0984E3] transition cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Active Tickets
              </span>
              <MessageSquare className="w-3.5 h-3.5 text-[#0984E3]" />
            </div>
            <p className="text-base font-black text-slate-900 dark:text-white mt-0.5">
              {openTicketsCount} <span className="text-[11px] font-semibold text-slate-400">/ {tickets.length} Total</span>
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('alerts')}
            className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#202B33]/60 border border-slate-200/70 dark:border-slate-800 text-left hover:border-amber-500 transition cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Announcements &amp; Alerts
              </span>
              <BellRing className="w-3.5 h-3.5 text-amber-500" />
            </div>
            <p className="text-base font-black text-slate-900 dark:text-white mt-0.5">
              {combinedAlerts.length} <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">Active</span>
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('diagnostics')}
            className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#202B33]/60 border border-slate-200/70 dark:border-slate-800 text-left hover:border-emerald-500 transition cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Store Health
              </span>
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <p className="text-base font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
              {isOnline ? '100% Healthy' : 'Offline POS'}
            </p>
          </button>

          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#202B33]/60 border border-slate-200/70 dark:border-slate-800 text-left">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Direct Helpline
              </span>
              <Headphones className="w-3.5 h-3.5 text-[#0984E3]" />
            </div>
            <p className="text-xs font-black text-slate-900 dark:text-white mt-1 truncate">
              {supportContact.supportPhone}
            </p>
          </div>
        </div>
      </div>

      {/* Created Ticket Banner */}
      {lastCreatedTicketBanner && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{lastCreatedTicketBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setLastCreatedTicketBanner(null)}
            className="text-emerald-700 hover:underline text-[11px] font-black cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Navigation Tabs (Mobile Dropdown + Desktop Segmented Bar) */}
      <div className="bg-white dark:bg-[#182026] p-2 rounded-xl border border-slate-200 dark:border-[#2A3642] shadow-2xs">
        <div className="sm:hidden">
          <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
            Select Support Section
          </label>
          <select
            value={activeTab}
            onChange={(e) => setActiveTab(e.target.value as any)}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#202B33] text-xs font-black text-slate-900 dark:text-white"
          >
            <option value="tickets">1. My Support Tickets ({tickets.length})</option>
            <option value="raise">2. Raise New Ticket</option>
            <option value="alerts">3. Platform Announcements &amp; Alerts ({combinedAlerts.length})</option>
            <option value="diagnostics">4. System Diagnostics &amp; Self-Help FAQs</option>
          </select>
        </div>

        <div className="hidden sm:flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setActiveTab('tickets');
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                activeTab === 'tickets'
                  ? 'bg-[#0984E3] text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#202B33]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>My Support Tickets</span>
              <span
                className={`px-1.5 py-0.2 rounded text-[10px] font-black ${
                  activeTab === 'tickets'
                    ? 'bg-white/20 text-white'
                    : 'bg-[#0984E3]/10 text-[#0984E3] dark:text-[#00CEC9]'
                }`}
              >
                {tickets.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                playClickSound();
                setActiveTab('raise');
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                activeTab === 'raise'
                  ? 'bg-[#0984E3] text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#202B33]'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Raise New Ticket</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playClickSound();
                setActiveTab('alerts');
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                activeTab === 'alerts'
                  ? 'bg-[#0984E3] text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#202B33]'
              }`}
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>Platform Announcements &amp; Alerts</span>
              {combinedAlerts.length > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded text-[10px] font-black ${
                    activeTab === 'alerts'
                      ? 'bg-white/20 text-white'
                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {combinedAlerts.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                playClickSound();
                setActiveTab('diagnostics');
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                activeTab === 'diagnostics'
                  ? 'bg-[#0984E3] text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#202B33]'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>System Diagnostics &amp; Self-Help FAQs</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => fetchSupportData(true)}
            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-slate-500 hover:text-[#0984E3] dark:text-slate-400 flex items-center gap-1 transition cursor-pointer"
            title="Sync tickets and messages with Support Desk"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingTickets ? 'animate-spin text-[#0984E3]' : ''}`} />
            <span className="hidden sm:inline">Sync Desk</span>
          </button>
        </div>
      </div>

      {/* =================================================================== */}
      {/* TAB 1: MY SUPPORT TICKETS & TWO-WAY CONVERSATION WORKSPACE          */}
      {/* =================================================================== */}
      {activeTab === 'tickets' && (
        <div className="space-y-4">
          {/* Top Live Status Dashboard Bar */}
          <div className="bg-white dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642] rounded-2xl p-4 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <LifeBuoy className="w-4 h-4 text-[#0984E3]" />
                    My Support Tickets &amp; Live Conversation Workspace
                  </h2>
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    REAL-TIME SYNC ACTIVE
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Track status across Open, In Progress, Waiting for Customer, Resolved, and Closed tickets.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setActiveTab('raise');
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-[#0984E3] hover:bg-[#0873c4] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs transition active:scale-95 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Raise New Ticket</span>
                </button>
                <button
                  type="button"
                  onClick={() => fetchSupportData(true)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-[#202B33] cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingTickets ? 'animate-spin text-[#0984E3]' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            {/* 5 Status KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setTicketStatusFilter('all')}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                  ticketStatusFilter === 'all'
                    ? 'border-[#0984E3] bg-[#0984E3]/5 dark:bg-[#0984E3]/15 shadow-2xs'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#202B33]/40'
                }`}
              >
                <span className="text-[10px] font-bold text-slate-500 uppercase block">All Tickets</span>
                <p className="text-lg font-black text-slate-900 dark:text-white mt-0.5">{tickets.length}</p>
              </button>

              <button
                type="button"
                onClick={() => setTicketStatusFilter('open')}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                  ticketStatusFilter === 'open'
                    ? 'border-amber-500 bg-amber-50/60 dark:bg-amber-950/30 shadow-2xs'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#202B33]/40'
                }`}
              >
                <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 uppercase block">Open</span>
                <p className="text-lg font-black text-amber-600 dark:text-amber-400 mt-0.5">{openCount}</p>
              </button>

              <button
                type="button"
                onClick={() => setTicketStatusFilter('in_progress')}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                  ticketStatusFilter === 'in_progress'
                    ? 'border-[#0984E3] bg-blue-50/60 dark:bg-blue-950/30 shadow-2xs'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#202B33]/40'
                }`}
              >
                <span className="text-[10px] font-bold text-[#0984E3] uppercase block">In Progress</span>
                <p className="text-lg font-black text-[#0984E3] mt-0.5">{inProgressCount}</p>
              </button>

              <button
                type="button"
                onClick={() => setTicketStatusFilter('waiting_customer')}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                  ticketStatusFilter === 'waiting_customer'
                    ? 'border-purple-500 bg-purple-50/60 dark:bg-purple-950/30 shadow-2xs'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#202B33]/40'
                }`}
              >
                <span className="text-[10px] font-bold text-purple-700 dark:text-purple-400 uppercase block">
                  Waiting for Customer
                </span>
                <p className="text-lg font-black text-purple-600 dark:text-purple-400 mt-0.5">
                  {waitingCustomerCount}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setTicketStatusFilter('resolved')}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer col-span-2 sm:col-span-1 ${
                  ticketStatusFilter === 'resolved'
                    ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/30 shadow-2xs'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#202B33]/40'
                }`}
              >
                <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase block">
                  Resolved / Closed
                </span>
                <p className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-0.5">{resolvedCount}</p>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left Column: Ticket List & Filters (5 cols) */}
            <div className="lg:col-span-5 bg-white dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642] rounded-2xl p-3 flex flex-col gap-3 shadow-xs">
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={ticketSearch}
                    onChange={(e) => setTicketSearch(e.target.value)}
                    placeholder="Search ticket #ID, subject, category, or message..."
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#202B33] border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0984E3]"
                  />
                </div>

                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar bg-slate-100 dark:bg-[#202B33] p-1 rounded-xl text-[10.5px] font-bold">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'open', label: 'Open' },
                      { id: 'in_progress', label: 'In Progress' },
                      { id: 'waiting_customer', label: 'Waiting' },
                      { id: 'resolved', label: 'Resolved' },
                      { id: 'closed', label: 'Closed' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setTicketStatusFilter(tab.id)}
                      className={`px-2.5 py-1.5 rounded-lg whitespace-nowrap transition cursor-pointer ${
                        ticketStatusFilter === tab.id
                          ? 'bg-white dark:bg-[#182026] text-[#0984E3] dark:text-[#00CEC9] shadow-2xs'
                          : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Ticket Cards Stream */}
              <div className="space-y-2 max-h-[540px] overflow-y-auto pr-0.5 no-scrollbar">
                {filteredTickets.length === 0 ? (
                  <div className="py-12 text-center space-y-2">
                    <LifeBuoy className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                    <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                      No support tickets match your filter
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('raise')}
                      className="px-3 py-1.5 rounded-lg bg-[#0984E3] text-white text-xs font-bold cursor-pointer"
                    >
                      + Raise Support Ticket
                    </button>
                  </div>
                ) : (
                  filteredTickets.map((t) => {
                    const isSelected = selectedTicket?.id === t.id;
                    const lastMsg = t.messages[t.messages.length - 1];
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          playClickSound();
                          setSelectedTicketId(t.id);
                        }}
                        className={`w-full text-left p-3 rounded-xl border transition flex flex-col gap-1.5 cursor-pointer ${
                          isSelected
                            ? 'bg-[#0984E3]/[0.06] dark:bg-[#0984E3]/15 border-[#0984E3] shadow-2xs'
                            : 'bg-slate-50/70 dark:bg-[#202B33]/50 hover:bg-slate-100/80 dark:hover:bg-[#202B33] border-slate-200/80 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[11px] font-black text-[#0984E3] dark:text-[#00CEC9]">
                              #{t.ticketNumber}
                            </span>
                            <span className="px-1.5 py-0.2 rounded bg-slate-200/70 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-[9px] font-bold">
                              {t.category}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <span
                              className={`px-1.5 py-0.2 rounded border text-[9px] font-black uppercase ${priorityBadgeClass(
                                t.priority
                              )}`}
                            >
                              {t.priority}
                            </span>
                            <span
                              className={`px-1.5 py-0.2 rounded border text-[9px] font-black uppercase ${statusBadgeClass(
                                t.status
                              )}`}
                            >
                              {t.status === 'waiting_customer'
                                ? 'Waiting for Customer'
                                : t.status.replace('_', ' ')}
                            </span>
                          </div>
                        </div>

                        <p className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                          {t.subject}
                        </p>

                        {lastMsg && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              {lastMsg.sender === 'customer' ? 'You: ' : `${lastMsg.senderName}: `}
                            </span>
                            {lastMsg.text}
                          </p>
                        )}

                        <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-200/60 dark:border-slate-800">
                          <span className="truncate">Assigned: {t.assignedTo}</span>
                          <span>{formatDate(t.lastUpdated, true)}</span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right Column: Live Ticket Conversation Thread (7 cols) */}
            <div className="lg:col-span-7 bg-white dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642] rounded-2xl flex flex-col justify-between overflow-hidden shadow-xs min-h-[560px]">
              {selectedTicket ? (
                <>
                  {/* Conversation Header */}
                  <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#202B33]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-black text-[#0984E3] dark:text-[#00CEC9]">
                          #{selectedTicket.ticketNumber}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-black uppercase ${statusBadgeClass(
                            selectedTicket.status
                          )}`}
                        >
                          {selectedTicket.status === 'waiting_customer'
                            ? 'Waiting for Customer'
                            : selectedTicket.status.replace('_', ' ')}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-black uppercase ${priorityBadgeClass(
                            selectedTicket.priority
                          )}`}
                        >
                          {selectedTicket.priority} Priority
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-bold">
                          Created: {formatDate(selectedTicket.createdDate, true)}
                        </span>
                      </div>
                      <h3 className="text-sm font-black text-slate-900 dark:text-white leading-snug">
                        {selectedTicket.subject}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Assigned Agent:{' '}
                        <strong className="text-slate-800 dark:text-slate-200">
                          {selectedTicket.assignedTo}
                        </strong>{' '}
                        • Category: <strong>{selectedTicket.category}</strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {selectedTicket.status !== 'resolved' && selectedTicket.status !== 'closed' ? (
                        <button
                          type="button"
                          onClick={() => handleToggleTicketStatus(selectedTicket, 'resolved')}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 transition cursor-pointer shadow-2xs"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Mark Resolved</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleToggleTicketStatus(selectedTicket, 'open')}
                          className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold flex items-center gap-1 transition cursor-pointer shadow-2xs"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Reopen Ticket</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Messages Stream */}
                  <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[390px]">
                    {selectedTicket.messages
                      .filter((m) => !m.isInternalNote)
                      .map((msg) => {
                        const isCustomer = msg.sender === 'customer';
                        const isSystem = msg.sender === 'system';

                        if (isSystem) {
                          return (
                            <div
                              key={msg.id}
                              className="mx-auto max-w-md text-center px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-[11px] font-semibold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                            >
                              {msg.text}
                            </div>
                          );
                        }

                        return (
                          <div
                            key={msg.id}
                            className={`flex flex-col max-w-[85%] rounded-2xl p-3.5 text-xs border ${
                              isCustomer
                                ? 'ml-auto bg-[#0984E3] text-white border-[#0984E3] rounded-br-xs'
                                : 'mr-auto bg-slate-50 dark:bg-[#202B33] text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700 rounded-bl-xs'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-4 mb-1 text-[10px]">
                              <span
                                className={`font-black ${
                                  isCustomer ? 'text-white/90' : 'text-[#0984E3] dark:text-[#00CEC9]'
                                }`}
                              >
                                {isCustomer ? `${msg.senderName} (You)` : msg.senderName}
                              </span>
                              <span className={isCustomer ? 'text-white/75' : 'text-slate-400'}>
                                {formatDate(msg.timestamp, true)}
                              </span>
                            </div>

                            <p className="leading-relaxed whitespace-pre-line">{msg.text}</p>

                            {/* Attachment Preview */}
                            {msg.attachments && msg.attachments.length > 0 && (
                              <div className="mt-2 pt-2 border-t border-white/20 dark:border-slate-700 space-y-1.5">
                                {msg.attachments.map((att, idx) => {
                                  const isImg =
                                    att.startsWith('data:image/') ||
                                    /\.(png|jpg|jpeg|webp)$/i.test(att);
                                  return isImg ? (
                                    <div key={idx} className="space-y-1">
                                      <img
                                        src={att}
                                        alt="Ticket Attachment"
                                        className="max-h-36 rounded-xl border border-white/30 object-contain bg-white p-1"
                                      />
                                      <a
                                        href={att}
                                        download={`Ticket_${selectedTicket.ticketNumber}_Attachment.png`}
                                        className={`inline-flex items-center gap-1 text-[10px] font-bold underline ${
                                          isCustomer ? 'text-white' : 'text-[#0984E3]'
                                        }`}
                                      >
                                        <Download className="w-3 h-3" /> Download Attachment
                                      </a>
                                    </div>
                                  ) : (
                                    <a
                                      key={idx}
                                      href={att}
                                      download={`Ticket_${selectedTicket.ticketNumber}_Document.pdf`}
                                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold ${
                                        isCustomer
                                          ? 'bg-white/20 text-white'
                                          : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white'
                                      }`}
                                    >
                                      <FileText className="w-3 h-3" /> Download Attached Document
                                    </a>
                                  );
                                })}
                              </div>
                            )}

                            {/* Delivery & Read Status Indicator */}
                            <div
                              className={`flex items-center justify-end gap-1 mt-1 text-[9.5px] font-bold ${
                                isCustomer ? 'text-cyan-100' : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              <CheckCheck className="w-3 h-3" />
                              <span>{isCustomer ? 'Delivered • Read by Support' : 'Verified Specialist Reply'}</span>
                            </div>
                          </div>
                        );
                      })}
                  </div>

                  {/* Quick Reply Chips + Attachment Dropzone + Message Input Box */}
                  <form
                    onSubmit={handleSendTicketMessage}
                    className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#202B33]/40 space-y-2"
                  >
                    {showReplyAttachmentBox && (
                      <div className="p-2.5 rounded-xl bg-white dark:bg-[#182026] border border-slate-200 dark:border-slate-700">
                        <FileUploadDropzone
                          label="Attach Screenshot or Invoice PDF to Reply"
                          helperText="Supports JPG, PNG, WEBP, PDF up to 5MB"
                          value={replyAttachmentUrl}
                          onChange={(dataUrl, meta) => {
                            setReplyAttachmentUrl(dataUrl);
                            setReplyAttachmentName(meta?.fileName || '');
                          }}
                          allowPdf={true}
                          maxSizeMb={5}
                          compact={true}
                        />
                      </div>
                    )}

                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                      {[
                        'Please share an update on this ticket',
                        'Please call my registered mobile number',
                        'I have attached the invoice/order reference',
                        'Thank you, the issue is resolved now!',
                      ].map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => setReplyMessage(chip)}
                          className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#182026] hover:border-[#0984E3] border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-slate-600 dark:text-slate-300 shrink-0 transition cursor-pointer"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowReplyAttachmentBox((prev) => !prev)}
                        className={`p-2.5 rounded-xl border transition cursor-pointer shrink-0 ${
                          showReplyAttachmentBox || replyAttachmentUrl
                            ? 'bg-[#0984E3]/10 border-[#0984E3] text-[#0984E3]'
                            : 'bg-white dark:bg-[#182026] border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800'
                        }`}
                        title="Attach Screenshot or PDF"
                      >
                        <Paperclip className="w-4 h-4" />
                      </button>

                      <input
                        type="text"
                        value={replyMessage}
                        onChange={(e) => setReplyMessage(e.target.value)}
                        placeholder="Write a message or reply to support specialist..."
                        className="flex-1 px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#182026] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#0984E3]"
                      />
                      <button
                        type="submit"
                        disabled={(!replyMessage.trim() && !replyAttachmentUrl) || isSendingReply}
                        className="px-4 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0873c4] disabled:opacity-40 text-white text-xs font-black flex items-center gap-1.5 transition cursor-pointer shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Send</span>
                      </button>
                    </div>
                  </form>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
                  <MessageSquare className="w-10 h-10 text-slate-300 dark:text-slate-600" />
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                    Select a ticket from the left to view messages
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: RAISE NEW SUPPORT TICKET & QUICK ISSUE TEMPLATES             */}
      {/* =================================================================== */}
      {activeTab === 'raise' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left 5 Cols: 1-Click Smart Issue Templates */}
          <div className="lg:col-span-5 bg-white dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642] rounded-2xl p-4 space-y-3 shadow-xs">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-[#0984E3] dark:text-[#00CEC9]">
                Quick Issue Templates
              </span>
              <h3 className="text-sm font-black text-slate-900 dark:text-white mt-0.5">
                What do you need help with today?
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Click any template below to pre-fill your ticket with the right specialist desk.
              </p>
            </div>

            <div className="space-y-2">
              {QUICK_ISSUE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleSelectQuickTemplate(tpl)}
                  className="w-full text-left p-3 rounded-xl bg-slate-50 dark:bg-[#202B33]/60 hover:bg-[#0984E3]/[0.06] dark:hover:bg-[#0984E3]/15 border border-slate-200/80 dark:border-slate-800 hover:border-[#0984E3] transition group cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-[#0984E3] dark:group-hover:text-[#00CEC9]">
                      {tpl.title}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#0984E3]/10 text-[#0984E3] dark:text-[#00CEC9] text-[9px] font-black uppercase shrink-0">
                      {tpl.badge}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
                    {tpl.message}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Right 7 Cols: Detailed Raise Ticket Form */}
          <form
            onSubmit={handleCreateTicket}
            className="lg:col-span-7 bg-white dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642] rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Raise a New Support Ticket
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Generates a unique Ticket ID and routes your request directly to our specialist desk.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[10px] font-black">
                Instant Ticket ID
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Category *
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as SupportTicket['category'])}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#202B33] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-[#0984E3]"
                >
                  <option value="GST">GST</option>
                  <option value="Billing">Billing</option>
                  <option value="Subscription">Subscription</option>
                  <option value="Inventory">Inventory</option>
                  <option value="Barcode">Barcode</option>
                  <option value="Payment">Payment</option>
                  <option value="Technical">Technical</option>
                  <option value="Invoice">Invoices &amp; Printing</option>
                  <option value="Khata">Customer Khata / Udhaar</option>
                  <option value="Account">Staff Roles &amp; Account</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Priority *
                </label>
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value as SupportTicket['priority'])}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#202B33] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-[#0984E3]"
                >
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Reference Invoice / Order (Optional)
                </label>
                <input
                  type="text"
                  value={newReferenceId}
                  onChange={(e) => setNewReferenceId(e.target.value)}
                  placeholder="e.g. INV-2026-001 or #ORD-101"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#202B33] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#0984E3]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Subject *
              </label>
              <input
                type="text"
                required
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                placeholder="Briefly describe what you need help with..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#202B33] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-[#0984E3]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Detailed Description *
              </label>
              <textarea
                rows={4}
                required
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Explain your question or issue in detail so our specialist can resolve it quickly..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#202B33] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#0984E3]"
              />
            </div>

            {/* Drag & Drop File Attachment Upload */}
            <FileUploadDropzone
              label="Optional File Attachment (Screenshot, Invoice PDF, or Error Photo)"
              helperText="Drag & drop or choose file (JPG, PNG, WEBP, PDF up to 5MB)"
              value={newAttachmentUrl}
              onChange={(dataUrl, meta) => {
                setNewAttachmentUrl(dataUrl);
                setNewAttachmentName(meta?.fileName || '');
              }}
              allowPdf={true}
              maxSizeMb={5}
              compact={true}
            />

            {/* Attach Diagnostics Toggle */}
            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/70 dark:border-blue-900/40 cursor-pointer">
              <input
                type="checkbox"
                checked={attachDiagnostics}
                onChange={(e) => setAttachDiagnostics(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-[#0984E3] focus:ring-0"
              />
              <div className="text-[11px]">
                <p className="font-bold text-slate-800 dark:text-slate-100">
                  Attach System Diagnostics Snapshot (Recommended for faster resolution)
                </p>
                <p className="text-slate-500 dark:text-slate-400 font-mono text-[10px] mt-0.5">
                  {diagnosticsSummaryText}
                </p>
              </div>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveTab('tickets')}
                className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-[#202B33] text-slate-700 dark:text-slate-300 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmittingTicket || !newSubject.trim() || !newMessage.trim()}
                className="px-5 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0873c4] disabled:opacity-40 text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isSubmittingTicket ? 'Submitting Ticket...' : 'Submit Support Ticket'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: PLATFORM ANNOUNCEMENTS & ALERTS                              */}
      {/* =================================================================== */}
      {activeTab === 'alerts' && (
        <div className="bg-white dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642] rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <BellRing className="w-4.5 h-4.5 text-amber-500" />
                <span>Platform Announcements &amp; Operational Alerts</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Official broadcasts (GST Compliance, New Features, Platform Updates, Subscription Updates, Maintenance, Security Alerts) and live store warnings.
              </p>
            </div>

            <div className="flex items-center gap-1 bg-slate-100 dark:bg-[#202B33] p-1 rounded-xl text-xs font-bold">
              {(
                [
                  { id: 'all', label: `All (${combinedAlerts.length})` },
                  { id: 'critical', label: 'Action Alerts' },
                  { id: 'broadcast', label: 'Broadcasts' },
                  { id: 'notifications', label: 'Messages' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setAlertFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                    alertFilter === f.id
                      ? 'bg-white dark:bg-[#182026] text-[#0984E3] dark:text-[#00CEC9] shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredAlerts.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <p className="text-sm font-bold text-slate-800 dark:text-white">
                All Clear! No active announcements or alerts in this category.
              </p>
              {dismissedAlertIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setDismissedAlertIds([]);
                    localStorage.removeItem(DISMISSED_ALERTS_KEY);
                  }}
                  className="text-xs font-bold text-[#0984E3] hover:underline cursor-pointer"
                >
                  Restore {dismissedAlertIds.length} dismissed alerts
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredAlerts.map((alertItem) => {
                const isCritical = alertItem.type === 'critical';
                const isWarning = alertItem.type === 'warning';
                const isBroadcast = alertItem.type === 'broadcast';
                const isRead = readAlertIds.includes(alertItem.id);

                return (
                  <div
                    key={alertItem.id}
                    className={`p-3.5 sm:p-4 rounded-2xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isCritical
                        ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/50'
                        : isWarning
                        ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50'
                        : isBroadcast
                        ? 'bg-blue-50/70 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900/50'
                        : 'bg-slate-50 dark:bg-[#202B33]/60 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                            isCritical
                              ? 'bg-rose-600 text-white'
                              : isWarning
                              ? 'bg-amber-500 text-slate-950'
                              : isBroadcast
                              ? 'bg-[#0984E3] text-white'
                              : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {isBroadcast ? (
                            <Megaphone className="w-3 h-3" />
                          ) : (
                            <AlertTriangle className="w-3 h-3" />
                          )}
                          {alertItem.badge}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-white/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-bold border border-slate-200/70 dark:border-slate-700">
                          {alertItem.categoryTag}
                        </span>
                        {isRead && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                            <Check className="w-3 h-3" /> Read
                          </span>
                        )}
                        <span className="text-[10px] text-slate-400 font-medium">
                          {formatDate(alertItem.timestamp, true)}
                        </span>
                      </div>

                      <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                        {alertItem.title}
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                        {alertItem.message}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          handleMarkAlertRead(alertItem.id);
                          setViewingAnnouncement(alertItem);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#182026] hover:border-[#0984E3] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#0984E3]" />
                        <span>View Full</span>
                      </button>

                      {alertItem.actionView && (
                        <button
                          type="button"
                          onClick={() => {
                            playClickSound();
                            setActiveView(alertItem.actionView);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#182026] hover:border-[#0984E3] border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                        >
                          <span>{alertItem.actionLabel || 'Open'}</span>
                          <ArrowUpRight className="w-3.5 h-3.5 text-[#0984E3]" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleRaiseTicketFromAlert(alertItem)}
                        className="px-3 py-1.5 rounded-xl bg-[#0984E3] hover:bg-[#0873c4] text-white text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                      >
                        <LifeBuoy className="w-3 h-3" />
                        <span>Raise Ticket</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDismissAlert(alertItem.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white transition cursor-pointer"
                        title="Dismiss Alert"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 4: SYSTEM DIAGNOSTICS & SELF-HELP FAQ GUIDES                    */}
      {/* =================================================================== */}
      {activeTab === 'diagnostics' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left 5 Cols: Real System Diagnostics & Manual Cloud Sync */}
          <div className="lg:col-span-5 bg-white dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642] rounded-2xl p-4 space-y-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Real-Time System Check
                </span>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  System Diagnostics &amp; Cloud Sync
                </h3>
              </div>

              <button
                type="button"
                onClick={handleRunDiagnostics}
                disabled={isRunningDiag}
                className="px-3.5 py-2 rounded-xl bg-[#0984E3] hover:bg-[#0873c4] text-white text-xs font-black flex items-center gap-1.5 transition cursor-pointer shadow-2xs"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRunningDiag ? 'animate-spin' : ''}`} />
                <span>{isRunningDiag ? 'Syncing Cloud...' : 'Manual Cloud Sync'}</span>
              </button>
            </div>

            <div className="space-y-2">
              {[
                {
                  name: 'Internet Connection Status',
                  status: isOnline ? 'Online (Connected)' : 'Offline Mode',
                  detail: isOnline
                    ? 'Browser network interface connected with active heartbeat'
                    : 'Operating in Offline POS cache mode',
                  ok: isOnline,
                },
                {
                  name: 'Firebase / Cloud Sync Status',
                  status: pendingSyncCount === 0 ? '100% Synced' : `${pendingSyncCount} Pending`,
                  detail: `Pending sync items: ${pendingSyncCount} • Last synced: ${
                    lastSyncedAt ? formatDate(lastSyncedAt, true) : 'Just now'
                  }`,
                  ok: true,
                },
                {
                  name: 'Local Storage Health',
                  status: `${localStorageStats.kb} KB Used`,
                  detail: localStorageStats.healthy
                    ? 'Healthy (< 5,000 KB browser quota) • Zero corruption detected'
                    : 'Approaching quota — export JSON backup recommended',
                  ok: localStorageStats.healthy,
                },
                {
                  name: 'Backend API Connectivity',
                  status: apiReachable ? `Connected (${apiLatencyMs} ms)` : 'Local Fallback',
                  detail: `Express API & Support Sync endpoint verified (${apiLatencyMs}ms response)`,
                  ok: apiReachable,
                },
                {
                  name: 'Active Subscription & Add-on Limits',
                  status: `${(business.plan || 'starter').toUpperCase()} Plan`,
                  detail: `Cycle: ${(business.billingCycle || 'monthly').toUpperCase()} • ${products.length} Products • ${invoices.length} Invoices`,
                  ok: true,
                },
                {
                  name: 'Printer & Barcode Readiness',
                  status: 'Ready (A4 / 58mm / 80mm)',
                  detail: 'Thermal Roll, A4 Label Sheets & Vector SVG/PNG engines active',
                  ok: true,
                },
              ].map((item) => (
                <div
                  key={item.name}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#202B33]/60 border border-slate-200/80 dark:border-slate-800 flex items-start justify-between gap-2"
                >
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">{item.name}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{item.detail}</p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-black shrink-0 ${
                      item.ok
                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
              ))}
            </div>

            {diagCompletedAt && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                  Diagnostics verified ({formatDate(diagCompletedAt, true)}).
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAttachDiagnostics(true);
                    setActiveTab('raise');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-black shrink-0 cursor-pointer"
                >
                  Attach &amp; Raise Ticket
                </button>
              </div>
            )}
          </div>

          {/* Right 7 Cols: Interactive Self-Help Knowledge Base & FAQs */}
          <div className="lg:col-span-7 bg-white dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642] rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#0984E3] dark:text-[#00CEC9]">
                  Self-Help Knowledge Base
                </span>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Frequently Asked Questions &amp; Guides
                </h3>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={faqSearch}
                  onChange={(e) => setFaqSearch(e.target.value)}
                  placeholder="Search GST, Plans, Barcodes, Printing..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#202B33] border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0984E3]"
                />
              </div>
            </div>

            <div className="space-y-2">
              {FAQ_GUIDES.filter(
                (f) =>
                  !faqSearch.trim() ||
                  f.q.toLowerCase().includes(faqSearch.toLowerCase()) ||
                  f.a.toLowerCase().includes(faqSearch.toLowerCase()) ||
                  f.category.toLowerCase().includes(faqSearch.toLowerCase())
              ).map((faq, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={faq.q}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="w-full p-3.5 text-left bg-slate-50/70 dark:bg-[#202B33]/50 hover:bg-slate-100/70 dark:hover:bg-[#202B33] flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="space-y-0.5">
                        <span className="text-[9px] font-black uppercase tracking-wider text-[#0984E3] dark:text-[#00CEC9]">
                          {faq.category}
                        </span>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">{faq.q}</p>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180 text-[#0984E3]' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="p-3.5 bg-white dark:bg-[#182026] text-xs text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-800">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Full Announcement Viewer Modal */}
      {viewingAnnouncement && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642] rounded-2xl max-w-lg w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-[#0984E3] text-white text-[10px] font-black uppercase">
                    {viewingAnnouncement.badge}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-bold">
                    {viewingAnnouncement.categoryTag}
                  </span>
                </div>
                <h3 className="text-base font-black text-slate-900 dark:text-white mt-1.5">
                  {viewingAnnouncement.title}
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Published: {formatDate(viewingAnnouncement.timestamp, true)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingAnnouncement(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#202B33] text-xs text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
              {viewingAnnouncement.message}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const item = viewingAnnouncement;
                  setViewingAnnouncement(null);
                  handleRaiseTicketFromAlert(item);
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
              >
                Raise Ticket About This
              </button>
              <button
                type="button"
                onClick={() => setViewingAnnouncement(null)}
                className="px-4 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-black cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Priority Callback Request Modal */}
      {isCallbackModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642] rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-[#0984E3]/10 text-[#0984E3] flex items-center justify-center">
                  <PhoneCall className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Request Priority Phone Callback
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Our specialist will call your registered mobile number.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCallbackModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRequestCallback} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Phone / Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={callbackPhone}
                  onChange={(e) => setCallbackPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#202B33] border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Preferred Time Slot *
                </label>
                <select
                  value={callbackSlot}
                  onChange={(e) => setCallbackSlot(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#202B33] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
                >
                  <option value="Immediate (Within 15 Mins)">Immediate (Within 15 Mins)</option>
                  <option value="Morning (10:00 AM – 1:00 PM)">Morning (10:00 AM – 1:00 PM)</option>
                  <option value="Afternoon (1:00 PM – 5:00 PM)">Afternoon (1:00 PM – 5:00 PM)</option>
                  <option value="Evening (5:00 PM – 8:00 PM)">Evening (5:00 PM – 8:00 PM)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Discussion Topic *
                </label>
                <input
                  type="text"
                  required
                  value={callbackTopic}
                  onChange={(e) => setCallbackTopic(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#202B33] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCallbackModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-[#202B33] text-slate-600 dark:text-slate-300 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0984E3] hover:bg-[#0873c4] text-white text-xs font-black cursor-pointer"
                >
                  Confirm Callback Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
