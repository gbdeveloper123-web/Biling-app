import React, { useState, useMemo, useEffect } from 'react';
import {
  FileSpreadsheet,
  Plus,
  Search,
  Printer,
  Share2,
  CheckCircle2,
  Clock,
  Copy,
  Trash2,
  Edit3,
  ArrowRight,
  FileCheck,
  Sparkles,
  User,
  UserPlus,
  Package,
  X,
  Check,
  AlertTriangle,
  Info,
  Building2,
  Calendar,
  Send,
  XCircle,
  Download,
  CreditCard,
  QrCode,
  DollarSign,
  Eye,
  ArrowLeft,
  ChevronRight,
  Store,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import {
  Quotation,
  QuotationStatus,
  QuotationDocumentType,
  InvoiceItem,
  DiscountMode,
  PaymentMethod,
  Product,
} from '../types';
import {
  formatCurrency,
  formatDate,
  INDIAN_STATES,
  numberToIndianWords,
} from '../utils/formatters';
import {
  calculateBill,
  computeLineItem,
} from '../utils/billingCalculator';
import {
  generateQuotationPdfHtml,
  buildQuotationWhatsAppMessage,
  exportHtmlDocumentAsPdf,
  triggerWhatsAppLinkLaunch,
  recordWhatsAppCommunicationLog,
} from '../utils/whatsappService';
import {
  DateRangeFilter,
  INITIAL_DATE_RANGE,
  DateRangeState,
  matchesDateRange,
} from '../components/DateRangeFilter';
import {
  celebrateTaskCompletion,
  playClickSound,
} from '../utils/motion';
import { VyaparisePdfFooter } from '../utils/pdfBranding';
import { downloadFilesAsZip, FileToZip } from '../utils/zipDownloader';

export const QuotationsView: React.FC = () => {
  const {
    quotations,
    products,
    customers,
    business,
    createQuotation,
    updateQuotation,
    updateQuotationStatus,
    deleteQuotation,
    duplicateQuotation,
    convertQuotationToInvoice,
    addCustomer,
    setSelectedInvoiceForPrint,
    setActiveView,
  } = useShop();

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [docTypeFilter, setDocTypeFilter] = useState<'all' | QuotationDocumentType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | QuotationStatus>('all');
  const [dateFilter, setDateFilter] = useState<DateRangeState>(INITIAL_DATE_RANGE);
  const [showGuideBanner, setShowGuideBanner] = useState<boolean>(true);

  // Builder Modal State (Create / Edit Quotation)
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [editingQuotationId, setEditingQuotationId] = useState<string | null>(null);
  const [builderStep, setBuilderStep] = useState<'select_customer_type' | 'customer_action' | 'quote_items'>('select_customer_type');

  // Builder Form Fields
  const [documentType, setDocumentType] = useState<QuotationDocumentType>('quotation');
  const [quotationNo, setQuotationNo] = useState('');
  const [quotationDate, setQuotationDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [validityDays, setValidityDays] = useState<number>(15);
  const [validUntilDate, setValidUntilDate] = useState(() =>
    new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0]
  );
  const [subject, setSubject] = useState('');
  const [referenceNo, setReferenceNo] = useState('');

  // Customer selection inside Builder
  const [customerMode, setCustomerMode] = useState<'existing' | 'walk_in' | 'new'>('existing');
  const [registeredCustomerSearch, setRegisteredCustomerSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [walkInGstin, setWalkInGstin] = useState('');
  const [walkInAddress, setWalkInAddress] = useState('');
  const [walkInStateCode, setWalkInStateCode] = useState(business.stateCode || '27');

  // + Add New Party Modal State
  const [isNewPartyModalOpen, setIsNewPartyModalOpen] = useState(false);
  const [newPartyName, setNewPartyName] = useState('');
  const [newPartyPhone, setNewPartyPhone] = useState('');
  const [newPartyEmail, setNewPartyEmail] = useState('');
  const [newPartyAddress, setNewPartyAddress] = useState('');
  const [newPartyGstin, setNewPartyGstin] = useState('');
  const [newPartyStateCode, setNewPartyStateCode] = useState(business.stateCode || '27');
  const [newPartyError, setNewPartyError] = useState<string | null>(null);

  // Items & Pricing inside Builder
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const [billDiscountMode, setBillDiscountMode] = useState<DiscountMode>('percentage');
  const [billDiscountValue, setBillDiscountValue] = useState<number | ''>(0);
  const [otherCharges, setOtherCharges] = useState<number | ''>(0);
  const [roundOffEnabled, setRoundOffEnabled] = useState<boolean>(true);
  const [notes, setNotes] = useState('');
  const [terms, setTerms] = useState(
    '1. Prices quoted are valid until the validity date mentioned above.\n2. 50% advance payment upon order confirmation; balance before dispatch.\n3. Goods carry standard manufacturer warranty.'
  );

  // Custom Non-Catalog Item Adder inside Builder
  const [customItemName, setCustomItemName] = useState('');
  const [customItemHsn, setCustomItemHsn] = useState('9983');
  const [customItemQty, setCustomItemQty] = useState<number | ''>(1);
  const [customItemUnit, setCustomItemUnit] = useState('PCS');
  const [customItemPrice, setCustomItemPrice] = useState<number | ''>('');
  const [customItemGst, setCustomItemGst] = useState<number>(18);

  // Preview & Print Modal State
  const [previewQuotation, setPreviewQuotation] = useState<Quotation | null>(null);

  // Convert to Invoice Modal State
  const [convertModalQuotation, setConvertModalQuotation] = useState<Quotation | null>(null);
  const [convertPaymentMethod, setConvertPaymentMethod] = useState<PaymentMethod>('upi');
  const [convertAmountPaid, setConvertAmountPaid] = useState<number | ''>('');
  const [openInvoicePrintAfterConvert, setOpenInvoicePrintAfterConvert] = useState<boolean>(true);

  // Listen for global event from QuickAddModal / POS / Dashboard
  useEffect(() => {
    const handleOpenCreate = () => {
      handleOpenNewQuotation('quotation');
    };
    window.addEventListener('vyaparise_open_create_quotation', handleOpenCreate);
    return () => {
      window.removeEventListener('vyaparise_open_create_quotation', handleOpenCreate);
    };
  }, [quotations.length]);

  // Helper to generate next Quotation number
  const generateNextQuotationNo = (docType: QuotationDocumentType) => {
    const prefix =
      docType === 'estimate'
        ? 'EST-2026-'
        : docType === 'proforma'
        ? 'PI-2026-'
        : 'QTN-2026-';
    return `${prefix}${101 + quotations.length}`;
  };

  // Open Builder for New Quotation
  const handleOpenNewQuotation = (initialType: QuotationDocumentType = 'quotation') => {
    playClickSound();
    setEditingQuotationId(null);
    setDocumentType(initialType);
    setQuotationNo(generateNextQuotationNo(initialType));
    const todayStr = new Date().toISOString().split('T')[0];
    setQuotationDate(todayStr);
    setValidityDays(15);
    setValidUntilDate(new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0]);
    setSubject('');
    setReferenceNo('');
    setCustomerMode(customers.length > 0 ? 'existing' : 'walk_in');
    setSelectedCustomerId(customers[0]?.id || '');
    setWalkInName('');
    setWalkInPhone('');
    setWalkInGstin('');
    setWalkInAddress('');
    setWalkInStateCode(business.stateCode || '27');
    setItems([]);
    setProductSearch('');
    setBillDiscountMode('percentage');
    setBillDiscountValue(0);
    setOtherCharges(0);
    setRoundOffEnabled(true);
    setNotes('Price estimate prepared as per customer inquiry.');
    setTerms(
      '1. Prices quoted are valid for 15 days from quotation date.\n2. 50% advance payment upon order confirmation; balance on delivery.\n3. Goods carry standard manufacturer warranty.'
    );
    setBuilderStep('select_customer_type');
    setIsBuilderOpen(true);
  };

  // Open Builder to Edit Existing Quotation
  const handleEditQuotation = (qtn: Quotation) => {
    playClickSound();
    setEditingQuotationId(qtn.id);
    setDocumentType(qtn.documentType);
    setQuotationNo(qtn.quotationNo);
    setQuotationDate(qtn.quotationDate.split('T')[0]);
    setValidityDays(qtn.validityDays || 15);
    setValidUntilDate(qtn.validUntil.split('T')[0]);
    setSubject(qtn.subject || '');
    setReferenceNo(qtn.referenceNo || '');

    if (qtn.customerId && customers.some((c) => c.id === qtn.customerId)) {
      setCustomerMode('existing');
      setSelectedCustomerId(qtn.customerId);
    } else {
      setCustomerMode('walk_in');
      setWalkInName(qtn.customerName);
      setWalkInPhone(qtn.customerPhone || '');
      setWalkInGstin(qtn.customerGstin || '');
      setWalkInAddress(qtn.customerAddress || '');
      setWalkInStateCode(qtn.customerStateCode || business.stateCode || '27');
    }

    setItems(qtn.items);
    setBillDiscountMode(qtn.billDiscountMode || 'fixed');
    setBillDiscountValue(qtn.billDiscountValue || 0);
    setOtherCharges(qtn.otherCharges || 0);
    setRoundOffEnabled(qtn.roundOff !== 0);
    setNotes(qtn.notes || '');
    setTerms(qtn.terms || '');
    setBuilderStep('quote_items');
    setIsBuilderOpen(true);
  };

  // Update validity preset
  const handleSelectValidityDays = (days: number) => {
    setValidityDays(days);
    const baseTime = quotationDate ? new Date(quotationDate).getTime() : Date.now();
    const targetDate = new Date(baseTime + days * 86400000).toISOString().split('T')[0];
    setValidUntilDate(targetDate);
  };

  // Active customer inside Builder
  const activeBuilderCustomer = useMemo(() => {
    if (customerMode === 'existing') {
      const found = customers.find((c) => c.id === selectedCustomerId);
      if (found) return found;
    }
    return {
      id: '',
      name: walkInName.trim() || 'Prospective Customer',
      phone: walkInPhone.trim(),
      gstin: walkInGstin.trim().toUpperCase(),
      address: walkInAddress.trim(),
      stateCode: walkInStateCode || business.stateCode || '27',
    };
  }, [
    customerMode,
    selectedCustomerId,
    customers,
    walkInName,
    walkInPhone,
    walkInGstin,
    walkInAddress,
    walkInStateCode,
    business.stateCode,
  ]);

  // Filtered registered customers for Option 1 search
  const filteredRegisteredCustomers = useMemo(() => {
    const q = registeredCustomerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone && c.phone.toLowerCase().includes(q)) ||
        (c.gstin && c.gstin.toLowerCase().includes(q))
    );
  }, [customers, registeredCustomerSearch]);

  // Open + Add New Party Modal
  const handleOpenAddNewPartyModal = () => {
    playClickSound();
    setNewPartyName('');
    setNewPartyPhone('');
    setNewPartyEmail('');
    setNewPartyAddress('');
    setNewPartyGstin('');
    setNewPartyStateCode(business.stateCode || '27');
    setNewPartyError(null);
    setIsNewPartyModalOpen(true);
  };

  // Validate, Save to Customers DB & Auto-select in Quotation
  const handleSaveNewParty = (e: React.FormEvent) => {
    e.preventDefault();
    setNewPartyError(null);
    const trimmedName = newPartyName.trim();
    const cleanedPhone = newPartyPhone.replace(/\D/g, '').slice(-10);
    const trimmedGstin = newPartyGstin.trim().toUpperCase();

    if (!trimmedName) {
      setNewPartyError('Please enter Party / Customer Name.');
      return;
    }
    if (cleanedPhone.length < 10) {
      setNewPartyError('Please enter a valid 10-digit Mobile Number.');
      return;
    }

    // Prevent duplicate entries in Customers database
    const existingByPhone = customers.find(
      (c) => c.phone.replace(/\D/g, '').slice(-10) === cleanedPhone
    );
    if (existingByPhone) {
      setNewPartyError(
        `A party with phone ${cleanedPhone} already exists (${existingByPhone.name}). Selected existing party automatically.`
      );
      setCustomerMode('existing');
      setSelectedCustomerId(existingByPhone.id);
      setIsNewPartyModalOpen(false);
      return;
    }

    if (trimmedGstin) {
      const existingByGstin = customers.find(
        (c) => c.gstin && c.gstin.toUpperCase() === trimmedGstin
      );
      if (existingByGstin) {
        setNewPartyError(
          `A party with GSTIN ${trimmedGstin} already exists (${existingByGstin.name}). Selected existing party automatically.`
        );
        setCustomerMode('existing');
        setSelectedCustomerId(existingByGstin.id);
        setIsNewPartyModalOpen(false);
        return;
      }
    }

    const createdCust = addCustomer({
      name: trimmedName,
      phone: cleanedPhone,
      email: newPartyEmail.trim() || undefined,
      address: newPartyAddress.trim() || undefined,
      gstin: trimmedGstin || undefined,
      stateCode: newPartyStateCode || business.stateCode || '27',
      creditLimit: 25000,
      outstandingBalance: 0,
      totalPurchases: 0,
      totalOrdersCount: 0,
    });

    setCustomerMode('existing');
    setSelectedCustomerId(createdCust.id);
    setRegisteredCustomerSearch('');
    setIsNewPartyModalOpen(false);
    celebrateTaskCompletion(`New party "${createdCust.name}" saved & selected!`);
  };

  const isInterState = (activeBuilderCustomer.stateCode || business.stateCode) !== business.stateCode;

  // Helper to build a typed InvoiceItem using computeLineItem
  const buildInvoiceLineItem = (
    base: Omit<
      InvoiceItem,
      'discountAmount' | 'taxableAmount' | 'cgstAmount' | 'sgstAmount' | 'igstAmount' | 'total'
    >,
    interStateFlag: boolean
  ): InvoiceItem => {
    const computed = computeLineItem({
      unitPrice: base.price,
      quantity: base.quantity,
      discountMode: base.discountMode || 'percentage',
      discountValue: base.discountValue ?? base.discountPercent ?? 0,
      gstRate: base.gstRate,
      isInterState: interStateFlag,
    });
    return {
      ...base,
      discountMode: computed.discountMode,
      discountValue: computed.discountValue,
      discountPercent:
        computed.discountMode === 'percentage'
          ? computed.discountValue
          : base.discountPercent,
      discountAmount: computed.discountAmount,
      taxableAmount: computed.taxableAmount,
      cgstAmount: computed.cgstAmount,
      sgstAmount: computed.sgstAmount,
      igstAmount: computed.igstAmount,
      total: computed.total,
    };
  };

  // Live Bill Calculation inside Builder
  const calculation = useMemo(() => {
    return calculateBill({
      items: items.map((item) => ({
        id: item.id,
        productId: item.productId,
        productName: item.productName,
        sku: item.sku,
        hsn: item.hsn,
        unitPrice: item.price,
        quantity: item.quantity,
        unit: item.unit,
        discountMode: item.discountMode,
        discountValue: item.discountValue ?? item.discountPercent ?? 0,
        gstRate: item.gstRate,
      })),
      billDiscountMode,
      billDiscountValue: Number(billDiscountValue) || 0,
      couponDiscount: 0,
      otherCharges: Number(otherCharges) || 0,
      isInterState,
      roundOffEnabled,
      amountPaid: 0,
      paymentMethod: 'upi',
    });
  }, [items, billDiscountMode, billDiscountValue, otherCharges, isInterState, roundOffEnabled]);

  // Add catalog product to Quotation items
  const handleAddProductToQuote = (prod: Product) => {
    playClickSound();
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.productId === prod.id);
      if (idx >= 0) {
        const updated = [...prev];
        const nextQty = updated[idx].quantity + 1;
        updated[idx] = buildInvoiceLineItem(
          { ...updated[idx], quantity: nextQty },
          isInterState
        );
        return updated;
      }
      const newItem = buildInvoiceLineItem(
        {
          id: 'qi_' + Date.now() + '_' + prod.id,
          productId: prod.id,
          productName: prod.name,
          sku: prod.sku,
          hsn: prod.hsnCode || '9983',
          quantity: 1,
          unit: prod.unit || 'PCS',
          price: prod.sellingPrice,
          mrp: prod.mrp || prod.sellingPrice,
          discountMode: 'percentage',
          discountPercent: 0,
          discountValue: 0,
          gstRate: prod.gstRate,
        },
        isInterState
      );
      return [...prev, newItem];
    });
  };

  // Add custom non-catalog item to Quotation
  const handleAddCustomItem = () => {
    if (!customItemName.trim() || !customItemPrice || Number(customItemPrice) <= 0) return;
    playClickSound();
    const priceNum = Number(customItemPrice);
    const qtyNum = Math.max(1, Number(customItemQty) || 1);
    const newItem = buildInvoiceLineItem(
      {
        id: 'qi_custom_' + Date.now(),
        productId: 'custom_' + Date.now(),
        productName: customItemName.trim(),
        sku: 'CUSTOM',
        hsn: customItemHsn.trim() || '9983',
        quantity: qtyNum,
        unit: customItemUnit || 'PCS',
        price: priceNum,
        mrp: priceNum,
        discountMode: 'percentage',
        discountPercent: 0,
        discountValue: 0,
        gstRate: Number(customItemGst) || 0,
      },
      isInterState
    );
    setItems((prev) => [...prev, newItem]);
    setCustomItemName('');
    setCustomItemPrice('');
    setCustomItemQty(1);
  };

  // Update line item quantity, price, or discount
  const handleUpdateLineItem = (
    itemId: string,
    field: 'quantity' | 'price' | 'discountValue' | 'gstRate',
    value: number
  ) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        const next = { ...item };
        if (field === 'quantity') next.quantity = Math.max(1, value);
        if (field === 'price') next.price = Math.max(0, value);
        if (field === 'discountValue') {
          next.discountMode = 'percentage';
          next.discountValue = Math.min(100, Math.max(0, value));
          next.discountPercent = next.discountValue;
        }
        if (field === 'gstRate') next.gstRate = value;
        return buildInvoiceLineItem(next, isInterState);
      })
    );
  };

  const handleRemoveLineItem = (itemId: string) => {
    setItems((prev) => prev.filter((i) => i.id !== itemId));
  };

  // Save Quotation (Create or Update)
  const handleSaveQuotation = (saveStatus: QuotationStatus = 'sent') => {
    if (items.length === 0) return;

    let finalCustomerId = activeBuilderCustomer.id;
    let finalCustomerName = activeBuilderCustomer.name;

    if (customerMode === 'new' && walkInName.trim() && walkInPhone.trim()) {
      const createdCust = addCustomer({
        name: walkInName.trim(),
        phone: walkInPhone.trim(),
        gstin: walkInGstin.trim().toUpperCase() || undefined,
        address: walkInAddress.trim() || undefined,
        stateCode: walkInStateCode,
        creditLimit: 25000,
        outstandingBalance: 0,
        totalPurchases: 0,
        totalOrdersCount: 0,
      });
      finalCustomerId = createdCust.id;
      finalCustomerName = createdCust.name;
    }

    const payload: Omit<Quotation, 'id' | 'createdAt' | 'businessId'> = {
      quotationNo: quotationNo.trim() || generateNextQuotationNo(documentType),
      documentType,
      quotationDate: new Date(quotationDate).toISOString(),
      validUntil: new Date(validUntilDate).toISOString(),
      validityDays,
      customerId: finalCustomerId,
      customerName: finalCustomerName,
      customerPhone: activeBuilderCustomer.phone || undefined,
      customerGstin: activeBuilderCustomer.gstin || undefined,
      customerAddress: activeBuilderCustomer.address || undefined,
      customerStateCode: activeBuilderCustomer.stateCode || business.stateCode,
      subject: subject.trim() || undefined,
      referenceNo: referenceNo.trim() || undefined,
      items: calculation.computedItems,
      subtotal: calculation.grossSubtotal,
      itemDiscountTotal: calculation.itemDiscountsTotal,
      billDiscountMode,
      billDiscountValue: Number(billDiscountValue) || 0,
      billDiscountAmount: calculation.billDiscountAmount,
      otherCharges: Number(otherCharges) || 0,
      discount: calculation.totalDiscount,
      taxableAmount: calculation.taxableAmount,
      isInterState,
      cgstAmount: calculation.cgstAmount,
      sgstAmount: calculation.sgstAmount,
      igstAmount: calculation.igstAmount,
      roundOff: calculation.roundOff,
      grandTotal: calculation.grandTotal,
      status: saveStatus,
      notes: notes.trim() || undefined,
      terms: terms.trim() || undefined,
    };

    if (editingQuotationId) {
      updateQuotation(editingQuotationId, payload);
      celebrateTaskCompletion(`Quotation #${payload.quotationNo} updated!`);
    } else {
      const created = createQuotation(payload);
      celebrateTaskCompletion(
        `${payload.documentType.toUpperCase()} #${created.quotationNo} created (${formatCurrency(
          created.grandTotal
        )})!`
      );
      setPreviewQuotation(created);
    }

    setIsBuilderOpen(false);
  };

  // Filtered Quotations
  const filteredQuotations = useMemo(() => {
    const nowMs = Date.now();
    return quotations
      .map((q) => {
        // Automatically detect if expired
        const validMs = new Date(q.validUntil).getTime();
        const effectiveStatus: QuotationStatus =
          q.status !== 'converted' && q.status !== 'rejected' && validMs < nowMs
            ? 'expired'
            : q.status;
        return { ...q, effectiveStatus };
      })
      .filter((q) => {
        const query = searchTerm.toLowerCase();
        const matchesSearch =
          !query ||
          q.quotationNo.toLowerCase().includes(query) ||
          q.customerName.toLowerCase().includes(query) ||
          (q.customerPhone && q.customerPhone.includes(query)) ||
          (q.subject && q.subject.toLowerCase().includes(query));

        const matchesDocType = docTypeFilter === 'all' || q.documentType === docTypeFilter;
        const matchesStatus = statusFilter === 'all' || q.effectiveStatus === statusFilter;
        const matchesDate = matchesDateRange(q.quotationDate, dateFilter);

        return matchesSearch && matchesDocType && matchesStatus && matchesDate;
      });
  }, [quotations, searchTerm, docTypeFilter, statusFilter, dateFilter]);

  // KPI Metrics
  const kpiStats = useMemo(() => {
    const totalCount = quotations.length;
    const totalValue = quotations.reduce((s, q) => s + q.grandTotal, 0);
    const openQuotes = quotations.filter((q) => q.status === 'sent' || q.status === 'draft');
    const openValue = openQuotes.reduce((s, q) => s + q.grandTotal, 0);
    const acceptedQuotes = quotations.filter((q) => q.status === 'accepted');
    const acceptedValue = acceptedQuotes.reduce((s, q) => s + q.grandTotal, 0);
    const convertedQuotes = quotations.filter((q) => q.status === 'converted');
    const convertedValue = convertedQuotes.reduce((s, q) => s + q.grandTotal, 0);
    const conversionRate =
      totalCount > 0 ? Math.round(((convertedQuotes.length + acceptedQuotes.length) / totalCount) * 100) : 0;

    return {
      totalCount,
      totalValue,
      openCount: openQuotes.length,
      openValue,
      acceptedCount: acceptedQuotes.length,
      acceptedValue,
      convertedCount: convertedQuotes.length,
      convertedValue,
      conversionRate,
    };
  }, [quotations]);

  // Share Quotation via WhatsApp + Download PDF
  const handleShareQuotationWhatsApp = (qtn: Quotation, alsoExportPdf = false) => {
    playClickSound();
    if (alsoExportPdf) {
      const html = generateQuotationPdfHtml(qtn, business);
      exportHtmlDocumentAsPdf(`${qtn.documentType.toUpperCase()}_${qtn.quotationNo}`, html);
    }
    const msg = buildQuotationWhatsAppMessage(qtn, business);
    recordWhatsAppCommunicationLog({
      category: 'quotation_pdf',
      mode: 'manual',
      recipientType: 'customer',
      recipientId: qtn.customerId,
      recipientName: qtn.customerName,
      recipientPhone: qtn.customerPhone || '',
      amount: qtn.grandTotal,
      dueDate: qtn.validUntil.split('T')[0],
      referenceNo: qtn.quotationNo,
      attachmentName: `${qtn.quotationNo}.pdf`,
      messagePreview: msg.slice(0, 140) + '...',
      status: 'Dispatched',
    });
    if (qtn.status === 'draft') {
      updateQuotationStatus(qtn.id, 'sent');
    }
    triggerWhatsAppLinkLaunch(qtn.customerPhone || '', msg);
    celebrateTaskCompletion(`Quotation #${qtn.quotationNo} opened in WhatsApp!`);
  };

  // Print / Export A4 PDF
  const handlePrintQuotationPdf = (qtn: Quotation) => {
    playClickSound();
    const html = generateQuotationPdfHtml(qtn, business);
    exportHtmlDocumentAsPdf(`${qtn.documentType.toUpperCase()}_${qtn.quotationNo}`, html);
    celebrateTaskCompletion(`Prepared A4 PDF for #${qtn.quotationNo}`);
  };

  // Confirm 1-Click Convert to Invoice
  const handleConfirmConvert = (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertModalQuotation) return;
    const paidAmt =
      convertAmountPaid === ''
        ? convertPaymentMethod === 'credit'
          ? 0
          : convertModalQuotation.grandTotal
        : Number(convertAmountPaid);

    const createdInv = convertQuotationToInvoice(
      convertModalQuotation.id,
      convertPaymentMethod,
      paidAmt
    );

    setConvertModalQuotation(null);
    if (createdInv) {
      celebrateTaskCompletion(
        `Converted #${convertModalQuotation.quotationNo} → GST Invoice #${createdInv.invoiceNo}!`
      );
      if (openInvoicePrintAfterConvert) {
        setSelectedInvoiceForPrint(createdInv);
      }
    }
  };

  // 1-Click ZIP Export for All Filtered Quotations
  const [isExportingZip, setIsExportingZip] = useState(false);

  const handleDownloadAllQuotationsZip = async () => {
    if (filteredQuotations.length === 0) return;
    setIsExportingZip(true);
    playClickSound();

    try {
      const files: FileToZip[] = [];

      // 1. Master CSV Register
      let csv = 'Quote No,Doc Type,Date,Valid Until,Customer Name,Phone,Status,Converted Invoice No,Taxable Amount,Total Tax,Grand Total,Items Count\n';
      filteredQuotations.forEach((q) => {
        const totalTaxAmt = (q.cgstAmount || 0) + (q.sgstAmount || 0) + (q.igstAmount || 0);
        csv += `"${q.quotationNo}","${q.documentType}","${q.quotationDate}","${q.validUntil}","${(q.customerName || 'Walk-in').replace(/"/g, '""')}","${q.customerPhone || ''}","${q.effectiveStatus}","${q.convertedInvoiceNo || ''}",${q.taxableAmount.toFixed(2)},${totalTaxAmt.toFixed(2)},${q.grandTotal.toFixed(2)},${q.items.length}\n`;
      });
      files.push({
        filename: `Quotations_Register_${new Date().toISOString().split('T')[0]}.csv`,
        content: csv,
      });

      // 2. Individual Text Summaries
      filteredQuotations.forEach((q) => {
        const totalTaxAmt = (q.cgstAmount || 0) + (q.sgstAmount || 0) + (q.igstAmount || 0);
        let textSummary = `========================================================\n`;
        textSummary += `${business.name}\n`;
        textSummary += `${business.address || ''} | GSTIN: ${business.gstin || 'N/A'}\n`;
        textSummary += `========================================================\n`;
        textSummary += `DOCUMENT: ${q.documentType.toUpperCase()} #${q.quotationNo}\n`;
        textSummary += `Date: ${formatDate(q.quotationDate)} | Valid Until: ${formatDate(q.validUntil)}\n`;
        textSummary += `Status: ${q.effectiveStatus.toUpperCase()}\n`;
        textSummary += `Customer: ${q.customerName || 'Walk-in'}\n`;
        if (q.customerPhone) textSummary += `Phone: ${q.customerPhone}\n`;
        if (q.subject) textSummary += `Subject: ${q.subject}\n`;
        textSummary += `--------------------------------------------------------\n`;
        textSummary += `ITEMS:\n`;
        q.items.forEach((it, idx) => {
          textSummary += `${idx + 1}. ${it.productName} x ${it.quantity} ${it.unit || 'PCS'} @ Rs.${it.price} = Rs.${it.total} (GST ${it.gstRate}%)\n`;
        });
        textSummary += `--------------------------------------------------------\n`;
        textSummary += `Taxable Amount: Rs.${q.taxableAmount.toFixed(2)}\n`;
        textSummary += `Total GST: Rs.${totalTaxAmt.toFixed(2)}\n`;
        textSummary += `GRAND TOTAL: Rs.${q.grandTotal.toFixed(2)}\n`;
        textSummary += `========================================================\n`;

        files.push({
          filename: `details/${q.documentType.toUpperCase()}_${q.quotationNo}.txt`,
          content: textSummary,
        });
      });

      await downloadFilesAsZip(`Quotations_Export_${new Date().toISOString().split('T')[0]}.zip`, files);
      celebrateTaskCompletion(`Exported ${filteredQuotations.length} quotations in ZIP!`);
    } catch (err) {
      console.error(err);
    } finally {
      setIsExportingZip(false);
    }
  };

  // Status Badge Helper
  const renderStatusBadge = (status: QuotationStatus) => {
    switch (status) {
      case 'accepted':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
            <CheckCircle2 className="w-3 h-3" /> Accepted
          </span>
        );
      case 'converted':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-bold bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30">
            <FileCheck className="w-3 h-3" /> Invoiced
          </span>
        );
      case 'sent':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
            <Send className="w-3 h-3" /> Sent / Open
          </span>
        );
      case 'expired':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-bold bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30">
            <Clock className="w-3 h-3" /> Expired
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-bold bg-slate-500/15 text-slate-600 dark:text-slate-400 border border-slate-500/30">
            <XCircle className="w-3 h-3" /> Rejected
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            Draft
          </span>
        );
    }
  };

  return (
    <div className="vy-view-container space-y-3 sm:space-y-5">
      {/* Top Header - Open & Boxless on Mobile as requested */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 p-1 sm:p-5 sm:vy-card-surface border-0 sm:border rounded-none sm:rounded-3xl bg-transparent sm:bg-white sm:dark:bg-[#1A2634] shadow-none sm:shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-gradient-to-tr from-[#0984E3] to-[#00CEC9] text-white flex items-center justify-center shadow-xs">
              <FileSpreadsheet className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
            <h1 className="text-base sm:text-xl font-bold text-[#1E272E] dark:text-white">
              Quotations, Estimates &amp; Proforma
            </h1>
          </div>
          <p className="text-[11px] sm:text-xs text-[#636E72] dark:text-[#B2BEC3] mt-0.5 sm:mt-1">
            Create GST Quotations, Price Estimates &amp; Proforma bills without deducting stock — convert to Tax Invoice in 1 click.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadAllQuotationsZip}
            disabled={isExportingZip || filteredQuotations.length === 0}
            className="flex items-center gap-1.5 h-7.5 sm:h-9 px-2.5 sm:px-3 rounded-lg sm:rounded-xl border border-slate-200 dark:border-white/10 bg-white/60 dark:bg-white/5 hover:bg-white text-[#1E272E] dark:text-[#F5F6FA] text-[10.5px] sm:text-xs font-bold transition cursor-pointer disabled:opacity-50"
            title="Download All Quotations & Estimates as ZIP"
          >
            <Download className={`w-3 h-3 sm:w-3.5 sm:h-3.5 text-blue-600 ${isExportingZip ? 'animate-bounce' : ''}`} />
            <span>{isExportingZip ? 'Packing...' : 'Download All (ZIP)'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenNewQuotation('estimate')}
            className="flex items-center gap-1.5 h-7.5 sm:h-9 px-2.5 sm:px-3 rounded-lg sm:rounded-xl border border-slate-200 dark:border-white/10 bg-white/60 dark:bg-white/5 hover:bg-white text-[#1E272E] dark:text-[#F5F6FA] text-[10.5px] sm:text-xs font-bold transition cursor-pointer"
          >
            <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-600" />
            <span>Quick Estimate</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenNewQuotation('proforma')}
            className="flex items-center gap-1.5 h-7.5 sm:h-9 px-2.5 sm:px-3 rounded-lg sm:rounded-xl border border-slate-200 dark:border-white/10 bg-white/60 dark:bg-white/5 hover:bg-white text-[#1E272E] dark:text-[#F5F6FA] text-[10.5px] sm:text-xs font-bold transition cursor-pointer"
          >
            <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-indigo-600" />
            <span>Proforma</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenNewQuotation('quotation')}
            className="flex items-center gap-1.5 h-7.5 sm:h-9 px-2.5 sm:px-3.5 rounded-lg sm:rounded-xl bg-gradient-to-r from-[#0984E3] to-[#00CEC9] text-white text-[10.5px] sm:text-xs font-bold shadow-xs transition active:scale-95 cursor-pointer"
          >
            <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            <span>Create Quote</span>
          </button>
        </div>
      </div>

      {/* Well-Informed Workflow Banner - Desktop Only to prevent tall scrolling on Mobile */}
      {showGuideBanner && (
        <div className="hidden sm:block p-4 rounded-3xl bg-gradient-to-r from-[#0984E3]/10 via-[#00CEC9]/10 to-indigo-500/10 border border-white/80 dark:border-white/10 backdrop-blur-md">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-[#0984E3] dark:text-[#00CEC9]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E272E] dark:text-white">
                How Quotations &amp; Estimates Work
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowGuideBanner(false)}
              className="text-xs text-[#636E72] hover:text-[#1E272E] dark:hover:text-white cursor-pointer"
            >
              Hide Guide
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            <div className="p-3 rounded-2xl bg-white/80 dark:bg-white/5 border border-white/80 dark:border-white/10">
              <span className="text-[10px] font-bold uppercase text-[#0984E3] dark:text-[#00CEC9] block">
                Step 1 • Prepare Quote
              </span>
              <p className="font-bold text-[#1E272E] dark:text-white mt-0.5">
                Zero Stock Deduction
              </p>
              <p className="text-[11px] text-[#636E72] dark:text-[#B2BEC3] mt-0.5">
                Select products or add custom items with GST. Inventory is NOT deducted until converted.
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-white/80 dark:bg-white/5 border border-white/80 dark:border-white/10">
              <span className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400 block">
                Step 2 • Export A4 PDF
              </span>
              <p className="font-bold text-[#1E272E] dark:text-white mt-0.5">
                Print &amp; PDF Ready
              </p>
              <p className="text-[11px] text-[#636E72] dark:text-[#B2BEC3] mt-0.5">
                Download A4 Quotation PDF with HSN, GST breakup &amp; validity date for your customer.
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-white/80 dark:bg-white/5 border border-white/80 dark:border-white/10">
              <span className="text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400 block">
                Step 3 • Track &amp; Revise
              </span>
              <p className="font-bold text-[#1E272E] dark:text-white mt-0.5">
                Approval &amp; Tracking
              </p>
              <p className="text-[11px] text-[#636E72] dark:text-[#B2BEC3] mt-0.5">
                Mark quotes as Sent, Accepted, or clone a Revised Quote (REV) if customer negotiates.
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-white/80 dark:bg-white/5 border border-white/80 dark:border-white/10">
              <span className="text-[10px] font-bold uppercase text-indigo-600 dark:text-indigo-400 block">
                Step 4 • 1-Click Bill
              </span>
              <p className="font-bold text-[#1E272E] dark:text-white mt-0.5">
                Convert to GST Invoice
              </p>
              <p className="text-[11px] text-[#636E72] dark:text-[#B2BEC3] mt-0.5">
                Automatically creates Tax Invoice, deducts stock &amp; updates Khata instantly!
              </p>
            </div>
          </div>
        </div>
      )}

      {/* KPI Summary Cards - Ultra Compact on Mobile as requested */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5 sm:gap-4">
        <div className="p-2 sm:p-4 rounded-xl sm:rounded-3xl bg-white dark:bg-[#1A2634] border border-slate-100 dark:border-slate-800 shadow-2xs sm:vy-card-surface">
          <span className="text-[9px] sm:text-[10px] font-bold text-[#636E72] dark:text-[#B2BEC3] uppercase tracking-wider block truncate">
            Total Pipeline
          </span>
          <p className="text-xs sm:text-xl font-bold font-mono tabular-nums text-[#1E272E] dark:text-white mt-0.5">
            {formatCurrency(kpiStats.totalValue)}
          </p>
          <p className="hidden sm:block text-[10px] text-[#636E72] dark:text-[#B2BEC3] mt-0.5">
            {kpiStats.totalCount} quotations &amp; estimates
          </p>
        </div>

        <div className="p-2 sm:p-4 rounded-xl sm:rounded-3xl bg-white dark:bg-[#1A2634] border border-slate-100 dark:border-slate-800 shadow-2xs sm:vy-card-surface">
          <span className="text-[9px] sm:text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider block truncate">
            Open / Sent
          </span>
          <p className="text-xs sm:text-xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-0.5">
            {formatCurrency(kpiStats.openValue)}
          </p>
          <p className="hidden sm:block text-[10px] text-[#636E72] dark:text-[#B2BEC3] mt-0.5">
            {kpiStats.openCount} awaiting confirmation
          </p>
        </div>

        <div className="p-2 sm:p-4 rounded-xl sm:rounded-3xl bg-white dark:bg-[#1A2634] border border-slate-100 dark:border-slate-800 shadow-2xs sm:vy-card-surface">
          <span className="text-[9px] sm:text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block truncate">
            Accepted (Ready)
          </span>
          <p className="text-xs sm:text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
            {formatCurrency(kpiStats.acceptedValue)}
          </p>
          <p className="hidden sm:block text-[10px] text-[#636E72] dark:text-[#B2BEC3] mt-0.5">
            {kpiStats.acceptedCount} approved by client
          </p>
        </div>

        <div className="p-2 sm:p-4 rounded-xl sm:rounded-3xl bg-white dark:bg-[#1A2634] border border-slate-100 dark:border-slate-800 shadow-2xs sm:vy-card-surface">
          <span className="text-[9px] sm:text-[10px] font-bold text-[#0984E3] dark:text-[#00CEC9] uppercase tracking-wider block truncate">
            Converted Invoiced
          </span>
          <p className="text-xs sm:text-xl font-bold font-mono tabular-nums text-[#0984E3] dark:text-[#00CEC9] mt-0.5">
            {formatCurrency(kpiStats.convertedValue)}
          </p>
          <p className="hidden sm:block text-[10px] text-[#636E72] dark:text-[#B2BEC3] mt-0.5">
            {kpiStats.convertedCount} billed • {kpiStats.conversionRate}% win rate
          </p>
        </div>
      </div>

      {/* Search & Filters Bar - Compact Box on Mobile */}
      <div className="p-2 sm:p-4 rounded-xl sm:rounded-3xl bg-white dark:bg-[#1A2634] border border-slate-100 dark:border-slate-800 shadow-2xs sm:vy-card-surface flex flex-col lg:flex-row gap-2 sm:gap-2.5 items-stretch lg:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search quote no, customer name, phone, subject..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-8 sm:h-10 pl-8.5 sm:pl-9 pr-3 text-xs sm:text-sm rounded-lg sm:rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Document Type Filter */}
          <select
            value={docTypeFilter}
            onChange={(e) => setDocTypeFilter(e.target.value as any)}
            className="h-8 sm:h-10 px-2 sm:px-3 text-xs sm:text-sm rounded-lg sm:rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
          >
            <option value="all">All Types</option>
            <option value="quotation">Quotations (QTN)</option>
            <option value="estimate">Estimates (EST)</option>
            <option value="proforma">Proforma (PI)</option>
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="h-8 sm:h-10 px-2 sm:px-3 text-xs sm:text-sm rounded-lg sm:rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
          >
            <option value="all">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="sent">Sent / Open</option>
            <option value="accepted">Accepted</option>
            <option value="converted">Converted</option>
            <option value="expired">Expired</option>
            <option value="rejected">Rejected</option>
          </select>

          <DateRangeFilter value={dateFilter} onChange={setDateFilter} />
        </div>
      </div>

      {/* Quotations List & Table */}
      <div className="bg-white dark:bg-[#1A2634] border border-slate-100 dark:border-slate-800 rounded-2xl sm:rounded-3xl overflow-hidden sm:vy-card-surface">
        {filteredQuotations.length === 0 ? (
          <div className="py-12 sm:py-16 px-4 text-center space-y-2.5 sm:space-y-3">
            <FileSpreadsheet className="w-10 h-10 sm:w-12 sm:h-12 mx-auto text-slate-300 dark:text-slate-700" />
            <div>
              <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200">
                No Quotations or Estimates Found
              </p>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 max-w-md mx-auto">
                Create a professional GST Quotation, Price Estimate, or Proforma Invoice to share with your customers.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleOpenNewQuotation('quotation')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#0984E3] to-[#00CEC9] text-white text-xs font-bold shadow-xs transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create First Quotation</span>
            </button>
          </div>
        ) : (
          <>
            {/* Mobile View: Compact Touch Cards */}
            <div className="sm:hidden p-2 space-y-1.5">
              {filteredQuotations.map((qtn) => (
                <div
                  key={qtn.id}
                  className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/5 space-y-1.5 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => setPreviewQuotation(qtn)}
                        className="font-mono font-bold text-xs text-[#0984E3] dark:text-[#00CEC9] hover:underline cursor-pointer truncate"
                      >
                        {qtn.quotationNo}
                      </button>
                      <span className="text-[8.5px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#0984E3]/10 dark:bg-[#00CEC9]/15 text-[#0984E3] dark:text-[#00CEC9] shrink-0">
                        {qtn.documentType}
                      </span>
                    </div>
                    {renderStatusBadge(qtn.effectiveStatus)}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-xs text-[#1E272E] dark:text-white truncate">
                        {qtn.customerName || 'Walk-in Customer'}
                      </p>
                      {qtn.subject && (
                        <p className="text-[10px] text-[#636E72] dark:text-[#B2BEC3] truncate">
                          {qtn.subject}
                        </p>
                      )}
                      <p className="text-[9.5px] text-[#636E72] dark:text-[#B2BEC3]">
                        {formatDate(qtn.quotationDate)} • {qtn.items.length} items
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-xs sm:text-sm font-black text-[#1E272E] dark:text-white font-mono">
                        {formatCurrency(qtn.grandTotal)}
                      </p>
                      <span className="text-[8.5px] text-[#636E72] dark:text-[#B2BEC3]">
                        GST included
                      </span>
                    </div>
                  </div>

                  <div className="pt-1.5 border-t border-black/5 dark:border-white/5 flex items-center justify-between gap-1">
                    {qtn.status !== 'converted' ? (
                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          setConvertModalQuotation(qtn);
                          setConvertPaymentMethod('upi');
                          setConvertAmountPaid(qtn.grandTotal);
                        }}
                        className="px-2 py-1 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold text-[9.5px] flex items-center gap-1 shadow-2xs active:scale-95 transition cursor-pointer"
                      >
                        <FileCheck className="w-2.5 h-2.5" />
                        <span>Convert to Bill</span>
                      </button>
                    ) : (
                      <span className="text-[9.5px] font-mono font-bold text-[#0984E3]">
                        #{qtn.convertedInvoiceNo}
                      </span>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setPreviewQuotation(qtn)}
                        className="p-1 rounded-lg border border-black/5 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 text-[#636E72] dark:text-[#B2BEC3] cursor-pointer"
                        title="View Preview"
                      >
                        <Eye className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePrintQuotationPdf(qtn)}
                        className="p-1 rounded-lg border border-black/5 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 text-[#636E72] dark:text-[#B2BEC3] cursor-pointer"
                        title="Print"
                      >
                        <Printer className="w-3 h-3" />
                      </button>
                      {qtn.status !== 'converted' && (
                        <button
                          type="button"
                          onClick={() => handleEditQuotation(qtn)}
                          className="p-1 rounded-lg border border-black/5 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 text-[#636E72] dark:text-[#B2BEC3] cursor-pointer"
                          title="Edit"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          deleteQuotation(qtn.id);
                          celebrateTaskCompletion(`Quotation #${qtn.quotationNo} deleted.`);
                        }}
                        className="p-1 rounded-lg border border-rose-200 dark:border-rose-900/50 hover:bg-rose-50 text-rose-600 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop View: Full Responsive Table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse min-w-[860px]">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <th className="py-3 px-4">Quote / Ref No</th>
                  <th className="py-3 px-4">Customer &amp; Subject</th>
                  <th className="py-3 px-4">Date &amp; Validity</th>
                  <th className="py-3 px-4 text-right">Taxable</th>
                  <th className="py-3 px-4 text-right">GST</th>
                  <th className="py-3 px-4 text-right">Estimated Total</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Quick Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredQuotations.map((qtn) => {
                  const totalGst = qtn.cgstAmount + qtn.sgstAmount + qtn.igstAmount;
                  return (
                    <tr
                      key={qtn.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition"
                    >
                      <td className="py-3.5 px-4 align-top">
                        <button
                          type="button"
                          onClick={() => setPreviewQuotation(qtn)}
                          className="font-mono font-bold text-[#0984E3] dark:text-[#00CEC9] hover:underline text-left cursor-pointer"
                        >
                          {qtn.quotationNo}
                        </button>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {qtn.documentType}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {qtn.items.length} {qtn.items.length === 1 ? 'item' : 'items'}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top max-w-xs">
                        <p className="font-bold text-slate-900 dark:text-white truncate">
                          {qtn.customerName}
                        </p>
                        {qtn.customerPhone && (
                          <p className="text-[11px] text-slate-500 font-mono">
                            {qtn.customerPhone}
                            {qtn.customerGstin ? ` • GSTIN: ${qtn.customerGstin}` : ''}
                          </p>
                        )}
                        {qtn.subject && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate mt-0.5">
                            {qtn.subject}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top font-mono tabular-nums">
                        <div className="text-slate-800 dark:text-slate-200">
                          {formatDate(qtn.quotationDate)}
                        </div>
                        <div className="text-[11px] text-amber-600 dark:text-amber-400">
                          Valid till: {formatDate(qtn.validUntil)}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {formatCurrency(qtn.taxableAmount)}
                      </td>

                      <td className="py-3.5 px-4 align-top text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {formatCurrency(totalGst)}
                        <span className="block text-[10px] text-slate-400">
                          {qtn.isInterState ? 'IGST' : 'CGST+SGST'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 align-top text-right font-mono tabular-nums">
                        <span className="text-sm font-black text-slate-900 dark:text-white">
                          {formatCurrency(qtn.grandTotal)}
                        </span>
                        {qtn.discount > 0 && (
                          <span className="block text-[10px] text-emerald-600 font-semibold">
                            Saved {formatCurrency(qtn.discount)}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top text-center">
                        <div className="flex flex-col items-center gap-1">
                          {renderStatusBadge(qtn.effectiveStatus)}
                          {qtn.convertedInvoiceNo && (
                            <span className="text-[10px] font-mono font-bold text-blue-600 dark:text-blue-400">
                              #{qtn.convertedInvoiceNo}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top text-right">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {/* 1-Click Convert to Invoice */}
                          {qtn.status !== 'converted' && (
                            <button
                              type="button"
                              onClick={() => {
                                playClickSound();
                                setConvertModalQuotation(qtn);
                                setConvertPaymentMethod('upi');
                                setConvertAmountPaid(qtn.grandTotal);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center gap-1 shadow-2xs transition cursor-pointer"
                              title="Convert Quotation into GST Tax Invoice"
                            >
                              <FileCheck className="w-3.5 h-3.5" />
                              <span>Convert to Bill</span>
                            </button>
                          )}

                          {/* Preview / Print PDF */}
                          <button
                            type="button"
                            onClick={() => setPreviewQuotation(qtn)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition cursor-pointer"
                            title="Preview & Print A4 Quotation PDF"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handlePrintQuotationPdf(qtn)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition cursor-pointer"
                            title="Download / Print A4 PDF"
                          >
                            <Printer className="w-4 h-4" />
                          </button>

                          {/* Edit */}
                          {qtn.status !== 'converted' && (
                            <button
                              type="button"
                              onClick={() => handleEditQuotation(qtn)}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                              title="Edit Quotation"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}

                          {/* Duplicate / Revise */}
                          <button
                            type="button"
                            onClick={() => {
                              const cloned = duplicateQuotation(qtn.id);
                              if (cloned) {
                                celebrateTaskCompletion(`Revised Quote #${cloned.quotationNo} created!`);
                              }
                            }}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                            title="Duplicate / Create Revised Quote"
                          >
                            <Copy className="w-4 h-4" />
                          </button>

                          {/* Delete */}
                          <button
                            type="button"
                            onClick={() => {
                              deleteQuotation(qtn.id);
                              celebrateTaskCompletion(`Quotation #${qtn.quotationNo} deleted.`);
                            }}
                            className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/50 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 transition cursor-pointer"
                            title="Delete Quotation"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>

      {/* ========================================================================= */}
      {/* ========================================================================= */}
      {/* FULL-PAGE OPEN QUOTATION / ESTIMATE BUILDER (2-STEP CUSTOMER FLOW)        */}
      {/* ========================================================================= */}
      {isBuilderOpen && (
        <div className="fixed inset-0 z-50 bg-[#F8FAFC] dark:bg-[#0B1118] overflow-y-auto">
          <div className="bg-[#F8FAFC] dark:bg-[#0B1118] w-full min-h-screen flex flex-col">
            {/* Full-Page Sticky Top Header */}
            <div className="sticky top-0 z-30 flex items-center justify-between px-4 sm:px-8 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121922] shrink-0">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsBuilderOpen(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
                <div>
                  <h2 className="text-sm sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 sm:w-5 sm:h-5 text-[#0984E3]" />
                    <span>
                      {editingQuotationId ? 'Edit Quotation / Estimate' : 'Create New Quotation / Estimate'}
                    </span>
                  </h2>
                  <p className="text-[11px] sm:text-xs text-slate-500">
                    {builderStep === 'select_customer_type'
                      ? 'Step 1 of 3 • First Select Customer Type'
                      : builderStep === 'customer_action'
                      ? 'Step 2 of 3 • Select or Enter Customer Details'
                      : 'Step 3 of 3 • Add Products & Generate Quotation'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {/* Step Indicator Pills */}
                <div className="hidden md:flex items-center gap-1.5 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setBuilderStep('select_customer_type')}
                    className={`px-3 py-1.5 rounded-xl cursor-pointer transition ${
                      builderStep === 'select_customer_type'
                        ? 'bg-[#0984E3] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    1. Customer Type
                  </button>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  <button
                    type="button"
                    onClick={() => setBuilderStep('customer_action')}
                    className={`px-3 py-1.5 rounded-xl cursor-pointer transition ${
                      builderStep === 'customer_action'
                        ? 'bg-[#0984E3] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    2. Select Customer
                  </button>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  <button
                    type="button"
                    onClick={() => setBuilderStep('quote_items')}
                    className={`px-3 py-1.5 rounded-xl cursor-pointer transition ${
                      builderStep === 'quote_items'
                        ? 'bg-[#0984E3] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    3. Items &amp; Quote
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setIsBuilderOpen(false)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Full-Page Body */}
            <div className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-6 space-y-6">
              {builderStep === 'select_customer_type' && (
                /* ================================================================= */
                /* PAGE 1: CHOOSE CUSTOMER TYPE FIRST (SIMPLE, OPEN & FULL PAGE)     */
                /* ================================================================= */
                <div className="space-y-6 py-2">
                  <div className="space-y-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0984E3]">
                      <User className="w-4 h-4" /> Step 1 • Customer Type
                    </span>
                    <h3 className="text-xl sm:text-3xl font-black text-slate-900 dark:text-white">
                      Select Customer Type
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                      Choose the type of customer first to open the next screen.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
                    {/* Card 1: Select Registered Customer */}
                    <div
                      onClick={() => {
                        playClickSound();
                        setCustomerMode('existing');
                        setBuilderStep('customer_action');
                      }}
                      className="group p-6 rounded-2xl bg-white dark:bg-[#16202C] border-2 border-slate-200 dark:border-slate-800 hover:border-[#0984E3] transition-all cursor-pointer flex flex-col justify-between min-h-[190px] sm:min-h-[230px] shadow-xs"
                    >
                      <div className="space-y-3.5">
                        <div className="flex items-center justify-between">
                          <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-[#0984E3] flex items-center justify-center">
                            <User className="w-6 h-6" />
                          </div>
                          <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-bold text-xs">
                            {customers.length} Saved
                          </span>
                        </div>
                        <div>
                          <h4 className="text-lg font-black text-slate-900 dark:text-white group-hover:text-[#0984E3] transition-colors">
                            1. Select Registered Customer
                          </h4>
                          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                            Select from your saved customers and parties directory with 1 click.
                          </p>
                        </div>
                      </div>
                      <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs sm:text-sm font-extrabold text-[#0984E3]">
                        <span>Select Registered Customer</span>
                        <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </div>

                    {/* Card 2: Add New Customer */}
                    <div
                      onClick={() => {
                        playClickSound();
                        setCustomerMode('new');
                        setNewPartyError(null);
                        setBuilderStep('customer_action');
                      }}
                      className="group p-6 rounded-2xl bg-white dark:bg-[#16202C] border-2 border-slate-200 dark:border-slate-800 hover:border-emerald-500 transition-all cursor-pointer flex flex-col justify-between min-h-[190px] sm:min-h-[230px] shadow-xs"
                    >
                      <div className="space-y-3.5">
                        <div className="flex items-center justify-between">
                          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center">
                            <UserPlus className="w-6 h-6" />
                          </div>
                          <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-bold text-xs">
                            New Party
                          </span>
                        </div>
                        <div>
                          <h4 className="text-lg font-black text-slate-900 dark:text-white group-hover:text-emerald-600 transition-colors">
                            2. Add New Customer
                          </h4>
                          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                            Register a new customer with Name, Phone Number, GSTIN &amp; Address.
                          </p>
                        </div>
                      </div>
                      <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs sm:text-sm font-extrabold text-emerald-600">
                        <span>Add New Customer</span>
                        <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </div>

                    {/* Card 3: Walk-in Customer */}
                    <div
                      onClick={() => {
                        playClickSound();
                        setCustomerMode('walk_in');
                        setBuilderStep('customer_action');
                      }}
                      className="group p-6 rounded-2xl bg-white dark:bg-[#16202C] border-2 border-slate-200 dark:border-slate-800 hover:border-indigo-500 transition-all cursor-pointer flex flex-col justify-between min-h-[190px] sm:min-h-[230px] shadow-xs"
                    >
                      <div className="space-y-3.5">
                        <div className="flex items-center justify-between">
                          <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center">
                            <Store className="w-6 h-6" />
                          </div>
                          <span className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-bold text-xs">
                            Quick Walk-in
                          </span>
                        </div>
                        <div>
                          <h4 className="text-lg font-black text-slate-900 dark:text-white group-hover:text-indigo-600 transition-colors">
                            3. Walk-in Customer
                          </h4>
                          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                            Create a quick counter estimate or enter customer name manually without registration.
                          </p>
                        </div>
                      </div>
                      <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs sm:text-sm font-extrabold text-indigo-600">
                        <span>Continue as Walk-in</span>
                        <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {builderStep === 'customer_action' && (
                /* ================================================================= */
                /* PAGE 2: DEDICATED PAGE FOR THE CHOSEN CUSTOMER TYPE               */
                /* ================================================================= */
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setBuilderStep('select_customer_type')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-[#16202C] border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 cursor-pointer"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        <span>Change Customer Type</span>
                      </button>
                      <div>
                        <h3 className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white">
                          {customerMode === 'existing'
                            ? 'Select Registered Customer'
                            : customerMode === 'new'
                            ? 'Add New Customer'
                            : 'Walk-in Customer Details'}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {customerMode === 'existing'
                            ? 'Tap a customer below to select and continue to products'
                            : customerMode === 'new'
                            ? 'Fill in basic details to save customer and continue'
                            : 'Enter optional walk-in details or skip directly to products'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* MODE 1: SELECT REGISTERED CUSTOMER */}
                  {customerMode === 'existing' && (
                    <div className="space-y-4">
                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <div className="relative flex-1">
                          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            placeholder="Search customer by name, mobile number, or GSTIN..."
                            value={registeredCustomerSearch}
                            onChange={(e) => setRegisteredCustomerSearch(e.target.value)}
                            className="w-full h-11 sm:h-12 pl-10 pr-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#16202C] text-sm text-slate-900 dark:text-white"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setCustomerMode('new')}
                          className="h-11 sm:h-12 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <UserPlus className="w-4 h-4" />
                          <span>+ Add New Customer</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                        {filteredRegisteredCustomers.map((c) => {
                          const isSelected = selectedCustomerId === c.id;
                          return (
                            <div
                              key={c.id}
                              onClick={() => {
                                playClickSound();
                                setSelectedCustomerId(c.id);
                              }}
                              className={`p-4 rounded-2xl border-2 transition cursor-pointer flex flex-col justify-between gap-3 ${
                                isSelected
                                  ? 'border-[#0984E3] bg-blue-50/40 dark:bg-blue-950/30'
                                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16202C] hover:border-[#0984E3]'
                              }`}
                            >
                              <div>
                                <p className="font-bold text-sm sm:text-base text-slate-900 dark:text-white">
                                  {c.name}
                                </p>
                                <p className="text-xs font-mono text-slate-500 mt-0.5">{c.phone}</p>
                                {c.gstin && (
                                  <p className="text-[11px] font-mono text-slate-500 mt-1">
                                    GSTIN: {c.gstin}
                                  </p>
                                )}
                              </div>
                              <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                                <span className="text-xs font-bold text-[#0984E3]">
                                  {isSelected ? '✓ Selected' : 'Tap to select'}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    playClickSound();
                                    setSelectedCustomerId(c.id);
                                    setBuilderStep('quote_items');
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                                >
                                  <span>Select &amp; Continue</span>
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex justify-end pt-3">
                        <button
                          type="button"
                          onClick={() => setBuilderStep('quote_items')}
                          className="px-6 py-3 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white font-bold text-sm flex items-center gap-2 cursor-pointer"
                        >
                          <span>Continue with {activeBuilderCustomer.name}</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* MODE 2: ADD NEW CUSTOMER */}
                  {customerMode === 'new' && (
                    <div className="p-5 sm:p-7 rounded-2xl bg-white dark:bg-[#16202C] border border-slate-200 dark:border-slate-800 space-y-5">
                      {newPartyError && (
                        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-bold text-xs">
                          {newPartyError}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
                        <div>
                          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                            Customer / Party Name *
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. Shree Ganesh Enterprises"
                            value={newPartyName}
                            onChange={(e) => setNewPartyName(e.target.value)}
                            className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                            Mobile Number (10 digits) *
                          </label>
                          <input
                            type="tel"
                            placeholder="9876543210"
                            value={newPartyPhone}
                            onChange={(e) => setNewPartyPhone(e.target.value)}
                            className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                            GSTIN (Optional)
                          </label>
                          <input
                            type="text"
                            placeholder="27ABCDE1234F1Z5"
                            value={newPartyGstin}
                            onChange={(e) => setNewPartyGstin(e.target.value.toUpperCase())}
                            className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono uppercase"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                            State
                          </label>
                          <select
                            value={newPartyStateCode}
                            onChange={(e) => setNewPartyStateCode(e.target.value)}
                            className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                          >
                            {INDIAN_STATES.map((st) => (
                              <option key={st.code} value={st.code}>
                                {st.code} - {st.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                            Billing Address (Optional)
                          </label>
                          <input
                            type="text"
                            placeholder="Shop/Office No, Street, City"
                            value={newPartyAddress}
                            onChange={(e) => setNewPartyAddress(e.target.value)}
                            className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                          />
                        </div>
                      </div>

                      <div className="flex justify-end pt-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            handleSaveNewParty(e as any);
                            if (newPartyName.trim() && newPartyPhone.replace(/\D/g, '').length >= 10) {
                              setBuilderStep('quote_items');
                            }
                          }}
                          className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center gap-2 cursor-pointer"
                        >
                          <span>Save Customer &amp; Continue</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* MODE 3: WALK-IN CUSTOMER */}
                  {customerMode === 'walk_in' && (
                    <div className="p-5 sm:p-7 rounded-2xl bg-white dark:bg-[#16202C] border border-slate-200 dark:border-slate-800 space-y-5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
                        <div>
                          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                            Walk-in Customer Name (Optional)
                          </label>
                          <input
                            type="text"
                            placeholder="Leave blank for Walk-in Customer or enter name..."
                            value={walkInName}
                            onChange={(e) => setWalkInName(e.target.value)}
                            className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                            Mobile Number (Optional)
                          </label>
                          <input
                            type="tel"
                            placeholder="98XXXXXXXX"
                            value={walkInPhone}
                            onChange={(e) => setWalkInPhone(e.target.value)}
                            className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
                          />
                        </div>
                      </div>

                      <div className="flex justify-end pt-2">
                        <button
                          type="button"
                          onClick={() => setBuilderStep('quote_items')}
                          className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm flex items-center gap-2 cursor-pointer"
                        >
                          <span>Continue to Products &amp; Quote</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {builderStep === 'quote_items' && (
                <>
                  {/* Selected Customer Summary Bar with Quick Change Button */}
                  <div className="p-4 rounded-2xl bg-white dark:bg-[#16202C] border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#0984E3] text-white flex items-center justify-center font-bold">
                        <User className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-[11px] font-bold uppercase text-[#0984E3] block">
                          Selected Customer ({customerMode === 'existing' ? 'Registered' : customerMode === 'new' ? 'New Party' : 'Walk-in'})
                        </span>
                        <p className="font-black text-sm sm:text-base text-slate-900 dark:text-white">
                          {activeBuilderCustomer.name}{' '}
                          {activeBuilderCustomer.phone ? `• ${activeBuilderCustomer.phone}` : ''}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setBuilderStep('select_customer_type')}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 cursor-pointer"
                    >
                      Change Customer
                    </button>
                  </div>

                  {/* Row 1: Document Type, Number, Dates & Validity Presets */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 rounded-2xl bg-white dark:bg-[#16202C] border border-slate-200 dark:border-slate-800 text-xs">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Document Type
                      </label>
                      <select
                        value={documentType}
                        onChange={(e) => {
                          const nextType = e.target.value as QuotationDocumentType;
                          setDocumentType(nextType);
                          if (!editingQuotationId) {
                            setQuotationNo(generateNextQuotationNo(nextType));
                          }
                        }}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold"
                      >
                        <option value="quotation">Formal Quotation (QTN)</option>
                        <option value="estimate">Price Estimate / Kachha Quote (EST)</option>
                        <option value="proforma">Proforma Invoice (PI)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Quotation / Ref No *
                      </label>
                      <input
                        type="text"
                        value={quotationNo}
                        onChange={(e) => setQuotationNo(e.target.value)}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono font-bold"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Quotation Date
                      </label>
                      <input
                        type="date"
                        value={quotationDate}
                        onChange={(e) => setQuotationDate(e.target.value)}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-bold text-slate-700 dark:text-slate-300">
                          Valid Until ({validityDays}d)
                        </label>
                        <div className="flex gap-1">
                          {[7, 15, 30].map((d) => (
                            <button
                              key={d}
                              type="button"
                              onClick={() => handleSelectValidityDays(d)}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                                validityDays === d
                                  ? 'bg-[#0984E3] text-white'
                                  : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {d}d
                            </button>
                          ))}
                        </div>
                      </div>
                      <input
                        type="date"
                        value={validUntilDate}
                        onChange={(e) => setValidUntilDate(e.target.value)}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
                      />
                    </div>
                  </div>

                  {/* Row 3: Add Products from Catalog OR Custom Item */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    {/* Catalog Picker (7 cols) */}
                    <div className="lg:col-span-7 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Package className="w-4 h-4 text-[#0984E3]" /> Add Items from Store Catalog
                    </span>
                    <div className="relative w-56">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Search product or SKU..."
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        className="w-full h-8 pl-8 pr-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                    {products
                      .filter((p) => {
                        const q = productSearch.toLowerCase();
                        return !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
                      })
                      .map((prod) => (
                        <button
                          key={prod.id}
                          type="button"
                          onClick={() => handleAddProductToQuote(prod)}
                          className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#0984E3] bg-slate-50/70 dark:bg-slate-800/50 text-left transition cursor-pointer group"
                        >
                          <div className="min-w-0 pr-2">
                            <p className="font-bold text-slate-900 dark:text-white truncate group-hover:text-[#0984E3]">
                              {prod.name}
                            </p>
                            <p className="text-[10px] text-slate-500 font-mono">
                              SKU: {prod.sku} • GST {prod.gstRate}%
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-mono font-bold text-slate-900 dark:text-white">
                              {formatCurrency(prod.sellingPrice)}
                            </p>
                            <span className="text-[10px] text-[#0984E3] font-bold">+ Add</span>
                          </div>
                        </button>
                      ))}
                  </div>
                </div>

                {/* Custom / Special Order Item Adder (5 cols) */}
                <div className="lg:col-span-5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
                  <span className="font-bold text-slate-900 dark:text-white block">
                    + Add Custom / Non-Catalog Item or Service
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="col-span-2">
                      <input
                        type="text"
                        placeholder="Item or service description..."
                        value={customItemName}
                        onChange={(e) => setCustomItemName(e.target.value)}
                        className="w-full h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <input
                        type="number"
                        min="1"
                        placeholder="Rate (₹)"
                        value={customItemPrice}
                        onChange={(e) =>
                          setCustomItemPrice(e.target.value ? Number(e.target.value) : '')
                        }
                        className="w-full h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                      />
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        type="number"
                        min="1"
                        placeholder="Qty"
                        value={customItemQty}
                        onChange={(e) =>
                          setCustomItemQty(e.target.value ? Number(e.target.value) : '')
                        }
                        className="w-1/2 h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                      />
                      <select
                        value={customItemGst}
                        onChange={(e) => setCustomItemGst(Number(e.target.value))}
                        className="w-1/2 h-8 px-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                      >
                        {[0, 5, 12, 18, 28].map((r) => (
                          <option key={r} value={r}>
                            {r}% GST
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddCustomItem}
                    className="w-full h-8 rounded-lg bg-slate-800 hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 text-white font-bold text-xs transition cursor-pointer"
                  >
                    + Add Custom Line Item
                  </button>
                </div>
              </div>

              {/* Row 4: Quoted Line Items Table */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    Quoted Line Items ({items.length})
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Adjust rates, quantities, item discounts, or GST slabs below
                  </span>
                </div>

                {items.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    Click any product above to add it to this quotation.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse min-w-[700px]">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase text-slate-500 bg-slate-50/50 dark:bg-slate-900">
                          <th className="py-2 px-3">#</th>
                          <th className="py-2 px-3">Item Description</th>
                          <th className="py-2 px-3 text-center w-24">Qty</th>
                          <th className="py-2 px-3 text-right w-28">Unit Rate (₹)</th>
                          <th className="py-2 px-3 text-right w-24">Disc (%)</th>
                          <th className="py-2 px-3 text-center w-24">GST %</th>
                          <th className="py-2 px-3 text-right">Taxable</th>
                          <th className="py-2 px-3 text-right">Line Total</th>
                          <th className="py-2 px-3 text-center w-10"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {calculation.computedItems.map((item, idx) => (
                          <tr key={item.id}>
                            <td className="py-2 px-3 font-mono text-slate-400">{idx + 1}</td>
                            <td className="py-2 px-3">
                              <p className="font-bold text-slate-900 dark:text-white">
                                {item.productName}
                              </p>
                              <span className="text-[10px] font-mono text-slate-400">
                                HSN: {item.hsn || '9983'} • {item.unit || 'PCS'}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-center">
                              <input
                                type="number"
                                min="1"
                                value={item.quantity}
                                onChange={(e) =>
                                  handleUpdateLineItem(item.id, 'quantity', Number(e.target.value))
                                }
                                className="w-20 h-8 px-2 text-center font-mono font-bold rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                              />
                            </td>
                            <td className="py-2 px-3 text-right">
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.price}
                                onChange={(e) =>
                                  handleUpdateLineItem(item.id, 'price', Number(e.target.value))
                                }
                                className="w-24 h-8 px-2 text-right font-mono font-bold rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                              />
                            </td>
                            <td className="py-2 px-3 text-right">
                              <input
                                type="number"
                                min="0"
                                max="100"
                                step="0.5"
                                value={item.discountValue || item.discountPercent || 0}
                                onChange={(e) =>
                                  handleUpdateLineItem(
                                    item.id,
                                    'discountValue',
                                    Number(e.target.value)
                                  )
                                }
                                className="w-20 h-8 px-2 text-right font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                              />
                            </td>
                            <td className="py-2 px-3 text-center">
                              <select
                                value={item.gstRate}
                                onChange={(e) =>
                                  handleUpdateLineItem(item.id, 'gstRate', Number(e.target.value))
                                }
                                className="h-8 px-1.5 font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                              >
                                {[0, 3, 5, 12, 18, 28].map((r) => (
                                  <option key={r} value={r}>
                                    {r}%
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums">
                              {formatCurrency(item.taxableAmount)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                              {formatCurrency(item.total)}
                            </td>
                            <td className="py-2 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveLineItem(item.id)}
                                className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Row 5: Notes, Terms & Live Summary */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
                <div className="lg:col-span-7 space-y-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Customer Notes / Special Offer Message
                    </label>
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Terms &amp; Conditions
                    </label>
                    <textarea
                      rows={3}
                      value={terms}
                      onChange={(e) => setTerms(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="lg:col-span-5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Gross Subtotal:</span>
                    <span className="font-mono font-bold">
                      {formatCurrency(calculation.grossSubtotal)}
                    </span>
                  </div>

                  {/* Extra Bill Discount */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-600 dark:text-slate-400">Extra Quote Discount:</span>
                    <div className="flex items-center gap-1">
                      <select
                        value={billDiscountMode}
                        onChange={(e) => setBillDiscountMode(e.target.value as DiscountMode)}
                        className="h-7 px-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                      >
                        <option value="percentage">% Off</option>
                        <option value="fixed">₹ Flat</option>
                      </select>
                      <input
                        type="number"
                        min="0"
                        value={billDiscountValue}
                        onChange={(e) =>
                          setBillDiscountValue(e.target.value ? Number(e.target.value) : '')
                        }
                        className="w-20 h-7 px-2 text-right font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                  </div>

                  {/* Freight / Other Charges */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-600 dark:text-slate-400">
                      Freight / Packing Charges (₹):
                    </span>
                    <input
                      type="number"
                      min="0"
                      value={otherCharges}
                      onChange={(e) =>
                        setOtherCharges(e.target.value ? Number(e.target.value) : '')
                      }
                      className="w-24 h-7 px-2 text-right font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-700 pt-2">
                    <span className="text-slate-500">Taxable Value:</span>
                    <span className="font-mono font-bold">
                      {formatCurrency(calculation.taxableAmount)}
                    </span>
                  </div>

                  {isInterState ? (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">IGST:</span>
                      <span className="font-mono font-semibold">
                        {formatCurrency(calculation.igstAmount)}
                      </span>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">CGST:</span>
                        <span className="font-mono font-semibold">
                          {formatCurrency(calculation.cgstAmount)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">SGST:</span>
                        <span className="font-mono font-semibold">
                          {formatCurrency(calculation.sgstAmount)}
                        </span>
                      </div>
                    </>
                  )}

                  <div className="flex items-center justify-between border-t-2 border-[#0984E3] pt-2.5 text-sm font-black text-[#0984E3] dark:text-[#00CEC9]">
                    <span>ESTIMATED GRAND TOTAL:</span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(calculation.grandTotal)}
                    </span>
                  </div>
                </div>
              </div>
                </>
              )}
            </div>

            {/* Full-Page Sticky Footer */}
            {builderStep === 'quote_items' && (
              <div className="sticky bottom-0 z-30 px-4 sm:px-8 py-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121922] flex flex-wrap items-center justify-between gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setBuilderStep('customer_action')}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Customer</span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={items.length === 0}
                    onClick={() => handleSaveQuotation('draft')}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                  >
                    Save as Draft
                  </button>
                  <button
                    type="button"
                    disabled={items.length === 0}
                    onClick={() => handleSaveQuotation('sent')}
                    className="px-5 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs sm:text-sm font-bold shadow-sm disabled:opacity-40 cursor-pointer flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    <span>
                      {editingQuotationId ? 'Save Changes' : 'Generate & Preview Quotation'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* A4 QUOTATION PREVIEW, PRINT & WHATSAPP MODAL                              */}
      {/* ========================================================================= */}
      {previewQuotation && (
        <div className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Top Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 shrink-0">
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-sm text-[#0984E3] dark:text-[#00CEC9]">
                  #{previewQuotation.quotationNo}
                </span>
                {renderStatusBadge(previewQuotation.status)}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {previewQuotation.status !== 'converted' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        updateQuotationStatus(previewQuotation.id, 'accepted');
                        setPreviewQuotation({ ...previewQuotation, status: 'accepted' });
                        celebrateTaskCompletion(`Marked #${previewQuotation.quotationNo} as Accepted!`);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-xs font-bold cursor-pointer"
                    >
                      ✓ Mark Accepted
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const target = previewQuotation;
                        setPreviewQuotation(null);
                        setConvertModalQuotation(target);
                        setConvertPaymentMethod('upi');
                        setConvertAmountPaid(target.grandTotal);
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 shadow-xs cursor-pointer"
                    >
                      <FileCheck className="w-3.5 h-3.5" />
                      <span>Convert to GST Invoice</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => handlePrintQuotationPdf(previewQuotation)}
                  className="px-3.5 py-1.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold flex items-center gap-1 shadow-xs cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / Download PDF</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPreviewQuotation(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* A4 Document Sheet Preview */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100 dark:bg-slate-950">
              <div className="bg-white text-slate-900 rounded-xl shadow-lg border border-slate-200 p-6 sm:p-8 max-w-3xl mx-auto space-y-5 text-xs">
                <div className="flex flex-col sm:flex-row justify-between items-start gap-4 border-b-2 border-[#0984E3] pb-4">
                  <div>
                    <h2 className="text-xl font-black text-[#0984E3] uppercase">
                      {business.name}
                    </h2>
                    <p className="text-slate-600">
                      {business.address}, {business.city}, {business.state} - {business.pinCode}
                    </p>
                    <p className="font-mono text-[11px] text-slate-700 mt-0.5">
                      <strong>GSTIN:</strong> {business.gstin || 'N/A'} | <strong>Phone:</strong> {business.phone}
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <span className="inline-block px-3 py-1 rounded-md bg-[#0984E3] text-white font-black text-xs uppercase tracking-wider">
                      {previewQuotation.documentType === 'estimate'
                        ? 'PRICE ESTIMATE'
                        : previewQuotation.documentType === 'proforma'
                        ? 'PROFORMA INVOICE'
                        : 'PRICE QUOTATION'}
                    </span>
                    <p className="font-mono font-bold mt-2">
                      Ref No: {previewQuotation.quotationNo}
                    </p>
                    <p className="text-slate-600">
                      Date: {formatDate(previewQuotation.quotationDate)}
                    </p>
                    <p className="font-bold text-amber-600">
                      Valid Until: {formatDate(previewQuotation.validUntil)} ({previewQuotation.validityDays} Days)
                    </p>
                  </div>
                </div>

                {previewQuotation.subject && (
                  <div className="p-2.5 rounded-lg bg-blue-50 border-l-4 border-[#0984E3] text-slate-800">
                    <strong>Subject:</strong> {previewQuotation.subject}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-[#0984E3]">
                      Prepared For (Customer)
                    </span>
                    <p className="font-bold text-sm text-slate-900 mt-0.5">
                      {previewQuotation.customerName}
                    </p>
                    {previewQuotation.customerPhone && (
                      <p className="text-slate-600 font-mono">Phone: {previewQuotation.customerPhone}</p>
                    )}
                    {previewQuotation.customerAddress && (
                      <p className="text-slate-600">{previewQuotation.customerAddress}</p>
                    )}
                    {previewQuotation.customerGstin && (
                      <p className="font-mono font-semibold text-slate-700">
                        GSTIN: {previewQuotation.customerGstin}
                      </p>
                    )}
                  </div>
                  <div className="sm:text-right">
                    <span className="text-[10px] font-bold uppercase text-[#0984E3]">
                      Tax &amp; Supply Details
                    </span>
                    <p className="mt-0.5">
                      Supply: <strong>{previewQuotation.isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}</strong>
                    </p>
                    {previewQuotation.referenceNo && (
                      <p className="font-mono">Inquiry Ref: {previewQuotation.referenceNo}</p>
                    )}
                    {previewQuotation.convertedInvoiceNo && (
                      <p className="text-emerald-600 font-bold">
                        Converted Invoice: #{previewQuotation.convertedInvoiceNo}
                      </p>
                    )}
                  </div>
                </div>

                {/* Items Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-100 border-b-2 border-slate-300 text-[10px] font-bold uppercase text-slate-700">
                        <th className="py-2 px-2.5">#</th>
                        <th className="py-2 px-2.5">Item Description</th>
                        <th className="py-2 px-2.5 text-center">HSN</th>
                        <th className="py-2 px-2.5 text-center">Qty</th>
                        <th className="py-2 px-2.5 text-right">Rate</th>
                        <th className="py-2 px-2.5 text-right">Taxable</th>
                        <th className="py-2 px-2.5 text-center">GST</th>
                        <th className="py-2 px-2.5 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {previewQuotation.items.map((item, idx) => (
                        <tr key={item.id}>
                          <td className="py-2 px-2.5 font-mono">{idx + 1}</td>
                          <td className="py-2 px-2.5 font-semibold">{item.productName}</td>
                          <td className="py-2 px-2.5 text-center font-mono">{item.hsn || '9983'}</td>
                          <td className="py-2 px-2.5 text-center font-mono">
                            {item.quantity} {item.unit || 'PCS'}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono">
                            {formatCurrency(item.price)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono">
                            {formatCurrency(item.taxableAmount)}
                          </td>
                          <td className="py-2 px-2.5 text-center font-mono">{item.gstRate}%</td>
                          <td className="py-2 px-2.5 text-right font-mono font-bold">
                            {formatCurrency(item.total)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Totals & Terms */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200">
                  <div className="space-y-2 text-[11px] text-slate-600">
                    <p>
                      <strong>Amount in Words:</strong>{' '}
                      <span className="text-slate-900 font-semibold">
                        {numberToIndianWords(previewQuotation.grandTotal)}
                      </span>
                    </p>
                    {previewQuotation.notes && (
                      <p>
                        <strong>Notes:</strong> {previewQuotation.notes}
                      </p>
                    )}
                    {previewQuotation.terms && (
                      <div className="pt-1">
                        <strong>Terms &amp; Conditions:</strong>
                        <p className="whitespace-pre-line mt-0.5">{previewQuotation.terms}</p>
                      </div>
                    )}
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 font-mono">
                    <div className="flex justify-between">
                      <span>Subtotal:</span>
                      <span>{formatCurrency(previewQuotation.subtotal)}</span>
                    </div>
                    {previewQuotation.discount > 0 && (
                      <div className="flex justify-between text-emerald-600">
                        <span>Discount:</span>
                        <span>-{formatCurrency(previewQuotation.discount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Taxable Value:</span>
                      <span>{formatCurrency(previewQuotation.taxableAmount)}</span>
                    </div>
                    {previewQuotation.isInterState ? (
                      <div className="flex justify-between">
                        <span>IGST:</span>
                        <span>{formatCurrency(previewQuotation.igstAmount)}</span>
                      </div>
                    ) : (
                      <>
                        <div className="flex justify-between">
                          <span>CGST:</span>
                          <span>{formatCurrency(previewQuotation.cgstAmount)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>SGST:</span>
                          <span>{formatCurrency(previewQuotation.sgstAmount)}</span>
                        </div>
                      </>
                    )}
                    <div className="flex justify-between border-t-2 border-[#0984E3] pt-2 text-sm font-black text-[#0984E3]">
                      <span>ESTIMATED TOTAL:</span>
                      <span>{formatCurrency(previewQuotation.grandTotal)}</span>
                    </div>
                  </div>
                </div>

                {/* VYAPARRISE Branded PDF Footer */}
                <VyaparisePdfFooter />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* + ADD NEW PARTY COMPACT MODAL                                             */}
      {/* ========================================================================= */}
      {isNewPartyModalOpen && (
        <div className="fixed inset-0 z-[60] bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-3.5 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-emerald-600" />
                  <span>+ Add New Party / Customer</span>
                </h3>
                <p className="text-[11px] text-slate-500">
                  Saves directly to your Customers database &amp; selects in quotation
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsNewPartyModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {newPartyError && (
              <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-semibold text-[11px]">
                {newPartyError}
              </div>
            )}

            <form onSubmit={handleSaveNewParty} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Party / Customer Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Shree Ganesh Enterprises"
                    value={newPartyName}
                    onChange={(e) => setNewPartyName(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="10-digit mobile"
                    value={newPartyPhone}
                    onChange={(e) => setNewPartyPhone(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Email (Optional)
                  </label>
                  <input
                    type="email"
                    placeholder="party@email.com"
                    value={newPartyEmail}
                    onChange={(e) => setNewPartyEmail(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Billing Address
                  </label>
                  <input
                    type="text"
                    placeholder="Shop/Office No, Street, City"
                    value={newPartyAddress}
                    onChange={(e) => setNewPartyAddress(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    GSTIN (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="27ABCDE1234F1Z5"
                    value={newPartyGstin}
                    onChange={(e) => setNewPartyGstin(e.target.value.toUpperCase())}
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    State
                  </label>
                  <select
                    value={newPartyStateCode}
                    onChange={(e) => setNewPartyStateCode(e.target.value)}
                    className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    {INDIAN_STATES.map((st) => (
                      <option key={st.code} value={st.code}>
                        {st.code} - {st.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsNewPartyModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xs cursor-pointer"
                >
                  Save &amp; Select Party
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 1-CLICK CONVERT QUOTATION TO GST INVOICE MODAL                            */}
      {/* ========================================================================= */}
      {convertModalQuotation && (
        <div className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FileCheck className="w-5 h-5 text-emerald-600" />
                  <span>Convert to GST Tax Invoice</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Quote #{convertModalQuotation.quotationNo} • {convertModalQuotation.customerName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConvertModalQuotation(null)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmConvert} className="space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="font-semibold text-slate-600 dark:text-slate-400">
                  Final Invoice Total:
                </span>
                <span className="text-lg font-black font-mono text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(convertModalQuotation.grandTotal)}
                </span>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Select Payment Mode
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'upi', label: 'UPI / QR' },
                    { id: 'cash', label: 'Cash' },
                    { id: 'card', label: 'Card' },
                    { id: 'bank_transfer', label: 'NEFT / RTGS' },
                    { id: 'credit', label: 'Khata / Udhaar' },
                  ].map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => {
                        setConvertPaymentMethod(pm.id as PaymentMethod);
                        if (pm.id === 'credit') {
                          setConvertAmountPaid(0);
                        } else {
                          setConvertAmountPaid(convertModalQuotation.grandTotal);
                        }
                      }}
                      className={`py-2 px-2.5 rounded-xl border font-bold text-center transition cursor-pointer ${
                        convertPaymentMethod === pm.id
                          ? 'border-[#0984E3] bg-blue-50 dark:bg-blue-950/40 text-[#0984E3] dark:text-[#00CEC9]'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {pm.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Amount Received Now (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  max={convertModalQuotation.grandTotal}
                  step="0.01"
                  value={convertAmountPaid}
                  onChange={(e) =>
                    setConvertAmountPaid(e.target.value === '' ? '' : Number(e.target.value))
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold text-slate-900 dark:text-white"
                />
                {Number(convertAmountPaid || 0) < convertModalQuotation.grandTotal && (
                  <p className="text-[11px] text-amber-600 mt-1">
                    Balance {formatCurrency(convertModalQuotation.grandTotal - Number(convertAmountPaid || 0))} will be added to Customer Khata.
                  </p>
                )}
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={openInvoicePrintAfterConvert}
                  onChange={(e) => setOpenInvoicePrintAfterConvert(e.target.checked)}
                  className="rounded text-[#0984E3]"
                />
                <span className="text-slate-700 dark:text-slate-300 font-medium">
                  Open Tax Invoice Print / PDF preview immediately after conversion
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConvertModalQuotation(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm cursor-pointer"
                >
                  ✓ Generate Final GST Invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
