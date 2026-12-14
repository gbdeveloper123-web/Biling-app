import React, { useState, useMemo, useCallback } from 'react';
import {
  BarChart3,
  Printer,
  FileSpreadsheet,
  Lock,
  Archive,
  Loader2,
  Share2,
  Trophy,
  Wallet,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  Plus,
  Sparkles,
  Users,
  Gift,
  ArrowUpRight,
  CloudOff,
  RefreshCw,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { formatCurrency, formatDate } from '../utils/formatters';
import { downloadFilesAsZip, FileToZip } from '../utils/zipDownloader';
import {
  getMerchantReferralState,
  recordNewReferralRedemption,
} from '../utils/ordersAndOffersEngine';
import { celebrateTaskCompletion } from '../utils/motion';

interface ReferralTrackingItem {
  id: string;
  storeName: string;
  ownerName: string;
  phone: string;
  city: string;
  planName: 'Starter' | 'Professional' | 'Business';
  invitedDate: string;
  status: 'successful' | 'pending';
  newUserDiscountGiven: number;
  walletCreditEarned: number;
  renewalBoostPct: number;
}

interface LeaderboardEntry {
  rank: number;
  businessId: string;
  businessName: string;
  ownerName: string;
  city: string;
  referralCode: string;
  successfulReferrals: number;
  pendingReferrals: number;
  renewalDiscountPct: number;
  walletCreditBalance: number;
  isCurrentBusiness?: boolean;
}

export const ReportsView: React.FC = () => {
  const {
    business,
    invoices,
    salesReturns,
    expenses,
    products,
    currentStaff,
    isCurrentStaffOwner,
    hasPermission,
    language = 'en',
    isOnline,
    isSyncing,
    pendingSyncCount,
    lastSyncedAt,
    triggerManualSync,
  } = useShop();

  const tr = useCallback(
    (en: string, hi: string, hinglish?: string) => {
      if (language === 'hi') return hi;
      if (language === 'hinglish') return hinglish || en;
      return en;
    },
    [language]
  );

  // RBAC: Check if current staff can view profit margins
  const canViewProfit =
    isCurrentStaffOwner ||
    currentStaff?.isOwner ||
    currentStaff?.role === 'manager' ||
    currentStaff?.role === 'accountant' ||
    (Array.isArray(currentStaff?.roles) &&
      (currentStaff.roles.includes('manager') || currentStaff.roles.includes('accountant'))) ||
    currentStaff?.permissions?.viewProfit ||
    hasPermission('reports', 'view');

  const [reportType, setReportType] = useState<'pnl' | 'sales' | 'referrals'>(() =>
    canViewProfit ? 'pnl' : 'sales'
  );

  // Referral Program State
  const [referralState, setReferralState] = useState(() =>
    getMerchantReferralState(business.id, business.name)
  );
  const [copiedCode, setCopiedCode] = useState(false);
  const [referralStatusFilter, setReferralStatusFilter] = useState<'all' | 'successful' | 'pending'>('all');
  const [inviteStoreName, setInviteStoreName] = useState('');
  const [inviteOwnerPhone, setInviteOwnerPhone] = useState('');
  const [inviteCity, setInviteCity] = useState(business.city || 'Kanpur');
  const [invitePlan, setInvitePlan] = useState<'Starter' | 'Professional' | 'Business'>('Professional');

  const [trackedReferrals, setTrackedReferrals] = useState<ReferralTrackingItem[]>(() => {
    const baseFromState: ReferralTrackingItem[] = referralState.referredStores.map((st, idx) => ({
      id: st.id || `ref_init_${idx}`,
      storeName: st.storeName,
      ownerName: idx === 0 ? 'Vikram Sharma' : 'Verified Merchant',
      phone: idx === 0 ? '9876501234' : '9811223344',
      city: idx === 0 ? 'Lucknow' : 'Kanpur',
      planName: idx === 0 ? 'Business' : 'Professional',
      invitedDate: st.date,
      status: 'successful',
      newUserDiscountGiven: idx === 0 ? 118 : 78,
      walletCreditEarned: idx === 0 ? 250 : 200,
      renewalBoostPct: idx === 0 ? 10 : 5,
    }));

    return [
      ...baseFromState,
      {
        id: 'ref_succ_2',
        storeName: 'Verma Medical & Surgical Mart',
        ownerName: 'Ankit Verma',
        phone: '9839112233',
        city: 'Varanasi',
        planName: 'Professional',
        invitedDate: '2026-02-08',
        status: 'successful',
        newUserDiscountGiven: 84,
        walletCreditEarned: 200,
        renewalBoostPct: 5,
      },
      {
        id: 'ref_pend_1',
        storeName: 'Gupta Kirana & Supermart',
        ownerName: 'Rajesh Gupta',
        phone: '9415009988',
        city: 'Kanpur',
        planName: 'Business',
        invitedDate: '2026-02-14',
        status: 'pending',
        newUserDiscountGiven: 120,
        walletCreditEarned: 250,
        renewalBoostPct: 5,
      },
      {
        id: 'ref_pend_2',
        storeName: 'Agrawal Footwear & Apparel',
        ownerName: 'Saurabh Agrawal',
        phone: '9935224466',
        city: 'Agra',
        planName: 'Starter',
        invitedDate: '2026-02-16',
        status: 'pending',
        newUserDiscountGiven: 40,
        walletCreditEarned: 150,
        renewalBoostPct: 5,
      },
    ];
  });

  // Derived Referral Metrics & Wallet Credit Balance
  const referralMetrics = useMemo(() => {
    const successfulList = trackedReferrals.filter((r) => r.status === 'successful');
    const pendingList = trackedReferrals.filter((r) => r.status === 'pending');

    const walletCreditBalance = successfulList.reduce((sum, r) => sum + r.walletCreditEarned, 0);
    const pendingWalletCredit = pendingList.reduce((sum, r) => sum + r.walletCreditEarned, 0);
    const totalNewUserSavingsGiven = successfulList.reduce(
      (sum, r) => sum + r.newUserDiscountGiven,
      0
    );
    const unlockedRenewalDiscountPct = Math.min(
      30,
      10 + Math.max(0, successfulList.length - 1) * 5
    );
    const progressToMaxTierPct = Math.min(
      100,
      Math.round((unlockedRenewalDiscountPct / 30) * 100)
    );

    return {
      totalInvites: trackedReferrals.length,
      successfulCount: successfulList.length,
      pendingCount: pendingList.length,
      conversionRate:
        trackedReferrals.length > 0
          ? Math.round((successfulList.length / trackedReferrals.length) * 100)
          : 0,
      walletCreditBalance,
      pendingWalletCredit,
      totalNewUserSavingsGiven,
      unlockedRenewalDiscountPct,
      progressToMaxTierPct,
    };
  }, [trackedReferrals]);

  // Filtered Referral Rows
  const filteredReferrals = useMemo(() => {
    if (referralStatusFilter === 'all') return trackedReferrals;
    return trackedReferrals.filter((r) => r.status === referralStatusFilter);
  }, [trackedReferrals, referralStatusFilter]);

  // Top Referrers Leaderboard (incorporating live merchant stats)
  const leaderboard = useMemo<LeaderboardEntry[]>(() => {
    const entries: Omit<LeaderboardEntry, 'rank'>[] = [
      {
        businessId: 'biz_ldr_1',
        businessName: 'Khandelwal Departmental Store',
        ownerName: 'Manish Khandelwal',
        city: 'Jaipur',
        referralCode: 'VYREF-KHAN09',
        successfulReferrals: 9,
        pendingReferrals: 2,
        renewalDiscountPct: 30,
        walletCreditBalance: 2150,
      },
      {
        businessId: 'biz_ldr_2',
        businessName: 'Patel Mega Mart & POS',
        ownerName: 'Hardik Patel',
        city: 'Ahmedabad',
        referralCode: 'VYREF-PATE04',
        successfulReferrals: 6,
        pendingReferrals: 1,
        renewalDiscountPct: 30,
        walletCreditBalance: 1450,
      },
      {
        businessId: business.id || 'biz_current',
        businessName: business.name || 'Golden Bazaar Superstore',
        ownerName: business.ownerName || 'Primary Owner',
        city: business.city || 'Kanpur',
        referralCode: referralState.referralCode,
        successfulReferrals: referralMetrics.successfulCount,
        pendingReferrals: referralMetrics.pendingCount,
        renewalDiscountPct: referralMetrics.unlockedRenewalDiscountPct,
        walletCreditBalance: referralMetrics.walletCreditBalance,
        isCurrentBusiness: true,
      },
      {
        businessId: 'biz_ldr_4',
        businessName: 'Sharma Electronics & Appliances',
        ownerName: 'Vikram Sharma',
        city: 'Lucknow',
        referralCode: 'VYREF-SHAR02',
        successfulReferrals: 2,
        pendingReferrals: 2,
        renewalDiscountPct: 15,
        walletCreditBalance: 400,
      },
      {
        businessId: 'biz_ldr_5',
        businessName: 'Bansal Wholesale Traders',
        ownerName: 'Deepak Bansal',
        city: 'Indore',
        referralCode: 'VYREF-BANS07',
        successfulReferrals: 1,
        pendingReferrals: 1,
        renewalDiscountPct: 10,
        walletCreditBalance: 200,
      },
    ];

    return entries
      .sort((a, b) => b.walletCreditBalance - a.walletCreditBalance)
      .map((item, idx) => ({
        ...item,
        rank: idx + 1,
      }));
  }, [business, referralState.referralCode, referralMetrics]);

  const handleCopyReferralCode = () => {
    navigator.clipboard.writeText(referralState.referralCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
    celebrateTaskCompletion('Referral code copied!');
  };

  const handleCreateReferralInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteStoreName.trim() || !inviteOwnerPhone.trim()) return;

    const creditByPlan =
      invitePlan === 'Business' ? 250 : invitePlan === 'Professional' ? 200 : 150;
    const discountByPlan =
      invitePlan === 'Business' ? 120 : invitePlan === 'Professional' ? 80 : 40;

    const newInvite: ReferralTrackingItem = {
      id: `ref_inv_${Date.now()}`,
      storeName: inviteStoreName.trim(),
      ownerName: inviteStoreName.trim().split(' ')[0] + ' Owner',
      phone: inviteOwnerPhone.trim(),
      city: inviteCity.trim() || 'Kanpur',
      planName: invitePlan,
      invitedDate: new Date().toISOString().split('T')[0],
      status: 'pending',
      newUserDiscountGiven: discountByPlan,
      walletCreditEarned: creditByPlan,
      renewalBoostPct: 5,
    };

    setTrackedReferrals((prev) => [newInvite, ...prev]);
    setInviteStoreName('');
    setInviteOwnerPhone('');
    celebrateTaskCompletion('Referral invitation logged in Pending tracker!');
  };

  const handleMarkReferralSuccessful = (id: string) => {
    const target = trackedReferrals.find((r) => r.id === id);
    if (!target || target.status === 'successful') return;

    setTrackedReferrals((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: 'successful' } : r))
    );
    const updated = recordNewReferralRedemption(
      business.id,
      business.name,
      target.storeName
    );
    setReferralState(updated);
    celebrateTaskCompletion(
      `Referral verified! ₹${target.walletCreditEarned} added to Wallet Credit Balance.`
    );
  };

  // Profit & Loss calculation (separating Gross Sales, Customer Discounts, Sales Returns & Net Sales)
  const validInvoices = invoices.filter((i) => i.paymentStatus !== 'cancelled');

  let grossSales = 0;
  let costOfGoodsSold = 0;
  let totalDiscounts = 0;
  let taxCollected = 0;

  validInvoices.forEach((inv) => {
    grossSales += inv.subtotal;
    totalDiscounts += inv.discount;
    taxCollected += inv.cgstAmount + inv.sgstAmount + inv.igstAmount;

    inv.items.forEach((item) => {
      const prod = products.find((p) => p.id === item.productId);
      const unitCost = prod ? prod.purchasePrice : item.price * 0.6;
      costOfGoodsSold += unitCost * item.quantity;
    });
  });

  // Sales Returns (contra-revenue — NEVER counted as Operating Expense)
  let salesReturnsTaxable = 0;
  let salesReturnsGst = 0;
  let salesReturnsGross = 0;
  let returnedRestockedCogs = 0;

  salesReturns.forEach((ret) => {
    salesReturnsGross += Number(ret.totalRefund) || 0;
    const retTax =
      typeof ret.totalTaxAmount === 'number'
        ? ret.totalTaxAmount
        : (Number(ret.cgstAmount) || 0) + (Number(ret.sgstAmount) || 0) + (Number(ret.igstAmount) || 0);
    const retTaxable =
      typeof ret.totalTaxableAmount === 'number'
        ? ret.totalTaxableAmount
        : Math.max(0, (Number(ret.totalRefund) || 0) - retTax);
    salesReturnsTaxable += retTaxable;
    salesReturnsGst += retTax;

    (ret.items || []).forEach((item) => {
      // Only reduce COGS for returned items restored to saleable stock
      if (!item.stockDisposition || item.stockDisposition === 'restock_saleable') {
        const prod = products.find((p) => p.id === item.productId);
        const unitCost = prod ? prod.purchasePrice : item.unitPrice * 0.6;
        returnedRestockedCogs += unitCost * (Number(item.returnQty) || 0);
      }
    });
  });

  const netSales = Math.max(0, grossSales - totalDiscounts - salesReturnsTaxable);
  const netTaxCollected = Math.max(0, taxCollected - salesReturnsGst);
  const netCostOfGoodsSold = Math.max(0, costOfGoodsSold - returnedRestockedCogs);
  const grossProfit = Math.max(0, netSales - netCostOfGoodsSold);
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const estimatedNetProfit = grossProfit - totalExpenses;
  const netMarginPct = netSales > 0 ? Math.round((estimatedNetProfit / netSales) * 100) : 0;

  // Export CSV Helper
  const handleExportCsv = () => {
    let csvContent = 'data:text/csv;charset=utf-8,';

    if (reportType === 'referrals') {
      csvContent +=
        'Store Name,Owner Name,Phone,City,Plan,Invited Date,Status,New User 2% Discount (INR),Wallet Credit Earned (INR)\n';
      trackedReferrals.forEach((r) => {
        csvContent += `"${r.storeName}","${r.ownerName}","${r.phone}","${r.city}","${r.planName}","${r.invitedDate}","${r.status}",${r.newUserDiscountGiven},${r.walletCreditEarned}\n`;
      });
    } else if (reportType === 'sales' || !canViewProfit) {
      csvContent +=
        'Invoice No,Date,Customer,Subtotal,Discount,Taxable,GST,Grand Total,Returned,Net Invoice Value,Payment Method,Status\n';
      validInvoices.forEach((inv) => {
        const returned = Number(inv.returnedAmount) || 0;
        const netInv = Math.max(0, inv.grandTotal - returned);
        csvContent += `"${inv.invoiceNo}","${formatDate(inv.invoiceDate)}","${inv.customerName}",${inv.subtotal},${inv.discount},${inv.taxableAmount},${inv.cgstAmount + inv.sgstAmount + inv.igstAmount},${inv.grandTotal},${returned},${netInv},"${inv.paymentMethod}","${inv.paymentStatus}"\n`;
      });
    } else {
      csvContent += 'Metric,Amount (INR)\n';
      csvContent += `"Gross Sales",${grossSales}\n`;
      csvContent += `"Total Discounts",${totalDiscounts}\n`;
      csvContent += `"Sales Returns (Taxable Reversal)",${salesReturnsTaxable}\n`;
      csvContent += `"Net Sales",${netSales}\n`;
      csvContent += `"Net Cost of Goods Sold (COGS)",${netCostOfGoodsSold}\n`;
      csvContent += `"Estimated Gross Profit",${grossProfit}\n`;
      csvContent += `"Operating Expenses",${totalExpenses}\n`;
      csvContent += `"Estimated Net Profit",${estimatedNetProfit}\n`;
    }

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `VYAPARRISE_Report_${reportType}_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // One-Click Download All Financial Reports ZIP
  const [isZippingReports, setIsZippingReports] = useState(false);
  const [zipProgress, setZipProgress] = useState<number | null>(null);

  const handleDownloadAllReportsZip = async () => {
    try {
      setIsZippingReports(true);
      setZipProgress(15);

      // 1. Sales Register CSV
      let salesCsv =
        'Invoice No,Date,Customer,Subtotal,Discount,Taxable,GST,Grand Total,Payment Method,Status\n';
      validInvoices.forEach((inv) => {
        salesCsv += `"${inv.invoiceNo}","${formatDate(inv.invoiceDate)}","${inv.customerName}",${inv.subtotal},${inv.discount},${inv.taxableAmount},${inv.cgstAmount + inv.sgstAmount + inv.igstAmount},${inv.grandTotal},"${inv.paymentMethod}","${inv.paymentStatus}"\n`;
      });

      // 2. Stock Valuation CSV
      let stockCsv =
        'SKU,Barcode,Product Name,Category,Purchase Cost,Selling Price,Stock Quantity,Stock Valuation Cost,Potential Revenue\n';
      products.forEach((p) => {
        const valCost = (p.stock || 0) * (p.purchasePrice || 0);
        const valRev = (p.stock || 0) * (p.sellingPrice || 0);
        stockCsv += `"${p.sku || ''}","${p.barcode || ''}","${p.name.replace(/"/g, '""')}","${p.category || 'General'}",${p.purchasePrice || 0},${p.sellingPrice || 0},${p.stock || 0},${valCost},${valRev}\n`;
      });

      // 3. Referral Program CSV
      let refCsv =
        'Store Name,Owner Name,Phone,City,Plan,Invited Date,Status,New User 2% Discount (INR),Wallet Credit Earned (INR)\n';
      trackedReferrals.forEach((r) => {
        refCsv += `"${r.storeName}","${r.ownerName}","${r.phone}","${r.city}","${r.planName}","${r.invitedDate}","${r.status}",${r.newUserDiscountGiven},${r.walletCreditEarned}\n`;
      });

      const files: FileToZip[] = [
        { filename: 'VYAPARRISE_Sales_Register.csv', content: salesCsv },
        { filename: 'VYAPARRISE_Inventory_Valuation.csv', content: stockCsv },
        { filename: 'VYAPARRISE_Referral_Program_Ledger.csv', content: refCsv },
      ];

      // 4. Profit & Loss CSV if allowed
      if (canViewProfit) {
        let pnlCsv = 'Metric,Amount (INR)\n';
        pnlCsv += `"Gross Sales Revenue",${grossSales}\n`;
        pnlCsv += `"Customer Discounts",${totalDiscounts}\n`;
        pnlCsv += `"Sales Returns (Credit Notes - Taxable)",${salesReturnsTaxable}\n`;
        pnlCsv += `"Net Sales",${netSales}\n`;
        pnlCsv += `"Net Cost of Goods Sold (COGS)",${netCostOfGoodsSold}\n`;
        pnlCsv += `"Estimated Gross Profit",${grossProfit}\n`;
        pnlCsv += `"Operating Expenses",${totalExpenses}\n`;
        pnlCsv += `"Estimated Net Profit",${estimatedNetProfit}\n`;
        pnlCsv += `"Net Profit Margin (%)",${netMarginPct}%\n`;

        files.push({ filename: 'VYAPARRISE_Profit_And_Loss_Statement.csv', content: pnlCsv });
      }

      const dateStr = new Date().toISOString().split('T')[0];
      await downloadFilesAsZip(`VYAPARRISE_Financial_Pack_${dateStr}.zip`, files, (pct) => {
        setZipProgress(pct);
      });
    } catch (err: any) {
      alert(`Failed to create financial reports ZIP: ${err.message || err}`);
    } finally {
      setIsZippingReports(false);
      setZipProgress(null);
    }
  };

  return (
    <div className="vy-view-container space-y-3.5 sm:space-y-5">
      {(!isOnline || pendingSyncCount > 0) && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200">
          <div className="flex items-start sm:items-center gap-2.5">
            <CloudOff className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
            <div className="text-xs leading-relaxed">
              <span className="font-bold">
                {!isOnline
                  ? tr(
                      'Offline Mode — Showing Locally Stored Data:',
                      'ऑफलाइन मोड — डिवाइस पर सेव डेटा दिखाया जा रहा है:'
                    )
                  : tr(
                      `Saved on Device (${pendingSyncCount} Waiting to Sync):`,
                      `डिवाइस पर सेव (${pendingSyncCount} सिंक के लिए लंबित):`
                    )}
              </span>{' '}
              {tr(
                'Multi-device or multi-branch totals may be incomplete until background Cloud Data Sync finishes.',
                'जब तक क्लाउड डेटा सिंक पूरा नहीं हो जाता, अन्य डिवाइस या ब्रांच का डेटा इसमें शामिल नहीं हो सकता।'
              )}
              {lastSyncedAt && (
                <span className="ml-1.5 text-[11px] opacity-80">
                  (Last synced: {new Date(lastSyncedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })})
                </span>
              )}
            </div>
          </div>
          {isOnline && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={() => triggerManualSync()}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              {isSyncing ? 'Syncing...' : 'Sync & Refresh Reports'}
            </button>
          )}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#0984E3]" />
            <span>
              {tr(
                'Financial Reports, Analytics & Referral Program',
                'वित्तीय रिपोर्ट्स, एनालिटिक्स और रेफरल प्रोग्राम',
                'Financial Reports, Analytics & Referral Program'
              )}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {tr(
              'Profit & loss analysis, sales ledger, stock valuations, and merchant referral reward analytics.',
              'लाभ-हानि विश्लेषण, बिक्री रजिस्टर, स्टॉक मूल्यांकन और मर्चेंट रेफरल रिवॉर्ड ट्रैकिंग।',
              'Profit & loss analysis, sales ledger, stock valuations aur merchant referral rewards.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* One-Click Download All Reports (ZIP) */}
          <button
            onClick={handleDownloadAllReportsZip}
            disabled={isZippingReports}
            className="flex items-center gap-1.5 h-8.5 px-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-semibold rounded-xl shadow-xs transition active:scale-95 cursor-pointer disabled:opacity-50"
            title="Download All Financial Reports & Stock Valuations as ZIP archive"
          >
            {isZippingReports ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{zipProgress ? `${zipProgress}%` : 'Zipping...'}</span>
              </>
            ) : (
              <>
                <Archive className="w-3.5 h-3.5" />
                <span>{tr('Download All (ZIP)', 'सभी डाउनलोड करें (ZIP)')}</span>
              </>
            )}
          </button>

          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 h-8.5 px-3 text-xs font-semibold text-slate-700 bg-white dark:bg-slate-800 dark:text-slate-200 hover:bg-slate-50 rounded-xl border border-slate-300 dark:border-slate-700 transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{tr('Print Report', 'रिपोर्ट प्रिंट करें')}</span>
            <span className="sm:hidden">Print</span>
          </button>

          <button
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 h-8.5 px-3 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs transition active:scale-95 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{tr('Export CSV', 'CSV एक्सपोर्ट')}</span>
          </button>
        </div>
      </div>

      {/* Report Types Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          onClick={() => {
            if (canViewProfit) setReportType('pnl');
          }}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer ${
            reportType === 'pnl'
              ? 'bg-[#0984E3] text-white shadow-xs'
              : canViewProfit
                ? 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                : 'text-slate-400 dark:text-slate-600 cursor-not-allowed opacity-60'
          }`}
          title={!canViewProfit ? 'Restricted to Owner, Manager, and Accountant' : undefined}
        >
          {!canViewProfit && <Lock className="w-3 h-3 text-amber-500" />}
          <span>{tr('Profit & Loss Statement', 'लाभ और हानि विवरण')}</span>
          {!canViewProfit && (
            <span className="text-[10px] bg-amber-500/10 text-amber-600 px-1.5 py-0.2 rounded font-semibold">
              Restricted
            </span>
          )}
        </button>

        <button
          onClick={() => setReportType('sales')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            reportType === 'sales'
              ? 'bg-[#0984E3] text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          {tr('Sales Breakdown Report', 'बिक्री विवरण रिपोर्ट')}
        </button>

        <button
          onClick={() => setReportType('referrals')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer ${
            reportType === 'referrals'
              ? 'bg-[#0984E3] text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>{tr('Referral Program', 'रेफरल प्रोग्राम')}</span>
          <span
            className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md ${
              reportType === 'referrals'
                ? 'bg-white/20 text-white'
                : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
            }`}
          >
            ₹{referralMetrics.walletCreditBalance} Credit
          </span>
        </button>
      </div>

      {/* Main Content */}
      {reportType === 'referrals' ? (
        <div className="space-y-6">
          {/* 1. Top 4 Referral Program & Wallet Credit KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Wallet Credit Balance */}
            <div className="p-5 rounded-2xl bg-gradient-to-br from-[#0984E3] to-[#00CEC9] text-white shadow-md flex flex-col justify-between space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider bg-white/20 px-2.5 py-0.5 rounded-md">
                  {tr('Wallet Credit Balance', 'वॉलेट क्रेडिट बैलेंस')}
                </span>
                <Wallet className="w-5 h-5 text-white/90" />
              </div>
              <div>
                <p className="text-2xl sm:text-3xl font-black font-mono tabular-nums">
                  {formatCurrency(referralMetrics.walletCreditBalance)}
                </p>
                <p className="text-[11px] text-white/85 mt-1">
                  +{formatCurrency(referralMetrics.pendingWalletCredit)}{' '}
                  {tr('in pending referrals', 'लंबित रेफरल में')}
                </p>
              </div>
              <div className="pt-2 border-t border-white/20 flex items-center justify-between text-[11px] font-bold">
                <span>{tr('Auto-applied on renewal', 'रिन्यूअल पर ऑटो-लागू')}</span>
                <Sparkles className="w-3.5 h-3.5" />
              </div>
            </div>

            {/* Card 2: Next Renewal Discount Tier */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#0984E3]">
                  {tr('Next Renewal Discount', 'अगला रिन्यूअल डिस्काउंट')}
                </span>
                <Gift className="w-4 h-4 text-[#0984E3]" />
              </div>
              <div>
                <p className="text-2xl font-black font-mono text-slate-900 dark:text-white">
                  {referralMetrics.unlockedRenewalDiscountPct}% OFF
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {tr(
                    'Valid on next Monthly or Annual Subscription renewal',
                    'अगले मासिक या वार्षिक सब्सक्रिप्शन रिन्यूअल पर मान्य'
                  )}
                </p>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] font-bold text-slate-500">
                  <span>Tier Progress</span>
                  <span>{referralMetrics.unlockedRenewalDiscountPct}% / 30% Max</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#0984E3] to-[#00CEC9]"
                    style={{ width: `${referralMetrics.progressToMaxTierPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Card 3: Successful vs Pending Referrals */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600">
                  {tr('Referral Conversion', 'रेफरल सफलता दर')}
                </span>
                <Users className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="flex items-baseline gap-2">
                <p className="text-2xl font-black font-mono text-emerald-600">
                  {referralMetrics.successfulCount} {tr('Successful', 'सफल')}
                </p>
                <span className="text-xs font-bold text-amber-600">
                  / {referralMetrics.pendingCount} {tr('Pending', 'लंबित')}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
                <span className="text-slate-500">{tr('Conversion Rate:', 'कन्वर्ज़न दर:')}</span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                  {referralMetrics.conversionRate}% ({referralMetrics.totalInvites} Total)
                </span>
              </div>
            </div>

            {/* Card 4: Unique Referral Code & New-User 2% Savings */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600">
                  {tr('Your Referral Code', 'आपका रेफरल कोड')}
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600">
                  2% New-User OFF
                </span>
              </div>
              <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/70 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
                <span className="font-mono font-black text-sm text-[#0984E3] tracking-wider">
                  {referralState.referralCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopyReferralCode}
                  className="px-2.5 py-1 rounded-lg bg-[#0984E3] text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  {copiedCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <div className="text-[11px] text-slate-500 flex justify-between">
                <span>{tr('Friends Saved (2% OFF):', 'दोस्तों की बचत (2%):')}</span>
                <span className="font-mono font-bold text-emerald-600">
                  {formatCurrency(referralMetrics.totalNewUserSavingsGiven)}
                </span>
              </div>
            </div>
          </div>

          {/* 2. Reward Earnings Visualization & Quick Invite Form */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left 7 Cols: Visual Reward Earnings Breakdown */}
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-[#0984E3]" />
                    <span>
                      {tr(
                        'Reward Earnings & Wallet Credit Visualizer',
                        'रिवॉर्ड कमाई और वॉलेट क्रेडिट विज़ुअलाइज़र'
                      )}
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {tr(
                      'Earn ₹150–₹250 Wallet Credit + 5% renewal boost per verified store referral',
                      'हर सफल स्टोर रेफरल पर ₹150–₹250 वॉलेट क्रेडिट + 5% रिन्यूअल छूट पाएं'
                    )}
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-lg">
                  Total Potential:{' '}
                  {formatCurrency(
                    referralMetrics.walletCreditBalance + referralMetrics.pendingWalletCredit
                  )}
                </span>
              </div>

              {/* Earnings Stacked Bar Visualization */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-emerald-600">
                    Credited in Wallet: {formatCurrency(referralMetrics.walletCreditBalance)}
                  </span>
                  <span className="text-amber-600">
                    Pending Verification: {formatCurrency(referralMetrics.pendingWalletCredit)}
                  </span>
                </div>
                <div className="w-full h-4 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                  <div
                    className="h-full bg-emerald-500 transition-all"
                    style={{
                      width: `${
                        referralMetrics.walletCreditBalance + referralMetrics.pendingWalletCredit > 0
                          ? Math.round(
                              (referralMetrics.walletCreditBalance /
                                (referralMetrics.walletCreditBalance +
                                  referralMetrics.pendingWalletCredit)) *
                                100
                            )
                          : 50
                      }%`,
                    }}
                    title="Credited Wallet Balance"
                  />
                  <div
                    className="h-full bg-amber-400 transition-all"
                    style={{
                      width: `${
                        referralMetrics.walletCreditBalance + referralMetrics.pendingWalletCredit > 0
                          ? Math.round(
                              (referralMetrics.pendingWalletCredit /
                                (referralMetrics.walletCreditBalance +
                                  referralMetrics.pendingWalletCredit)) *
                                100
                            )
                          : 50
                      }%`,
                    }}
                    title="Pending Verification Credit"
                  />
                </div>
              </div>

              {/* Plan-wise Reward Slab Cards */}
              <div className="grid grid-cols-3 gap-3 pt-2">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 text-xs">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    Starter Referral
                  </span>
                  <p className="text-sm font-black font-mono text-slate-900 dark:text-white mt-0.5">
                    ₹150 Credit
                  </p>
                  <span className="text-[10px] text-emerald-600 font-semibold">
                    + 2% New-User OFF
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#0984E3]/5 border border-[#0984E3]/30 text-xs">
                  <span className="text-[10px] font-bold uppercase text-[#0984E3] block">
                    Professional Referral
                  </span>
                  <p className="text-sm font-black font-mono text-[#0984E3] mt-0.5">
                    ₹200 Credit
                  </p>
                  <span className="text-[10px] text-emerald-600 font-semibold">
                    + 5% Renewal Boost
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/30 text-xs">
                  <span className="text-[10px] font-bold uppercase text-emerald-600 block">
                    Business Referral
                  </span>
                  <p className="text-sm font-black font-mono text-emerald-600 mt-0.5">
                    ₹250 Credit
                  </p>
                  <span className="text-[10px] text-emerald-600 font-semibold">
                    + 5% Renewal Boost
                  </span>
                </div>
              </div>
            </div>

            {/* Right 5 Cols: Log New Store Invitation */}
            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3.5">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-2.5">
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-[#0984E3]" />
                  <span>{tr('Invite a Fellow Merchant', 'नए दुकानदार को रेफर करें')}</span>
                </h3>
                <p className="text-[11px] text-slate-500">
                  {tr(
                    'Add a store you invited to track their pending activation & reward credit',
                    'जिस दुकानदार को आपने कोड भेजा है उसे ट्रैक करने के लिए यहाँ जोड़ें'
                  )}
                </p>
              </div>

              <form onSubmit={handleCreateReferralInvite} className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Referred Store / Business Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={inviteStoreName}
                    onChange={(e) => setInviteStoreName(e.target.value)}
                    placeholder="e.g., Mishra General & POS Store"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      WhatsApp / Mobile *
                    </label>
                    <input
                      type="tel"
                      required
                      value={inviteOwnerPhone}
                      onChange={(e) => setInviteOwnerPhone(e.target.value)}
                      placeholder="9876543210"
                      className="w-full px-3 py-2 font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Target Plan
                    </label>
                    <select
                      value={invitePlan}
                      onChange={(e) =>
                        setInvitePlan(
                          e.target.value as 'Starter' | 'Professional' | 'Business'
                        )
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                    >
                      <option value="Starter">Starter (₹150 Credit)</option>
                      <option value="Professional">Professional (₹200 Credit)</option>
                      <option value="Business">Business (₹250 Credit)</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    value={inviteCity}
                    onChange={(e) => setInviteCity(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{tr('Add to Referral Tracker', 'रेफरल ट्रैकर में जोड़ें')}</span>
                </button>
              </form>
            </div>
          </div>

          {/* 3. Pending vs. Successful Referrals Tracking Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>
                    {tr(
                      'Pending vs. Successful Referrals Tracker',
                      'लंबित बनाम सफल रेफरल ट्रैकर'
                    )}
                  </span>
                </h3>
                <p className="text-[11px] text-slate-500">
                  {tr(
                    'Track invited stores, their 2% instant checkout discount, and your wallet credit status',
                    'आमंत्रित स्टोर्स, उनकी 2% छूट और अपने वॉलेट क्रेडिट स्टेटस को ट्रैक करें'
                  )}
                </p>
              </div>

              <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-bold">
                {[
                  { id: 'all' as const, label: `All (${referralMetrics.totalInvites})` },
                  {
                    id: 'successful' as const,
                    label: `Successful (${referralMetrics.successfulCount})`,
                  },
                  {
                    id: 'pending' as const,
                    label: `Pending (${referralMetrics.pendingCount})`,
                  },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setReferralStatusFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                      referralStatusFilter === tab.id
                        ? 'bg-[#0984E3] text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/50 text-[10px] font-bold text-slate-400 uppercase">
                    <th className="py-2.5 px-3">Referred Store &amp; City</th>
                    <th className="py-2.5 px-3">Contact</th>
                    <th className="py-2.5 px-3">Plan</th>
                    <th className="py-2.5 px-3">Invited Date</th>
                    <th className="py-2.5 px-3 text-right">Friend&apos;s 2% OFF</th>
                    <th className="py-2.5 px-3 text-right">Your Wallet Credit</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                  {filteredReferrals.map((row) => (
                    <tr
                      key={row.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                    >
                      <td className="py-2.5 px-3">
                        <span className="font-bold text-slate-900 dark:text-white block">
                          {row.storeName}
                        </span>
                        <span className="text-[10px] text-slate-400">{row.city}</span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300">
                        {row.phone}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#0984E3]/10 text-[#0984E3]">
                          {row.planName}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-500">
                        {formatDate(row.invitedDate)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-emerald-600 font-semibold">
                        {formatCurrency(row.newUserDiscountGiven)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {formatCurrency(row.walletCreditEarned)}{' '}
                        <span className="text-[10px] text-[#0984E3]">
                          (+{row.renewalBoostPct}%)
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {row.status === 'successful' ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600">
                            <CheckCircle2 className="w-3 h-3" /> Successful
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600">
                            <Clock className="w-3 h-3" /> Pending
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {row.status === 'pending' ? (
                          <button
                            type="button"
                            onClick={() => handleMarkReferralSuccessful(row.id)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <ArrowUpRight className="w-3 h-3" /> Verify &amp; Credit
                          </button>
                        ) : (
                          <span className="text-[10px] font-bold text-slate-400">
                            Credited
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 4. Top Referrers Leaderboard */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-500" />
                  <span>
                    {tr(
                      'VYAPARRISE Top Referrers Leaderboard',
                      'VYAPARRISE टॉप रेफरर्स लीडरबोर्ड'
                    )}
                  </span>
                </h3>
                <p className="text-[11px] text-slate-500">
                  {tr(
                    'Ranked by verified store referrals, unlocked renewal discount tier, and total wallet credit earned',
                    'सफल रेफरल, रिन्यूअल डिस्काउंट टियर और कुल वॉलेट क्रेडिट के आधार पर रैंकिंग'
                  )}
                </p>
              </div>
              <span className="text-xs font-bold text-[#0984E3] bg-[#0984E3]/10 px-3 py-1 rounded-xl">
                Your Rank: #{leaderboard.find((l) => l.isCurrentBusiness)?.rank || 3}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/50 text-[10px] font-bold text-slate-400 uppercase">
                    <th className="py-2.5 px-3">Rank</th>
                    <th className="py-2.5 px-3">Merchant Store &amp; Owner</th>
                    <th className="py-2.5 px-3">City</th>
                    <th className="py-2.5 px-3">Referral Code</th>
                    <th className="py-2.5 px-3 text-center">Successful</th>
                    <th className="py-2.5 px-3 text-center">Pending</th>
                    <th className="py-2.5 px-3 text-center">Renewal Discount</th>
                    <th className="py-2.5 px-3 text-right">Wallet Credit Earned</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                  {leaderboard.map((entry) => (
                    <tr
                      key={entry.businessId}
                      className={
                        entry.isCurrentBusiness
                          ? 'bg-[#0984E3]/5 dark:bg-[#0984E3]/15 font-semibold'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                      }
                    >
                      <td className="py-3 px-3 font-mono font-black">
                        <span
                          className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-[11px] ${
                            entry.rank === 1
                              ? 'bg-amber-400 text-slate-950'
                              : entry.rank === 2
                                ? 'bg-slate-300 text-slate-900'
                                : entry.rank === 3
                                  ? 'bg-amber-700 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          #{entry.rank}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          {entry.businessName}
                          {entry.isCurrentBusiness && (
                            <span className="text-[9px] font-black uppercase bg-[#0984E3] text-white px-2 py-0.5 rounded">
                              YOU
                            </span>
                          )}
                        </span>
                        <span className="text-[10px] text-slate-400">{entry.ownerName}</span>
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                        {entry.city}
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-[#0984E3]">
                        {entry.referralCode}
                      </td>
                      <td className="py-3 px-3 text-center font-mono font-bold text-emerald-600">
                        {entry.successfulReferrals}
                      </td>
                      <td className="py-3 px-3 text-center font-mono text-amber-600">
                        {entry.pendingReferrals}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600">
                          {entry.renewalDiscountPct}% OFF
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-black text-emerald-600">
                        {formatCurrency(entry.walletCreditBalance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : reportType === 'pnl' && !canViewProfit ? (
        <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Profit Margins &amp; P&amp;L Restricted
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Sensitive financial margins and net profitability statements are restricted to the Store Owner, Manager, and authorized Accountants.
          </p>
          <button
            type="button"
            onClick={() => setReportType('sales')}
            className="px-4 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-bold cursor-pointer"
          >
            Switch to Sales Report
          </button>
        </div>
      ) : reportType === 'pnl' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* P&L Statement Sheet (2 cols) */}
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs p-6 space-y-5">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Estimated Profit &amp; Loss Summary
                </h3>
                <p className="text-xs text-slate-400">
                  Calculated using selling price minus purchase cost and recorded operating expenses.
                </p>
              </div>
              <span className="text-xs font-bold px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-lg">
                FY 2025-26
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800 font-medium">
                <span className="text-slate-700 dark:text-slate-300">Gross Sales Revenue</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {formatCurrency(grossSales)}
                </span>
              </div>

              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800 text-emerald-600">
                <span>Customer Discounts Given</span>
                <span>-{formatCurrency(totalDiscounts)}</span>
              </div>

              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800 text-amber-600">
                <span>Sales Returns &amp; Credit Notes ({salesReturns.length})</span>
                <span>-{formatCurrency(salesReturnsTaxable)}</span>
              </div>

              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800 font-bold bg-slate-50 dark:bg-slate-800/40 px-3 rounded-lg">
                <span className="text-slate-900 dark:text-white">Net Sales</span>
                <span className="text-slate-900 dark:text-white">{formatCurrency(netSales)}</span>
              </div>

              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                <span>Net Cost of Goods Sold (COGS)</span>
                <span>-{formatCurrency(netCostOfGoodsSold)}</span>
              </div>

              <div className="flex justify-between py-2.5 border-b-2 border-slate-300 dark:border-slate-700 font-black text-sm text-slate-900 dark:text-white">
                <span>Estimated Gross Profit</span>
                <span className="text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(grossProfit)}
                </span>
              </div>

              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800 text-rose-600">
                <span>Operating Expenses (Rent, Bills, Staff)</span>
                <span>-{formatCurrency(totalExpenses)}</span>
              </div>

              {/* Net Profit Banner */}
              <div className="p-4 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900/60 rounded-xl flex items-center justify-between text-sm">
                <div>
                  <span className="font-black text-indigo-950 dark:text-indigo-200 uppercase tracking-wider block">
                    Estimated Net Profit
                  </span>
                  <span className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                    Net Margin: ~{netMarginPct}%
                  </span>
                </div>
                <span className="text-2xl font-black text-indigo-600 dark:text-indigo-400">
                  {formatCurrency(estimatedNetProfit)}
                </span>
              </div>
            </div>

            <p className="text-[10px] text-slate-400 italic">
              * Note: Sales Returns are deducted directly from Gross Sales (contra-revenue) and never logged as Operating Expenses. Damaged/non-saleable returns do not reduce COGS.
            </p>
          </div>

          {/* Quick Metrics (1 col) */}
          <div className="space-y-4">
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-2">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Net GST Collected
              </span>
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                {formatCurrency(netTaxCollected)}
              </p>
              <p className="text-xs text-slate-500">
                Gross GST {formatCurrency(taxCollected)} − Returned GST {formatCurrency(salesReturnsGst)}
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-2">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Sales Returns Total
              </span>
              <p className="text-2xl font-black text-amber-600 dark:text-amber-400">
                {formatCurrency(salesReturnsGross)}
              </p>
              <p className="text-xs text-slate-500">
                Across {salesReturns.length} Credit Note{salesReturns.length === 1 ? '' : 's'}
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-2">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Total Invoices
              </span>
              <p className="text-2xl font-black text-slate-900 dark:text-white">
                {validInvoices.length} Bills
              </p>
              <p className="text-xs text-slate-500">Generated across the business</p>
            </div>
          </div>
        </div>
      ) : (
        /* Sales Register */
        <div className="space-y-4">
          {/* Gross Sales vs Sales Returns vs Net Sales Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Gross Sales</span>
              <p className="text-xl font-black text-slate-900 dark:text-white mt-0.5 tabular-nums">{formatCurrency(grossSales)}</p>
              <span className="text-[11px] text-slate-500">{validInvoices.length} active sales invoices</span>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600">Sales Returns</span>
              <p className="text-xl font-black text-amber-600 mt-0.5 tabular-nums">-{formatCurrency(salesReturnsGross)}</p>
              <span className="text-[11px] text-slate-500">{salesReturns.length} credit notes (GST reversed: {formatCurrency(salesReturnsGst)})</span>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#0984E3]/30">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#0984E3]">Net Sales (Excl. Tax)</span>
              <p className="text-xl font-black text-[#0984E3] mt-0.5 tabular-nums">{formatCurrency(netSales)}</p>
              <span className="text-[11px] text-slate-500">After discounts &amp; taxable returns</span>
            </div>
          </div>

          <div className="vy-card-surface rounded-2xl overflow-hidden p-3.5 sm:p-4">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">
                  <th className="py-2.5 px-3">Invoice #</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Customer</th>
                  <th className="py-2.5 px-3 text-right">Gross</th>
                  <th className="py-2.5 px-3 text-right">Taxable</th>
                  <th className="py-2.5 px-3 text-right">GST</th>
                  <th className="py-2.5 px-3 text-right">Grand Total</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {validInvoices.map((inv) => (
                  <tr
                    key={inv.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition"
                  >
                    <td className="py-2 px-3 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      {inv.invoiceNo}
                    </td>
                    <td className="py-2 px-3 text-slate-500 font-mono text-[11px]">
                      {formatDate(inv.invoiceDate)}
                    </td>
                    <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">
                      {inv.customerName}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-600 dark:text-slate-400">
                      {formatCurrency(inv.subtotal)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-600 dark:text-slate-400">
                      {formatCurrency(inv.taxableAmount)}
                    </td>
                    <td className="py-2 px-3 text-right text-emerald-600 dark:text-emerald-400 font-mono">
                      {formatCurrency(inv.cgstAmount + inv.sgstAmount + inv.igstAmount)}
                    </td>
                    <td className="py-2 px-3 text-right font-black font-mono text-slate-900 dark:text-white">
                      {formatCurrency(inv.grandTotal)}
                    </td>
                    <td className="py-2 px-3 text-center">
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        {inv.paymentStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </div>
        </div>
      )}
    </div>
  );
};
