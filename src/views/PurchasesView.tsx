import React, { useState, useMemo, useEffect } from 'react';
import {
  ShoppingCart,
  Plus,
  Trash2,
  Building,
  CheckCircle,
  Search,
  DollarSign,
  Package,
  Calendar,
  ChevronRight,
  ChevronLeft,
  Check,
  CreditCard,
  FileText,
  Printer,
  X,
  Sparkles,
  Phone,
  Mail,
  MapPin,
  Clock,
  ArrowRight,
  Upload,
  GitBranch,
  Building2,
} from 'lucide-react';
import { Purchase, PurchaseItem, Supplier, Product, DiscountMode } from '../types';
import { useShop } from '../context/ShopContext';
import { formatCurrency, formatDate } from '../utils/formatters';
import { DateRangeFilter, INITIAL_DATE_RANGE, DateRangeState, matchesDateRange } from '../components/DateRangeFilter';
import { DiscountModeSelector } from '../components/DiscountModeSelector';
import { roundMoney } from '../utils/billingCalculator';
import { validatePurchaseInput, validateSupplierInput } from '../shared/validation';

type PurchaseStep = 1 | 2 | 3 | 4;

export const PurchasesView: React.FC = () => {
  const {
    purchases,
    suppliers,
    products,
    addPurchase,
    addSupplier,
    addProduct,
    business,
    setActiveView,
    branches,
    activeBranch,
    accessibleBranches,
    canAccessBranch,
    getBranchStock,
    setHasUnsavedBranchWork,
  } = useShop();

  // Mode: 'history' (Default list) | 'create_workflow' (4-step entry)
  const [viewMode, setViewMode] = useState<'history' | 'create_workflow'>('history');
  const [currentStep, setCurrentStep] = useState<PurchaseStep>(1);

  // Filters for History Page (Defaults to active selected branch)
  const [dateFilter, setDateFilter] = useState<DateRangeState>(INITIAL_DATE_RANGE);
  const [searchTerm, setSearchTerm] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [historyBranchFilter, setHistoryBranchFilter] = useState<string>(
    activeBranch?.branchId || 'br_01_main'
  );
  const branchFilter = historyBranchFilter;
  const setBranchFilter = setHistoryBranchFilter;

  // Sync historyBranchFilter and default form branch when global activeBranch changes
  useEffect(() => {
    if (activeBranch?.branchId) {
      setHistoryBranchFilter(activeBranch.branchId);
      if (viewMode === 'history' || purchaseItems.length === 0) {
        setPurchaseBranchId(activeBranch.branchId);
      }
    }
  }, [activeBranch?.branchId]);

  // Purchase Form State
  const [purchaseError, setPurchaseError] = useState<string | null>(null);
  const [purchaseBranchId, setPurchaseBranchId] = useState<string>(
    activeBranch?.branchId || 'br_01_main'
  );
  const [branchSearchQuery, setBranchSearchQuery] = useState<string>('');
  const [purchaseNo, setPurchaseNo] = useState(
    () => `PUR-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`
  );
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState<string>(
    () => `SUP-INV-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`
  );
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [paymentStatus, setPaymentStatus] = useState<'paid' | 'pending' | 'partially_paid'>('paid');
  const [amountPaid, setAmountPaid] = useState<number | ''>('');
  const [paymentMethod, setPaymentMethod] = useState<'bank_transfer' | 'cash' | 'upi' | 'credit'>('bank_transfer');
  const [notes, setNotes] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState<string>(
    () => `idem_pur_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
  );

  // Step 1: Supplier Selection State
  const [supplierMode, setSupplierMode] = useState<'existing' | 'new'>('existing');
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>(suppliers[0]?.id || '');
  const [supplierSearchQuery, setSupplierSearchQuery] = useState('');
  
  // New Supplier form fields
  const [newSupName, setNewSupName] = useState('');
  const [newSupOwner, setNewSupOwner] = useState('');
  const [newSupPhone, setNewSupPhone] = useState('');
  const [newSupEmail, setNewSupEmail] = useState('');
  const [newSupGstin, setNewSupGstin] = useState('');
  const [newSupAddress, setNewSupAddress] = useState('');
  const [newSupTerms, setNewSupTerms] = useState('15 Days');

  // Step 2: Purchase Line Items
  const [purchaseItems, setPurchaseItems] = useState<PurchaseItem[]>([]);
  const [productCatalogSearch, setProductCatalogSearch] = useState('');

  // Track unsaved purchase work so global branch switcher warns before discarding
  useEffect(() => {
    setHasUnsavedBranchWork(viewMode === 'create_workflow' && purchaseItems.length > 0);
    return () => setHasUnsavedBranchWork(false);
  }, [viewMode, purchaseItems.length, setHasUnsavedBranchWork]);

  // Inline "Create New Product from Purchase" modal state
  const [isNewProdModalOpen, setIsNewProdModalOpen] = useState(false);
  const [newProdName, setNewProdName] = useState('');
  const [newProdSku, setNewProdSku] = useState('');
  const [newProdBarcode, setNewProdBarcode] = useState('');
  const [newProdCategory, setNewProdCategory] = useState('General');
  const [newProdBrand, setNewProdBrand] = useState('');
  const [newProdUnit, setNewProdUnit] = useState('PCS');
  const [newProdPurchasePrice, setNewProdPurchasePrice] = useState<number | ''>('');
  const [newProdSellingPrice, setNewProdSellingPrice] = useState<number | ''>('');
  const [newProdMrp, setNewProdMrp] = useState<number | ''>('');
  const [newProdGstRate, setNewProdGstRate] = useState<number>(18);
  const [newProdHsn, setNewProdHsn] = useState('9983');

  // Success State & Detail Print Modal State
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [lastSavedPurchase, setLastSavedPurchase] = useState<any>(null);
  const [viewingPurchase, setViewingPurchase] = useState<Purchase | null>(null);

  const selectedPurchaseBranch = useMemo(() => {
    return (
      branches.find((b) => b.branchId === purchaseBranchId) ||
      activeBranch
    );
  }, [branches, purchaseBranchId, activeBranch]);

  // Active Supplier
  const activeSupplier = useMemo(() => {
    if (supplierMode === 'existing') {
      return suppliers.find((s: Supplier) => s.id === selectedSupplierId) || suppliers[0];
    }
    return {
      id: 'temp_sup',
      businessName: newSupName || 'New Supplier',
      ownerName: newSupOwner,
      phone: newSupPhone,
      email: newSupEmail,
      gstin: newSupGstin,
      address: newSupAddress,
      paymentTerms: newSupTerms,
      outstandingBalance: 0,
      totalPurchases: 0,
    };
  }, [supplierMode, selectedSupplierId, suppliers, newSupName, newSupOwner, newSupPhone, newSupEmail, newSupGstin, newSupAddress, newSupTerms]);

  // Step 3: Purchase Discounts & Additional Charges (Section 3.C)
  const [purchaseDiscountMode, setPurchaseDiscountMode] = useState<DiscountMode>('percentage');
  const [purchaseDiscountValue, setPurchaseDiscountValue] = useState<number | ''>(0);
  const [tradeDiscount, setTradeDiscount] = useState<number | ''>(0); // Supplier provided trade discount
  const [freightCharges, setFreightCharges] = useState<number | ''>(0);

  // Accurate, Decimal-Safe Purchase Calculation Engine with Intra-State (CGST+SGST) vs Inter-State (IGST)
  const purchaseCalc = useMemo(() => {
    const branchStateCode = selectedPurchaseBranch?.address?.stateCode || '09';
    const supGstinPrefix = (activeSupplier?.gstin || '').trim().slice(0, 2);
    const isInterState =
      /^\d{2}$/.test(supGstinPrefix) && supGstinPrefix !== branchStateCode;

    // 1. Line items with item-level discount (Fixed ₹ or Percentage %)
    const computedItems = purchaseItems.map((item) => {
      const prod = products.find((p) => p.id === item.productId);
      const gross = roundMoney(item.purchasePrice * item.quantity);
      const discMode = item.discountMode || 'percentage';
      const discVal = Math.max(0, item.discountValue || 0);

      let discAmt = 0;
      if (discMode === 'percentage') {
        discAmt = roundMoney((gross * Math.min(100, discVal)) / 100);
      } else {
        discAmt = Math.min(gross, roundMoney(discVal));
      }

      const taxable = Math.max(0, roundMoney(gross - discAmt));
      const gstRate = Math.max(0, item.gstRate || 0);
      const tax = roundMoney((taxable * gstRate) / 100);
      const lineCgst = isInterState ? 0 : roundMoney(tax / 2);
      const lineSgst = isInterState ? 0 : roundMoney(tax - lineCgst);
      const lineIgst = isInterState ? tax : 0;
      const total = roundMoney(taxable + tax);

      return {
        ...item,
        hsnCode: item.hsnCode || prod?.hsnCode || '9983',
        grossAmount: gross,
        discountMode: discMode,
        discountValue: discVal,
        discountAmount: discAmt,
        taxableAmount: taxable,
        cgstAmount: lineCgst,
        sgstAmount: lineSgst,
        igstAmount: lineIgst,
        taxAmount: tax,
        total,
      };
    });

    const grossSubtotal = roundMoney(computedItems.reduce((acc, i) => acc + (i.grossAmount || 0), 0));
    const itemDiscountsTotal = roundMoney(computedItems.reduce((acc, i) => acc + (i.discountAmount || 0), 0));
    const eligibleBaseForBillDisc = Math.max(0, roundMoney(grossSubtotal - itemDiscountsTotal));

    // 2. Additional Purchase Bill Discount
    const rawBillDiscVal = Math.max(0, Number(purchaseDiscountValue) || 0);
    let billDiscAmount = 0;
    if (purchaseDiscountMode === 'percentage') {
      billDiscAmount = roundMoney((eligibleBaseForBillDisc * Math.min(100, rawBillDiscVal)) / 100);
    } else {
      billDiscAmount = Math.min(eligibleBaseForBillDisc, roundMoney(rawBillDiscVal));
    }

    // 3. Trade discount (supplier trade deduction)
    const rawTradeDisc = Math.max(0, Number(tradeDiscount) || 0);
    const tradeDiscAmount = Math.min(Math.max(0, eligibleBaseForBillDisc - billDiscAmount), roundMoney(rawTradeDisc));

    const totalDiscount = roundMoney(itemDiscountsTotal + billDiscAmount + tradeDiscAmount);
    const taxableAmount = Math.max(0, roundMoney(grossSubtotal - totalDiscount));

    // 4. Inward GST (ITC) split into CGST + SGST or IGST
    const taxAmount = roundMoney(
      computedItems.reduce((acc, i) => {
        const ratio = eligibleBaseForBillDisc > 0 ? (i.taxableAmount || 0) / eligibleBaseForBillDisc : 0;
        const netLine = Math.max(0, (i.taxableAmount || 0) - (billDiscAmount + tradeDiscAmount) * ratio);
        return acc + (netLine * (i.gstRate || 0)) / 100;
      }, 0)
    );

    const cgstAmount = isInterState ? 0 : roundMoney(taxAmount / 2);
    const sgstAmount = isInterState ? 0 : roundMoney(taxAmount - cgstAmount);
    const igstAmount = isInterState ? taxAmount : 0;

    const extraCharges = Math.max(0, roundMoney(Number(freightCharges) || 0));
    const exactGrandTotal = roundMoney(taxableAmount + taxAmount + extraCharges);
    const grandTotal = Math.round(exactGrandTotal);
    const roundOff = roundMoney(grandTotal - exactGrandTotal);

    const effectivePaid =
      paymentStatus === 'paid'
        ? grandTotal
        : paymentStatus === 'pending'
        ? 0
        : amountPaid !== ''
        ? Math.min(grandTotal, Number(amountPaid))
        : 0;

    const balanceDue = Math.max(0, roundMoney(grandTotal - effectivePaid));

    return {
      computedItems,
      grossSubtotal,
      itemDiscountsTotal,
      eligibleBaseForBillDisc,
      billDiscAmount,
      tradeDiscAmount,
      totalDiscount,
      taxableAmount,
      taxAmount,
      cgstAmount,
      sgstAmount,
      igstAmount,
      isInterState,
      freightCharges: extraCharges,
      roundOff,
      grandTotal,
      effectivePaid,
      balanceDue,
    };
  }, [
    purchaseItems,
    products,
    selectedPurchaseBranch,
    activeSupplier,
    purchaseDiscountMode,
    purchaseDiscountValue,
    tradeDiscount,
    freightCharges,
    paymentStatus,
    amountPaid,
  ]);

  const subtotal = purchaseCalc.grossSubtotal;
  const taxAmount = purchaseCalc.taxAmount;
  const grandTotal = purchaseCalc.grandTotal;
  const effectivePaid = purchaseCalc.effectivePaid;
  const balanceDue = purchaseCalc.balanceDue;

  // Filtered History (Strict Branch-Wise Isolation + Authorized All-Branches Option)
  const filteredPurchases = useMemo(() => {
    return purchases.filter((p: Purchase) => {
      const pBranchId = p.branchId || 'br_01_main';
      if (!canAccessBranch(pBranchId)) return false;
      const matchesBranch =
        historyBranchFilter === 'all' || pBranchId === historyBranchFilter;

      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !q ||
        p.purchaseNo.toLowerCase().includes(q) ||
        (p.supplierInvoiceNumber && p.supplierInvoiceNumber.toLowerCase().includes(q)) ||
        p.supplierName.toLowerCase().includes(q) ||
        (p.branchCodeSnapshot && p.branchCodeSnapshot.toLowerCase().includes(q)) ||
        (p.branchNameSnapshot && p.branchNameSnapshot.toLowerCase().includes(q)) ||
        (p.supplierGstin && p.supplierGstin.toLowerCase().includes(q));

      const matchesDate = matchesDateRange(p.date, dateFilter);
      const matchesSupplier = supplierFilter === 'all' || p.supplierId === supplierFilter;
      const matchesStatus = statusFilter === 'all' || p.paymentStatus === statusFilter;

      return matchesBranch && matchesSearch && matchesDate && matchesSupplier && matchesStatus;
    });
  }, [purchases, historyBranchFilter, canAccessBranch, searchTerm, dateFilter, supplierFilter, statusFilter]);

  // History KPIs scoped to the selected branch filter
  const todayStr = new Date().toISOString().split('T')[0];
  const currentMonthStr = todayStr.substring(0, 7);

  const branchScopedPurchases = useMemo(() => {
    return purchases.filter((p: Purchase) => {
      const pBranchId = p.branchId || 'br_01_main';
      if (!canAccessBranch(pBranchId)) return false;
      return historyBranchFilter === 'all' || pBranchId === historyBranchFilter;
    });
  }, [purchases, historyBranchFilter, canAccessBranch]);

  const todayPurchasesTotal = branchScopedPurchases
    .filter((p: Purchase) => p.date.startsWith(todayStr))
    .reduce((s: number, p: Purchase) => s + p.grandTotal, 0);

  const monthPurchasesTotal = branchScopedPurchases
    .filter((p: Purchase) => p.date.startsWith(currentMonthStr))
    .reduce((s: number, p: Purchase) => s + p.grandTotal, 0);

  const pendingSupplierPayments = branchScopedPurchases.reduce(
    (s: number, p: Purchase) => s + (p.balanceDue || 0),
    0
  );
  const totalPurchaseValueAllTime = branchScopedPurchases.reduce(
    (s: number, p: Purchase) => s + p.grandTotal,
    0
  );

  // Cart operations
  const addExistingProductToPurchase = (prod: Product) => {
    const existingIndex = purchaseItems.findIndex((i) => i.productId === prod.id);
    if (existingIndex >= 0) {
      updatePurchaseItemQty(existingIndex, purchaseItems[existingIndex].quantity + 1);
    } else {
      const pPrice = prod.purchasePrice || Math.round(prod.sellingPrice * 0.7);
      const gst = prod.gstRate || 18;
      const raw = roundMoney(pPrice * 1);
      const tax = roundMoney((raw * gst) / 100);
      const newItem: PurchaseItem = {
        id: 'pitem_' + Date.now() + Math.random(),
        productId: prod.id,
        productName: prod.name,
        quantity: 1,
        unit: prod.unit,
        purchasePrice: pPrice,
        grossAmount: raw,
        discountMode: 'percentage',
        discountValue: 0,
        discountAmount: 0,
        taxableAmount: raw,
        gstRate: gst,
        total: roundMoney(raw + tax),
      };
      setPurchaseItems((prev) => [...prev, newItem]);
    }
  };

  const updatePurchaseItemQty = (index: number, newQty: number) => {
    if (newQty <= 0) {
      removePurchaseItem(index);
      return;
    }
    setPurchaseItems((prev) => {
      const copy = [...prev];
      const cur = copy[index];
      const raw = roundMoney(cur.purchasePrice * newQty);
      const discMode = cur.discountMode || 'percentage';
      const discVal = cur.discountValue || 0;
      const discAmt = discMode === 'percentage' ? roundMoney((raw * Math.min(100, discVal)) / 100) : Math.min(raw, roundMoney(discVal));
      const taxable = Math.max(0, roundMoney(raw - discAmt));
      const tax = roundMoney((taxable * cur.gstRate) / 100);
      copy[index] = {
        ...cur,
        quantity: newQty,
        grossAmount: raw,
        discountAmount: discAmt,
        taxableAmount: taxable,
        total: roundMoney(taxable + tax),
      };
      return copy;
    });
  };

  const updatePurchaseItemRate = (index: number, newPrice: number) => {
    setPurchaseItems((prev) => {
      const copy = [...prev];
      const cur = copy[index];
      const cleanPrice = Math.max(0, newPrice);
      const raw = roundMoney(cleanPrice * cur.quantity);
      const discMode = cur.discountMode || 'percentage';
      const discVal = cur.discountValue || 0;
      const discAmt = discMode === 'percentage' ? roundMoney((raw * Math.min(100, discVal)) / 100) : Math.min(raw, roundMoney(discVal));
      const taxable = Math.max(0, roundMoney(raw - discAmt));
      const tax = roundMoney((taxable * cur.gstRate) / 100);
      copy[index] = {
        ...cur,
        purchasePrice: cleanPrice,
        grossAmount: raw,
        discountAmount: discAmt,
        taxableAmount: taxable,
        total: roundMoney(taxable + tax),
      };
      return copy;
    });
  };

  const updatePurchaseItemDiscountMode = (index: number, newMode: DiscountMode) => {
    setPurchaseItems((prev) => {
      const copy = [...prev];
      const cur = copy[index];
      const lineGross = cur.purchasePrice * cur.quantity;
      let newVal = cur.discountValue ?? 0;
      if (newMode === 'percentage' && newVal > 100) newVal = 10;
      if (newMode === 'fixed' && newVal > lineGross) newVal = lineGross;
      copy[index] = {
        ...cur,
        discountMode: newMode,
        discountValue: newVal,
      };
      return copy;
    });
  };

  const updatePurchaseItemDiscountValue = (index: number, val: number) => {
    setPurchaseItems((prev) => {
      const copy = [...prev];
      copy[index] = {
        ...copy[index],
        discountValue: Math.max(0, val),
      };
      return copy;
    });
  };

  const removePurchaseItem = (index: number) => {
    setPurchaseItems((prev) => prev.filter((_, i) => i !== index));
  };

  // Add New Supplier
  const handleCreateSupplierInline = () => {
    if (!newSupName.trim() || !newSupPhone.trim()) {
      alert('Please enter supplier name and phone.');
      return;
    }
    const created = addSupplier({
      businessName: newSupName.trim(),
      ownerName: newSupOwner.trim() || undefined,
      phone: newSupPhone.trim(),
      email: newSupEmail.trim() || undefined,
      gstin: newSupGstin.trim().toUpperCase() || undefined,
      address: newSupAddress.trim() || undefined,
      paymentTerms: newSupTerms || '15 Days',
      outstandingBalance: 0,
      totalPurchases: 0,
    });
    setSelectedSupplierId(created.id);
    setSupplierMode('existing');
  };

  // Create New Product from Purchase
  const handleCreateProductFromPurchase = () => {
    if (!newProdName.trim() || !newProdPurchasePrice || !newProdSellingPrice) {
      alert('Please provide product name, purchase price, and selling price.');
      return;
    }

    const pPrice = Number(newProdPurchasePrice);
    const sPrice = Number(newProdSellingPrice);
    const mrp = newProdMrp ? Number(newProdMrp) : Math.round(sPrice * 1.2);

    const createdProd = addProduct({
      name: newProdName.trim(),
      sku: newProdSku.trim() || 'SKU-' + Date.now().toString().slice(-4),
      barcode: newProdBarcode.trim() || '890' + Date.now().toString().slice(-9),
      category: newProdCategory || 'General',
      brand: newProdBrand.trim() || undefined,
      unit: newProdUnit,
      purchasePrice: pPrice,
      sellingPrice: sPrice,
      mrp,
      stock: 0, // will be increased when purchase is finalized
      openingStock: 0,
      minStockLevel: 5,
      gstRate: newProdGstRate,
      hsnCode: newProdHsn || '9983',
      supplierId: activeSupplier?.id,
      supplierName: activeSupplier?.businessName,
      supplierHistory: activeSupplier?.id
        ? [
            {
              supplierId: activeSupplier.id,
              supplierName: activeSupplier.businessName,
              purchasePrice: pPrice,
              lastPurchaseDate: new Date().toISOString(),
              isPrimary: true,
            },
          ]
        : [],
      images: [],
      status: 'in_stock',
    });

    addExistingProductToPurchase(createdProd);
    setIsNewProdModalOpen(false);
    setNewProdName('');
    setNewProdPurchasePrice('');
    setNewProdSellingPrice('');
  };

  // Save Purchase Final Process (Strict Branch-Wise Isolation + Idempotency)
  const handleSaveFinalPurchase = () => {
    setPurchaseError(null);
    if (!purchaseBranchId || !selectedPurchaseBranch) {
      setPurchaseError('Branch selection is mandatory ("In Which Branch?"). Please select a valid branch before saving.');
      return;
    }
    if (!canAccessBranch(selectedPurchaseBranch.branchId)) {
      setPurchaseError(`Access Denied: You are not authorized to record purchases for ${selectedPurchaseBranch.branchCode} – ${selectedPurchaseBranch.branchName}.`);
      return;
    }
    if (purchaseItems.length === 0) {
      setPurchaseError('Please add at least one purchased product.');
      return;
    }

    let supId = selectedSupplierId;
    let supName = activeSupplier?.businessName || 'Supplier';
    let supGstin = activeSupplier?.gstin || '';

    if (supplierMode === 'new') {
      const supCheck = validateSupplierInput({
        businessName: newSupName.trim(),
        ownerName: newSupOwner.trim() || undefined,
        phone: newSupPhone.trim(),
        email: newSupEmail.trim() || undefined,
        gstin: newSupGstin.trim().toUpperCase() || undefined,
        address: newSupAddress.trim() || undefined,
        paymentTerms: newSupTerms || '15 Days',
        outstandingBalance: 0,
      });
      if (!supCheck.valid) {
        setPurchaseError(Object.values(supCheck.errors)[0] || 'Please complete valid supplier information.');
        return;
      }
      const createdSup = addSupplier({
        businessName: newSupName.trim(),
        ownerName: newSupOwner.trim() || undefined,
        phone: newSupPhone.trim(),
        email: newSupEmail.trim() || undefined,
        gstin: newSupGstin.trim().toUpperCase() || undefined,
        address: newSupAddress.trim() || undefined,
        paymentTerms: newSupTerms || '15 Days',
        outstandingBalance: 0,
        totalPurchases: 0,
      });
      supId = createdSup.id;
      supName = createdSup.businessName;
      supGstin = createdSup.gstin || '';
    }

    const purchaseValidation = validatePurchaseInput({
      supplierId: supId,
      supplierName: supName,
      items: purchaseCalc.computedItems,
      grandTotal: purchaseCalc.grandTotal,
      amountPaid: purchaseCalc.effectivePaid,
      paymentStatus,
    });
    if (!purchaseValidation.valid) {
      setPurchaseError(Object.values(purchaseValidation.errors)[0] || 'Please fix purchase validation errors.');
      return;
    }

    try {
      const targetBr = selectedPurchaseBranch;
      const stockChanges = purchaseCalc.computedItems.map((item) => {
        const prod = products.find((p) => p.id === item.productId);
        const stockBefore = getBranchStock(item.productId, targetBr.branchId);
        const quantityAdded = Number(item.quantity) || 0;
        return {
          productId: item.productId,
          productName: item.productName,
          unit: item.unit || prod?.unit || 'PCS',
          branchCode: targetBr.branchCode,
          branchName: targetBr.branchName,
          stockBefore,
          quantityAdded,
          stockAfter: stockBefore + quantityAdded,
        };
      });

      const branchAddrSnapshot = `${targetBr.address.street}, ${targetBr.address.city}, ${targetBr.address.state} - ${targetBr.address.pinCode}`;

      const saved = addPurchase({
        purchaseNo,
        supplierInvoiceNumber: supplierInvoiceNumber.trim() || purchaseNo,
        branchId: targetBr.branchId,
        branchNameSnapshot: targetBr.branchName,
        branchCodeSnapshot: targetBr.branchCode,
        branchAddressSnapshot: branchAddrSnapshot,
        supplierId: supId,
        supplierName: supName,
        supplierGstin: supGstin,
        date: new Date(purchaseDate).toISOString(),
        purchaseDate: new Date(purchaseDate).toISOString(),
        items: purchaseCalc.computedItems,
        subtotal: purchaseCalc.grossSubtotal,
        itemDiscountTotal: purchaseCalc.itemDiscountsTotal,
        billDiscountMode: purchaseDiscountMode,
        billDiscountValue: Number(purchaseDiscountValue) || 0,
        billDiscountAmount: purchaseCalc.billDiscAmount,
        discount: purchaseCalc.totalDiscount,
        taxableAmount: purchaseCalc.taxableAmount,
        cgstAmount: purchaseCalc.cgstAmount,
        sgstAmount: purchaseCalc.sgstAmount,
        igstAmount: purchaseCalc.igstAmount,
        taxAmount: purchaseCalc.taxAmount,
        otherCharges: purchaseCalc.freightCharges,
        roundOff: purchaseCalc.roundOff,
        grandTotal: purchaseCalc.grandTotal,
        paymentStatus,
        purchaseStatus: 'received',
        paymentMethod,
        amountPaid: purchaseCalc.effectivePaid,
        balanceDue: purchaseCalc.balanceDue,
        notes,
        idempotencyKey,
      });

      // Also notify backend branch stock service (non-blocking)
      fetch('/api/company-branch/purchases/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId: targetBr.companyId || 'biz_01',
          branchId: targetBr.branchId,
          purchaseNo: saved.purchaseNo,
          supplierInvoiceNumber: saved.supplierInvoiceNumber,
          supplierName: supName,
          idempotencyKey,
          items: purchaseCalc.computedItems.map((it) => {
            const pr = products.find((p) => p.id === it.productId);
            return {
              productId: it.productId,
              productName: it.productName,
              sku: pr?.sku || 'SKU',
              hsnCode: it.hsnCode || pr?.hsnCode || '9983',
              unit: it.unit || pr?.unit || 'PCS',
              quantity: it.quantity,
              purchasePrice: it.purchasePrice,
              sellingPrice: pr?.sellingPrice || Math.round(it.purchasePrice * 1.25),
              gstRate: it.gstRate,
            };
          }),
        }),
      }).catch(() => {});

      setHasUnsavedBranchWork(false);
      setLastSavedPurchase({ ...saved, stockChanges });
      setIsSuccessModalOpen(true);
    } catch (err: any) {
      setPurchaseError('Failed to save purchase bill: ' + (err.message || 'Unknown error'));
    }
  };

  const handleResetForNewPurchase = () => {
    setPurchaseItems([]);
    setPurchaseDiscountMode('percentage');
    setPurchaseDiscountValue(0);
    setTradeDiscount(0);
    setFreightCharges(0);
    setSupplierMode('existing');
    setPaymentStatus('paid');
    setAmountPaid('');
    setNotes('');
    setPurchaseBranchId(activeBranch?.branchId || 'br_01_main');
    setPurchaseNo(`PUR-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`);
    setSupplierInvoiceNumber(`SUP-INV-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`);
    setIdempotencyKey(`idem_pur_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
    setCurrentStep(1);
    setIsSuccessModalOpen(false);
    setLastSavedPurchase(null);
  };

  // Steps configuration
  const stepsConfig = [
    { num: 1, label: 'Supplier', icon: Building },
    { num: 2, label: 'Products', icon: Package },
    { num: 3, label: 'Purchase Summary', icon: CreditCard },
    { num: 4, label: 'Review & Save', icon: CheckCircle },
  ];

  return (
    <div className="vy-view-container space-y-4 sm:space-y-6">
      {/* ========================================================================= */}
      {/* 1. PURCHASE BILLS MAIN PAGE (HISTORY & TELEMETRY) */}
      {/* ========================================================================= */}
      {viewMode === 'history' && (
        <div className="space-y-4 sm:space-y-4.5">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 vy-card-surface p-3.5 sm:p-4 rounded-2xl">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <ShoppingCart className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  <span>Purchases &amp; Vendor Bills</span>
                </h1>
                {activeBranch && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/60 text-blue-700 dark:text-blue-300 text-[11px] font-bold">
                    <Building2 className="w-3.5 h-3.5" />
                    <span className="font-mono">{activeBranch.branchCode}</span>
                    <span>– {activeBranch.branchName}</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Branch-isolated inward procurement, supplier ledger payables, and GSTR-2B purchase input tax.
              </p>
            </div>

            <button
              onClick={() => {
                setPurchaseBranchId(activeBranch?.branchId || 'br_01_main');
                setViewMode('create_workflow');
                setCurrentStep(1);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-blue-600/20 transition cursor-pointer self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>New Purchase Bill</span>
            </button>
          </div>

          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
            <div className="p-3 sm:p-3.5 rounded-2xl vy-card-surface">
              <span className="text-[10.5px] font-bold text-slate-500 uppercase tracking-wider">
                Today's Purchases
              </span>
              <p className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-0.5 font-mono">
                {formatCurrency(todayPurchasesTotal)}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">
                {branchFilter === 'active_branch'
                  ? `In ${activeBranch?.branchCode || 'Active Branch'}`
                  : 'Selected branch filter'}
              </p>
            </div>

            <div className="p-3 sm:p-3.5 rounded-2xl vy-card-surface">
              <span className="text-[10.5px] font-bold text-slate-500 uppercase tracking-wider">
                This Month's Inward
              </span>
              <p className="text-lg sm:text-xl font-black text-blue-600 dark:text-blue-400 mt-0.5 font-mono">
                {formatCurrency(monthPurchasesTotal)}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">Current fiscal cycle</p>
            </div>

            <div className="p-3 sm:p-3.5 rounded-2xl vy-card-surface">
              <span className="text-[10.5px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                Pending Supplier Dues
              </span>
              <p className="text-lg sm:text-xl font-black text-amber-600 dark:text-amber-400 mt-0.5 font-mono">
                {formatCurrency(pendingSupplierPayments)}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">Accounts payable balance</p>
            </div>

            <div className="p-3 sm:p-3.5 rounded-2xl vy-card-surface">
              <span className="text-[10.5px] font-bold text-slate-500 uppercase tracking-wider">
                Total Purchase Value
              </span>
              <p className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-0.5 font-mono">
                {formatCurrency(totalPurchaseValueAllTime)}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">Branch procurement value</p>
            </div>
          </div>

          {/* Filter Bar with DateRangeFilter & Branch Filter */}
          <div className="p-3 sm:p-3.5 rounded-2xl vy-card-surface space-y-2.5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <DateRangeFilter value={dateFilter} onChange={setDateFilter} />

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={branchFilter}
                  onChange={(e) => setBranchFilter(e.target.value)}
                  className="py-1.5 px-3 bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 rounded-xl text-xs text-blue-900 dark:text-blue-200 font-bold"
                  title="Filter Purchase Bills by Branch"
                >
                  <option value="active_branch">
                    Active Branch ({activeBranch?.branchCode} – {activeBranch?.branchName})
                  </option>
                  {accessibleBranches.length > 1 && (
                    <option value="all">All Authorized Branches ({accessibleBranches.length})</option>
                  )}
                  {accessibleBranches.map((b) => (
                    <option key={b.branchId} value={b.branchId}>
                      {b.branchCode} – {b.branchName}
                    </option>
                  ))}
                </select>

                <select
                  value={supplierFilter}
                  onChange={(e) => setSupplierFilter(e.target.value)}
                  className="py-1.5 px-3 bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-[#2A3642] rounded-xl text-xs text-slate-900 dark:text-white font-medium"
                >
                  <option value="all">All Suppliers</option>
                  {suppliers.map((s: Supplier) => (
                    <option key={s.id} value={s.id}>
                      {s.businessName}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="py-1.5 px-3 bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-[#2A3642] rounded-xl text-xs text-slate-900 dark:text-white font-medium"
                >
                  <option value="all">All Statuses</option>
                  <option value="paid">Paid</option>
                  <option value="pending">Pending</option>
                  <option value="partially_paid">Partial</option>
                </select>
              </div>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search purchase bills by bill number, vendor name, or GSTIN..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-[#2A3642] rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {/* Mobile Card List (sm:hidden) - Zero horizontal scroll, compact and clean */}
          <div className="sm:hidden space-y-2">
            {filteredPurchases.length === 0 ? (
              <div className="vy-card-surface p-6 rounded-2xl text-center text-slate-400 text-xs">
                No purchase bills found matching current filters.
              </div>
            ) : (
              filteredPurchases.map((pur: Purchase) => (
                <div
                  key={pur.id}
                  onClick={() => setViewingPurchase(pur)}
                  className="vy-card-surface p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold font-mono text-xs text-slate-900 dark:text-white">
                          {pur.purchaseNo}
                        </span>
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-[9.5px] font-mono font-bold">
                          {pur.branchCodeSnapshot || 'KAN-001'} – {pur.branchNameSnapshot || 'Kanpur Main'}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                        {formatDate(pur.date)}
                        {pur.supplierInvoiceNumber ? ` • Vendor Inv: ${pur.supplierInvoiceNumber}` : ''}
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="font-black font-mono text-sm text-slate-900 dark:text-white block">
                        {formatCurrency(pur.grandTotal)}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {pur.items.length} {pur.items.length === 1 ? 'Item' : 'Items'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 dark:border-slate-800/80 text-[11px]">
                    <span className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[170px]">
                      {pur.supplierName}
                    </span>

                    {pur.paymentStatus === 'paid' && (
                      <span className="inline-flex items-center gap-1 text-[9.5px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle className="w-2.5 h-2.5" /> Paid
                      </span>
                    )}
                    {pur.paymentStatus === 'pending' && (
                      <span className="inline-flex items-center gap-1 text-[9.5px] font-bold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400">
                        Pending (₹{pur.balanceDue})
                      </span>
                    )}
                    {pur.paymentStatus === 'partially_paid' && (
                      <span className="inline-flex items-center gap-1 text-[9.5px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
                        Partial (Due: ₹{pur.balanceDue})
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Purchases History Table */}
          <div className="hidden sm:block vy-card-surface rounded-2xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50/90 dark:bg-[#12181F]/90 text-slate-500 uppercase font-semibold text-[10px] border-b border-slate-200 dark:border-[#2A3642]">
                  <tr>
                    <th className="py-2.5 px-3">Bill No. &amp; Date</th>
                    <th className="py-2.5 px-3">Branch (Code &amp; Name)</th>
                    <th className="py-2.5 px-3">Supplier &amp; Vendor Inv</th>
                    <th className="py-2.5 px-3 text-center">Items</th>
                    <th className="py-2.5 px-3 text-right">Taxable</th>
                    <th className="py-2.5 px-3 text-right">Grand Total</th>
                    <th className="py-2.5 px-3">Payment Status</th>
                    <th className="py-2.5 px-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                  {filteredPurchases.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        No purchase bills found matching current filters.
                      </td>
                    </tr>
                  ) : (
                    filteredPurchases.map((pur: Purchase) => (
                      <tr key={pur.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition">
                        <td className="py-2 px-3">
                          <span className="font-bold font-mono text-slate-900 dark:text-white">
                            {pur.purchaseNo}
                          </span>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {formatDate(pur.date)}
                          </div>
                        </td>

                        <td className="py-2 px-3">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/60 text-blue-700 dark:text-blue-300 font-bold text-[10.5px]">
                            <span className="font-mono">{pur.branchCodeSnapshot || 'KAN-001'}</span>
                            <span>– {pur.branchNameSnapshot || 'Kanpur Main'}</span>
                          </span>
                        </td>

                        <td className="py-2 px-3">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {pur.supplierName}
                          </span>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {pur.supplierGstin || 'Unregistered'}
                            {pur.supplierInvoiceNumber ? ` • Inv: ${pur.supplierInvoiceNumber}` : ''}
                          </div>
                        </td>

                        <td className="py-2 px-3 text-center font-bold font-mono text-slate-600 dark:text-slate-400">
                          {pur.items.length} Items
                        </td>

                        <td className="py-2 px-3 text-right font-mono text-slate-600 dark:text-slate-400">
                          {formatCurrency(pur.taxableAmount ?? pur.subtotal)}
                        </td>

                        <td className="py-2 px-3 text-right font-mono font-black text-slate-900 dark:text-white">
                          {formatCurrency(pur.grandTotal)}
                        </td>

                        <td className="py-2 px-3">
                          {pur.paymentStatus === 'paid' && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                              <CheckCircle className="w-3 h-3" /> Paid
                            </span>
                          )}
                          {pur.paymentStatus === 'pending' && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400">
                              Pending (₹{pur.balanceDue})
                            </span>
                          )}
                          {pur.paymentStatus === 'partially_paid' && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
                              Partial (Due: ₹{pur.balanceDue})
                            </span>
                          )}
                        </td>

                        <td className="py-2 px-3 text-center">
                          <button
                            onClick={() => setViewingPurchase(pur)}
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-600 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                            title="View Branch Purchase Bill & GST Details"
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. DEDICATED 4-STEP PURCHASE WORKFLOW */}
      {/* ========================================================================= */}
      {viewMode === 'create_workflow' && (
        <div className="space-y-5">
          {/* Header Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#1E272E] p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-xs">
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                <ShoppingCart className="w-5 sm:w-6 h-5 sm:h-6 text-blue-600 dark:text-blue-400" />
                <span>New Purchase Bill Entry</span>
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Inward procurement workflow with automated inventory stock addition and vendor dues tracking.
              </p>
            </div>

            <button
              onClick={() => setViewMode('history')}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs hover:bg-slate-200 cursor-pointer self-start sm:self-auto"
            >
              Exit to Purchase History
            </button>
          </div>

          {/* HORIZONTAL STEPPER (Ultra-compact open white row on mobile, boxed on desktop) */}
          <div className="bg-white dark:bg-[#1E272E] py-0.5 px-1 sm:p-4 rounded-none sm:rounded-2xl border-0 sm:border sm:border-slate-200 dark:sm:border-[#2A3642] shadow-none sm:shadow-xs">
            <div className="grid grid-cols-4 items-center relative">
              <div className="absolute left-[12.5%] right-[12.5%] top-2.5 sm:top-1/2 sm:-translate-y-1/2 h-0.5 sm:h-1 bg-slate-200 dark:bg-slate-800 -z-0" />
              <div
                className="absolute left-[12.5%] top-2.5 sm:top-1/2 sm:-translate-y-1/2 h-0.5 sm:h-1 bg-blue-600 transition-all duration-300 ease-in-out -z-0"
                style={{
                  width:
                    currentStep === 1
                      ? '0%'
                      : currentStep === 2
                      ? '25%'
                      : currentStep === 3
                      ? '50%'
                      : '75%',
                }}
              />

              {stepsConfig.map((s) => {
                const isCompleted = currentStep > s.num;
                const isCurrent = currentStep === s.num;
                const Icon = s.icon;

                return (
                  <div
                    key={s.num}
                    onClick={() => {
                      if (s.num < currentStep) setCurrentStep(s.num as PurchaseStep);
                    }}
                    className={`flex flex-col items-center relative z-10 ${
                      s.num < currentStep ? 'cursor-pointer' : ''
                    }`}
                  >
                    <div
                      className={`w-5 h-5 sm:w-10 sm:h-10 rounded-full flex items-center justify-center font-bold text-[9px] sm:text-sm transition-all duration-300 ${
                        isCompleted
                          ? 'bg-emerald-600 text-white shadow-xs sm:shadow-md shadow-emerald-500/20'
                          : isCurrent
                          ? 'bg-blue-600 text-white ring-1 sm:ring-4 ring-blue-100 dark:ring-blue-900/40 shadow-xs sm:shadow-md shadow-blue-500/20'
                          : 'bg-white sm:bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {isCompleted ? <Check className="w-2.5 h-2.5 sm:w-5 sm:h-5 stroke-[2.5]" /> : <Icon className="w-2.5 h-2.5 sm:w-4 sm:h-4" />}
                    </div>

                    <span
                      className={`text-[8px] sm:text-xs font-bold mt-0.5 sm:mt-1.5 text-center leading-tight ${
                        isCurrent
                          ? 'text-blue-600 dark:text-blue-400 font-extrabold'
                          : isCompleted
                          ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {s.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {purchaseError && (
            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
              <span>{purchaseError}</span>
              <button
                type="button"
                onClick={() => setPurchaseError(null)}
                className="text-rose-500 hover:text-rose-700 font-bold text-xs cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* STEP 1: SELECT BRANCH & SUPPLIER */}
          {currentStep === 1 && (
            <div className="bg-white dark:bg-[#1E272E] p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-xs space-y-5">
              {/* MANDATORY BRANCH SELECTOR: "In Which Branch?" */}
              <div className="p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border-2 border-blue-500/40 dark:border-blue-700/50 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <label className="text-xs sm:text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Building2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      <span>In Which Branch? (Mandatory Branch Selection) *</span>
                    </label>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                      Stock received from this purchase bill will be added <strong>strictly</strong> to the selected branch's inventory only.
                    </p>
                  </div>
                  {selectedPurchaseBranch && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-blue-600 text-white text-xs font-bold self-start sm:self-auto shadow-xs">
                      <span className="font-mono">{selectedPurchaseBranch.branchCode}</span>
                      <span>– {selectedPurchaseBranch.branchName}</span>
                    </span>
                  )}
                </div>

                {/* Searchable Branch Picker + Supplier Invoice Number + Purchase Date */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      Select Receiving Branch (Code – Name) *
                    </label>
                    <div className="space-y-1.5">
                      <input
                        type="text"
                        value={branchSearchQuery}
                        onChange={(e) => setBranchSearchQuery(e.target.value)}
                        placeholder="Filter branch by code or name (e.g. KAN-001)..."
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-[#1E272E] border border-slate-200 dark:border-slate-700 rounded-lg text-[11px] text-slate-900 dark:text-white"
                      />
                      <select
                        value={purchaseBranchId}
                        onChange={(e) => setPurchaseBranchId(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-[#1E272E] border-2 border-blue-500/60 dark:border-blue-600 rounded-xl text-xs font-bold text-slate-900 dark:text-white"
                      >
                        <option value="" disabled>
                          -- Select Receiving Branch --
                        </option>
                        {accessibleBranches
                          .filter((b) => {
                            const q = branchSearchQuery.trim().toLowerCase();
                            return (
                              !q ||
                              b.branchCode.toLowerCase().includes(q) ||
                              b.branchName.toLowerCase().includes(q) ||
                              (b.city || b.address.city || '').toLowerCase().includes(q)
                            );
                          })
                          .map((b) => (
                            <option key={b.branchId} value={b.branchId}>
                              {b.branchCode} – {b.branchName} ({b.city || b.address.city})
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      Supplier Original Invoice Number *
                    </label>
                    <input
                      type="text"
                      value={supplierInvoiceNumber}
                      onChange={(e) => setSupplierInvoiceNumber(e.target.value)}
                      placeholder="e.g. VENDOR/2025-26/0841"
                      className="w-full px-3 py-2 bg-white dark:bg-[#1E272E] border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-slate-900 dark:text-white"
                    />
                    <span className="block text-[10px] text-slate-500">
                      Internal Voucher No: <strong className="font-mono">{purchaseNo}</strong>
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      Purchase Invoice Date *
                    </label>
                    <input
                      type="date"
                      value={purchaseDate}
                      onChange={(e) => setPurchaseDate(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-[#1E272E] border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-slate-900 dark:text-white"
                    />
                    {selectedPurchaseBranch && (
                      <span className="block text-[10px] text-slate-500 truncate">
                        Receiving Location: {selectedPurchaseBranch.address.street || selectedPurchaseBranch.address.fullAddress}, {selectedPurchaseBranch.address.city}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Building className="w-5 h-5 text-blue-600" />
                  <span>Step 1: Select Supplier / Distributor</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Select an existing registered vendor or add a new supplier profile.
                </p>
              </div>

              {/* Mode Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSupplierMode('existing')}
                  className={`p-4 rounded-xl border text-left transition flex items-center justify-between cursor-pointer ${
                    supplierMode === 'existing'
                      ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30 ring-1 ring-blue-600'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <span className="font-bold text-sm text-slate-900 dark:text-white block">
                      Existing Registered Supplier
                    </span>
                    <span className="text-xs text-slate-500">
                      Choose from {suppliers.length} saved vendors and distributors.
                    </span>
                  </div>
                  {supplierMode === 'existing' && <CheckCircle className="w-5 h-5 text-blue-600 shrink-0" />}
                </button>

                <button
                  type="button"
                  onClick={() => setSupplierMode('new')}
                  className={`p-4 rounded-xl border text-left transition flex items-center justify-between cursor-pointer ${
                    supplierMode === 'new'
                      ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30 ring-1 ring-blue-600'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <span className="font-bold text-sm text-slate-900 dark:text-white block">
                      Add New Supplier Profile
                    </span>
                    <span className="text-xs text-slate-500">
                      Record new vendor with GSTIN, address, and credit terms.
                    </span>
                  </div>
                  {supplierMode === 'new' && <CheckCircle className="w-5 h-5 text-blue-600 shrink-0" />}
                </button>
              </div>

              {/* Existing Suppliers List */}
              {supplierMode === 'existing' && (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={supplierSearchQuery}
                      onChange={(e) => setSupplierSearchQuery(e.target.value)}
                      placeholder="Search supplier by company name, phone, or GSTIN..."
                      className="w-full pl-9 pr-3 py-2 bg-white dark:bg-[#1E272E] border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto">
                    {suppliers
                      .filter((s: Supplier) => {
                        const q = supplierSearchQuery.toLowerCase();
                        return (
                          !q ||
                          s.businessName.toLowerCase().includes(q) ||
                          s.phone.includes(q) ||
                          (s.gstin && s.gstin.toLowerCase().includes(q))
                        );
                      })
                      .map((sup: Supplier) => {
                        const isSelected = selectedSupplierId === sup.id;
                        return (
                          <div
                            key={sup.id}
                            onClick={() => setSelectedSupplierId(sup.id)}
                            className={`p-3 rounded-xl border text-xs cursor-pointer transition ${
                              isSelected
                                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-white font-medium ring-1 ring-blue-600'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E272E]'
                            }`}
                          >
                            <div className="font-bold text-sm truncate">{sup.businessName}</div>
                            <div className="text-slate-500 font-mono text-[11px] mt-0.5">
                              {sup.phone} • {sup.gstin || 'No GSTIN'}
                            </div>
                            {sup.outstandingBalance > 0 && (
                              <div className="mt-1 text-[10px] text-amber-600 font-semibold">
                                Outstanding Due: ₹{sup.outstandingBalance}
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* Add New Supplier Inline Form */}
              {supplierMode === 'new' && (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                        Supplier / Firm Name *
                      </label>
                      <input
                        type="text"
                        value={newSupName}
                        onChange={(e) => setNewSupName(e.target.value)}
                        placeholder="e.g. ABC Electronics Wholesale"
                        className="w-full px-3 py-2 bg-white dark:bg-[#1E272E] border border-slate-200 dark:border-slate-700 rounded-xl"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                        Contact Person
                      </label>
                      <input
                        type="text"
                        value={newSupOwner}
                        onChange={(e) => setNewSupOwner(e.target.value)}
                        placeholder="e.g. Anand Kumar"
                        className="w-full px-3 py-2 bg-white dark:bg-[#1E272E] border border-slate-200 dark:border-slate-700 rounded-xl"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                        Phone Number *
                      </label>
                      <input
                        type="tel"
                        value={newSupPhone}
                        onChange={(e) => setNewSupPhone(e.target.value)}
                        placeholder="Mobile / Office phone"
                        className="w-full px-3 py-2 bg-white dark:bg-[#1E272E] border border-slate-200 dark:border-slate-700 rounded-xl"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                        GSTIN (Optional)
                      </label>
                      <input
                        type="text"
                        value={newSupGstin}
                        onChange={(e) => setNewSupGstin(e.target.value.toUpperCase())}
                        placeholder="15-digit GSTIN"
                        className="w-full px-3 py-2 bg-white dark:bg-[#1E272E] border border-slate-200 dark:border-slate-700 rounded-xl font-mono uppercase"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                        Payment Terms
                      </label>
                      <select
                        value={newSupTerms}
                        onChange={(e) => setNewSupTerms(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-[#1E272E] border border-slate-200 dark:border-slate-700 rounded-xl"
                      >
                        <option value="Immediate">Immediate Payment</option>
                        <option value="7 Days">7 Days Credit</option>
                        <option value="15 Days">15 Days Credit</option>
                        <option value="30 Days">30 Days Credit</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                        Address / City
                      </label>
                      <input
                        type="text"
                        value={newSupAddress}
                        onChange={(e) => setNewSupAddress(e.target.value)}
                        placeholder="Warehouse / Depot Address"
                        className="w-full px-3 py-2 bg-white dark:bg-[#1E272E] border border-slate-200 dark:border-slate-700 rounded-xl"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Navigation */}
              <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    if (!purchaseBranchId || !selectedPurchaseBranch) {
                      setPurchaseError('Please select a valid receiving branch in "In Which Branch?" before continuing.');
                      return;
                    }
                    if (!canAccessBranch(purchaseBranchId)) {
                      setPurchaseError('You are not authorized to record purchases for the selected branch.');
                      return;
                    }
                    if (supplierMode === 'new') {
                      if (!newSupName.trim() || !newSupPhone.trim()) {
                        setPurchaseError('Please fill supplier name and phone.');
                        return;
                      }
                      handleCreateSupplierInline();
                    }
                    setPurchaseError(null);
                    setCurrentStep(2);
                  }}
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm flex items-center gap-2 cursor-pointer shadow-md shadow-blue-600/20"
                >
                  <span>Continue to Add Products ({selectedPurchaseBranch?.branchCode})</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: ADD PURCHASED PRODUCTS */}
          {currentStep === 2 && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-[#1E272E] p-4 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
                <div className="relative flex-1 w-full">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={productCatalogSearch}
                    onChange={(e) => setProductCatalogSearch(e.target.value)}
                    placeholder="Search inventory items to add to purchase..."
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
                  />
                </div>

                <button
                  onClick={() => setIsNewProdModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shrink-0 flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create New Product from Purchase</span>
                </button>
              </div>

              {/* 2-Column Split: Product Catalog and Inward Purchase Table */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Catalog (Left 6 cols) */}
                <div className="lg:col-span-6 bg-white dark:bg-[#1E272E] p-4 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-xs space-y-3">
                  <span className="font-bold text-xs text-slate-500">
                    Existing Inventory Catalog (Click to add to purchase bill)
                  </span>

                  <div className="grid grid-cols-2 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
                    {products
                      .filter((p: Product) => {
                        const q = productCatalogSearch.toLowerCase();
                        return !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
                      })
                      .map((p: Product) => (
                        <div
                          key={p.id}
                          onClick={() => addExistingProductToPurchase(p)}
                          className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-[#12181F] hover:border-blue-500 transition cursor-pointer flex flex-col justify-between"
                        >
                          <div>
                            <p className="font-bold text-xs text-slate-900 dark:text-white truncate">
                              {p.name}
                            </p>
                            <p className="text-[10px] text-slate-500 font-mono mt-0.5">{p.sku}</p>
                          </div>

                          <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center text-xs">
                            <span className="font-black text-slate-900 dark:text-white">
                              Cost: ₹{p.purchasePrice}
                            </span>
                            <span className="text-[10px] text-blue-600 dark:text-blue-400 font-bold font-mono">
                              {selectedPurchaseBranch?.branchCode} Stock: {getBranchStock(p.id, selectedPurchaseBranch?.branchId)}
                            </span>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>

                {/* Purchase Bill Items (Right 6 cols) */}
                <div className="lg:col-span-6 bg-white dark:bg-[#1E272E] p-4 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-xs flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        Purchased Items ({purchaseItems.length})
                      </span>
                      {purchaseItems.length > 0 && (
                        <button
                          onClick={() => setPurchaseItems([])}
                          className="text-[11px] text-rose-500 hover:underline cursor-pointer"
                        >
                          Clear Items
                        </button>
                      )}
                    </div>

                    {purchaseItems.length === 0 ? (
                      <div className="py-12 text-center text-slate-400 text-xs">
                        <Package className="w-8 h-8 mx-auto mb-2 opacity-30" />
                        <p>No products added to this purchase bill yet.</p>
                        <p className="text-[11px] text-slate-500 mt-1">Select from catalog or create a new product above.</p>
                      </div>
                    ) : (
                      <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                        {purchaseItems.map((item, idx) => {
                          const lineGross = roundMoney(item.purchasePrice * item.quantity);
                          const discMode = item.discountMode || 'percentage';
                          const discVal = item.discountValue || 0;
                          const discAmt =
                            discMode === 'percentage'
                              ? roundMoney((lineGross * Math.min(100, discVal)) / 100)
                              : Math.min(lineGross, roundMoney(discVal));
                          const taxable = Math.max(0, roundMoney(lineGross - discAmt));
                          const tax = roundMoney((taxable * item.gstRate) / 100);
                          const total = roundMoney(taxable + tax);

                          return (
                            <div
                              key={item.id}
                              className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800 text-xs space-y-2.5"
                            >
                              <div className="flex justify-between items-start gap-2">
                                <div>
                                  <p className="font-bold text-slate-900 dark:text-white leading-tight">{item.productName}</p>
                                  <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                                    Base Cost: {formatCurrency(item.purchasePrice)} • GST: {item.gstRate}%
                                  </p>
                                  {(() => {
                                    const curStock = getBranchStock(item.productId, selectedPurchaseBranch?.branchId);
                                    const nextStock = curStock + (Number(item.quantity) || 0);
                                    return (
                                      <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 text-[10px] font-mono font-bold">
                                        {selectedPurchaseBranch?.branchCode} Stock: {curStock} → +{item.quantity} = {nextStock} {item.unit || 'PCS'}
                                      </span>
                                    );
                                  })()}
                                </div>
                                <div className="text-right">
                                  <span className="font-black text-sm text-slate-900 dark:text-white font-mono block">
                                    {formatCurrency(total)}
                                  </span>
                                  <span className="text-[10px] text-slate-400 font-mono">
                                    Taxable: {formatCurrency(taxable)}
                                  </span>
                                </div>
                              </div>

                              {/* Controls: Qty, Cost, Discount */}
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-800">
                                {/* Quantity */}
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => updatePurchaseItemQty(idx, item.quantity - 1)}
                                    className="w-7 h-7 rounded-lg bg-slate-200 dark:bg-slate-700 flex items-center justify-center font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-300"
                                  >
                                    -
                                  </button>
                                  <input
                                    type="number"
                                    min={1}
                                    value={item.quantity}
                                    onChange={(e) => updatePurchaseItemQty(idx, Math.max(1, Number(e.target.value)))}
                                    className="w-12 text-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg py-1 font-bold text-slate-900 dark:text-white"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => updatePurchaseItemQty(idx, item.quantity + 1)}
                                    className="w-7 h-7 rounded-lg bg-slate-200 dark:bg-slate-700 flex items-center justify-center font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-300"
                                  >
                                    +
                                  </button>
                                  <span className="text-[10px] text-slate-400 ml-1 font-semibold">{item.unit || 'PCS'}</span>
                                </div>

                                {/* Purchase Rate */}
                                <div className="flex items-center gap-1">
                                  <span className="text-slate-500 text-[11px]">Cost: ₹</span>
                                  <input
                                    type="number"
                                    min={0}
                                    step="0.01"
                                    value={item.purchasePrice}
                                    onChange={(e) => updatePurchaseItemRate(idx, Math.max(0, Number(e.target.value)))}
                                    className="w-20 text-right bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg py-1 px-1.5 font-bold font-mono text-slate-900 dark:text-white"
                                  />
                                </div>

                                {/* Remove Button */}
                                <button
                                  type="button"
                                  onClick={() => removePurchaseItem(idx)}
                                  className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg ml-auto cursor-pointer"
                                  title="Remove item"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>

                              {/* Item-level Purchase Discount Selector (Section 3.C) */}
                              <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                                    Item Discount:
                                  </span>
                                  <DiscountModeSelector
                                    mode={discMode}
                                    onChange={(m) => updatePurchaseItemDiscountMode(idx, m)}
                                    size="sm"
                                  />
                                </div>

                                <div className="flex items-center gap-1.5">
                                  <div className="relative">
                                    <input
                                      type="number"
                                      min={0}
                                      max={discMode === 'percentage' ? 100 : lineGross}
                                      step="0.01"
                                      value={discVal || ''}
                                      onChange={(e) => updatePurchaseItemDiscountValue(idx, Number(e.target.value) || 0)}
                                      placeholder="0"
                                      className="w-20 px-2 py-1 text-right text-xs font-mono font-bold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#0984E3]"
                                    />
                                    <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 font-bold">
                                      {discMode === 'percentage' ? '%' : '₹'}
                                    </span>
                                  </div>

                                  {discAmt > 0 && (
                                    <span className="text-[11px] font-bold font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                                      −{formatCurrency(discAmt)}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    <div className="space-y-1 text-xs">
                      <div className="flex justify-between text-slate-500">
                        <span>Gross Inward Subtotal:</span>
                        <span className="font-mono font-semibold">{formatCurrency(purchaseCalc.grossSubtotal)}</span>
                      </div>
                      {purchaseCalc.itemDiscountsTotal > 0 && (
                        <div className="flex justify-between text-emerald-600 font-semibold">
                          <span>Item Discounts:</span>
                          <span className="font-mono">−{formatCurrency(purchaseCalc.itemDiscountsTotal)}</span>
                        </div>
                      )}
                      <div className="flex justify-between pt-1 border-t border-slate-200/60 dark:border-slate-800 font-bold text-slate-800 dark:text-slate-200">
                        <span>Net Eligible Inward Base:</span>
                        <span className="text-base text-blue-600 dark:text-blue-400 font-mono">
                          {formatCurrency(purchaseCalc.eligibleBaseForBillDisc)}
                        </span>
                      </div>
                    </div>

                    <div className="flex justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setCurrentStep(1)}
                        className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs"
                      >
                        Back to Supplier
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (purchaseItems.length === 0) {
                            alert('Please add at least one product.');
                            return;
                          }
                          setCurrentStep(3);
                        }}
                        disabled={purchaseItems.length === 0}
                        className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm disabled:opacity-40 shadow-xs cursor-pointer"
                      >
                        Continue to Summary
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: PURCHASE SUMMARY & PAYMENT MODE */}
          {currentStep === 3 && (
            <div className="bg-white dark:bg-[#1E272E] p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-xs space-y-6">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-blue-600" />
                  <span>Step 3: Purchase Summary, Discounts & ITC Tax</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Configure supplier trade discounts, additional bill discounts, freight and record payment settlement.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
                {/* Left Column (7 cols): Purchase Discounts & Breakdown */}
                <div className="lg:col-span-7 space-y-4">
                  {/* Additional Purchase Bill Discount (Section 3.C) */}
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider block">
                          Additional Purchase Discount
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Base Amount: <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{formatCurrency(purchaseCalc.eligibleBaseForBillDisc)}</span>
                        </span>
                      </div>

                      <DiscountModeSelector
                        mode={purchaseDiscountMode}
                        onChange={(m) => setPurchaseDiscountMode(m)}
                        size="sm"
                      />
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1">
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          {purchaseDiscountMode === 'fixed' ? 'Discount Amount (₹)' : 'Discount Rate (%)'}
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            min={0}
                            max={purchaseDiscountMode === 'percentage' ? 100 : purchaseCalc.eligibleBaseForBillDisc}
                            step="0.01"
                            value={purchaseDiscountValue === 0 ? '' : purchaseDiscountValue}
                            onChange={(e) => setPurchaseDiscountValue(e.target.value === '' ? 0 : Number(e.target.value))}
                            placeholder="0"
                            className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-slate-900 dark:text-white"
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                            {purchaseDiscountMode === 'fixed' ? '₹' : '%'}
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0 pt-0 sm:pt-4">
                        <span className="text-[11px] text-slate-500 block">Deduction:</span>
                        <span className="text-sm font-black font-mono text-emerald-600 dark:text-emerald-400">
                          −{formatCurrency(purchaseCalc.billDiscAmount)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Supplier Trade Discount & Freight Charges */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800 space-y-1.5">
                      <label className="font-semibold text-slate-600 dark:text-slate-400 block text-[11px]">
                        Supplier Trade Discount (₹)
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={tradeDiscount === 0 ? '' : tradeDiscount}
                          onChange={(e) => setTradeDiscount(e.target.value === '' ? 0 : Number(e.target.value))}
                          placeholder="0.00"
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-white"
                        />
                        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                          ₹
                        </span>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800 space-y-1.5">
                      <label className="font-semibold text-slate-600 dark:text-slate-400 block text-[11px]">
                        Inward Freight / Cartage (₹)
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={freightCharges === 0 ? '' : freightCharges}
                          onChange={(e) => setFreightCharges(e.target.value === '' ? 0 : Number(e.target.value))}
                          placeholder="0.00"
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-white"
                        />
                        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                          ₹
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Purchase Audit Breakdown Card */}
                  <div className="p-4 rounded-2xl bg-white dark:bg-[#1E272E] border border-slate-200 dark:border-[#2A3642] space-y-2 text-xs shadow-xs">
                    <span className="font-bold uppercase tracking-wider text-slate-400 text-[10px] block border-b border-slate-100 dark:border-slate-800 pb-1.5">
                      Structured Procurement Audit
                    </span>

                    <div className="flex justify-between py-1 text-slate-600 dark:text-slate-300">
                      <span>1. Gross Items Subtotal:</span>
                      <span className="font-mono font-semibold">{formatCurrency(purchaseCalc.grossSubtotal)}</span>
                    </div>

                    {purchaseCalc.itemDiscountsTotal > 0 && (
                      <div className="flex justify-between py-1 text-emerald-600">
                        <span>2. Item-Level Discounts:</span>
                        <span className="font-mono">−{formatCurrency(purchaseCalc.itemDiscountsTotal)}</span>
                      </div>
                    )}

                    {purchaseCalc.billDiscAmount > 0 && (
                      <div className="flex justify-between py-1 text-emerald-600">
                        <span>3. Additional Bill Discount:</span>
                        <span className="font-mono">−{formatCurrency(purchaseCalc.billDiscAmount)}</span>
                      </div>
                    )}

                    {purchaseCalc.tradeDiscAmount > 0 && (
                      <div className="flex justify-between py-1 text-emerald-600">
                        <span>4. Supplier Trade Discount:</span>
                        <span className="font-mono">−{formatCurrency(purchaseCalc.tradeDiscAmount)}</span>
                      </div>
                    )}

                    <div className="flex justify-between py-1 border-t border-slate-100 dark:border-slate-800 font-bold text-slate-800 dark:text-slate-200">
                      <span>5. Taxable Inward Turnover:</span>
                      <span className="font-mono">{formatCurrency(purchaseCalc.taxableAmount)}</span>
                    </div>

                    <div className="flex justify-between py-1 text-blue-600 dark:text-blue-400 font-semibold">
                      <span>
                        6. Inward Input GST ({purchaseCalc.isInterState ? 'Inter-State IGST' : 'Intra-State CGST + SGST'}):
                      </span>
                      <span className="font-mono">+{formatCurrency(purchaseCalc.taxAmount)}</span>
                    </div>
                    {!purchaseCalc.isInterState ? (
                      <div className="pl-3 space-y-0.5 text-[11px] text-slate-500 font-mono">
                        <div className="flex justify-between">
                          <span>• Central GST (CGST Input):</span>
                          <span>{formatCurrency(purchaseCalc.cgstAmount)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>• State GST (SGST Input):</span>
                          <span>{formatCurrency(purchaseCalc.sgstAmount)}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="pl-3 space-y-0.5 text-[11px] text-slate-500 font-mono">
                        <div className="flex justify-between">
                          <span>• Integrated GST (IGST Input):</span>
                          <span>{formatCurrency(purchaseCalc.igstAmount)}</span>
                        </div>
                      </div>
                    )}

                    {purchaseCalc.freightCharges > 0 && (
                      <div className="flex justify-between py-1 text-slate-500">
                        <span>7. Freight / Delivery Charges:</span>
                        <span className="font-mono">+{formatCurrency(purchaseCalc.freightCharges)}</span>
                      </div>
                    )}

                    {purchaseCalc.roundOff !== 0 && (
                      <div className="flex justify-between py-1 text-slate-500">
                        <span>8. Round Off Adjustment:</span>
                        <span className="font-mono">
                          {purchaseCalc.roundOff > 0 ? `+${formatCurrency(purchaseCalc.roundOff)}` : formatCurrency(purchaseCalc.roundOff)}
                        </span>
                      </div>
                    )}

                    {/* GRAND TOTAL BOX */}
                    <div className="mt-2 p-3.5 rounded-xl border-2 border-[#0984E3] bg-[#F0F7FD] dark:bg-[#152332] flex justify-between items-center text-sm font-black text-[#0984E3] dark:text-[#00CEC9]">
                      <span>GRAND INWARD TOTAL</span>
                      <span className="text-lg font-mono">{formatCurrency(purchaseCalc.grandTotal)}</span>
                    </div>
                  </div>
                </div>

                {/* Right Column (5 cols): Payment Settlement */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="p-4 rounded-2xl bg-white dark:bg-[#1E272E] border border-slate-200 dark:border-[#2A3642] shadow-xs space-y-4">
                    <span className="font-bold uppercase tracking-wider text-slate-400 text-[10px] block border-b border-slate-100 dark:border-slate-800 pb-2">
                      Payment Settlement & Terms
                    </span>

                    <div>
                      <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                        Payment Settlement Status
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => setPaymentStatus('paid')}
                          className={`p-2.5 rounded-xl border font-bold text-center cursor-pointer ${
                            paymentStatus === 'paid'
                              ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 ring-1 ring-emerald-600'
                              : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          Fully Paid
                        </button>

                        <button
                          type="button"
                          onClick={() => setPaymentStatus('pending')}
                          className={`p-2.5 rounded-xl border font-bold text-center cursor-pointer ${
                            paymentStatus === 'pending'
                              ? 'border-rose-600 bg-rose-50 dark:bg-rose-950/40 text-rose-600 ring-1 ring-rose-600'
                              : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          Pending / Due
                        </button>

                        <button
                          type="button"
                          onClick={() => setPaymentStatus('partially_paid')}
                          className={`p-2.5 rounded-xl border font-bold text-center cursor-pointer ${
                            paymentStatus === 'partially_paid'
                              ? 'border-amber-600 bg-amber-50 dark:bg-amber-950/40 text-amber-600 ring-1 ring-amber-600'
                              : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          Partial Pay
                        </button>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-700 dark:text-slate-300">Amount Paid Now (₹):</span>
                        <input
                          type="number"
                          min={0}
                          max={purchaseCalc.grandTotal}
                          step="0.01"
                          value={amountPaid === '' ? (paymentStatus === 'paid' ? purchaseCalc.grandTotal : paymentStatus === 'pending' ? 0 : '') : amountPaid}
                          onChange={(e) => setAmountPaid(e.target.value === '' ? '' : Number(e.target.value))}
                          placeholder={String(purchaseCalc.grandTotal)}
                          className="w-28 px-2 py-1 bg-white dark:bg-[#1E272E] border border-slate-300 dark:border-slate-700 rounded-lg font-bold font-mono text-right text-slate-900 dark:text-white"
                        />
                      </div>
                      <div className="flex justify-between items-center text-slate-600 dark:text-slate-400 pt-1 border-t border-slate-200/60 dark:border-slate-800">
                        <span>Balance Payable to Supplier:</span>
                        <span className={`font-mono font-bold ${purchaseCalc.balanceDue > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                          {formatCurrency(purchaseCalc.balanceDue)}
                        </span>
                      </div>
                    </div>

                    {purchaseCalc.balanceDue > 0 && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-300 italic">
                        Balance due of {formatCurrency(purchaseCalc.balanceDue)} will be automatically added to {activeSupplier?.businessName}'s payable ledger.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Navigation */}
              <div className="flex justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setCurrentStep(2)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs cursor-pointer"
                >
                  Back to Products
                </button>

                <button
                  type="button"
                  onClick={() => setCurrentStep(4)}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-xs cursor-pointer"
                >
                  Continue to Review & Save
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: REVIEW & SAVE */}
          {currentStep === 4 && (
            <div className="bg-white dark:bg-[#1E272E] p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-xs space-y-5">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex justify-between items-center">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-emerald-600" />
                    <span>Step 4: Review Purchase & Confirm</span>
                  </h2>
                  <p className="text-xs text-slate-500">
                    Verify supplier, discounts, and item quantities before updating store inventory.
                  </p>
                </div>

                <div className="text-right">
                  <span className="text-[10px] text-slate-400 font-mono block">Bill No:</span>
                  <span className="font-mono font-bold text-xs text-blue-600">{purchaseNo}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/60">
                  <span className="text-blue-600 dark:text-blue-400 font-bold block mb-1">Receiving Branch</span>
                  <p className="font-black text-slate-900 dark:text-white text-sm font-mono">
                    {selectedPurchaseBranch?.branchCode} – {selectedPurchaseBranch?.branchName}
                  </p>
                  <p className="text-slate-500 text-[11px] mt-0.5">
                    {selectedPurchaseBranch?.address.street || selectedPurchaseBranch?.address.fullAddress}, {selectedPurchaseBranch?.address.city}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500 font-semibold block mb-1">Supplier &amp; Invoice</span>
                  <p className="font-bold text-slate-900 dark:text-white text-sm">{activeSupplier?.businessName}</p>
                  <p className="text-slate-500 font-mono mt-0.5 text-[11px]">
                    Vendor Inv: {supplierInvoiceNumber || purchaseNo}
                  </p>
                  {activeSupplier?.gstin && <p className="text-slate-400 font-mono text-[10px]">GSTIN: {activeSupplier.gstin}</p>}
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500 font-semibold block mb-1">Procurement Summary</span>
                  <p className="font-bold text-slate-900 dark:text-white text-sm">
                    {purchaseItems.length} Products
                  </p>
                  <p className="text-slate-500 mt-0.5 font-mono">
                    Taxable: {formatCurrency(purchaseCalc.taxableAmount)} • ITC: {formatCurrency(purchaseCalc.taxAmount)}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500 font-semibold block mb-1">Payment Status</span>
                  <p className="font-bold text-emerald-600 uppercase text-sm">
                    {paymentStatus} ({formatCurrency(purchaseCalc.effectivePaid)})
                  </p>
                  {purchaseCalc.balanceDue > 0 ? (
                    <p className="text-amber-600 font-semibold mt-0.5 font-mono">Due: {formatCurrency(purchaseCalc.balanceDue)}</p>
                  ) : (
                    <p className="text-slate-500 mt-0.5">Fully Settled</p>
                  )}
                </div>
              </div>

              {/* Items Table with Discounts, Branch Stock Impact & Taxable Base */}
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 dark:bg-[#12181F] text-slate-500 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-2.5 px-3">Product</th>
                      <th className="py-2.5 px-3 text-right">Qty Added</th>
                      <th className="py-2.5 px-3 text-center">
                        {selectedPurchaseBranch?.branchCode} Branch Stock Impact
                      </th>
                      <th className="py-2.5 px-3 text-right">Cost Rate</th>
                      <th className="py-2.5 px-3 text-right">Disc</th>
                      <th className="py-2.5 px-3 text-right">Taxable</th>
                      <th className="py-2.5 px-3 text-right">GST %</th>
                      <th className="py-2.5 px-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                    {purchaseCalc.computedItems.map((item) => {
                      const curStock = getBranchStock(item.productId, selectedPurchaseBranch?.branchId);
                      const afterStock = curStock + (Number(item.quantity) || 0);
                      return (
                        <tr key={item.id}>
                          <td className="py-2.5 px-3 font-semibold">{item.productName}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600">
                            +{item.quantity} {item.unit}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono text-[11px]">
                            <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50 font-bold">
                              {selectedPurchaseBranch?.branchCode}: {curStock} → {afterStock} {item.unit}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">{formatCurrency(item.purchasePrice)}</td>
                          <td className="py-2.5 px-3 text-right text-emerald-600 font-mono">
                            {item.discountAmount > 0 ? (
                              <span>
                                −{formatCurrency(item.discountAmount)}
                                <span className="block text-[9px] text-slate-400">
                                  ({item.discountMode === 'fixed' ? 'Fixed' : `${item.discountValue}%`})
                                </span>
                              </span>
                            ) : (
                              '-'
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">{formatCurrency(item.taxableAmount)}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-500">{item.gstRate}%</td>
                          <td className="py-2.5 px-3 text-right font-bold font-mono">{formatCurrency(item.total)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setCurrentStep(3)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs cursor-pointer"
                >
                  Back to Summary
                </button>

                <button
                  type="button"
                  onClick={handleSaveFinalPurchase}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-sm flex items-center gap-2 shadow-lg shadow-emerald-600/30 cursor-pointer"
                >
                  <CheckCircle className="w-5 h-5" />
                  <span>Save Purchase Bill ({formatCurrency(purchaseCalc.grandTotal)})</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUCCESS MODAL FOR PURCHASE BILL */}
      {/* ========================================================================= */}
      {isSuccessModalOpen && lastSavedPurchase && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1E272E] border border-slate-200 dark:border-[#2A3642] rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-5 text-center text-xs animate-in zoom-in-95 max-h-[90vh] overflow-y-auto">
            <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center">
              <Check className="w-8 h-8 stroke-[3]" />
            </div>

            <div className="space-y-1">
              <h3 className="text-xl font-black text-slate-900 dark:text-white">
                ✓ Purchase Saved &amp; Stock Increased
              </h3>
              <p className="text-slate-500">
                Inventory stock automatically increased, vendor payable recorded, and GST inputs updated.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800 space-y-2 text-left">
              <div className="flex justify-between">
                <span className="text-slate-500">Receiving Branch:</span>
                <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                  {lastSavedPurchase.branchCodeSnapshot} – {lastSavedPurchase.branchNameSnapshot}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Purchase Bill No:</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {lastSavedPurchase.purchaseNo}
                </span>
              </div>
              {lastSavedPurchase.supplierInvoiceNumber && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Vendor Invoice No:</span>
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                    {lastSavedPurchase.supplierInvoiceNumber}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">Supplier:</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {lastSavedPurchase.supplierName}
                </span>
              </div>
              <div className="flex justify-between font-bold text-sm pt-2 border-t border-slate-200/60 dark:border-slate-800">
                <span className="text-slate-900 dark:text-white">Total Amount:</span>
                <span className="text-blue-600 dark:text-blue-400">
                  ₹{lastSavedPurchase.grandTotal.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {Array.isArray(lastSavedPurchase.stockChanges) && lastSavedPurchase.stockChanges.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-left space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                    Automatic Inventory Stock Increase (+Stock)
                  </span>
                  <span className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
                    {lastSavedPurchase.stockChanges.length} Item(s)
                  </span>
                </div>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {lastSavedPurchase.stockChanges.map((sc: any, idx: number) => (
                    <div
                      key={`${sc.productId}_${idx}`}
                      className="flex items-center justify-between text-[11px] bg-white dark:bg-[#182026] px-2.5 py-1.5 rounded-lg border border-emerald-200/60 dark:border-emerald-800/40"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-200 truncate mr-2">
                        {sc.productName}
                      </span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                        {sc.stockBefore} + {sc.quantityAdded} = {sc.stockAfter} {sc.unit}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => {
                  setIsSuccessModalOpen(false);
                  setActiveView('inventory');
                }}
                className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
              >
                View Inventory Stock
              </button>

              <button
                onClick={handleResetForNewPurchase}
                className="py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
              >
                New Purchase
              </button>
            </div>
            <button
              onClick={() => setViewMode('history')}
              className="w-full py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Back to Purchase History
            </button>
          </div>
        </div>
      )}

      {/* CREATE NEW PRODUCT MODAL */}
      {isNewProdModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1E272E] border border-slate-200 dark:border-[#2A3642] rounded-2xl p-5 max-w-lg w-full shadow-2xl space-y-3.5 text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <span className="font-bold text-sm text-slate-900 dark:text-white">
                Create New Product from Purchase
              </span>
              <button onClick={() => setIsNewProdModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-semibold mb-1">Product Name *</label>
                <input
                  type="text"
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  placeholder="e.g. Fast Charging 65W GaN Type-C Adapter"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">SKU</label>
                  <input
                    type="text"
                    value={newProdSku}
                    onChange={(e) => setNewProdSku(e.target.value)}
                    placeholder="PWR-65W-GAN"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-700 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Barcode (EAN/UPC)</label>
                  <input
                    type="text"
                    value={newProdBarcode}
                    onChange={(e) => setNewProdBarcode(e.target.value)}
                    placeholder="890123456002"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-700 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold mb-1">Purchase Cost (₹) *</label>
                  <input
                    type="number"
                    value={newProdPurchasePrice}
                    onChange={(e) => setNewProdPurchasePrice(Number(e.target.value))}
                    placeholder="120"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-700 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Selling Price (₹) *</label>
                  <input
                    type="number"
                    value={newProdSellingPrice}
                    onChange={(e) => setNewProdSellingPrice(Number(e.target.value))}
                    placeholder="199"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-700 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">MRP (₹)</label>
                  <input
                    type="number"
                    value={newProdMrp}
                    onChange={(e) => setNewProdMrp(Number(e.target.value))}
                    placeholder="249"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-700 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">GST Rate %</label>
                  <select
                    value={newProdGstRate}
                    onChange={(e) => setNewProdGstRate(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    <option value={0}>0%</option>
                    <option value={5}>5%</option>
                    <option value={12}>12%</option>
                    <option value={18}>18%</option>
                    <option value={28}>28%</option>
                  </select>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-semibold">HSN Code</label>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!newProdName.trim()) return;
                        try {
                          const res = await fetch('/api/ai/hsn-lookup', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              productName: newProdName.trim(),
                              category: newProdCategory,
                              sellingPrice: Number(newProdSellingPrice) || 0,
                            }),
                          });
                          if (res.ok) {
                            const data = await res.json();
                            if (data?.result) {
                              if (data.result.hsnCode) setNewProdHsn(data.result.hsnCode);
                              if (typeof data.result.gstRate === 'number') {
                                setNewProdGstRate(data.result.gstRate);
                              }
                              if (data.result.category) setNewProdCategory(data.result.category);
                              if (data.result.unitSuggestion) {
                                setNewProdUnit(data.result.unitSuggestion);
                              }
                            }
                          }
                        } catch {
                          // ignore
                        }
                      }}
                      className="px-2 py-0.5 rounded bg-purple-100 hover:bg-purple-200 text-purple-700 text-[10px] font-extrabold transition cursor-pointer"
                    >
                      ✨ AI Find HSN
                    </button>
                  </div>
                  <input
                    type="text"
                    value={newProdHsn}
                    onChange={(e) => setNewProdHsn(e.target.value)}
                    placeholder="85044030"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-700 rounded-xl font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsNewProdModalOpen(false)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateProductFromPurchase}
                className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold"
              >
                Create &amp; Add to Bill
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* BRANCH PURCHASE BILL DETAIL & GST PRINT PREVIEW MODAL */}
      {/* ========================================================================= */}
      {viewingPurchase && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1E272E] border border-slate-200 dark:border-[#2A3642] rounded-2xl p-5 sm:p-6 max-w-2xl w-full shadow-2xl space-y-4 text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-md bg-blue-600 text-white font-mono font-bold text-[11px]">
                    {viewingPurchase.branchCodeSnapshot || 'KAN-001'}
                  </span>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    {viewingPurchase.branchNameSnapshot || 'Kanpur Main'} — Purchase Bill Record
                  </h3>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Branch Location: {viewingPurchase.branchAddressSnapshot || '128/45 Kidwai Nagar, Kanpur, UP'}
                </p>
              </div>
              <button
                onClick={() => setViewingPurchase(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800">
              <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">Supplier Details</span>
                <p className="font-bold text-sm text-slate-900 dark:text-white">{viewingPurchase.supplierName}</p>
                <p className="font-mono text-[11px] text-slate-500">
                  GSTIN: {viewingPurchase.supplierGstin || 'Unregistered Vendor'}
                </p>
                <p className="font-mono text-[11px] text-blue-600 dark:text-blue-400 font-bold">
                  Supplier Original Invoice No: {viewingPurchase.supplierInvoiceNumber || viewingPurchase.purchaseNo}
                </p>
              </div>

              <div className="space-y-1 sm:text-right">
                <span className="text-[10px] font-bold uppercase text-slate-400">Branch Inward Voucher</span>
                <p className="font-mono font-bold text-sm text-slate-900 dark:text-white">
                  Voucher No: {viewingPurchase.purchaseNo}
                </p>
                <p className="font-mono text-[11px] text-slate-500">
                  Purchase Date: {formatDate(viewingPurchase.purchaseDate || viewingPurchase.date)}
                </p>
                <p className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
                  Branch: {viewingPurchase.branchCodeSnapshot || 'KAN-001'} – {viewingPurchase.branchNameSnapshot || 'Kanpur Main'}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 dark:bg-[#12181F] text-slate-500 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2 px-3">Item &amp; HSN</th>
                    <th className="py-2 px-3 text-right">Qty</th>
                    <th className="py-2 px-3 text-right">Cost</th>
                    <th className="py-2 px-3 text-right">Taxable</th>
                    <th className="py-2 px-3 text-right">GST</th>
                    <th className="py-2 px-3 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {viewingPurchase.items.map((it) => (
                    <tr key={it.id}>
                      <td className="py-2 px-3">
                        <span className="font-semibold text-slate-900 dark:text-white block">{it.productName}</span>
                        {it.hsnCode && <span className="text-[10px] font-mono text-slate-400">HSN: {it.hsnCode}</span>}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold">
                        {it.quantity} {it.unit || 'PCS'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono">{formatCurrency(it.purchasePrice)}</td>
                      <td className="py-2 px-3 text-right font-mono">{formatCurrency(it.taxableAmount ?? it.total)}</td>
                      <td className="py-2 px-3 text-right font-mono text-slate-500">
                        {it.gstRate}% ({formatCurrency(it.taxAmount ?? ((it.cgstAmount || 0) + (it.sgstAmount || 0) + (it.igstAmount || 0)))})
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold">{formatCurrency(it.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 space-y-1">
                <span className="text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-300">
                  Branch Stock Isolation Audit
                </span>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  All inward quantities on this bill were credited exclusively to{' '}
                  <strong className="font-mono">{viewingPurchase.branchCodeSnapshot || 'KAN-001'}</strong> (
                  {viewingPurchase.branchNameSnapshot || 'Kanpur Main'}).
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800 space-y-1 font-mono text-xs">
                <div className="flex justify-between text-slate-500">
                  <span>Taxable Amount:</span>
                  <span>{formatCurrency(viewingPurchase.taxableAmount ?? viewingPurchase.subtotal)}</span>
                </div>
                {(viewingPurchase.cgstAmount || 0) > 0 && (
                  <div className="flex justify-between text-slate-500">
                    <span>CGST + SGST Input:</span>
                    <span>
                      {formatCurrency(viewingPurchase.cgstAmount || 0)} + {formatCurrency(viewingPurchase.sgstAmount || 0)}
                    </span>
                  </div>
                )}
                {(viewingPurchase.igstAmount || 0) > 0 && (
                  <div className="flex justify-between text-slate-500">
                    <span>IGST Input:</span>
                    <span>{formatCurrency(viewingPurchase.igstAmount || 0)}</span>
                  </div>
                )}
                <div className="flex justify-between font-black text-slate-900 dark:text-white pt-1 border-t border-slate-200 dark:border-slate-700 text-sm">
                  <span>Grand Total:</span>
                  <span>{formatCurrency(viewingPurchase.grandTotal)}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
              >
                Print Branch Purchase Voucher
              </button>
              <button
                type="button"
                onClick={() => setViewingPurchase(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
