import { formatCurrency } from '../utils/formatters';
import { FirebaseSyncService } from './firebaseSyncService';

export interface FocusedInvoiceContext {
  id: string;
  invoiceNo: string;
  customerName: string;
  customerPhone?: string;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
  paymentStatus: string;
  paymentMethod: string;
  invoiceDate: string;
  dueDate: string;
  itemsCount: number;
}

export interface BusinessContextSummary {
  businessName: string;
  currentView?: string;
  focusedInvoice?: FocusedInvoiceContext | null;
  recentInvoices?: FocusedInvoiceContext[];
  totalSalesToday: number;
  totalSalesThisMonth: number;
  ordersCountToday: number;
  lowStockCount: number;
  lowStockProducts: {
    id?: string;
    name: string;
    stock: number;
    min: number;
    sku: string;
    purchasePrice?: number;
    unit?: string;
  }[];
  customerDuesTotal: number;
  customersWithDues: { name: string; phone: string; dues: number }[];
  supplierDuesTotal: number;
  suppliersWithDues: { name: string; dues: number }[];
  expensesThisMonth: number;
  estimatedProfitThisMonth: number;
  topSellingProducts: { name: string; unitsSold: number; revenue: number }[];
}

export interface GoldnifiAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  previewUrl?: string;
  base64Data?: string;
  textContent?: string;
  status: 'uploading' | 'ready' | 'error';
  progress: number;
  errorMessage?: string;
}

export interface GoldnifiCitation {
  title: string;
  uri: string;
}

export interface GoldnifiMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  createdAt: string;
  attachments?: GoldnifiAttachment[];
  citations?: GoldnifiCitation[];
  followUps?: string[];
  feedback?: 'liked' | 'disliked' | null;
  saved?: boolean;
  reported?: boolean;
  isStreaming?: boolean;
  isStopped?: boolean;
  isError?: boolean;
  modelUsed?: string;
}

export interface GoldnifiConversation {
  id: string;
  userId: string;
  businessId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  pinned: boolean;
  saved: boolean;
  modelId: string;
  messages: GoldnifiMessage[];
}

export interface GoldnifiWorkspaceSettings {
  enterToSend: boolean;
  fontSize: 'compact' | 'comfortable' | 'large';
  autoSaveHistory: boolean;
  voiceRate: number;
  voicePitch: number;
  showFollowUpSuggestions: boolean;
}

export const DEFAULT_GOLDNIFI_SETTINGS: GoldnifiWorkspaceSettings = {
  enterToSend: true,
  fontSize: 'comfortable',
  autoSaveHistory: true,
  voiceRate: 1.0,
  voicePitch: 1.0,
  showFollowUpSuggestions: true,
};

const SUPPORTED_EXTENSIONS = ['pdf', 'docx', 'xlsx', 'csv', 'txt', 'png', 'jpg', 'jpeg', 'webp'];
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB

export function generateConversationTitleFromMessage(prompt: string): string {
  const cleaned = (prompt || '')
    .replace(/\s+/g, ' ')
    .replace(/^[#*-]+\s*/, '')
    .trim();
  if (!cleaned) return 'New Conversation';
  if (cleaned.length <= 46) return cleaned;
  return `${cleaned.slice(0, 44).trim()}…`;
}

export async function processFileAttachment(
  file: File,
  onProgress?: (pct: number) => void
): Promise<GoldnifiAttachment> {
  const id = `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const isImage = file.type.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp'].includes(ext);
  const isSupported = isImage || SUPPORTED_EXTENSIONS.includes(ext);

  if (!isSupported) {
    return {
      id,
      name: file.name,
      mimeType: file.type || 'application/octet-stream',
      size: file.size,
      status: 'error',
      progress: 0,
      errorMessage: `Unsupported file format (.${ext || 'unknown'}). Supported formats: PDF, DOCX, XLSX, CSV, TXT, PNG, JPG, WEBP.`,
    };
  }

  if (file.size > MAX_ATTACHMENT_BYTES) {
    return {
      id,
      name: file.name,
      mimeType: file.type,
      size: file.size,
      status: 'error',
      progress: 0,
      errorMessage: `File exceeds the 10 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
    };
  }

  onProgress?.(25);

  // 1. Text / CSV / Spreadsheet / Document extraction
  if (['csv', 'txt'].includes(ext) || file.type.startsWith('text/')) {
    const textContent = await file.text();
    onProgress?.(100);
    return {
      id,
      name: file.name,
      mimeType: file.type || (ext === 'csv' ? 'text/csv' : 'text/plain'),
      size: file.size,
      textContent: textContent.slice(0, 35000),
      status: 'ready',
      progress: 100,
    };
  }

  // 2. Image or PDF -> Read Data URL + Base64 for multimodal Gemini analysis
  if (isImage || ext === 'pdf' || file.type === 'application/pdf') {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onprogress = (ev) => {
        if (ev.lengthComputable) {
          onProgress?.(Math.min(95, Math.round((ev.loaded / ev.total) * 100)));
        }
      };
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
    const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
    onProgress?.(100);
    return {
      id,
      name: file.name,
      mimeType: file.type || (ext === 'pdf' ? 'application/pdf' : `image/${ext}`),
      size: file.size,
      previewUrl: isImage ? dataUrl : undefined,
      base64Data,
      status: 'ready',
      progress: 100,
    };
  }

  // 3. DOCX / XLSX binary container -> extract readable ASCII/UTF-8 text segments safely
  const buffer = await file.arrayBuffer();
  onProgress?.(75);
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const rawString = decoder.decode(new Uint8Array(buffer));
  const xmlTextMatches = rawString.match(/>([^<]{2,200})</g) || [];
  const extractedReadable = xmlTextMatches
    .map((m) => m.slice(1, -1).trim())
    .filter((s) => /[a-zA-Z0-9₹]{2,}/.test(s) && !/^[0-9a-fA-F-]{16,}$/.test(s))
    .slice(0, 400)
    .join(' ');

  onProgress?.(100);
  return {
    id,
    name: file.name,
    mimeType:
      file.type ||
      (ext === 'xlsx'
        ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
    size: file.size,
    textContent:
      extractedReadable.length > 20
        ? `File: ${file.name} (${(file.size / 1024).toFixed(1)} KB)\nExtracted Document Text:\n${extractedReadable}`
        : `Document File: ${file.name} (${ext.toUpperCase()}, ${(file.size / 1024).toFixed(1)} KB)`,
    status: 'ready',
    progress: 100,
  };
}

function getLocalConversationStorageKey(businessId: string, userId: string): string {
  const safeBiz = String(businessId || 'biz_01').replace(/[^a-zA-Z0-9_-]/g, '');
  const safeUser = String(userId || 'usr_default').replace(/[^a-zA-Z0-9_-]/g, '');
  return `vyaparrise_goldnifi_chats_v1_${safeBiz}_${safeUser}`;
}

export async function loadUserConversations(
  businessId: string,
  userId: string
): Promise<GoldnifiConversation[]> {
  const key = getLocalConversationStorageKey(businessId, userId);
  let localList: GoldnifiConversation[] = [];
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        localList = parsed.filter((c) => c && c.id && c.userId === userId && c.businessId === businessId);
      }
    }
  } catch {}

  // Merge with server & Firebase cloud conversations for this strictly isolated user
  try {
    const [serverRes, cloudList] = await Promise.all([
      fetch(
        `/api/ai/conversations?businessId=${encodeURIComponent(businessId)}&userId=${encodeURIComponent(userId)}`
      )
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      FirebaseSyncService.fetchGoldnifiConversations(businessId, userId).catch(() => []),
    ]);

    const mergedMap = new Map<string, GoldnifiConversation>();
    for (const c of localList) {
      mergedMap.set(c.id, c);
    }
    if (Array.isArray(serverRes?.conversations)) {
      for (const sc of serverRes.conversations) {
        if (sc && sc.id && sc.userId === userId) {
          const existing = mergedMap.get(sc.id);
          if (!existing || new Date(sc.updatedAt).getTime() > new Date(existing.updatedAt).getTime()) {
            mergedMap.set(sc.id, sc);
          }
        }
      }
    }
    if (Array.isArray(cloudList)) {
      for (const cc of cloudList) {
        if (cc && cc.id) {
          const existing = mergedMap.get(cc.id);
          if (!existing || new Date(cc.updatedAt).getTime() > new Date(existing.updatedAt).getTime()) {
            mergedMap.set(cc.id, { ...cc, userId, businessId });
          }
        }
      }
    }

    const finalSorted = Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
    try {
      localStorage.setItem(key, JSON.stringify(finalSorted));
    } catch {}
    return finalSorted;
  } catch {
    return localList;
  }
}

export async function saveUserConversation(
  businessId: string,
  userId: string,
  conversation: GoldnifiConversation
): Promise<void> {
  const key = getLocalConversationStorageKey(businessId, userId);
  try {
    const raw = localStorage.getItem(key);
    const list: GoldnifiConversation[] = raw ? JSON.parse(raw) : [];
    // strip large base64 strings before localStorage/Firebase persistence to keep storage lightweight
    const sanitizedMessages = conversation.messages.map((m) => ({
      ...m,
      isStreaming: false,
      attachments: m.attachments?.map((att) => ({
        id: att.id,
        name: att.name,
        mimeType: att.mimeType,
        size: att.size,
        status: att.status,
        progress: 100,
      })),
    }));
    const cleanConv: GoldnifiConversation = {
      ...conversation,
      userId,
      businessId,
      messages: sanitizedMessages,
    };

    const idx = list.findIndex((c) => c.id === cleanConv.id);
    if (idx >= 0) {
      list[idx] = cleanConv;
    } else {
      list.unshift(cleanConv);
    }
    list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    localStorage.setItem(key, JSON.stringify(list));

    // Sync to server & Firebase in background
    fetch('/api/ai/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ businessId, userId, conversation: cleanConv }),
    }).catch(() => {});

    FirebaseSyncService.syncGoldnifiConversation(businessId, userId, cleanConv).catch(() => {});
  } catch {}
}

export async function deleteUserConversation(
  businessId: string,
  userId: string,
  conversationId: string
): Promise<void> {
  const key = getLocalConversationStorageKey(businessId, userId);
  try {
    const raw = localStorage.getItem(key);
    const list: GoldnifiConversation[] = raw ? JSON.parse(raw) : [];
    const next = list.filter((c) => c.id !== conversationId);
    localStorage.setItem(key, JSON.stringify(next));
  } catch {}

  fetch(
    `/api/ai/conversations/${encodeURIComponent(conversationId)}?businessId=${encodeURIComponent(
      businessId
    )}&userId=${encodeURIComponent(userId)}`,
    { method: 'DELETE' }
  ).catch(() => {});

  FirebaseSyncService.deleteGoldnifiConversation(businessId, userId, conversationId).catch(() => {});
}

export async function clearAllUserConversations(
  businessId: string,
  userId: string
): Promise<void> {
  const key = getLocalConversationStorageKey(businessId, userId);
  try {
    localStorage.removeItem(key);
  } catch {}
  fetch(
    `/api/ai/conversations?businessId=${encodeURIComponent(businessId)}&userId=${encodeURIComponent(
      userId
    )}`,
    { method: 'DELETE' }
  ).catch(() => {});
}

export async function streamGoldnifiResponse(params: {
  prompt: string;
  conversationHistory: GoldnifiMessage[];
  businessContext: BusinessContextSummary;
  attachments?: GoldnifiAttachment[];
  webSearchEnabled?: boolean;
  userId: string;
  businessId: string;
  signal?: AbortSignal;
  onChunk: (chunkText: string, accumulatedText: string) => void;
  onComplete: (result: {
    fullText: string;
    followUps: string[];
    citations: GoldnifiCitation[];
    model: string;
  }) => void;
  onError: (errorMsg: string) => void;
}): Promise<void> {
  const token =
    typeof window !== 'undefined'
      ? localStorage.getItem('vyaprix_auth_token') || sessionStorage.getItem('vyaprix_auth_token')
      : null;

  try {
    const res = await fetch('/api/ai/goldnifi-stream', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-business-id': params.businessId,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        prompt: params.prompt,
        conversationHistory: params.conversationHistory.slice(-8).map((m) => ({
          sender: m.sender,
          text: m.text,
        })),
        businessContext: params.businessContext,
        attachments: (params.attachments || []).map((a) => ({
          name: a.name,
          mimeType: a.mimeType,
          size: a.size,
          base64Data: a.base64Data,
          textContent: a.textContent,
        })),
        webSearchEnabled: Boolean(params.webSearchEnabled),
        userId: params.userId,
        businessId: params.businessId,
      }),
      signal: params.signal,
    });

    if (!res.ok) {
      let errText = 'Failed to connect to GOLDNIFI AI service.';
      try {
        const errData = await res.json();
        errText = errData.message || errData.error || errText;
      } catch {}
      params.onError(errText);
      return;
    }

    if (!res.body) {
      const fallbackText = analyzeLocally(params.prompt, params.businessContext);
      params.onChunk(fallbackText, fallbackText);
      params.onComplete({
        fullText: fallbackText,
        followUps: [
          'Show a breakdown of my monthly sales and profit',
          'Which inventory items are low in stock?',
          'Help me find GST rates and HSN codes',
        ],
        citations: [],
        model: 'GOLDNIFI Business Intelligence Engine',
      });
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let accumulated = '';
    let completed = false;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const events = buffer.split('\n\n');
      buffer = events.pop() || '';

      for (const evt of events) {
        const line = evt.trim();
        if (!line.startsWith('data:')) continue;
        const jsonStr = line.replace(/^data:\s*/, '').trim();
        if (!jsonStr) continue;
        try {
          const parsed = JSON.parse(jsonStr);
          if (parsed.type === 'chunk' && typeof parsed.text === 'string') {
            accumulated += parsed.text;
            params.onChunk(parsed.text, accumulated);
          } else if (parsed.type === 'done') {
            completed = true;
            const finalFull = parsed.fullText || accumulated;
            params.onComplete({
              fullText: finalFull,
              followUps: Array.isArray(parsed.followUps) ? parsed.followUps : [],
              citations: Array.isArray(parsed.citations) ? parsed.citations : [],
              model: parsed.model || 'gemini-4-hydrogen',
            });
          }
        } catch {}
      }
    }

    if (!completed) {
      params.onComplete({
        fullText: accumulated || analyzeLocally(params.prompt, params.businessContext),
        followUps: [
          'Show a breakdown of my monthly sales and profit',
          'Which inventory items are low in stock?',
          'Help me find GST rates and HSN codes',
        ],
        citations: [],
        model: 'gemini-4-hydrogen',
      });
    }
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      return;
    }
    params.onError(
      err?.message || 'Network connection interrupted while communicating with GOLDNIFI AI.'
    );
  }
}

export async function askAiAssistant(
  prompt: string,
  context: BusinessContextSummary
): Promise<string> {
  const token =
    typeof window !== 'undefined'
      ? localStorage.getItem('vyaprix_auth_token') || sessionStorage.getItem('vyaprix_auth_token')
      : null;

  try {
    const res = await fetch('/api/ai/assistant', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ prompt, businessContext: context }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data.answer) {
        return data.answer;
      }
    } else if (res.status === 403 || res.status === 429 || res.status === 402) {
      const errData = await res.json();
      return `⚠️ **Subscription Notice**: ${errData.message || 'Access to Goldnifi AI requires an upgraded subscription plan.'}\n\n👉 [Click here to view plans and upgrade](/settings?tab=subscription)`;
    }
  } catch (err) {
    console.warn('API assistant error, using local business analytics engine fallback', err);
  }

  return analyzeLocally(prompt, context);
}

export async function getProductAiSuggestions(productName: string, category?: string) {
  const token =
    typeof window !== 'undefined'
      ? localStorage.getItem('vyaprix_auth_token') || sessionStorage.getItem('vyaprix_auth_token')
      : null;

  try {
    const res = await fetch('/api/ai/suggest-product', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ productName, category }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data.suggestion && data.suggestion.suggestedHsn) {
        return data.suggestion;
      }
    }
  } catch (err) {
    console.warn('AI suggest product API call error, using local heuristic', err);
  }

  const lower = productName.toLowerCase();
  if (lower.includes('shirt') || lower.includes('t-shirt') || lower.includes('top') || lower.includes('cloth')) {
    return {
      category: 'Clothing',
      subcategory: 'Apparel',
      shortDescription: `Premium comfortable 100% cotton ${productName} designed for daily wear.`,
      searchKeywords: ['clothing', 'cotton', 'fashion', 'apparel'],
      suggestedHsn: '6109',
      typicalGstRate: 5,
      suggestedUnit: 'PCS',
    };
  }
  if (lower.includes('cable') || lower.includes('charger') || lower.includes('earbud') || lower.includes('adapter')) {
    return {
      category: 'Electronics',
      subcategory: 'Accessories',
      shortDescription: `High performance ${productName} featuring fast transfer, surge safety, and durable build.`,
      searchKeywords: ['electronics', 'gadgets', 'fast charging', 'accessories'],
      suggestedHsn: '8504',
      typicalGstRate: 18,
      suggestedUnit: 'PCS',
    };
  }
  if (lower.includes('rice') || lower.includes('tea') || lower.includes('oil') || lower.includes('grain')) {
    return {
      category: 'Grocery',
      subcategory: 'Staples',
      shortDescription: `Fresh, high-quality packed ${productName} sourced directly from verified farmers.`,
      searchKeywords: ['grocery', 'staples', 'kitchen', 'daily food'],
      suggestedHsn: '1006',
      typicalGstRate: 5,
      suggestedUnit: 'BAG',
    };
  }

  return {
    category: category || 'General Store',
    subcategory: 'Standard',
    shortDescription: `High quality ${productName} with standard manufacturer warranty.`,
    searchKeywords: [productName.toLowerCase(), 'retail', 'best seller'],
    suggestedHsn: '9983',
    typicalGstRate: 18,
    suggestedUnit: 'PCS',
  };
}

function analyzeLocally(prompt: string, ctx: BusinessContextSummary): string {
  const p = prompt.toLowerCase();
  const activeInv = ctx.focusedInvoice || (ctx.recentInvoices && ctx.recentInvoices[0]) || null;

  if (
    p.includes('this invoice') ||
    p.includes('status of this invoice') ||
    p.includes('customer for this invoice') ||
    p.includes('invoice status')
  ) {
    if (!activeInv) {
      return `No active invoice was found in your records yet. Create a bill in POS Billing to inspect invoice details.`;
    }
    const statusBadge = activeInv.paymentStatus.toUpperCase().replace('_', ' ');
    return (
      `## Active Invoice Context (#${activeInv.invoiceNo})\n\n` +
      `- **Customer Name:** ${activeInv.customerName}${activeInv.customerPhone ? ` (+91 ${activeInv.customerPhone})` : ''}\n` +
      `- **Invoice Status:** **${statusBadge}** (${activeInv.paymentMethod.toUpperCase()})\n` +
      `- **Grand Total:** ${formatCurrency(activeInv.grandTotal)} (${activeInv.itemsCount} items)\n` +
      `- **Amount Paid:** ${formatCurrency(activeInv.amountPaid)}\n` +
      `- **Balance Due:** **${formatCurrency(activeInv.balanceDue)}**\n` +
      `- **Invoice Date:** ${new Date(activeInv.invoiceDate).toLocaleDateString('en-IN')}`
    );
  }

  if (p.includes('purchase order') || p.includes('reorder') || p.includes('low') || p.includes('stock')) {
    if (ctx.lowStockCount === 0) {
      return `Good news! None of your products are currently below their minimum stock threshold. Your inventory is healthy.`;
    }
    let estTotalCost = 0;
    const items = ctx.lowStockProducts
      .slice(0, 8)
      .map((item) => {
        const reorderQty = Math.max(10, item.min * 2 - item.stock);
        const unitCost = item.purchasePrice || 150;
        const lineCost = reorderQty * unitCost;
        estTotalCost += lineCost;
        return `- **${item.name}** (SKU: \`${item.sku}\`) — Stock: ${item.stock}/${item.min} ${item.unit || 'PCS'} → **Suggested Reorder: +${reorderQty} ${item.unit || 'PCS'}** (~${formatCurrency(lineCost)})`;
      })
      .join('\n');
    return (
      `## Low Stock Reorder & Purchase Order Plan (${ctx.lowStockCount} items)\n\n` +
      `${items}\n\n` +
      `- **Estimated Purchase Order Total:** **${formatCurrency(estTotalCost)}**`
    );
  }

  if (p.includes('sell') || p.includes('sales today') || p.includes('today sales')) {
    return `Today's total sales stand at **${formatCurrency(ctx.totalSalesToday)}** across **${
      ctx.ordersCountToday
    } orders**. Total sales for this month are **${formatCurrency(ctx.totalSalesThisMonth)}**.`;
  }

  if (p.includes('owe') || p.includes('khata') || p.includes('udhaar') || p.includes('dues') || p.includes('pending')) {
    if (ctx.customerDuesTotal === 0) {
      return `All customers have cleared their bills! There are currently no pending customer dues.`;
    }
    const debtors = ctx.customersWithDues
      .slice(0, 5)
      .map((c) => `- **${c.name}** owes **${formatCurrency(c.dues)}** (${c.phone || 'No phone'})`)
      .join('\n');
    return `Total customer dues (Udhaar) amount to **${formatCurrency(ctx.customerDuesTotal)}**.\n\nTop pending accounts:\n${debtors}`;
  }

  if (p.includes('spend') || p.includes('expense')) {
    return `Your recorded expenses this month total **${formatCurrency(
      ctx.expensesThisMonth
    )}**. Keep an eye on rent and utilities to optimize net margins.`;
  }

  if (p.includes('profit')) {
    return `Your estimated gross profit for this month is **${formatCurrency(
      ctx.estimatedProfitThisMonth
    )}** (calculated based on selling price minus purchase cost and recorded expenses).`;
  }

  if (p.includes('top product') || p.includes('sold the most') || p.includes('best seller')) {
    if (ctx.topSellingProducts.length === 0) {
      return `You have not recorded enough sales yet to determine top-selling products.`;
    }
    const top = ctx.topSellingProducts
      .slice(0, 4)
      .map((t, idx) => `${idx + 1}. **${t.name}** — ${t.unitsSold} units (${formatCurrency(t.revenue)})`)
      .join('\n');
    return `Your best-performing products by sales volume are:\n\n${top}`;
  }

  if (p.includes('supplier')) {
    return `You currently have **${formatCurrency(
      ctx.supplierDuesTotal
    )}** in pending supplier dues. Check the Suppliers module to review purchase bills.`;
  }

  return `## Business Overview — ${ctx.businessName}\n\n- **Today's Sales:** **${formatCurrency(
    ctx.totalSalesToday
  )}** (${ctx.ordersCountToday} bills)\n- **Monthly Sales:** **${formatCurrency(
    ctx.totalSalesThisMonth
  )}**\n- **Customer Dues (Khata):** **${formatCurrency(
    ctx.customerDuesTotal
  )}**\n- **Low Stock Alert:** **${ctx.lowStockCount} items**\n- **Estimated Monthly Profit:** **${formatCurrency(
    ctx.estimatedProfitThisMonth
  )}**`;
}
