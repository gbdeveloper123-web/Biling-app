import React, { useState, useMemo, useEffect } from 'react';
import {
  Boxes,
  Plus,
  Search,
  Filter,
  AlertTriangle,
  Sparkles,
  Barcode,
  Edit2,
  Trash2,
  History,
  TrendingDown,
  ArrowUpDown,
  Tag,
  X,
  Check,
  Package,
  Lock,
  Building2,
  ArrowRightLeft,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { Product, ProductStatus } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { getProductAiSuggestions } from '../services/aiService';
import { BarcodeScannerModal } from '../components/BarcodeScannerModal';
import { celebrateTaskCompletion } from '../utils/motion';
import { validateProductInput } from '../shared/validation';
import { FirebaseFileUploader } from '../components/FirebaseFileUploader';
import type { StorageFileMetadata } from '../shared/storagePolicy';

export const InventoryView: React.FC = () => {
  const {
    business,
    products,
    addProduct,
    updateProduct,
    deleteProduct,
    adjustStock,
    stockMovements,
    suppliers,
    addToCart,
    setActiveView,
    currentStaff,
    isCurrentStaffOwner,
    hasPermission,
    branches,
    activeBranch,
    accessibleBranches,
    canAccessBranch,
    selectBranch,
    getBranchStock,
    getCompanyTotalStock,
    getProductBranchBreakdown,
    stockTransfers,
    createStockTransferInContext,
    transitionStockTransferInContext,
  } = useShop();

  // RBAC: Wholesale purchase cost is confidential to Owner, Managers, Accountants, and Inventory Managers
  const canViewCostPrice = useMemo(() => {
    if (isCurrentStaffOwner || currentStaff?.isOwner) return true;
    if (
      currentStaff?.role === 'manager' ||
      currentStaff?.role === 'accountant' ||
      currentStaff?.role === 'inventory_manager'
    ) {
      return true;
    }
    if (
      Array.isArray(currentStaff?.roles) &&
      (currentStaff.roles.includes('manager') ||
        currentStaff.roles.includes('accountant') ||
        currentStaff.roles.includes('inventory_manager'))
    ) {
      return true;
    }
    if (currentStaff?.permissions?.viewProfit) return true;
    return hasPermission('purchases', 'view') || hasPermission('inventory', 'manage');
  }, [isCurrentStaffOwner, currentStaff, hasPermission]);

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [selectedStockProduct, setSelectedStockProduct] = useState<Product | null>(null);
  const [isBarcodeModalOpen, setIsBarcodeModalOpen] = useState(false);
  const [isHistoryDrawerOpen, setIsHistoryDrawerOpen] = useState(false);

  // Branch-Wise Inventory Scope ('all_consolidated' or specific branchId)
  const [inventoryBranchView, setInventoryBranchView] = useState<string>(
    activeBranch?.branchId || 'br_01_main'
  );
  const [historyBranchFilter, setHistoryBranchFilter] = useState<string>('active_branch');
  const [breakdownProduct, setBreakdownProduct] = useState<Product | null>(null);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transferSourceBranchId, setTransferSourceBranchId] = useState<string>(
    activeBranch?.branchId || 'br_01_main'
  );
  const [transferDestBranchId, setTransferDestBranchId] = useState<string>('br_02_lucknow');
  const [transferProductId, setTransferProductId] = useState<string>(products[0]?.id || 'prod_1');
  const [transferQty, setTransferQty] = useState<number | ''>(2);
  const [transferNotes, setTransferNotes] = useState<string>('');
  const [transferError, setTransferError] = useState<string | null>(null);

  useEffect(() => {
    if (activeBranch?.branchId && inventoryBranchView !== 'all_consolidated') {
      setInventoryBranchView(activeBranch.branchId);
      setTransferSourceBranchId(activeBranch.branchId);
    }
  }, [activeBranch?.branchId]);

  const selectedViewBranch = useMemo(() => {
    if (inventoryBranchView === 'all_consolidated') return null;
    return (
      branches.find((b) => b.branchId === inventoryBranchView) ||
      activeBranch ||
      branches[0] ||
      null
    );
  }, [branches, inventoryBranchView, activeBranch]);

  const getEffectiveStock = (p: Product): number => {
    if (inventoryBranchView === 'all_consolidated') {
      return getCompanyTotalStock(p.id);
    }
    return getBranchStock(p.id, selectedViewBranch?.branchId || activeBranch?.branchId);
  };

  const getEffectiveStatus = (p: Product): ProductStatus => {
    const qty = getEffectiveStock(p);
    if (qty <= 0) return 'out_of_stock';
    if (qty <= (p.minStockLevel || 5)) return 'low_stock';
    return 'in_stock';
  };

  // Product capacity calculation & Add-on state (₹50 on 2,000 products when limit reached)
  const baseProductLimit =
    business.plan === 'business' ? 10000 : business.plan === 'pro' ? 2500 : 1200;
  const activeAddonProductUnits =
    business.additionalProductUnits ??
    (business.activeAddOns || [])
      .filter((a) => a.status === 'active' && a.addonType === 'products_addon')
      .reduce((s, a) => s + a.quantity, 0);
  const addonProductLimit =
    business.additionalProductsLimit ?? activeAddonProductUnits * 2000;
  const totalProductLimit = baseProductLimit + addonProductLimit;
  const isProductLimitReached = !editingProduct && products.length >= totalProductLimit;

  const handleBuyAdditionalProductsAddon = async () => {
    await addToCart({
      itemId: 'additional_products_addon',
      itemType: 'products_addon',
      name: 'Additional Products Add-on (+2,000 Products)',
      description: '1 pack (+2,000 additional products capacity @ ₹50 on 2,000 products)',
      billingPeriod: 'monthly',
      quantity: 1,
      unitPrice: 50,
      price: 50,
      originalPrice: 50,
      discountAmount: 0,
      renewalTerms: '₹50 on 2,000 additional products.',
      metadata: {
        entitlementPerUnit: 2000,
        totalEntitlement: 2000,
        entitlementUnitLabel: 'products',
      },
    });
    setIsAddModalOpen(false);
    setActiveView('cart');
  };

  // AI Assistant loading
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [productFormError, setProductFormError] = useState<string | null>(null);

  // Form State
  const [formName, setFormName] = useState('');
  const [formSku, setFormSku] = useState('');
  const [formBarcode, setFormBarcode] = useState('');
  const [formCategory, setFormCategory] = useState('General');
  const [formSubcategory, setFormSubcategory] = useState('');
  const [formBrand, setFormBrand] = useState('');
  const [formUnit, setFormUnit] = useState('PCS');
  const [formPurchasePrice, setFormPurchasePrice] = useState<number | ''>(100);
  const [formSellingPrice, setFormSellingPrice] = useState<number | ''>(199);
  const [formMrp, setFormMrp] = useState<number | ''>(249);
  const [formStock, setFormStock] = useState<number | ''>(10);
  const [formMinStock, setFormMinStock] = useState<number | ''>(5);
  const [formGstRate, setFormGstRate] = useState<number>(18);
  const [formHsnCode, setFormHsnCode] = useState('9983');
  const [formSupplyNature, setFormSupplyNature] = useState<'goods' | 'services'>('goods');
  const [formTaxCategory, setFormTaxCategory] = useState<
    'taxable' | 'exempt' | 'nil_rated' | 'zero_rated' | 'non_gst'
  >('taxable');
  const [formIsHandicraft, setFormIsHandicraft] = useState(false);
  const [formSupplierId, setFormSupplierId] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [formProductFiles, setFormProductFiles] = useState<StorageFileMetadata[]>([]);
  const [aiHsnResult, setAiHsnResult] = useState<{
    hsnCode: string;
    gstRate: number;
    chapter: string;
    officialDescription: string;
    category: string;
    unitSuggestion: string;
    slabNote: string;
    confidence: string;
    alternatives: Array<{
      hsnCode: string;
      gstRate: number;
      description: string;
      slabNote: string;
    }>;
  } | null>(null);
  const [isHsnFinderModalOpen, setIsHsnFinderModalOpen] = useState(false);
  const [hsnFinderQuery, setHsnFinderQuery] = useState('');
  const [hsnFinderPrice, setHsnFinderPrice] = useState<number | ''>('');
  const [isHsnFinderLoading, setIsHsnFinderLoading] = useState(false);
  const [hsnFinderResult, setHsnFinderResult] = useState<{
    hsnCode: string;
    gstRate: number;
    chapter: string;
    officialDescription: string;
    category: string;
    unitSuggestion: string;
    slabNote: string;
    confidence: string;
    alternatives: Array<{
      hsnCode: string;
      gstRate: number;
      description: string;
      slabNote: string;
    }>;
  } | null>(null);

  // Stock Adjustment Form State
  const [adjChange, setAdjChange] = useState<number | ''>('');
  const [adjType, setAdjType] = useState<any>('adjustment');
  const [adjReason, setAdjReason] = useState('');
  const [adjBranchId, setAdjBranchId] = useState<string>(activeBranch?.branchId || 'br_01_main');

  useEffect(() => {
    if (selectedStockProduct) {
      setAdjBranchId(
        selectedViewBranch?.branchId || activeBranch?.branchId || 'br_01_main'
      );
    }
  }, [selectedStockProduct, selectedViewBranch?.branchId, activeBranch?.branchId]);

  // Categories list
  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return Array.from(set);
  }, [products]);

  // Filtered Products (with branch-specific stock status)
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.includes(q) ||
        p.hsnCode.includes(q);

      const matchesCat = categoryFilter === 'all' || p.category === categoryFilter;
      const effectiveStatus = getEffectiveStatus(p);
      const matchesStatus = statusFilter === 'all' || effectiveStatus === statusFilter;

      return matchesSearch && matchesCat && matchesStatus;
    });
  }, [products, searchTerm, categoryFilter, statusFilter, inventoryBranchView, selectedViewBranch, activeBranch]);

  // Aggregate Metrics (Strictly for selected branch or consolidated view)
  const totalStockUnits = products.reduce((s, p) => s + getEffectiveStock(p), 0);
  const totalStockValue = products.reduce((s, p) => s + getEffectiveStock(p) * p.purchasePrice, 0);
  const lowStockCount = products.filter((p) => getEffectiveStatus(p) === 'low_stock').length;
  const outOfStockCount = products.filter((p) => getEffectiveStatus(p) === 'out_of_stock').length;

  // AI Product & HSN Assistant Trigger
  const handleAiSuggest = async () => {
    if (!formName.trim()) {
      setAiNotice('Please enter a Product Name first so AI can find the accurate HSN code & GST rate.');
      return;
    }
    setIsAiLoading(true);
    setAiNotice(null);

    try {
      const hsnRes = await fetch('/api/ai/hsn-lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productName: formName.trim(),
          category: formCategory,
          description: formDescription,
          sellingPrice: Number(formSellingPrice) || 0,
        }),
      });
      if (hsnRes.ok) {
        const hsnData = await hsnRes.json();
        if (hsnData?.result) {
          const r = hsnData.result;
          setAiHsnResult(r);
          if (r.hsnCode) setFormHsnCode(r.hsnCode);
          if (typeof r.gstRate === 'number') {
            setFormGstRate(r.gstRate);
            setFormTaxCategory(r.gstRate === 0 ? 'exempt' : 'taxable');
          }
          if (r.category && (!formCategory || formCategory === 'General')) {
            setFormCategory(r.category);
          }
          if (r.unitSuggestion) setFormUnit(r.unitSuggestion);
          setAiNotice(
            `AI HSN Match: ${r.hsnCode} • ${r.gstRate}% GST (${r.chapter}) — ${r.slabNote}`
          );
        }
      }
    } catch {
      // Fallback to client helper if network error
    }

    const suggestion = await getProductAiSuggestions(formName, formCategory);
    if (suggestion) {
      if (suggestion.subcategory) setFormSubcategory(suggestion.subcategory);
      if (suggestion.shortDescription && !formDescription) {
        setFormDescription(suggestion.shortDescription);
      }
    }
    setIsAiLoading(false);
  };

  const handleRunStandaloneHsnFinder = async (customQuery?: string) => {
    const q = (customQuery ?? hsnFinderQuery).trim();
    if (!q) return;
    if (customQuery) setHsnFinderQuery(customQuery);
    setIsHsnFinderLoading(true);
    try {
      const res = await fetch('/api/ai/hsn-lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productName: q,
          sellingPrice: Number(hsnFinderPrice) || 0,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.result) {
          setHsnFinderResult(data.result);
        }
      }
    } catch {
      // ignore
    } finally {
      setIsHsnFinderLoading(false);
    }
  };

  // Open Edit Product
  const handleOpenEdit = (p: Product) => {
    setEditingProduct(p);
    setFormName(p.name);
    setFormSku(p.sku);
    setFormBarcode(p.barcode);
    setFormCategory(p.category);
    setFormSubcategory(p.subcategory || '');
    setFormBrand(p.brand || '');
    setFormUnit(p.unit);
    setFormPurchasePrice(p.purchasePrice);
    setFormSellingPrice(p.sellingPrice);
    setFormMrp(p.mrp);
    setFormStock(p.stock);
    setFormMinStock(p.minStockLevel);
    setFormGstRate(p.gstRate);
    setFormHsnCode(p.hsnCode);
    setFormSupplyNature(p.supplyNature || 'goods');
    setFormTaxCategory(p.taxCategory || (p.gstRate === 0 ? 'exempt' : 'taxable'));
    setFormIsHandicraft(Boolean(p.isHandicraft));
    setFormSupplierId(p.supplierId || '');
    setFormDescription(p.description || '');
    setFormImageUrl('');
    setFormProductFiles(
      (p.images || []).filter(Boolean).slice(0, 9).map((url, idx) => {
        const safeName = `${p.name.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 24)}_${idx + 1}.jpg`;
        return {
          fileId: `existing_${p.id}_${idx}`,
          companyId: business.id,
          userId: currentStaff?.id || 'usr_01',
          recordId: p.id,
          storagePath: `companies/${business.id}/products/${p.id}/${safeName}`,
          originalFileName: `Product Image ${idx + 1}.jpg`,
          safeStoredFileName: safeName,
          contentType: 'image/jpeg',
          fileSize: 0,
          uploadedAt: new Date().toISOString(),
          uploadedBy: currentStaff?.name || 'Business Owner',
          category: 'product_image' as const,
          status: 'active' as const,
          downloadUrl: url,
        };
      })
    );
    setIsAddModalOpen(true);
  };

  const handleResetForm = () => {
    setEditingProduct(null);
    setFormName('');
    setFormSku('');
    setFormBarcode('');
    setFormCategory('General');
    setFormSubcategory('');
    setFormBrand('');
    setFormUnit('PCS');
    setFormPurchasePrice(100);
    setFormSellingPrice(199);
    setFormMrp(249);
    setFormStock(10);
    setFormMinStock(5);
    setFormGstRate(business.gstRegistrationType === 'regular' ? 18 : 0);
    setFormHsnCode('9983');
    setFormSupplyNature('goods');
    setFormTaxCategory('taxable');
    setFormIsHandicraft(false);
    setFormSupplierId('');
    setFormDescription('');
    setFormImageUrl('');
    setFormProductFiles([]);
    setAiNotice(null);
    setProductFormError(null);
    setIsAddModalOpen(false);
  };

  // Save Product (Create / Update)
  const handleSubmitProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct && products.length >= totalProductLimit) {
      return;
    }

    const validation = validateProductInput({
      name: formName,
      category: formCategory,
      sellingPrice: formSellingPrice,
      costPrice: formPurchasePrice,
      mrp: formMrp,
      stock: formStock,
      minStockLevel: formMinStock,
      gstRate: formGstRate,
      hsnCode: formHsnCode,
    });
    if (!validation.valid) {
      setProductFormError(validation.firstError || 'Please verify product fields.');
      return;
    }
    setProductFormError(null);

    const skuGen = formSku || `SKU-${Date.now().toString().slice(-6)}`;
    const barcodeGen = formBarcode || `890${Date.now().toString().slice(-9)}`;
    const stockVal = Number(formStock) || 0;
    const minVal = Number(formMinStock) || 5;
    const statusVal: ProductStatus =
      stockVal === 0 ? 'out_of_stock' : stockVal <= minVal ? 'low_stock' : 'in_stock';

    const supObj = suppliers.find((s) => s.id === formSupplierId);

    const effectiveRate =
      formTaxCategory === 'exempt' ||
      formTaxCategory === 'nil_rated' ||
      formTaxCategory === 'non_gst'
        ? 0
        : formGstRate;

    const uploadedImageUrls = formProductFiles
      .map((f) => f.downloadUrl)
      .filter((u): u is string => Boolean(u));
    const trimmedExternalUrl = formImageUrl.trim();
    const combinedImages: string[] = Array.from(
      new Set(
        trimmedExternalUrl
          ? [...uploadedImageUrls, trimmedExternalUrl]
          : uploadedImageUrls
      )
    ).slice(0, 9);

    if (editingProduct) {
      updateProduct(editingProduct.id, {
        name: formName,
        sku: skuGen,
        barcode: barcodeGen,
        category: formCategory,
        subcategory: formSubcategory,
        brand: formBrand,
        unit: formUnit,
        purchasePrice: Number(formPurchasePrice) || 0,
        sellingPrice: Number(formSellingPrice) || 0,
        mrp: Number(formMrp) || 0,
        stock: stockVal,
        minStockLevel: minVal,
        gstRate: effectiveRate,
        hsnCode: formHsnCode,
        supplyNature: formSupplyNature,
        taxCategory: formTaxCategory,
        isHandicraft: formIsHandicraft,
        supplierId: formSupplierId,
        supplierName: supObj?.businessName,
        description: formDescription,
        images: combinedImages.length > 0 ? combinedImages : editingProduct.images,
        status: statusVal,
      });
    } else {
      addProduct({
        name: formName,
        sku: skuGen,
        barcode: barcodeGen,
        category: formCategory,
        subcategory: formSubcategory,
        brand: formBrand,
        unit: formUnit,
        purchasePrice: Number(formPurchasePrice) || 0,
        sellingPrice: Number(formSellingPrice) || 0,
        mrp: Number(formMrp) || 0,
        stock: stockVal,
        openingStock: stockVal,
        minStockLevel: minVal,
        gstRate: effectiveRate,
        hsnCode: formHsnCode,
        supplyNature: formSupplyNature,
        taxCategory: formTaxCategory,
        isHandicraft: formIsHandicraft,
        supplierId: formSupplierId,
        supplierName: supObj?.businessName,
        description: formDescription,
        images:
          combinedImages.length > 0
            ? combinedImages
            : ['https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=400&q=80'],
        status: statusVal,
      });
    }

    celebrateTaskCompletion(editingProduct ? 'Product updated successfully!' : 'New product added!');
    handleResetForm();
  };

  // Submit Stock Adjustment (Branch-Scoped)
  const handleStockAdjSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStockProduct || !adjChange) return;
    const targetBranch = adjBranchId || selectedViewBranch?.branchId || activeBranch?.branchId;
    const delta = Number(adjChange);
    const multiplier = adjType === 'damaged' || adjType === 'expired' ? -1 : 1;
    adjustStock(
      selectedStockProduct.id,
      delta * multiplier,
      adjType,
      adjReason || 'Inventory adjustment',
      targetBranch
    );
    celebrateTaskCompletion('Branch stock adjustment recorded!');
    setSelectedStockProduct(null);
    setAdjChange('');
    setAdjReason('');
  };

  // Submit New Inter-Branch Stock Transfer Request
  const handleCreateTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTransferError(null);
    const prod = products.find((p) => p.id === transferProductId);
    if (!prod) {
      setTransferError('Please select a valid product.');
      return;
    }
    const qty = Number(transferQty) || 0;
    const res = await createStockTransferInContext({
      sourceBranchId: transferSourceBranchId,
      destinationBranchId: transferDestBranchId,
      transferReason: transferNotes || 'Inter-Branch Stock Replenishment',
      items: [
        {
          productId: prod.id,
          productName: prod.name,
          sku: prod.sku,
          quantity: qty,
          unitCost: prod.purchasePrice,
        },
      ],
      notes: transferNotes,
    });
    if (!res.ok) {
      setTransferError(res.error || 'Could not create transfer request.');
      return;
    }
    celebrateTaskCompletion(`Stock transfer ${res.transfer?.transferNumber} requested!`);
    setTransferQty(2);
    setTransferNotes('');
  };

  return (
    <div className="vy-view-container space-y-4 sm:space-y-6">
      {/* Top Header */}
      <div className="vy-card-surface p-3 sm:p-3.5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#0984E3] to-[#00CEC9] text-white flex items-center justify-center shadow-xs">
              <Boxes className="w-4 h-4" />
            </div>
            <h2 className="text-base sm:text-lg font-bold text-[#1E272E] dark:text-white">
              Inventory &amp; Branch Stock Management
            </h2>
            {selectedViewBranch ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/60 text-blue-700 dark:text-blue-300 text-[11px] font-bold">
                <Building2 className="w-3.5 h-3.5" />
                <span className="font-mono">{selectedViewBranch.branchCode}</span>
                <span>– {selectedViewBranch.branchName}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-purple-50 dark:bg-purple-950/50 border border-purple-200 dark:border-purple-800/60 text-purple-700 dark:text-purple-300 text-[11px] font-bold">
                <Building2 className="w-3.5 h-3.5" />
                <span>Consolidated Company Stock ({accessibleBranches.length} Branches)</span>
              </span>
            )}
          </div>
          <p className="text-xs text-[#636E72] dark:text-[#B2BEC3] mt-0.5">
            Shared company product catalogue with strict branch-isolated stock quantities, transfers, and movement ledger.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Active Branch Stock Switcher */}
          <select
            value={inventoryBranchView}
            onChange={(e) => {
              const val = e.target.value;
              setInventoryBranchView(val);
              if (val !== 'all_consolidated' && canAccessBranch(val)) {
                selectBranch(val);
              }
            }}
            className="h-8.5 px-3 text-xs font-bold rounded-xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 text-blue-900 dark:text-blue-200 cursor-pointer"
            title="Select Branch Inventory Stock View"
          >
            {accessibleBranches.map((b) => (
              <option key={b.branchId} value={b.branchId}>
                {b.branchCode} – {b.branchName} Stock
              </option>
            ))}
            {accessibleBranches.length > 1 && (
              <option value="all_consolidated">
                All Branches (Consolidated Company Stock)
              </option>
            )}
          </select>

          <button
            onClick={() => {
              setTransferError(null);
              setIsTransferModalOpen(true);
            }}
            className="flex items-center gap-1.5 h-8.5 px-3 text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 rounded-xl border border-indigo-200 dark:border-indigo-800/60 transition cursor-pointer"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" /> Branch Transfers ({stockTransfers.length})
          </button>

          <button
            onClick={() => setIsHistoryDrawerOpen(true)}
            className="flex items-center gap-1.5 h-8.5 px-3 text-xs font-semibold text-[#1E272E] dark:text-[#F5F6FA] bg-white/70 dark:bg-white/5 hover:bg-white rounded-xl border border-black/5 dark:border-white/10 transition cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-[#636E72]" /> Stock History
          </button>

          <button
            onClick={() => setIsBarcodeModalOpen(true)}
            className="flex items-center gap-1.5 h-8.5 px-3 text-xs font-semibold text-[#0984E3] dark:text-[#00CEC9] bg-[#0984E3]/10 dark:bg-[#00CEC9]/15 hover:bg-[#0984E3]/15 rounded-xl border border-[#0984E3]/20 transition cursor-pointer"
          >
            <Barcode className="w-3.5 h-3.5" /> Barcodes
          </button>

          <button
            onClick={() => {
              setIsHsnFinderModalOpen(true);
              if (!hsnFinderResult) {
                handleRunStandaloneHsnFinder('Fast Charging 65W Mobile Charger');
              }
            }}
            className="flex items-center gap-1.5 h-8.5 px-3 text-xs font-bold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 rounded-xl border border-purple-200 dark:border-purple-800/60 transition cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-600" /> AI HSN &amp; GST Finder
          </button>

          <button
            onClick={() => {
              handleResetForm();
              setAiHsnResult(null);
              setIsAddModalOpen(true);
            }}
            className="flex items-center gap-1.5 h-8.5 px-3.5 text-xs font-semibold text-white bg-gradient-to-r from-[#0984E3] to-[#00CEC9] hover:opacity-95 rounded-xl shadow-xs transition active:scale-95 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Product
          </button>
        </div>
      </div>

      {/* Aggregate Metrics Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="p-3 sm:p-3.5 rounded-2xl vy-card-surface space-y-0.5">
          <span className="text-[10px] font-bold text-[#636E72] dark:text-[#B2BEC3] uppercase tracking-wider block">
            {selectedViewBranch ? `${selectedViewBranch.branchCode} Stock Units` : 'Consolidated Units'}
          </span>
          <p className="text-base sm:text-xl font-bold font-mono text-[#1E272E] dark:text-white mt-0.5">
            {totalStockUnits} Units
          </p>
          <p className="text-[10px] text-[#636E72] dark:text-[#B2BEC3] truncate">
            Across {products.length} shared catalogue items
          </p>
        </div>

        <div className="p-3 sm:p-3.5 rounded-2xl vy-card-surface space-y-0.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-[#0984E3] dark:text-[#00CEC9] uppercase tracking-wider block">
              {selectedViewBranch ? `${selectedViewBranch.branchCode} Stock Value` : 'Company Stock Value'}
            </span>
            {!canViewCostPrice && <Lock className="w-3.5 h-3.5 text-amber-500" />}
          </div>
          <p className="text-base sm:text-xl font-bold font-mono text-[#1E272E] dark:text-white mt-0.5 truncate">
            {canViewCostPrice ? formatCurrency(totalStockValue) : '••••••'}
          </p>
          <p className="text-[10px] text-[#636E72] dark:text-[#B2BEC3]">
            {canViewCostPrice ? 'At purchase cost' : 'Confidential (Owner/Mgr/Inv Mgr)'}
          </p>
        </div>

        <div className="p-3 sm:p-3.5 rounded-2xl vy-card-surface space-y-0.5">
          <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider block">
            Low Stock ({selectedViewBranch ? selectedViewBranch.branchCode : 'All'})
          </span>
          <p className="text-base sm:text-xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-0.5">
            {lowStockCount} Products
          </p>
          <p className="text-[10px] text-[#636E72] dark:text-[#B2BEC3]">Needs branch restock</p>
        </div>

        <div className="p-3 sm:p-3.5 rounded-2xl vy-card-surface space-y-0.5">
          <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider block">
            Out of Stock ({selectedViewBranch ? selectedViewBranch.branchCode : 'All'})
          </span>
          <p className="text-base sm:text-xl font-bold font-mono text-rose-600 dark:text-rose-400 mt-0.5">
            {outOfStockCount} Products
          </p>
          <p className="text-[10px] text-[#636E72] dark:text-[#B2BEC3]">Zero stock in branch</p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="vy-card-surface p-3 sm:p-3.5 rounded-2xl flex flex-col md:flex-row gap-2.5 sm:gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search product name, SKU, barcode..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-8.5 sm:h-9 pl-9 pr-3.5 text-xs sm:text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Category Filter */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-8.5 sm:h-9 px-2.5 sm:px-3 text-xs sm:text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium flex-1 sm:flex-none"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8.5 sm:h-9 px-2.5 sm:px-3 text-xs sm:text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium flex-1 sm:flex-none"
          >
            <option value="all">All Statuses</option>
            <option value="in_stock">In Stock</option>
            <option value="low_stock">Low Stock</option>
            <option value="out_of_stock">Out of Stock</option>
          </select>
        </div>
      </div>

      {/* Products Display */}
      <div className="vy-card-surface rounded-2xl overflow-hidden">
        {filteredProducts.length === 0 ? (
          <div className="py-14 sm:py-16 text-center text-slate-400">
            <Package className="w-10 sm:w-12 h-10 sm:h-12 mx-auto text-slate-300 dark:text-slate-700 mb-2" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              No Products Match Criteria
            </p>
            <p className="text-xs mt-1">Try another search or add a new product.</p>
          </div>
        ) : (
          <>
            {/* Mobile Card List (md:hidden) - Zero horizontal scroll, compact and clean */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {filteredProducts.map((p) => {
                const effStock = getEffectiveStock(p);
                const effStatus = getEffectiveStatus(p);
                const isLow = effStatus === 'low_stock';
                const isOut = effStatus === 'out_of_stock';
                return (
                  <div key={p.id} className="p-2.5 space-y-1.5">
                    {/* Header Row: Thumbnail + Title + Status */}
                    <div className="flex items-start gap-2.5">
                      <img
                        src={p.images[0] || 'https://via.placeholder.com/60'}
                        alt={p.name}
                        className="w-10 h-10 object-cover rounded-xl border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-1.5">
                          <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white leading-tight line-clamp-1">
                            {p.name}
                          </h4>
                          <span
                            className={`text-[8.5px] px-1.5 py-0.5 rounded-full font-bold uppercase shrink-0 ${
                              effStatus === 'in_stock'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : isLow
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                            }`}
                          >
                            {effStatus.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5 text-[9.5px] text-slate-400 font-mono">
                          <span className="px-1 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-sans font-medium text-[9px]">
                            {p.category}
                          </span>
                          <span>SKU: {p.sku}</span>
                          {p.barcode && <span>• {p.barcode}</span>}
                        </div>
                      </div>
                    </div>

                    {/* Pricing & Branch Stock Row */}
                    <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/50 p-2 rounded-xl text-xs">
                      <div>
                        <span className="text-[9.5px] text-slate-400 uppercase font-semibold block">Price</span>
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-black text-slate-900 dark:text-white text-xs sm:text-sm">
                            {formatCurrency(p.sellingPrice)}
                          </span>
                          {p.mrp > p.sellingPrice && (
                            <span className="text-[9.5px] text-slate-400 line-through">
                              {formatCurrency(p.mrp)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] text-blue-600 dark:text-blue-400 uppercase font-bold block font-mono">
                          {selectedViewBranch ? `${selectedViewBranch.branchCode} Stock` : 'Total Stock'}
                        </span>
                        <span
                          className={`font-black text-sm font-mono ${
                            isOut
                              ? 'text-rose-600'
                              : isLow
                              ? 'text-amber-600'
                              : 'text-emerald-600'
                          }`}
                        >
                          {effStock} <span className="text-[10px] font-medium text-slate-400">{p.unit}</span>
                        </span>
                      </div>
                    </div>

                    {/* Actions Row */}
                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        onClick={() => setSelectedStockProduct(p)}
                        className="flex-1 py-1.5 px-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold rounded-xl transition flex items-center justify-center gap-1 active:scale-95"
                      >
                        ± Adjust Stock
                      </button>

                      <button
                        onClick={() => setBreakdownProduct(p)}
                        className="py-1.5 px-2.5 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-bold rounded-xl transition"
                        title="View Per-Branch Stock Breakdown"
                      >
                        Branches
                      </button>

                      <button
                        onClick={() => handleOpenEdit(p)}
                        className="p-2 text-slate-600 hover:text-indigo-600 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 rounded-xl transition active:scale-95"
                        title="Edit Product"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => {
                          if (window.confirm(`Delete product ${p.name}?`)) {
                            deleteProduct(p.id);
                          }
                        }}
                        className="p-2 text-slate-500 hover:text-rose-600 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 rounded-xl transition active:scale-95"
                        title="Delete Product"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (hidden md:block) */}
            <div className="hidden md:block overflow-x-auto -mx-1 sm:mx-0">
              <table className="w-full text-xs text-left min-w-[800px]">
                <thead>
                  <tr className="border-b border-[#DFE6E9]/80 dark:border-white/10 bg-[#F5F6FA]/80 dark:bg-[#1E272E]/60 text-[11px] font-bold text-[#636E72] dark:text-[#B2BEC3] uppercase tracking-wider">
                    <th className="py-2.5 px-3">Item Details</th>
                    <th className="py-2.5 px-3">SKU / Barcode</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3 text-center">HSN / GST</th>
                    <th className="py-2.5 px-3 text-right">
                      {canViewCostPrice ? 'Cost Price' : 'Cost'}
                    </th>
                    <th className="py-2.5 px-3 text-right">Sale Price</th>
                    <th className="py-2.5 px-3 text-center">
                      {selectedViewBranch ? `${selectedViewBranch.branchCode} Stock` : 'Total Stock'}
                    </th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5 dark:divide-white/5">
                  {filteredProducts.map((p) => {
                    const effStock = getEffectiveStock(p);
                    const effStatus = getEffectiveStatus(p);
                    return (
                      <tr key={p.id} className="hover:bg-blue-50/40 dark:hover:bg-white/[0.03] transition">
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={p.images[0] || 'https://via.placeholder.com/60'}
                              alt={p.name}
                              className="w-8.5 h-8.5 object-cover rounded-lg border border-black/5 dark:border-white/10 shrink-0"
                            />
                            <div>
                              <p className="font-bold text-[#1E272E] dark:text-white leading-tight">
                                {p.name}
                              </p>
                              {p.brand && <p className="text-[10px] text-[#636E72] dark:text-[#B2BEC3]">Brand: {p.brand}</p>}
                            </div>
                          </div>
                        </td>

                        <td className="py-2 px-3 font-mono text-[11px]">
                          <p className="font-semibold text-[#1E272E] dark:text-[#F5F6FA]">{p.sku}</p>
                          <p className="text-[#636E72] dark:text-[#B2BEC3] text-[10px]">{p.barcode}</p>
                        </td>

                        <td className="py-2 px-3">
                          <span className="px-2 py-0.5 rounded-lg bg-[#F5F6FA] dark:bg-white/5 text-[#636E72] dark:text-[#B2BEC3] font-medium text-[10px]">
                            {p.category}
                          </span>
                        </td>

                        <td className="py-2 px-3 text-center font-mono">
                          <span className="font-semibold">{p.hsnCode}</span>
                          <span className="text-[10px] text-[#636E72] dark:text-[#B2BEC3] block">{p.gstRate}% GST</span>
                        </td>

                        <td className="py-2 px-3 text-right font-medium text-[#636E72] dark:text-[#B2BEC3]">
                          {canViewCostPrice ? (
                            formatCurrency(p.purchasePrice)
                          ) : (
                            <span className="font-mono text-slate-400 tracking-wider text-[11px]">
                              ••••••
                            </span>
                          )}
                        </td>

                        <td className="py-2 px-3 text-right">
                          <p className="font-black text-[#1E272E] dark:text-white font-mono">
                            {formatCurrency(p.sellingPrice)}
                          </p>
                          {p.mrp > p.sellingPrice && (
                            <p className="text-[10px] text-[#636E72] dark:text-[#B2BEC3] line-through font-mono">
                              MRP: {formatCurrency(p.mrp)}
                            </p>
                          )}
                        </td>

                        <td className="py-2 px-3 text-center">
                          <span className="font-bold text-[#1E272E] dark:text-white text-xs font-mono">
                            {effStock}
                          </span>
                          <span className="text-[10px] text-[#636E72] dark:text-[#B2BEC3] block">{p.unit}</span>
                        </td>

                        <td className="py-2 px-3 text-center">
                          <span
                            className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase ${
                              effStatus === 'in_stock'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : effStatus === 'low_stock'
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {effStatus.replace('_', ' ')}
                          </span>
                        </td>

                        <td className="py-2 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setBreakdownProduct(p)}
                              className="px-2 py-1 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 text-[10px] font-bold rounded-lg transition cursor-pointer"
                              title="View Per-Branch Stock Breakdown"
                            >
                              Branches
                            </button>

                            <button
                              onClick={() => setSelectedStockProduct(p)}
                              className="px-2 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px] font-bold rounded-lg transition cursor-pointer"
                              title="Branch Stock Adjustment"
                            >
                              ± Stock
                            </button>

                            <button
                              onClick={() => handleOpenEdit(p)}
                              className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
                              title="Edit Product"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => {
                                if (window.confirm(`Delete product ${p.name}?`)) {
                                  deleteProduct(p.id);
                                }
                              }}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
                              title="Delete Product"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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

      {/* Add / Edit Product Modal with AI Assistant */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200">
          <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col my-auto max-h-[92vh] animate-modal-pop">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base">
                  {editingProduct ? 'Edit Product' : 'Add New Product'}
                </h3>
                <p className="text-xs text-slate-500">
                  {isProductLimitReached
                    ? `Product limit reached (${products.length.toLocaleString('en-IN')} / ${totalProductLimit.toLocaleString('en-IN')} products). Please add on to continue.`
                    : `Products used: ${products.length.toLocaleString('en-IN')} / ${totalProductLimit.toLocaleString('en-IN')} • Additional Products Add-on: ₹50 on 2,000 products`}
                </p>
              </div>
              <button onClick={handleResetForm} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {productFormError && (
              <div className="mx-6 mt-3 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold">
                {productFormError}
              </div>
            )}

            {isProductLimitReached ? (
              <div className="p-6 space-y-5">
                <div className="p-5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-slate-900 dark:text-white">
                        Product Limit Reached ({products.length.toLocaleString('en-IN')} / {totalProductLimit.toLocaleString('en-IN')} Products) — Please Add On!
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                        You have reached your plan&apos;s maximum product limit of{' '}
                        <strong>{totalProductLimit.toLocaleString('en-IN')} products</strong>. Please add on the{' '}
                        <strong>Additional Products Add-on (₹50 on 2,000 products)</strong> to unlock{' '}
                        <strong>+2,000 extra products</strong> immediately.
                      </p>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                        Additional Products Add-on
                      </div>
                      <div className="text-[11px] text-slate-500">
                        +2,000 Products Capacity • New Total Limit: {(totalProductLimit + 2000).toLocaleString('en-IN')} Products
                      </div>
                    </div>
                    <div className="text-left sm:text-right">
                      <span className="text-base font-black text-[#0984E3] font-mono">₹50</span>
                      <span className="text-[11px] font-semibold text-slate-500"> on 2,000 products</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={handleResetForm}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={handleBuyAdditionalProductsAddon}
                    className="px-5 py-2.5 text-xs font-black text-white bg-[#0984E3] hover:bg-[#0770C2] rounded-xl shadow-sm transition cursor-pointer"
                  >
                    Please Add On (₹50 on 2,000 Products)
                  </button>
                </div>
              </div>
            ) : (
            <form onSubmit={handleSubmitProduct} className="p-6 overflow-y-auto space-y-4">
              {/* Product Limit & Additional Products Add-on Info Strip inside Add Product */}
              {!editingProduct && (
                <div className="p-2.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="text-slate-700 dark:text-slate-200">
                    <span className="font-bold">Product Limit:</span>{' '}
                    <span className="font-mono font-bold text-[#0984E3]">
                      {products.length.toLocaleString('en-IN')} / {totalProductLimit.toLocaleString('en-IN')}
                    </span>{' '}
                    used • Need more after limit? <strong>₹50 on 2,000 products</strong>
                  </div>
                  <button
                    type="button"
                    onClick={handleBuyAdditionalProductsAddon}
                    className="px-2.5 py-1 rounded-lg bg-[#0984E3] hover:bg-[#0770C2] text-white text-[11px] font-bold shrink-0 transition cursor-pointer"
                  >
                    Please Add On (+2,000 @ ₹50)
                  </button>
                </div>
              )}
              {/* Product Name with AI Button */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Product Name *
                  </label>
                  <button
                    type="button"
                    onClick={handleAiSuggest}
                    disabled={isAiLoading}
                    className="flex items-center gap-1 text-[11px] font-bold text-purple-700 dark:text-purple-300 bg-purple-100/70 dark:bg-purple-950/60 hover:bg-purple-200 px-2 py-0.5 rounded-lg transition"
                  >
                    <Sparkles className="w-3 h-3 text-purple-600" />
                    {isAiLoading ? 'Analyzing...' : 'AI Auto-Suggest HSN & Category'}
                  </button>
                </div>
                <input
                  type="text"
                  required
                  placeholder="e.g. Fast Charging 65W GaN Type-C Adapter"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              {aiNotice && (
                <div className="p-2.5 bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 rounded-xl text-xs text-purple-800 dark:text-purple-300 flex items-start gap-2">
                  <Sparkles className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                  <p>{aiNotice}</p>
                </div>
              )}

              {/* SKU & Barcode */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    SKU (Code)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. PWR-65W-GAN"
                    value={formSku}
                    onChange={(e) => setFormSku(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Barcode (EAN/UPC)
                  </label>
                  <input
                    type="text"
                    placeholder="890123456002"
                    value={formBarcode}
                    onChange={(e) => setFormBarcode(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              {/* Category, Brand, Unit */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Electronics"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Brand
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. VoltMax"
                    value={formBrand}
                    onChange={(e) => setFormBrand(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Unit
                  </label>
                  <select
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="PCS">PCS (Pieces)</option>
                    <option value="KG">KG (Kilograms)</option>
                    <option value="BOX">BOX (Cartons)</option>
                    <option value="MTR">MTR (Meters)</option>
                    <option value="LTR">LTR (Liters)</option>
                    <option value="BAG">BAG (Bags/Sacks)</option>
                    <option value="SET">SET (Sets)</option>
                  </select>
                </div>
              </div>

              {/* Pricing Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Purchase Price (₹)
                  </label>
                  <input
                    type="number"
                    value={formPurchasePrice}
                    onChange={(e) => setFormPurchasePrice(e.target.value ? Number(e.target.value) : '')}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Selling Price (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    value={formSellingPrice}
                    onChange={(e) => setFormSellingPrice(e.target.value ? Number(e.target.value) : '')}
                    className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    MRP (₹)
                  </label>
                  <input
                    type="number"
                    value={formMrp}
                    onChange={(e) => setFormMrp(e.target.value ? Number(e.target.value) : '')}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              {/* Stock Levels */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Current Stock *
                  </label>
                  <input
                    type="number"
                    required
                    value={formStock}
                    onChange={(e) => setFormStock(e.target.value ? Number(e.target.value) : '')}
                    className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Min Stock Threshold (Alert)
                  </label>
                  <input
                    type="number"
                    value={formMinStock}
                    onChange={(e) => setFormMinStock(e.target.value ? Number(e.target.value) : '')}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              {/* Supply Nature, Tax Category, GST & HSN */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Supply Classification &amp; GST Settings
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-[#0984E3]">
                    {business.gstRegistrationType === 'unregistered'
                      ? 'Non-GST Account (0% Charged)'
                      : business.gstRegistrationType === 'composition'
                      ? 'Composition Account (0% Bill of Supply)'
                      : 'Regular GST Account'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Supply Type
                    </label>
                    <select
                      value={formSupplyNature}
                      onChange={(e) => setFormSupplyNature(e.target.value as 'goods' | 'services')}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      <option value="goods">Goods (Physical Item)</option>
                      <option value="services">Service (SAC / Consulting / Job Work)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Tax Classification
                    </label>
                    <select
                      value={formTaxCategory}
                      onChange={(e) => {
                        const nextCat = e.target.value as
                          | 'taxable'
                          | 'exempt'
                          | 'nil_rated'
                          | 'zero_rated'
                          | 'non_gst';
                        setFormTaxCategory(nextCat);
                        if (nextCat === 'exempt' || nextCat === 'nil_rated' || nextCat === 'non_gst') {
                          setFormGstRate(0);
                        } else if (formGstRate === 0) {
                          setFormGstRate(18);
                        }
                      }}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      <option value="taxable">Taxable Supply</option>
                      <option value="exempt">Exempt Supply (0% GST)</option>
                      <option value="nil_rated">Nil-Rated Supply (0% GST)</option>
                      <option value="zero_rated">Zero-Rated / Export</option>
                      <option value="non_gst">Non-GST Item</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      GST Rate % (For Regular GST)
                    </label>
                    <select
                      value={formGstRate}
                      disabled={
                        formTaxCategory === 'exempt' ||
                        formTaxCategory === 'nil_rated' ||
                        formTaxCategory === 'non_gst'
                      }
                      onChange={(e) => setFormGstRate(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-60"
                    >
                      <option value="0">0% (Exempt / Nil-Rated)</option>
                      <option value="3">3% (Gold/Jewellery)</option>
                      <option value="5">5% (Apparel/Essentials)</option>
                      <option value="12">12% (Processed items)</option>
                      <option value="18">18% (Standard/Electronics/Services)</option>
                      <option value="28">28% (Luxury/Auto)</option>
                    </select>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {formSupplyNature === 'services' ? 'SAC Code' : 'HSN / SAC Code'}
                      </label>
                      <button
                        type="button"
                        onClick={handleAiSuggest}
                        disabled={isAiLoading}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-950/60 hover:bg-purple-200 text-purple-700 dark:text-purple-300 text-[10px] font-extrabold transition cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" />
                        {isAiLoading ? 'Finding...' : 'AI Find HSN'}
                      </button>
                    </div>
                    <input
                      type="text"
                      value={formHsnCode}
                      onChange={(e) => setFormHsnCode(e.target.value)}
                      placeholder="e.g. 85044030"
                      className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                </div>

                {aiHsnResult && (
                  <div className="p-2.5 rounded-xl bg-purple-50/90 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/60 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded bg-purple-700 text-white font-mono font-black text-[11px]">
                          HSN {aiHsnResult.hsnCode}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-emerald-600 text-white font-black text-[10px]">
                          {aiHsnResult.gstRate}% GST
                        </span>
                        <span className="text-[10px] font-bold text-purple-900 dark:text-purple-200">
                          {aiHsnResult.chapter}
                        </span>
                      </div>
                      <span className="text-[9.5px] font-bold text-purple-700 dark:text-purple-300">
                        {aiHsnResult.confidence}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug">
                      <strong>Tariff:</strong> {aiHsnResult.officialDescription} •{' '}
                      <span className="text-purple-700 dark:text-purple-300 font-semibold">
                        {aiHsnResult.slabNote}
                      </span>
                    </p>
                    {aiHsnResult.alternatives && aiHsnResult.alternatives.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <span className="text-[10px] font-bold text-slate-500">
                          Alternative HSN Options:
                        </span>
                        {aiHsnResult.alternatives.map((alt, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setFormHsnCode(alt.hsnCode);
                              setFormGstRate(alt.gstRate);
                              setFormTaxCategory(alt.gstRate === 0 ? 'exempt' : 'taxable');
                            }}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border transition cursor-pointer ${
                              formHsnCode === alt.hsnCode
                                ? 'bg-purple-700 text-white border-purple-700'
                                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-purple-200 hover:bg-purple-100'
                            }`}
                            title={alt.description}
                          >
                            {alt.hsnCode} ({alt.gstRate}% GST)
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {formSupplyNature === 'goods' && (
                  <label className="flex items-center gap-2 text-[11px] font-medium text-slate-600 dark:text-slate-400 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={formIsHandicraft}
                      onChange={(e) => setFormIsHandicraft(e.target.checked)}
                      className="rounded border-slate-300 text-[#0984E3]"
                    />
                    <span>
                      Notified Handicraft Goods (Eligible for conditional interstate exemption under Notification 03/2018-IT with PAN + e-Way Bill)
                    </span>
                  </label>
                )}
              </div>

              {/* Product Images (Firebase Storage Gallery up to 9 images + External URL Fallback) */}
              <div className="space-y-3">
                <FirebaseFileUploader
                  label="Product Image Gallery (Firebase Storage)"
                  category="product_image"
                  companyId={business.id}
                  userId={currentStaff?.id || 'usr_01'}
                  uploadedBy={currentStaff?.name || 'Business Owner'}
                  recordId={editingProduct?.id || `draft_${formSku || 'product'}`}
                  branchId={activeBranch?.branchId}
                  files={formProductFiles}
                  onFilesChange={setFormProductFiles}
                  maxFiles={9}
                  galleryMode={true}
                  helperText="Upload up to 9 product photos (JPG, PNG, WEBP, HEIC • max 10MB each). First image is the primary thumbnail."
                />
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Optional External Image URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://images.unsplash.com/..."
                    value={formImageUrl}
                    onChange={(e) => setFormImageUrl(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm transition"
                >
                  {editingProduct ? 'Save Changes' : 'Add to Inventory'}
                </button>
              </div>
            </form>
            )}
          </div>
        </div>
      )}

      {/* Stock Adjustment Modal (Branch-Scoped) */}
      {selectedStockProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 animate-modal-pop">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Branch Stock Adjustment: {selectedStockProduct.name}
            </h3>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                In Which Branch? *
              </label>
              <select
                value={adjBranchId}
                onChange={(e) => setAdjBranchId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-blue-300 dark:border-blue-700 bg-blue-50/60 dark:bg-blue-950/30 text-slate-900 dark:text-white"
              >
                {accessibleBranches.map((b) => (
                  <option key={b.branchId} value={b.branchId}>
                    {b.branchCode} – {b.branchName} (Current: {getBranchStock(selectedStockProduct.id, b.branchId)} {selectedStockProduct.unit})
                  </option>
                ))}
              </select>
            </div>

            <form onSubmit={handleStockAdjSubmit} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Units Count *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder="e.g. 5"
                    value={adjChange}
                    onChange={(e) => setAdjChange(e.target.value ? Number(e.target.value) : '')}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Action Type
                  </label>
                  <select
                    value={adjType}
                    onChange={(e) => setAdjType(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="adjustment">Stock In (Add to Branch)</option>
                    <option value="damaged">Damaged / Scrap (Reduce from Branch)</option>
                    <option value="expired">Expired (Reduce from Branch)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Reason for Adjustment
                </label>
                <input
                  type="text"
                  placeholder="e.g. Physical branch inventory reconciliation"
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedStockProduct(null)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition cursor-pointer"
                >
                  Save Branch Stock Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Per-Branch Stock Breakdown Modal */}
      {breakdownProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Branch-Wise Stock Breakdown
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {breakdownProduct.name} (<span className="font-mono">{breakdownProduct.sku}</span>)
                </p>
              </div>
              <button
                onClick={() => setBreakdownProduct(null)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              {getProductBranchBreakdown(breakdownProduct.id).map((row) => (
                <div
                  key={row.branchId}
                  className={`p-3 rounded-xl border flex items-center justify-between ${
                    row.branchId === activeBranch?.branchId
                      ? 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-300 dark:border-blue-800'
                      : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-blue-600 text-white font-mono font-bold text-[10.5px]">
                        {row.branchCode}
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white">{row.branchName}</span>
                      {row.branchId === activeBranch?.branchId && (
                        <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                          Active Branch
                        </span>
                      )}
                    </div>
                    {canViewCostPrice && (
                      <p className="text-[10.5px] text-slate-500 mt-1 font-mono">
                        Branch Stock Valuation: {formatCurrency(row.stock * breakdownProduct.purchasePrice)}
                      </p>
                    )}
                  </div>

                  <div className="text-right">
                    <span className="font-black font-mono text-base text-slate-900 dark:text-white">
                      {row.stock}
                    </span>
                    <span className="text-[10px] text-slate-400 block">{breakdownProduct.unit}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-between text-xs font-bold">
              <span>Total Consolidated Company Stock:</span>
              <span className="font-mono text-sm text-blue-600 dark:text-blue-400">
                {getCompanyTotalStock(breakdownProduct.id)} {breakdownProduct.unit}
              </span>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setBreakdownProduct(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inter-Branch Stock Transfers Modal */}
      {isTransferModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-3xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto text-xs">
            <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ArrowRightLeft className="w-5 h-5 text-indigo-600" />
                  <span>Inter-Branch Stock Transfers (Request → Approval → Dispatch → In Transit → Received)</span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Source branch stock is deducted upon Dispatch; destination branch stock increases strictly upon Receipt confirmation.
                </p>
              </div>
              <button
                onClick={() => setIsTransferModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {transferError && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300 font-bold">
                {transferError}
              </div>
            )}

            {/* Create New Transfer Request Form */}
            <form
              onSubmit={handleCreateTransferSubmit}
              className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3"
            >
              <span className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10.5px] block">
                Create New Inter-Branch Stock Transfer Request
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Source Branch *
                  </label>
                  <select
                    value={transferSourceBranchId}
                    onChange={(e) => setTransferSourceBranchId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                  >
                    {accessibleBranches.map((b) => (
                      <option key={b.branchId} value={b.branchId}>
                        {b.branchCode} – {b.branchName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Destination Branch *
                  </label>
                  <select
                    value={transferDestBranchId}
                    onChange={(e) => setTransferDestBranchId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                  >
                    {branches.map((b) => (
                      <option key={b.branchId} value={b.branchId}>
                        {b.branchCode} – {b.branchName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Product *
                  </label>
                  <select
                    value={transferProductId}
                    onChange={(e) => setTransferProductId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (Avail: {getBranchStock(p.id, transferSourceBranchId)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Transfer Qty *
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      required
                      value={transferQty}
                      onChange={(e) => setTransferQty(e.target.value ? Number(e.target.value) : '')}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold shrink-0 cursor-pointer"
                    >
                      Request
                    </button>
                  </div>
                </div>
              </div>
            </form>

            {/* Transfer Records List */}
            <div className="space-y-2.5">
              <span className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[10.5px] block">
                Active &amp; Historical Branch Transfers ({stockTransfers.length})
              </span>

              {stockTransfers.length === 0 ? (
                <div className="p-6 text-center text-slate-400">
                  No inter-branch stock transfers recorded yet.
                </div>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {stockTransfers.map((tr) => (
                    <div
                      key={tr.transferId}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-black text-slate-900 dark:text-white">
                            {tr.transferNumber}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-mono font-bold text-[10.5px]">
                            {tr.sourceBranchCode || 'SRC'} → {tr.destinationBranchCode || 'DST'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold uppercase text-[9.5px] ${
                              tr.status === 'received'
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : tr.status === 'cancelled'
                                ? 'bg-rose-500/15 text-rose-600'
                                : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {tr.status.replace('_', ' ')}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300">
                          {tr.items.map((it) => `${it.productName} (${it.quantity ?? it.requestedQty ?? 0} units)`).join(', ')}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {(tr.status === 'requested' || tr.status === 'Pending Approval') && (
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await transitionStockTransferInContext(tr.transferId, 'approved');
                              if (!res.ok) setTransferError(res.error || 'Error');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] cursor-pointer"
                          >
                            1. Approve
                          </button>
                        )}
                        {(tr.status === 'requested' || tr.status === 'approved' || tr.status === 'Pending Approval' || tr.status === 'Approved') && (
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await transitionStockTransferInContext(tr.transferId, 'dispatched');
                              if (!res.ok) setTransferError(res.error || 'Error');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] cursor-pointer"
                          >
                            2. Dispatch (Deduct Source)
                          </button>
                        )}
                        {(tr.status === 'dispatched' || tr.status === 'Dispatched') && (
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await transitionStockTransferInContext(tr.transferId, 'in_transit');
                              if (!res.ok) setTransferError(res.error || 'Error');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] cursor-pointer"
                          >
                            3. Mark In-Transit
                          </button>
                        )}
                        {(tr.status === 'dispatched' || tr.status === 'in_transit' || tr.status === 'Dispatched' || tr.status === 'In Transit') && (
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await transitionStockTransferInContext(tr.transferId, 'received');
                              if (!res.ok) setTransferError(res.error || 'Error');
                              else celebrateTaskCompletion('Transfer received & destination branch stock increased!');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer"
                          >
                            4. Confirm Receipt (+Dest Stock)
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Stock History Drawer (Branch-Scoped) */}
      {isHistoryDrawerOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div
            onClick={() => setIsHistoryDrawerOpen(false)}
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
          />
          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-md bg-white dark:bg-slate-900 shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col p-6 space-y-4 animate-drawer-right">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <History className="w-5 h-5 text-indigo-600" /> Branch Stock Movement Ledger
                </h3>
                <button
                  onClick={() => setIsHistoryDrawerOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div>
                <select
                  value={historyBranchFilter}
                  onChange={(e) => setHistoryBranchFilter(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="active_branch">
                    Active Branch ({activeBranch?.branchCode} – {activeBranch?.branchName})
                  </option>
                  <option value="all">All Authorized Branches</option>
                  {accessibleBranches.map((b) => (
                    <option key={b.branchId} value={b.branchId}>
                      {b.branchCode} – {b.branchName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex-1 overflow-y-auto space-y-2">
                {(() => {
                  const filteredMovements = stockMovements.filter((sm) => {
                    const bId = sm.branchId || 'br_01_main';
                    if (historyBranchFilter === 'active_branch') {
                      return bId === (activeBranch?.branchId || 'br_01_main');
                    }
                    if (historyBranchFilter === 'all') {
                      return canAccessBranch(bId);
                    }
                    return bId === historyBranchFilter;
                  });

                  if (filteredMovements.length === 0) {
                    return (
                      <p className="text-xs text-slate-400 text-center py-8">
                        No recorded stock movements for this branch filter yet.
                      </p>
                    );
                  }

                  return filteredMovements.map((sm) => (
                    <div
                      key={sm.id}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 dark:text-white truncate">
                          {sm.productName}
                        </span>
                        <span
                          className={`font-mono font-bold shrink-0 ${
                            sm.quantityChange > 0 ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {sm.quantityChange > 0 ? `+${sm.quantityChange}` : sm.quantityChange}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-mono font-bold text-[9.5px]">
                          {sm.branchCode || 'KAN-001'} – {sm.branchName || 'Kanpur Main'}
                        </span>
                        <span className="text-[10px] uppercase font-semibold text-slate-400">
                          • {sm.type.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">{sm.reason}</p>
                      <div className="flex justify-between text-[10px] text-slate-400 pt-1">
                        <span>
                          {sm.stockBefore} → {sm.stockAfter} units
                        </span>
                        <span>{formatDate(sm.createdAt, true)}</span>
                      </div>
                    </div>
                  ));
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Barcode Scanner / Generator modal */}
      <BarcodeScannerModal
        isOpen={isBarcodeModalOpen}
        onClose={() => setIsBarcodeModalOpen(false)}
        onProductScanned={(p) => {
          setSearchTerm(p.name);
          setIsBarcodeModalOpen(false);
        }}
      />

      {/* Dedicated AI HSN & Indian GST Rate Finder Modal */}
      {isHsnFinderModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden">
            <div className="bg-gradient-to-r from-[#1E272E] via-purple-900 to-[#0984E3] px-5 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-[#00CEC9]" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold">
                    AI HSN / SAC Code &amp; Indian GST Rate Finder
                  </h3>
                  <p className="text-[11px] text-slate-200">
                    Search any product or service to get official CBIC 4/6/8-digit HSN code &amp; GST slab %
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsHsnFinderModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Product or Service Name *
                  </label>
                  <input
                    type="text"
                    value={hsnFinderQuery}
                    onChange={(e) => setHsnFinderQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleRunStandaloneHsnFinder();
                    }}
                    placeholder="e.g. Basmati Rice, Cotton Kurta, Smartphone, Cement..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Unit Price (₹ Optional)
                  </label>
                  <input
                    type="number"
                    value={hsnFinderPrice}
                    onChange={(e) =>
                      setHsnFinderPrice(e.target.value ? Number(e.target.value) : '')
                    }
                    placeholder="e.g. 850"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => handleRunStandaloneHsnFinder()}
                    disabled={isHsnFinderLoading}
                    className="w-full py-2 px-3 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {isHsnFinderLoading ? 'Searching...' : 'Find HSN & GST'}
                  </button>
                </div>
              </div>

              {/* Quick Popular Indian Retail Presets */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase">
                  Quick Search:
                </span>
                {[
                  'Basmati Rice 5kg',
                  'Cotton Kurta',
                  '5G Smartphone',
                  '65W Mobile Charger',
                  'Leather Footwear',
                  'Desi Ghee 1L',
                  'Paracetamol Tablets',
                  'LED Smart TV',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleRunStandaloneHsnFinder(preset)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-[11px] font-semibold transition cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>

              {hsnFinderResult && (
                <div className="p-4 rounded-2xl bg-gradient-to-br from-purple-50/90 via-white to-blue-50/80 dark:from-slate-800 dark:via-slate-900 dark:to-slate-800 border-2 border-purple-200 dark:border-purple-800/60 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-3 py-1 rounded-lg bg-purple-700 text-white font-mono font-black text-sm">
                        HSN: {hsnFinderResult.hsnCode}
                      </span>
                      <span className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-black text-sm">
                        GST Slab: {hsnFinderResult.gstRate}%
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 font-bold text-xs">
                        Category: {hsnFinderResult.category} • Unit: {hsnFinderResult.unitSuggestion}
                      </span>
                    </div>
                    <span className="text-[10px] font-extrabold text-purple-700 dark:text-purple-300">
                      {hsnFinderResult.confidence}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                      {hsnFinderResult.chapter}
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300">
                      {hsnFinderResult.officialDescription}
                    </p>
                    <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-800/50">
                      💡 GST Slab Rule: {hsnFinderResult.slabNote}
                    </p>
                  </div>

                  {hsnFinderResult.alternatives && hsnFinderResult.alternatives.length > 0 && (
                    <div className="space-y-1.5 pt-1 border-t border-slate-200/70 dark:border-slate-700">
                      <div className="text-[10px] font-extrabold uppercase text-slate-400">
                        Related / Alternative HSN &amp; SAC Codes
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {hsnFinderResult.alternatives.map((alt, i) => (
                          <div
                            key={i}
                            className="p-2.5 rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2"
                          >
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono font-black text-purple-700 dark:text-purple-300">
                                  {alt.hsnCode}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-black">
                                  {alt.gstRate}% GST
                                </span>
                              </div>
                              <p className="text-[10.5px] text-slate-600 dark:text-slate-400 line-clamp-1 mt-0.5">
                                {alt.description}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setHsnFinderResult({
                                  ...hsnFinderResult,
                                  hsnCode: alt.hsnCode,
                                  gstRate: alt.gstRate,
                                  officialDescription: alt.description,
                                  slabNote: alt.slabNote,
                                });
                              }}
                              className="px-2 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 text-[10px] font-bold shrink-0 cursor-pointer"
                            >
                              Select
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        handleResetForm();
                        setFormName(hsnFinderQuery);
                        setFormHsnCode(hsnFinderResult.hsnCode);
                        setFormGstRate(hsnFinderResult.gstRate);
                        setFormCategory(hsnFinderResult.category || 'General');
                        setFormUnit(hsnFinderResult.unitSuggestion || 'PCS');
                        if (hsnFinderPrice) setFormSellingPrice(Number(hsnFinderPrice));
                        setAiHsnResult(hsnFinderResult);
                        setIsHsnFinderModalOpen(false);
                        setIsAddModalOpen(true);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white font-extrabold flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Create New Product with HSN {hsnFinderResult.hsnCode} ({hsnFinderResult.gstRate}% GST)
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
