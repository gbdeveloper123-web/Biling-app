import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  Send,
  Sparkles,
  Plus,
  Search,
  Pin,
  PinOff,
  Bookmark,
  BookmarkCheck,
  Trash2,
  Edit3,
  Check,
  X,
  Copy,
  RefreshCw,
  ThumbsUp,
  ThumbsDown,
  Volume2,
  VolumeX,
  Pause,
  Play,
  Share2,
  Flag,
  Paperclip,
  Globe,
  Mic,
  MicOff,
  Square,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Wrench,
  Clock,
  MessageSquare,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  Calculator,
  Receipt,
  TrendingUp,
  HelpCircle,
  ArrowDown,
  ExternalLink,
  AlertCircle,
  ShoppingCart,
  CheckCircle2,
  Sun,
  Moon,
  ShieldCheck,
  ChevronRight,
  Menu,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import {
  BusinessContextSummary,
  GoldnifiAttachment,
  GoldnifiConversation,
  GoldnifiMessage,
  GoldnifiWorkspaceSettings,
  DEFAULT_GOLDNIFI_SETTINGS,
  generateConversationTitleFromMessage,
  processFileAttachment,
  loadUserConversations,
  saveUserConversation,
  deleteUserConversation,
  clearAllUserConversations,
  streamGoldnifiResponse,
} from '../services/aiService';
import { formatCurrency } from '../utils/formatters';
import { EntitlementGuard } from '../components/EntitlementGuard';
import { GoldnifiMarkdownRenderer } from '../components/goldnifi/GoldnifiMarkdownRenderer';

type SidebarSection = 'recent' | 'pinned' | 'saved' | 'history';

interface SuggestionCardItem {
  id: string;
  title: string;
  description: string;
  prompt: string;
  icon: React.ComponentType<{ className?: string }>;
  accentColor: string;
  requiresUpload?: boolean;
}

const WELCOME_SUGGESTION_CARDS: SuggestionCardItem[] = [
  {
    id: 'accounting-help',
    title: 'Accounting Help',
    description: 'Understand accounting concepts and calculations.',
    prompt:
      'Explain key retail accounting metrics, profit margin formulas, and summarize my current monthly revenue, expenses, and estimated net profit.',
    icon: Calculator,
    accentColor: '#0984E3',
  },
  {
    id: 'gst-assistant',
    title: 'GST Assistant',
    description: 'Get help understanding GST, invoices and tax concepts.',
    prompt:
      'Help me understand CGST, SGST, and IGST invoice rules, Input Tax Credit (ITC) reconciliation, and common HSN codes for Indian retail.',
    icon: Receipt,
    accentColor: '#00CEC9',
  },
  {
    id: 'business-growth',
    title: 'Business Growth',
    description: 'Explore business strategies and practical ideas.',
    prompt:
      'Based on my live sales, top-selling products, and pending customer dues, give me 5 practical strategies to increase cash flow and monthly sales.',
    icon: TrendingUp,
    accentColor: '#16A34A',
  },
  {
    id: 'document-analysis',
    title: 'Document Analysis',
    description: 'Upload documents and ask questions about their content.',
    prompt: 'Please analyze the uploaded document, extract key figures, and summarize the main points.',
    icon: FileText,
    accentColor: '#0984E3',
    requiresUpload: true,
  },
  {
    id: 'data-analysis',
    title: 'Data Analysis',
    description: 'Analyze supported spreadsheets and business data.',
    prompt:
      'Analyze my business data or attached spreadsheet to identify revenue trends, stock reorder priorities, and cost optimization opportunities.',
    icon: FileSpreadsheet,
    accentColor: '#F59E0B',
  },
  {
    id: 'ask-anything',
    title: 'Ask Anything',
    description: 'Ask general questions.',
    prompt:
      'Draft a professional WhatsApp payment reminder message in English and Hinglish for customers with overdue invoices.',
    icon: HelpCircle,
    accentColor: '#00CEC9',
  },
];

export const AiAssistantView: React.FC = () => {
  const {
    authUser,
    business,
    currentStaff,
    analytics,
    customers,
    suppliers,
    invoices,
    focusedInvoice,
    setFocusedInvoice,
    addPurchase,
    setActiveView,
    darkMode,
    toggleDarkMode,
  } = useShop();

  // Strict per-user & per-business isolation
  const businessId = business?.id || 'biz_01';
  const currentUserId = authUser?.id || currentStaff?.id || business?.id || 'usr_default';
  const currentUserName =
    authUser?.name || currentStaff?.name || business?.ownerName || business?.name || 'Business Owner';
  const currentUserEmail = authUser?.email || business?.email || business?.phone || 'Verified Account';
  const currentUserRole = currentStaff?.role || authUser?.role || 'Owner';

  // Workspace UI & Sidebar states
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [activeSidebarSection, setActiveSidebarSection] = useState<SidebarSection>('recent');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Conversations state
  const [conversations, setConversations] = useState<GoldnifiConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(true);

  // Rename / Delete conversation states
  const [renamingConvId, setRenamingConvId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState<string>('');
  const [deletingConvId, setDeletingConvId] = useState<string | null>(null);

  // Composer & Streaming states
  const [inputPrompt, setInputPrompt] = useState<string>('');
  const [pendingAttachments, setPendingAttachments] = useState<GoldnifiAttachment[]>([]);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState<boolean>(false);
  const [webSearchEnabled, setWebSearchEnabled] = useState<boolean>(false);
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Voice Input (Web Speech Recognition API)
  const [speechRecognitionSupported, setSpeechRecognitionSupported] = useState<boolean>(false);
  const [isRecordingVoice, setIsRecordingVoice] = useState<boolean>(false);
  const recognitionRef = useRef<any>(null);

  // Read Aloud (Web Speech Synthesis API)
  const [speechSynthesisSupported, setSpeechSynthesisSupported] = useState<boolean>(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isSpeechPaused, setIsSpeechPaused] = useState<boolean>(false);

  // Action feedback & modals
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [sharedMessageId, setSharedMessageId] = useState<string | null>(null);
  const [reportingMessage, setReportingMessage] = useState<{ convId: string; msgId: string } | null>(null);
  const [reportReason, setReportReason] = useState<string>('Inaccurate calculation or GST rule');
  const [reportNotes, setReportNotes] = useState<string>('');
  const [toastBanner, setToastBanner] = useState<{ text: string; type: 'success' | 'info' | 'error' } | null>(
    null
  );

  // AI Tools & Settings modals
  const [showToolsModal, setShowToolsModal] = useState<boolean>(false);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [confirmClearAll, setConfirmClearAll] = useState<boolean>(false);

  // Built-in AI HSN & GST Finder inside AI Tools
  const [hsnQuery, setHsnQuery] = useState<string>('');
  const [hsnLoading, setHsnLoading] = useState<boolean>(false);
  const [hsnResults, setHsnResults] = useState<
    { hsnCode: string; description: string; gstRate: number; category: string }[]
  >([]);

  // PO Creation feedback
  const [creatingPoId, setCreatingPoId] = useState<string | null>(null);
  const [createdPoIds, setCreatedPoIds] = useState<Record<string, string>>({});

  // Workspace Settings persisted in localStorage per user
  const settingsStorageKey = `vyaparrise_goldnifi_settings_${businessId}_${currentUserId}`;
  const [workspaceSettings, setWorkspaceSettings] = useState<GoldnifiWorkspaceSettings>(() => {
    try {
      const saved = localStorage.getItem(settingsStorageKey);
      if (saved) {
        return { ...DEFAULT_GOLDNIFI_SETTINGS, ...JSON.parse(saved) };
      }
    } catch {}
    return DEFAULT_GOLDNIFI_SETTINGS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(settingsStorageKey, JSON.stringify(workspaceSettings));
    } catch {}
  }, [workspaceSettings, settingsStorageKey]);

  // Refs for scrolling & inputs
  const chatScrollContainerRef = useRef<HTMLDivElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showScrollBottomBtn, setShowScrollBottomBtn] = useState<boolean>(false);

  const showToast = useCallback((text: string, type: 'success' | 'info' | 'error' = 'info') => {
    setToastBanner({ text, type });
    setTimeout(() => {
      setToastBanner((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  }, []);

  // Check browser support for SpeechRecognition and SpeechSynthesis
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRec =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      setSpeechRecognitionSupported(Boolean(SpeechRec));
      setSpeechSynthesisSupported(
        'speechSynthesis' in window && typeof window.speechSynthesis?.speak === 'function'
      );
    }
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
    };
  }, []);

  // Load isolated user conversations
  useEffect(() => {
    let mounted = true;
    setIsLoadingHistory(true);
    loadUserConversations(businessId, currentUserId)
      .then((loaded) => {
        if (!mounted) return;
        setConversations(loaded);
        setIsLoadingHistory(false);
      })
      .catch(() => {
        if (mounted) setIsLoadingHistory(false);
      });
    return () => {
      mounted = false;
    };
  }, [businessId, currentUserId]);

  // Build live business context from ShopContext
  const businessContext: BusinessContextSummary = useMemo(() => {
    const sourceInv = focusedInvoice || (invoices && invoices.length > 0 ? invoices[0] : null);
    const activeFocused = sourceInv
      ? {
          id: sourceInv.id,
          invoiceNo: sourceInv.invoiceNo,
          customerName: sourceInv.customerName,
          customerPhone: sourceInv.customerPhone,
          grandTotal: sourceInv.grandTotal,
          amountPaid: sourceInv.amountPaid,
          balanceDue: sourceInv.balanceDue,
          paymentStatus: sourceInv.paymentStatus,
          paymentMethod: sourceInv.paymentMethod,
          invoiceDate: sourceInv.invoiceDate,
          dueDate: sourceInv.dueDate,
          itemsCount: sourceInv.items?.length || 0,
        }
      : null;

    return {
      businessName: business.name,
      currentView: 'ai-assistant',
      focusedInvoice: activeFocused,
      recentInvoices: (invoices || []).slice(0, 5).map((inv) => ({
        id: inv.id,
        invoiceNo: inv.invoiceNo,
        customerName: inv.customerName,
        customerPhone: inv.customerPhone,
        grandTotal: inv.grandTotal,
        amountPaid: inv.amountPaid,
        balanceDue: inv.balanceDue,
        paymentStatus: inv.paymentStatus,
        paymentMethod: inv.paymentMethod,
        invoiceDate: inv.invoiceDate,
        dueDate: inv.dueDate,
        itemsCount: inv.items?.length || 0,
      })),
      totalSalesToday: analytics.salesToday,
      totalSalesThisMonth: analytics.salesThisMonth,
      ordersCountToday: analytics.ordersToday,
      lowStockCount: analytics.lowStockCount,
      lowStockProducts: analytics.lowStockProducts.map((p) => ({
        id: p.id,
        name: p.name,
        stock: p.stock,
        min: p.minStockLevel,
        sku: p.sku,
        purchasePrice: p.purchasePrice,
        unit: p.unit,
      })),
      customerDuesTotal: analytics.pendingPayments,
      customersWithDues: customers
        .filter((c) => c.outstandingBalance > 0)
        .sort((a, b) => b.outstandingBalance - a.outstandingBalance)
        .map((c) => ({ name: c.name, phone: c.phone, dues: c.outstandingBalance })),
      supplierDuesTotal: analytics.supplierDues,
      suppliersWithDues: suppliers
        .filter((s) => s.outstandingBalance > 0)
        .sort((a, b) => b.outstandingBalance - a.outstandingBalance)
        .map((s) => ({ name: s.businessName, dues: s.outstandingBalance })),
      expensesThisMonth: analytics.expensesThisMonth,
      estimatedProfitThisMonth: analytics.estimatedProfitThisMonth,
      topSellingProducts: analytics.topProducts,
    };
  }, [business.name, analytics, customers, suppliers, invoices, focusedInvoice]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) || null,
    [conversations, activeConversationId]
  );

  // Filter conversations for sidebar based on searchQuery and activeSidebarSection
  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations.filter((conv) => {
      if (activeSidebarSection === 'pinned' && !conv.pinned) return false;
      if (activeSidebarSection === 'saved' && !conv.saved && !conv.messages.some((m) => m.saved)) {
        return false;
      }
      if (!q) return true;
      const titleMatch = conv.title.toLowerCase().includes(q);
      const messageMatch = conv.messages.some((m) => m.text.toLowerCase().includes(q));
      return titleMatch || messageMatch;
    });
  }, [conversations, activeSidebarSection, searchQuery]);

  const pinnedConversations = useMemo(
    () => filteredConversations.filter((c) => c.pinned),
    [filteredConversations]
  );

  const unpinnedConversations = useMemo(
    () => filteredConversations.filter((c) => !c.pinned),
    [filteredConversations]
  );

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(Math.max(el.scrollHeight, 44), 180);
    el.style.height = `${nextHeight}px`;
  }, [inputPrompt]);

  // Scroll handling
  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  }, []);

  useEffect(() => {
    if (activeConversation?.messages.length) {
      scrollToBottom('smooth');
    }
  }, [activeConversation?.messages.length, isStreaming, scrollToBottom]);

  const handleChatScroll = () => {
    const container = chatScrollContainerRef.current;
    if (!container) return;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    setShowScrollBottomBtn(distanceFromBottom > 180);
  };

  // Persist a conversation helper
  const updateAndPersistConversation = useCallback(
    (updatedConv: GoldnifiConversation) => {
      setConversations((prev) => {
        const idx = prev.findIndex((c) => c.id === updatedConv.id);
        const next = idx >= 0 ? [...prev] : [updatedConv, ...prev];
        if (idx >= 0) {
          next[idx] = updatedConv;
        }
        next.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
        return next;
      });
      if (workspaceSettings.autoSaveHistory) {
        saveUserConversation(businessId, currentUserId, updatedConv);
      }
    },
    [businessId, currentUserId, workspaceSettings.autoSaveHistory]
  );

  // Start New Chat
  const handleStartNewChat = () => {
    if (isStreaming && abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsStreaming(false);
    }
    setActiveConversationId(null);
    setInputPrompt('');
    setPendingAttachments([]);
    setAttachmentError(null);
    setMobileSidebarOpen(false);
    setTimeout(() => textareaRef.current?.focus(), 60);
  };

  // Stop Generating
  const handleStopGenerating = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
    if (activeConversation) {
      const updatedMessages = activeConversation.messages.map((m) =>
        m.isStreaming
          ? {
              ...m,
              isStreaming: false,
              isStopped: true,
              text: m.text || 'Response generation was stopped.',
            }
          : m
      );
      const updatedConv: GoldnifiConversation = {
        ...activeConversation,
        updatedAt: new Date().toISOString(),
        messages: updatedMessages,
      };
      updateAndPersistConversation(updatedConv);
    }
  };

  // Send message or prompt
  const handleSendMessage = async (
    overridePrompt?: string,
    existingConvToUse?: GoldnifiConversation
  ) => {
    const promptToSend = (overridePrompt !== undefined ? overridePrompt : inputPrompt).trim();
    const readyAttachments = pendingAttachments.filter((a) => a.status === 'ready');

    if ((!promptToSend && readyAttachments.length === 0) || isStreaming) {
      return;
    }

    const effectivePrompt =
      promptToSend ||
      `Please analyze the attached ${readyAttachments.length > 1 ? 'files' : 'file'} (${readyAttachments
        .map((a) => a.name)
        .join(', ')}) and provide a detailed summary.`;

    if (overridePrompt === undefined) {
      setInputPrompt('');
    }
    setPendingAttachments([]);
    setAttachmentError(null);

    const nowIso = new Date().toISOString();
    const userMessage: GoldnifiMessage = {
      id: `msg_u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      sender: 'user',
      text: effectivePrompt,
      createdAt: nowIso,
      attachments: readyAttachments.length > 0 ? readyAttachments : undefined,
    };

    const assistantMsgId = `msg_a_${Date.now() + 1}_${Math.random().toString(36).slice(2, 6)}`;
    const placeholderAssistantMessage: GoldnifiMessage = {
      id: assistantMsgId,
      sender: 'assistant',
      text: '',
      createdAt: new Date(Date.now() + 10).toISOString(),
      isStreaming: true,
    };

    let targetConv: GoldnifiConversation;
    const baseConv = existingConvToUse || activeConversation;

    if (!baseConv) {
      const newConvId = `conv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      targetConv = {
        id: newConvId,
        userId: currentUserId,
        businessId,
        title: generateConversationTitleFromMessage(effectivePrompt),
        createdAt: nowIso,
        updatedAt: nowIso,
        pinned: false,
        saved: false,
        modelId: 'gemini-4-hydrogen',
        messages: [userMessage, placeholderAssistantMessage],
      };
      setActiveConversationId(newConvId);
    } else {
      const shouldUpdateTitle =
        baseConv.messages.length === 0 || baseConv.title === 'New Conversation';
      targetConv = {
        ...baseConv,
        title: shouldUpdateTitle
          ? generateConversationTitleFromMessage(effectivePrompt)
          : baseConv.title,
        updatedAt: nowIso,
        messages: [...baseConv.messages, userMessage, placeholderAssistantMessage],
      };
    }

    updateAndPersistConversation(targetConv);
    setIsStreaming(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    await streamGoldnifiResponse({
      prompt: effectivePrompt,
      conversationHistory: targetConv.messages.filter((m) => m.id !== assistantMsgId),
      businessContext,
      attachments: readyAttachments,
      webSearchEnabled,
      userId: currentUserId,
      businessId,
      signal: controller.signal,
      onChunk: (_chunk, accumulated) => {
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== targetConv.id) return c;
            return {
              ...c,
              messages: c.messages.map((m) =>
                m.id === assistantMsgId ? { ...m, text: accumulated, isStreaming: true } : m
              ),
            };
          })
        );
      },
      onComplete: ({ fullText, followUps, citations, model }) => {
        setIsStreaming(false);
        abortControllerRef.current = null;
        const completedConv: GoldnifiConversation = {
          ...targetConv,
          updatedAt: new Date().toISOString(),
          modelId: model,
          messages: targetConv.messages.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  text: fullText,
                  isStreaming: false,
                  followUps: workspaceSettings.showFollowUpSuggestions ? followUps : [],
                  citations,
                  modelUsed: model,
                }
              : m
          ),
        };
        updateAndPersistConversation(completedConv);
      },
      onError: (errorMsg) => {
        setIsStreaming(false);
        abortControllerRef.current = null;
        const erroredConv: GoldnifiConversation = {
          ...targetConv,
          updatedAt: new Date().toISOString(),
          messages: targetConv.messages.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  text: `**Notice:** ${errorMsg}`,
                  isStreaming: false,
                  isError: true,
                }
              : m
          ),
        };
        updateAndPersistConversation(erroredConv);
      },
    });
  };

  // Regenerate an assistant response
  const handleRegenerateResponse = async (assistantMessageId: string) => {
    if (!activeConversation || isStreaming) return;
    const msgIdx = activeConversation.messages.findIndex((m) => m.id === assistantMessageId);
    if (msgIdx < 0) return;

    // Find preceding user message
    let precedingUserMsg: GoldnifiMessage | null = null;
    for (let i = msgIdx - 1; i >= 0; i--) {
      if (activeConversation.messages[i].sender === 'user') {
        precedingUserMsg = activeConversation.messages[i];
        break;
      }
    }
    if (!precedingUserMsg) return;

    const trimmedMessages = activeConversation.messages.slice(0, msgIdx);
    const trimmedWithoutLastUser = trimmedMessages.filter((m) => m.id !== precedingUserMsg!.id);

    const truncatedConv: GoldnifiConversation = {
      ...activeConversation,
      messages: trimmedWithoutLastUser,
    };

    await handleSendMessage(precedingUserMsg.text, truncatedConv);
  };

  // File upload handler (button & drag-drop)
  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setAttachmentError(null);
    const filesArray = Array.from(fileList);

    for (const file of filesArray) {
      const tempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setPendingAttachments((prev) => [
        ...prev,
        {
          id: tempId,
          name: file.name,
          mimeType: file.type,
          size: file.size,
          status: 'uploading',
          progress: 10,
        },
      ]);

      const processed = await processFileAttachment(file, (pct) => {
        setPendingAttachments((prev) =>
          prev.map((a) => (a.id === tempId ? { ...a, progress: pct } : a))
        );
      });

      if (processed.status === 'error') {
        setAttachmentError(processed.errorMessage || 'Unsupported file');
        setPendingAttachments((prev) => prev.filter((a) => a.id !== tempId));
      } else {
        setPendingAttachments((prev) =>
          prev.map((a) => (a.id === tempId ? processed : a))
        );
      }
    }
  };

  // Voice Input toggle
  const handleToggleVoiceRecording = () => {
    if (!speechRecognitionSupported) {
      showToast('Voice input is not supported in this browser.', 'error');
      return;
    }

    if (isRecordingVoice && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      setIsRecordingVoice(false);
      return;
    }

    try {
      const SpeechRec =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const recognition = new SpeechRec();
      recognition.lang = 'en-IN';
      recognition.interimResults = true;
      recognition.continuous = false;

      const baseText = inputPrompt ? `${inputPrompt.trim()} ` : '';

      recognition.onstart = () => {
        setIsRecordingVoice(true);
      };

      recognition.onresult = (event: any) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setInputPrompt(`${baseText}${transcript}`);
      };

      recognition.onerror = () => {
        setIsRecordingVoice(false);
      };

      recognition.onend = () => {
        setIsRecordingVoice(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsRecordingVoice(false);
      showToast('Unable to start microphone recording.', 'error');
    }
  };

  // Read Aloud via Web Speech Synthesis API
  const handleReadAloud = (msg: GoldnifiMessage) => {
    if (!speechSynthesisSupported) {
      showToast('Text-to-speech is not supported on this browser.', 'error');
      return;
    }

    const synth = window.speechSynthesis;

    if (speakingMessageId === msg.id) {
      synth.cancel();
      setSpeakingMessageId(null);
      setIsSpeechPaused(false);
      return;
    }

    synth.cancel();
    // Strip markdown characters for natural speech
    const cleanSpeechText = msg.text
      .replace(/```[\s\S]*?```/g, 'Code block omitted.')
      .replace(/[#*_`>|~]/g, ' ')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/\s+/g, ' ')
      .trim();

    const utterance = new SpeechSynthesisUtterance(cleanSpeechText);
    utterance.rate = workspaceSettings.voiceRate || 1.0;
    utterance.pitch = workspaceSettings.voicePitch || 1.0;
    utterance.lang = 'en-IN';

    utterance.onend = () => {
      setSpeakingMessageId(null);
      setIsSpeechPaused(false);
    };
    utterance.onerror = () => {
      setSpeakingMessageId(null);
      setIsSpeechPaused(false);
    };

    setSpeakingMessageId(msg.id);
    setIsSpeechPaused(false);
    synth.speak(utterance);
  };

  const handleToggleSpeechPause = () => {
    if (!speechSynthesisSupported || !speakingMessageId) return;
    const synth = window.speechSynthesis;
    if (isSpeechPaused) {
      synth.resume();
      setIsSpeechPaused(false);
    } else {
      synth.pause();
      setIsSpeechPaused(true);
    }
  };

  // Response actions: Copy, Like/Dislike, Save, Share, Report
  const handleCopyMessage = async (msg: GoldnifiMessage) => {
    try {
      await navigator.clipboard.writeText(msg.text);
      setCopiedMessageId(msg.id);
      setTimeout(() => {
        setCopiedMessageId((prev) => (prev === msg.id ? null : prev));
      }, 2000);
    } catch {}
  };

  const handleFeedbackMessage = (msgId: string, feedback: 'liked' | 'disliked') => {
    if (!activeConversation) return;
    const updated: GoldnifiConversation = {
      ...activeConversation,
      updatedAt: new Date().toISOString(),
      messages: activeConversation.messages.map((m) =>
        m.id === msgId
          ? { ...m, feedback: m.feedback === feedback ? null : feedback }
          : m
      ),
    };
    updateAndPersistConversation(updated);
  };

  const handleSaveMessage = (msgId: string) => {
    if (!activeConversation) return;
    const targetMsg = activeConversation.messages.find((m) => m.id === msgId);
    const nextSaved = !targetMsg?.saved;
    const updated: GoldnifiConversation = {
      ...activeConversation,
      saved: nextSaved ? true : activeConversation.saved,
      updatedAt: new Date().toISOString(),
      messages: activeConversation.messages.map((m) =>
        m.id === msgId ? { ...m, saved: nextSaved } : m
      ),
    };
    updateAndPersistConversation(updated);
    showToast(
      nextSaved ? 'Saved to Saved Conversations.' : 'Removed from Saved Conversations.',
      'success'
    );
  };

  const handleShareMessage = async (msg: GoldnifiMessage) => {
    const shareTitle = activeConversation?.title || 'GOLDNIFI AI Response';
    const sharePayload = `${shareTitle}\n\n${msg.text}\n\n— Generated by GOLDNIFI AI (VYAPARRISE • Powered by GOLDEN BAZAAR)`;

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: sharePayload,
        });
        return;
      } catch {}
    }

    try {
      await navigator.clipboard.writeText(sharePayload);
      setSharedMessageId(msg.id);
      showToast('Formatted response copied to clipboard for sharing.', 'success');
      setTimeout(() => {
        setSharedMessageId((prev) => (prev === msg.id ? null : prev));
      }, 2200);
    } catch {}
  };

  const handleSubmitReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingMessage) return;
    const targetConv = conversations.find((c) => c.id === reportingMessage.convId);
    if (targetConv) {
      const updated: GoldnifiConversation = {
        ...targetConv,
        messages: targetConv.messages.map((m) =>
          m.id === reportingMessage.msgId ? { ...m, reported: true } : m
        ),
      };
      updateAndPersistConversation(updated);
    }
    setReportingMessage(null);
    setReportNotes('');
    showToast('Response feedback submitted for quality review.', 'success');
  };

  // Conversation actions: Rename, Pin, Save, Delete
  const handleTogglePinConversation = (conv: GoldnifiConversation, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated: GoldnifiConversation = {
      ...conv,
      pinned: !conv.pinned,
      updatedAt: new Date().toISOString(),
    };
    updateAndPersistConversation(updated);
    showToast(updated.pinned ? 'Conversation pinned.' : 'Conversation unpinned.', 'info');
  };

  const handleToggleSaveConversation = (conv: GoldnifiConversation, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated: GoldnifiConversation = {
      ...conv,
      saved: !conv.saved,
      updatedAt: new Date().toISOString(),
    };
    updateAndPersistConversation(updated);
    showToast(
      updated.saved ? 'Added to Saved Conversations.' : 'Removed from Saved Conversations.',
      'info'
    );
  };

  const handleStartRename = (conv: GoldnifiConversation, e: React.MouseEvent) => {
    e.stopPropagation();
    setRenamingConvId(conv.id);
    setRenameDraft(conv.title);
  };

  const handleCommitRename = (conv: GoldnifiConversation) => {
    const trimmed = renameDraft.trim();
    if (trimmed && trimmed !== conv.title) {
      const updated: GoldnifiConversation = {
        ...conv,
        title: trimmed,
        updatedAt: new Date().toISOString(),
      };
      updateAndPersistConversation(updated);
    }
    setRenamingConvId(null);
  };

  const handleConfirmDeleteConversation = async () => {
    if (!deletingConvId) return;
    const idToDelete = deletingConvId;
    setDeletingConvId(null);
    setConversations((prev) => prev.filter((c) => c.id !== idToDelete));
    if (activeConversationId === idToDelete) {
      setActiveConversationId(null);
    }
    await deleteUserConversation(businessId, currentUserId, idToDelete);
    showToast('Conversation deleted.', 'info');
  };

  const handleClearAllConversations = async () => {
    setConversations([]);
    setActiveConversationId(null);
    setConfirmClearAll(false);
    setShowSettingsModal(false);
    await clearAllUserConversations(businessId, currentUserId);
    showToast('All conversation history cleared.', 'success');
  };

  // VYAPARRISE Low-Stock Purchase Order quick creation
  const handleAutoCreatePurchaseOrder = async (msgId: string) => {
    if (businessContext.lowStockProducts.length === 0) return;
    setCreatingPoId(msgId);
    try {
      const defaultSupplier = suppliers[0]
        ? { id: suppliers[0].id, businessName: suppliers[0].businessName }
        : {
            id: 'sup_default',
            businessName: 'Primary Wholesale Distributor',
          };
      const poItems = businessContext.lowStockProducts.slice(0, 8).map((item, idx) => {
        const qty = Math.max(10, item.min * 2 - item.stock);
        const unitCost = item.purchasePrice || 150;
        const gstRate = 18;
        const taxAmount = Math.round(qty * unitCost * (gstRate / 100));
        return {
          id: `pi_${Date.now()}_${idx}`,
          productId: item.id || `prod_${item.sku}`,
          productName: item.name,
          sku: item.sku,
          quantity: qty,
          unit: item.unit || 'PCS',
          purchasePrice: unitCost,
          gstRate,
          taxAmount,
          total: qty * unitCost + taxAmount,
        };
      });

      const subtotal = poItems.reduce((s, i) => s + i.quantity * i.purchasePrice, 0);
      const taxAmount = poItems.reduce((s, i) => s + (i.taxAmount || 0), 0);
      const grandTotal = subtotal + taxAmount;
      const purchaseNo = `PO-AI-${Date.now().toString().slice(-5)}`;
      const todayDate = new Date().toISOString().split('T')[0];

      addPurchase({
        purchaseNo,
        supplierId: defaultSupplier.id,
        supplierName: defaultSupplier.businessName,
        date: todayDate,
        purchaseDate: todayDate,
        items: poItems,
        subtotal,
        taxAmount,
        grandTotal,
        amountPaid: 0,
        balanceDue: grandTotal,
        paymentMethod: 'credit',
        paymentStatus: 'pending',
        purchaseStatus: 'ordered',
      });

      setCreatedPoIds((prev) => ({ ...prev, [msgId]: purchaseNo }));
      showToast(`Purchase Order ${purchaseNo} created in Purchases.`, 'success');
    } catch {
    } finally {
      setCreatingPoId(null);
    }
  };

  // Built-in AI HSN Lookup tool handler
  const handleRunHsnLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hsnQuery.trim()) return;
    setHsnLoading(true);
    try {
      const res = await fetch('/api/ai/hsn-lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: hsnQuery.trim() }),
      });
      if (res.ok) {
        const data = await res.json();
        setHsnResults(Array.isArray(data.suggestions) ? data.suggestions : []);
      }
    } catch {
    } finally {
      setHsnLoading(false);
    }
  };

  const fontSizeClass =
    workspaceSettings.fontSize === 'compact'
      ? 'text-[13px]'
      : workspaceSettings.fontSize === 'large'
      ? 'text-[16px]'
      : 'text-[14.5px]';

  // Render a single conversation row in the sidebar
  const renderConversationRow = (conv: GoldnifiConversation) => {
    const isActive = conv.id === activeConversationId;
    const isRenaming = conv.id === renamingConvId;

    return (
      <div
        key={conv.id}
        onClick={() => {
          if (!isRenaming) {
            setActiveConversationId(conv.id);
            setMobileSidebarOpen(false);
          }
        }}
        className={`group relative flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl cursor-pointer transition-all ${
          isActive
            ? darkMode
              ? 'bg-[#0984E3]/20 text-white border border-[#0984E3]/40'
              : 'bg-[#0984E3]/10 text-[#1E272E] border border-[#0984E3]/25 font-medium'
            : darkMode
            ? 'text-slate-300 hover:bg-slate-800/70 border border-transparent'
            : 'text-slate-700 hover:bg-slate-100/90 border border-transparent'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <MessageSquare
            className={`w-4 h-4 shrink-0 ${
              isActive ? 'text-[#0984E3]' : darkMode ? 'text-slate-500' : 'text-slate-400'
            }`}
          />
          {isRenaming ? (
            <div
              className="flex items-center gap-1 flex-1 min-w-0"
              onClick={(e) => e.stopPropagation()}
            >
              <input
                type="text"
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCommitRename(conv);
                  if (e.key === 'Escape') setRenamingConvId(null);
                }}
                autoFocus
                className={`w-full px-2 py-0.5 text-xs rounded border focus:outline-none focus:border-[#0984E3] ${
                  darkMode
                    ? 'bg-slate-900 border-slate-700 text-white'
                    : 'bg-white border-slate-300 text-slate-900'
                }`}
              />
              <button
                type="button"
                onClick={() => handleCommitRename(conv)}
                className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                title="Save title"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setRenamingConvId(null)}
                className="p-1 text-slate-400 hover:bg-slate-100 rounded"
                title="Cancel"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="min-w-0 flex-1">
              <p className="text-xs truncate leading-snug">{conv.title}</p>
              <p
                className={`text-[10px] truncate mt-0.5 ${
                  darkMode ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                {new Date(conv.updatedAt).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                })}{' '}
                • {conv.messages.length} msgs
              </p>
            </div>
          )}
        </div>

        {!isRenaming && (
          <div
            className={`flex items-center gap-0.5 shrink-0 ${
              isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
            } transition-opacity`}
          >
            <button
              type="button"
              onClick={(e) => handleStartRename(conv, e)}
              className={`p-1 rounded-md transition-colors ${
                darkMode
                  ? 'text-slate-400 hover:text-white hover:bg-slate-700'
                  : 'text-slate-400 hover:text-slate-700 hover:bg-white'
              }`}
              title="Rename conversation"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => handleTogglePinConversation(conv, e)}
              className={`p-1 rounded-md transition-colors ${
                conv.pinned
                  ? 'text-[#0984E3]'
                  : darkMode
                  ? 'text-slate-400 hover:text-white hover:bg-slate-700'
                  : 'text-slate-400 hover:text-slate-700 hover:bg-white'
              }`}
              title={conv.pinned ? 'Unpin conversation' : 'Pin conversation'}
            >
              {conv.pinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={(e) => handleToggleSaveConversation(conv, e)}
              className={`p-1 rounded-md transition-colors ${
                conv.saved
                  ? 'text-[#00CEC9]'
                  : darkMode
                  ? 'text-slate-400 hover:text-white hover:bg-slate-700'
                  : 'text-slate-400 hover:text-slate-700 hover:bg-white'
              }`}
              title={conv.saved ? 'Remove from saved' : 'Save conversation'}
            >
              {conv.saved ? (
                <BookmarkCheck className="w-3.5 h-3.5" />
              ) : (
                <Bookmark className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setDeletingConvId(conv.id);
              }}
              className="p-1 rounded-md text-slate-400 hover:text-[#DC2626] hover:bg-red-50/80 transition-colors"
              title="Delete conversation"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  };

  // Sidebar Content (shared between desktop left column and mobile slide-over drawer)
  const renderSidebarContent = (isMobileDrawer = false) => (
    <div
      className={`flex flex-col h-full select-none ${
        darkMode
          ? 'bg-[#141B20] border-slate-800 text-slate-100'
          : 'bg-white border-[#E2E8F0] text-[#1E272E]'
      }`}
    >
      {/* 1. GOLDNIFI AI Logo & Branding */}
      <div
        className={`flex items-center justify-between px-4 py-3.5 border-b ${
          darkMode ? 'border-slate-800' : 'border-[#E2E8F0]'
        }`}
      >
        {(!sidebarCollapsed || isMobileDrawer) && (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0984E3] flex items-center justify-center text-white shadow-sm shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sm tracking-tight truncate">GOLDNIFI AI</span>
                <span className="w-2 h-2 rounded-full bg-[#16A34A]" title="Online" />
              </div>
              <p
                className={`text-[10px] font-medium truncate ${
                  darkMode ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                VYAPARRISE • GOLDEN BAZAAR
              </p>
            </div>
          </div>
        )}

        {isMobileDrawer ? (
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            className={`p-2 rounded-lg ${
              darkMode ? 'text-slate-400 hover:bg-slate-800' : 'text-slate-500 hover:bg-slate-100'
            }`}
            title="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            className={`p-2 rounded-lg transition-colors ${
              sidebarCollapsed ? 'mx-auto' : ''
            } ${
              darkMode
                ? 'text-slate-400 hover:text-white hover:bg-slate-800'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
            }`}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {/* 2. New Chat Button */}
      <div className="p-3">
        <button
          type="button"
          onClick={handleStartNewChat}
          className={`w-full flex items-center justify-center gap-2 bg-[#0984E3] hover:bg-[#0873c7] text-white font-semibold rounded-xl shadow-sm transition-all cursor-pointer ${
            sidebarCollapsed && !isMobileDrawer ? 'p-2.5' : 'px-3.5 py-2.5 text-xs'
          }`}
          title="Start a New Chat"
        >
          <Plus className="w-4 h-4 shrink-0" />
          {(!sidebarCollapsed || isMobileDrawer) && <span>New Chat</span>}
        </button>
      </div>

      {/* 3. Search Conversations */}
      {(!sidebarCollapsed || isMobileDrawer) && (
        <div className="px-3 pb-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search conversations..."
              className={`w-full pl-8 pr-7 py-2 text-xs rounded-xl border focus:outline-none focus:border-[#0984E3] transition-colors ${
                darkMode
                  ? 'bg-slate-900/90 border-slate-800 text-slate-100 placeholder-slate-500'
                  : 'bg-[#F5F6FA] border-[#E2E8F0] text-[#1E272E] placeholder-slate-400'
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* 4–7. Navigation Sections (Recent Chats, Pinned Chats, Saved Conversations, Chat History) */}
      <div className="px-3 py-1.5">
        <div
          className={`grid ${
            sidebarCollapsed && !isMobileDrawer ? 'grid-cols-1 gap-1.5' : 'grid-cols-2 gap-1'
          }`}
        >
          {(
            [
              { id: 'recent', label: 'Recent Chats', icon: MessageSquare },
              { id: 'pinned', label: 'Pinned Chats', icon: Pin },
              { id: 'saved', label: 'Saved Chats', icon: Bookmark },
              { id: 'history', label: 'Chat History', icon: Clock },
            ] as const
          ).map((nav) => {
            const Icon = nav.icon;
            const active = activeSidebarSection === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => setActiveSidebarSection(nav.id)}
                className={`flex items-center gap-2 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                  sidebarCollapsed && !isMobileDrawer
                    ? 'justify-center p-2'
                    : 'px-2.5 py-1.5'
                } ${
                  active
                    ? 'bg-[#0984E3] text-white'
                    : darkMode
                    ? 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
                title={nav.label}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                {(!sidebarCollapsed || isMobileDrawer) && (
                  <span className="truncate">{nav.label}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Conversation List */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-3">
        {sidebarCollapsed && !isMobileDrawer ? (
          <div className="flex flex-col items-center gap-1.5">
            {conversations.slice(0, 8).map((conv) => (
              <button
                key={conv.id}
                type="button"
                onClick={() => setActiveConversationId(conv.id)}
                className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                  conv.id === activeConversationId
                    ? 'bg-[#0984E3] text-white'
                    : darkMode
                    ? 'text-slate-400 hover:bg-slate-800'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
                title={conv.title}
              >
                <MessageSquare className="w-4 h-4" />
              </button>
            ))}
          </div>
        ) : isLoadingHistory ? (
          <div className="py-8 text-center text-xs text-slate-400">Loading conversations…</div>
        ) : filteredConversations.length === 0 ? (
          <div
            className={`rounded-xl border border-dashed p-4 text-center my-2 ${
              darkMode ? 'border-slate-800 text-slate-500' : 'border-slate-200 text-slate-500'
            }`}
          >
            <p className="text-xs font-medium">
              {searchQuery
                ? 'No matching conversations found'
                : activeSidebarSection === 'pinned'
                ? 'No pinned chats yet'
                : activeSidebarSection === 'saved'
                ? 'No saved conversations yet'
                : 'No conversation history yet'}
            </p>
            <p className="text-[11px] mt-1 opacity-80">
              {searchQuery
                ? 'Try a different keyword.'
                : 'Ask GOLDNIFI AI a question to start a conversation.'}
            </p>
          </div>
        ) : (
          <>
            {pinnedConversations.length > 0 && activeSidebarSection !== 'pinned' && (
              <div className="space-y-1">
                <p
                  className={`px-2 text-[10px] font-bold uppercase tracking-wider ${
                    darkMode ? 'text-slate-500' : 'text-slate-400'
                  }`}
                >
                  Pinned Chats
                </p>
                {pinnedConversations.map(renderConversationRow)}
              </div>
            )}

            <div className="space-y-1">
              <p
                className={`px-2 text-[10px] font-bold uppercase tracking-wider ${
                  darkMode ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                {activeSidebarSection === 'pinned'
                  ? 'Pinned Chats'
                  : activeSidebarSection === 'saved'
                  ? 'Saved Conversations'
                  : activeSidebarSection === 'history'
                  ? 'All Chat History'
                  : 'Recent Chats'}
              </p>
              {(activeSidebarSection === 'pinned'
                ? pinnedConversations
                : unpinnedConversations
              ).map(renderConversationRow)}
            </div>
          </>
        )}
      </div>

      {/* 8 & 9. AI Tools & Settings */}
      <div
        className={`px-3 py-2 border-t space-y-1 ${
          darkMode ? 'border-slate-800' : 'border-[#E2E8F0]'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            setShowToolsModal(true);
            setMobileSidebarOpen(false);
          }}
          className={`w-full flex items-center gap-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
            sidebarCollapsed && !isMobileDrawer ? 'justify-center p-2.5' : 'px-3 py-2'
          } ${
            darkMode
              ? 'text-slate-300 hover:bg-slate-800'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
          title="AI Tools & HSN Finder"
        >
          <Wrench className="w-4 h-4 text-[#00CEC9] shrink-0" />
          {(!sidebarCollapsed || isMobileDrawer) && (
            <div className="flex items-center justify-between flex-1">
              <span>AI Tools</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#00CEC9]/15 text-[#00CEC9] font-semibold">
                HSN • Docs • Web
              </span>
            </div>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setShowSettingsModal(true);
            setMobileSidebarOpen(false);
          }}
          className={`w-full flex items-center gap-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
            sidebarCollapsed && !isMobileDrawer ? 'justify-center p-2.5' : 'px-3 py-2'
          } ${
            darkMode
              ? 'text-slate-300 hover:bg-slate-800'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
          title="GOLDNIFI AI Settings"
        >
          <Settings className="w-4 h-4 text-[#0984E3] shrink-0" />
          {(!sidebarCollapsed || isMobileDrawer) && <span>Settings</span>}
        </button>
      </div>

      {/* 10. User Profile at Bottom */}
      <div
        className={`p-3 border-t ${
          darkMode ? 'border-slate-800 bg-slate-900/50' : 'border-[#E2E8F0] bg-[#F5F6FA]/70'
        }`}
      >
        <div
          className={`flex items-center ${
            sidebarCollapsed && !isMobileDrawer ? 'justify-center' : 'gap-2.5'
          }`}
        >
          <div className="w-8 h-8 rounded-full bg-[#0984E3] text-white font-bold text-xs flex items-center justify-center shrink-0">
            {currentUserName.charAt(0).toUpperCase()}
          </div>
          {(!sidebarCollapsed || isMobileDrawer) && (
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-semibold truncate">{currentUserName}</p>
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#0984E3]/10 text-[#0984E3] font-semibold">
                  {currentUserRole}
                </span>
              </div>
              <p
                className={`text-[10px] truncate ${
                  darkMode ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                {business.name} • {currentUserEmail}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <EntitlementGuard feature="ai_usage">
      <div
        className={`relative flex h-[calc(100vh-5.5rem)] min-h-[600px] rounded-2xl border overflow-hidden shadow-sm transition-colors ${
          darkMode
            ? 'bg-[#0F1418] border-slate-800 text-slate-100'
            : 'bg-[#F5F6FA] border-[#E2E8F0] text-[#1E272E]'
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingOver(true);
        }}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target) {
            setIsDraggingOver(false);
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingOver(false);
          handleFilesSelected(e.dataTransfer.files);
        }}
      >
        {/* Drag-and-drop overlay */}
        {isDraggingOver && (
          <div className="absolute inset-0 z-50 bg-[#0984E3]/15 backdrop-blur-xs border-2 border-dashed border-[#0984E3] rounded-2xl flex flex-col items-center justify-center p-6 text-center">
            <div className="w-14 h-14 rounded-2xl bg-[#0984E3] text-white flex items-center justify-center shadow-lg mb-3">
              <Paperclip className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-bold text-[#0984E3]">
              Drop files to attach to GOLDNIFI AI
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              Supports PDF, DOCX, XLSX, CSV, TXT, PNG, JPG, WEBP (up to 10 MB)
            </p>
          </div>
        )}

        {/* Toast Notification Banner */}
        {toastBanner && (
          <div
            className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-xl shadow-lg border text-xs font-semibold transition-all ${
              toastBanner.type === 'error'
                ? 'bg-[#DC2626] text-white border-red-700'
                : toastBanner.type === 'success'
                ? 'bg-[#16A34A] text-white border-green-700'
                : 'bg-[#1E272E] text-white border-slate-700'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toastBanner.text}</span>
          </div>
        )}

        {/* AREA A: LEFT SIDEBAR (Desktop) */}
        <aside
          className={`hidden md:block shrink-0 border-r transition-all duration-200 ${
            sidebarCollapsed ? 'w-16' : 'w-72'
          } ${darkMode ? 'border-slate-800' : 'border-[#E2E8F0]'}`}
        >
          {renderSidebarContent(false)}
        </aside>

        {/* Mobile Drawer Sidebar */}
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-xs"
              onClick={() => setMobileSidebarOpen(false)}
            />
            <div className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
              {renderSidebarContent(true)}
            </div>
          </div>
        )}

        {/* AREA B & C: MAIN CENTER CHAT AREA + BOTTOM COMPOSER */}
        <div className="flex-1 flex flex-col min-w-0 h-full">
          {/* Top Workspace Header */}
          <header
            className={`flex items-center justify-between gap-3 px-4 py-3 border-b shrink-0 ${
              darkMode
                ? 'bg-[#141B20]/90 border-slate-800'
                : 'bg-white border-[#E2E8F0]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className={`md:hidden p-2 rounded-lg border ${
                  darkMode
                    ? 'border-slate-800 text-slate-300 hover:bg-slate-800'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
                title="Open GOLDNIFI sidebar"
              >
                <Menu className="w-4 h-4" />
              </button>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold truncate">
                    {activeConversation ? activeConversation.title : 'GOLDNIFI AI Workspace'}
                  </h2>
                  <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#0984E3]/10 text-[#0984E3]">
                    VYAPARRISE Intelligence
                  </span>
                </div>
                <p
                  className={`text-[11px] truncate ${
                    darkMode ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  Live sync with {business.name} • Today’s Sales:{' '}
                  <span className="font-semibold text-[#16A34A]">
                    {formatCurrency(businessContext.totalSalesToday)}
                  </span>{' '}
                  • Low Stock:{' '}
                  <span
                    className={`font-semibold ${
                      businessContext.lowStockCount > 0 ? 'text-[#F59E0B]' : 'text-[#16A34A]'
                    }`}
                  >
                    {businessContext.lowStockCount} items
                  </span>
                </p>
              </div>
            </div>

            {/* Right Header Quick Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              {businessContext.focusedInvoice && (
                <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0984E3]/10 border border-[#0984E3]/25 text-xs">
                  <Receipt className="w-3.5 h-3.5 text-[#0984E3]" />
                  <span className="font-semibold text-[#0984E3]">
                    Invoice #{businessContext.focusedInvoice.invoiceNo}
                  </span>
                  {focusedInvoice && (
                    <button
                      type="button"
                      onClick={() => setFocusedInvoice(null)}
                      className="text-slate-400 hover:text-slate-600 ml-1"
                      title="Clear focused invoice context"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={toggleDarkMode}
                className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                  darkMode
                    ? 'border-slate-800 text-amber-400 hover:bg-slate-800'
                    : 'border-[#E2E8F0] text-slate-600 hover:bg-slate-100'
                }`}
                title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={handleStartNewChat}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                  darkMode
                    ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-white'
                    : 'border-[#E2E8F0] bg-white hover:bg-slate-50 text-[#1E272E]'
                }`}
                title="Start New Chat"
              >
                <Plus className="w-3.5 h-3.5 text-[#0984E3]" />
                <span className="hidden sm:inline">New Chat</span>
              </button>
            </div>
          </header>

          {/* AREA B: CENTER CHAT AREA */}
          <div
            ref={chatScrollContainerRef}
            onScroll={handleChatScroll}
            className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 relative"
          >
            {!activeConversation || activeConversation.messages.length === 0 ? (
              /* WELCOME SCREEN */
              <div className="max-w-3xl mx-auto my-auto py-4 sm:py-8">
                <div className="text-center mb-8">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0984E3]/10 text-[#0984E3] text-xs font-semibold mb-4">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>GOLDNIFI AI • Powered by GOLDEN BAZAAR</span>
                  </div>
                  <h1
                    className={`text-2xl sm:text-3xl font-bold tracking-tight ${
                      darkMode ? 'text-white' : 'text-[#1E272E]'
                    }`}
                  >
                    Hello! How can I help you today?
                  </h1>
                  <p
                    className={`text-sm sm:text-base mt-2 max-w-xl mx-auto ${
                      darkMode ? 'text-slate-400' : 'text-slate-600'
                    }`}
                  >
                    Meet GOLDNIFI AI – Your intelligent business and everyday assistant.
                  </p>
                </div>

                {/* 6 Suggestion Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {WELCOME_SUGGESTION_CARDS.map((card) => {
                    const Icon = card.icon;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => {
                          if (card.requiresUpload) {
                            setInputPrompt(card.prompt);
                            fileInputRef.current?.click();
                          } else {
                            handleSendMessage(card.prompt);
                          }
                        }}
                        className={`group text-left p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                          darkMode
                            ? 'bg-[#141B20] border-slate-800 hover:border-[#0984E3]/60 hover:bg-slate-800/60'
                            : 'bg-white border-[#E2E8F0] hover:border-[#0984E3] hover:shadow-md'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-3">
                            <div
                              className="w-9 h-9 rounded-lg flex items-center justify-center"
                              style={{
                                backgroundColor: `${card.accentColor}15`,
                                color: card.accentColor,
                              }}
                            >
                              <Icon className="w-5 h-5" />
                            </div>
                            <ChevronRight
                              className={`w-4 h-4 transition-transform group-hover:translate-x-0.5 ${
                                darkMode
                                  ? 'text-slate-600 group-hover:text-[#0984E3]'
                                  : 'text-slate-400 group-hover:text-[#0984E3]'
                              }`}
                            />
                          </div>
                          <h3
                            className={`text-sm font-bold mb-1 ${
                              darkMode ? 'text-white' : 'text-[#1E272E]'
                            }`}
                          >
                            {card.title}
                          </h3>
                          <p
                            className={`text-xs leading-relaxed ${
                              darkMode ? 'text-slate-400' : 'text-slate-500'
                            }`}
                          >
                            {card.description}
                          </p>
                        </div>
                        <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px] font-semibold text-[#0984E3]">
                          <span>{card.requiresUpload ? 'Upload & Analyze' : 'Ask GOLDNIFI'}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Live Business Context Quick Prompts */}
                <div
                  className={`mt-6 p-4 rounded-xl border ${
                    darkMode
                      ? 'bg-[#141B20]/70 border-slate-800'
                      : 'bg-white border-[#E2E8F0]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2.5">
                    <span
                      className={`text-xs font-bold uppercase tracking-wider ${
                        darkMode ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      Live {business.name} Quick Actions
                    </span>
                    <span className="text-[11px] text-[#0984E3] font-medium">
                      Connected to live store ledger
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      'Summarize today’s sales and top products',
                      'Generate a Purchase Order plan for low-stock items',
                      'Which customers have pending Khata dues?',
                      businessContext.focusedInvoice
                        ? `Inspect Invoice #${businessContext.focusedInvoice.invoiceNo}`
                        : 'Explain GST Input Tax Credit (ITC) calculation',
                    ].map((quickPrompt) => (
                      <button
                        key={quickPrompt}
                        type="button"
                        onClick={() => handleSendMessage(quickPrompt)}
                        className={`text-xs px-3 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                          darkMode
                            ? 'bg-slate-800/80 border-slate-700 text-slate-200 hover:border-[#0984E3]'
                            : 'bg-[#F5F6FA] border-[#E2E8F0] text-slate-700 hover:border-[#0984E3] hover:text-[#0984E3]'
                        }`}
                      >
                        {quickPrompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              /* ACTIVE CONVERSATION MESSAGES */
              <div className={`max-w-3xl mx-auto space-y-6 pb-4 ${fontSizeClass}`}>
                {activeConversation.messages.map((msg, idx) => {
                  const isUser = msg.sender === 'user';
                  const isLastAssistantMsg =
                    !isUser && idx === activeConversation.messages.length - 1;
                  const showPoAction =
                    !isUser &&
                    !msg.isStreaming &&
                    businessContext.lowStockCount > 0 &&
                    (msg.text.toLowerCase().includes('purchase order') ||
                      msg.text.toLowerCase().includes('low stock') ||
                      msg.text.toLowerCase().includes('reorder'));

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      {/* Sender Header */}
                      <div className="flex items-center gap-2 mb-1.5 px-1">
                        {!isUser && (
                          <div className="w-6 h-6 rounded-lg bg-[#0984E3] text-white flex items-center justify-center shadow-xs">
                            <Sparkles className="w-3.5 h-3.5" />
                          </div>
                        )}
                        <span
                          className={`text-xs font-bold ${
                            darkMode ? 'text-slate-300' : 'text-slate-700'
                          }`}
                        >
                          {isUser ? currentUserName : 'GOLDNIFI AI'}
                        </span>
                        <span
                          className={`text-[10px] ${
                            darkMode ? 'text-slate-500' : 'text-slate-400'
                          }`}
                        >
                          {new Date(msg.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      {/* Message Bubble */}
                      <div
                        className={`w-full ${
                          isUser
                            ? 'max-w-[85%] sm:max-w-[75%] rounded-2xl rounded-tr-sm bg-[#0984E3] text-white px-4 py-3 shadow-xs'
                            : `max-w-full rounded-2xl border px-4 sm:px-5 py-4 shadow-xs ${
                                darkMode
                                  ? 'bg-[#141B20] border-slate-800 text-slate-100'
                                  : 'bg-white border-[#E2E8F0] text-[#1E272E]'
                              }`
                        }`}
                      >
                        {/* Attachments display */}
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="flex flex-wrap gap-2 mb-3">
                            {msg.attachments.map((att) => (
                              <div
                                key={att.id}
                                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs border ${
                                  isUser
                                    ? 'bg-white/15 border-white/25 text-white'
                                    : darkMode
                                    ? 'bg-slate-800 border-slate-700 text-slate-200'
                                    : 'bg-slate-50 border-slate-200 text-slate-700'
                                }`}
                              >
                                {att.previewUrl ? (
                                  <img
                                    src={att.previewUrl}
                                    alt={att.name}
                                    className="w-8 h-8 rounded object-cover"
                                  />
                                ) : att.mimeType.includes('sheet') ||
                                  att.name.endsWith('.csv') ||
                                  att.name.endsWith('.xlsx') ? (
                                  <FileSpreadsheet className="w-4 h-4 shrink-0" />
                                ) : att.mimeType.startsWith('image/') ? (
                                  <ImageIcon className="w-4 h-4 shrink-0" />
                                ) : (
                                  <FileText className="w-4 h-4 shrink-0" />
                                )}
                                <div className="min-w-0">
                                  <p className="font-semibold truncate max-w-[180px]">{att.name}</p>
                                  <p className="text-[10px] opacity-75">
                                    {(att.size / 1024).toFixed(1)} KB
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Message Body */}
                        {isUser ? (
                          <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                        ) : msg.isStreaming && !msg.text ? (
                          <div className="flex items-center gap-2.5 py-2 text-xs text-[#0984E3] font-medium">
                            <div className="flex gap-1">
                              <span className="w-2 h-2 rounded-full bg-[#0984E3] animate-bounce [animation-delay:-0.3s]" />
                              <span className="w-2 h-2 rounded-full bg-[#0984E3] animate-bounce [animation-delay:-0.15s]" />
                              <span className="w-2 h-2 rounded-full bg-[#0984E3] animate-bounce" />
                            </div>
                            <span>GOLDNIFI AI is thinking…</span>
                          </div>
                        ) : (
                          <div>
                            <GoldnifiMarkdownRenderer
                              content={msg.text}
                              fontSize={workspaceSettings.fontSize}
                            />
                            {msg.isStreaming && (
                              <span className="inline-block w-2 h-4 ml-1 align-middle bg-[#0984E3] animate-pulse" />
                            )}
                            {msg.isStopped && (
                              <p className="mt-2 text-xs italic text-amber-500">
                                [Generation stopped by user]
                              </p>
                            )}
                          </div>
                        )}

                        {/* Web Search Citations */}
                        {!isUser && msg.citations && msg.citations.length > 0 && (
                          <div
                            className={`mt-4 pt-3 border-t ${
                              darkMode ? 'border-slate-800' : 'border-slate-100'
                            }`}
                          >
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                              <Globe className="w-3.5 h-3.5 text-[#0984E3]" />
                              <span>Verified Web Sources</span>
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {msg.citations.map((cit, cIdx) => (
                                <a
                                  key={`${cit.uri}_${cIdx}`}
                                  href={cit.uri}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg border transition-colors ${
                                    darkMode
                                      ? 'bg-slate-800/90 border-slate-700 text-[#00CEC9] hover:border-[#00CEC9]'
                                      : 'bg-slate-50 border-slate-200 text-[#0984E3] hover:border-[#0984E3]'
                                  }`}
                                >
                                  <span className="truncate max-w-[200px]">{cit.title}</span>
                                  <ExternalLink className="w-3 h-3 shrink-0" />
                                </a>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* VYAPARRISE 1-Click Auto-Create Purchase Order Action */}
                        {showPoAction && (
                          <div
                            className={`mt-4 pt-3 border-t flex flex-wrap items-center justify-between gap-2 ${
                              darkMode ? 'border-slate-800' : 'border-slate-100'
                            }`}
                          >
                            {createdPoIds[msg.id] ? (
                              <div className="flex items-center gap-2 text-xs text-[#16A34A] font-semibold">
                                <CheckCircle2 className="w-4 h-4" />
                                <span>
                                  Purchase Order #{createdPoIds[msg.id]} created in Purchases!
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setActiveView('purchases')}
                                  className="underline ml-1 text-[#0984E3]"
                                >
                                  Open Purchases
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleAutoCreatePurchaseOrder(msg.id)}
                                disabled={creatingPoId === msg.id}
                                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0984E3] hover:bg-[#0873c7] text-white text-xs font-semibold shadow-xs transition-all cursor-pointer disabled:opacity-50"
                              >
                                <ShoppingCart className="w-3.5 h-3.5" />
                                <span>
                                  {creatingPoId === msg.id
                                    ? 'Creating Purchase Order…'
                                    : `1-Click Create Purchase Order (${businessContext.lowStockCount} Low-Stock Items)`}
                                </span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Assistant Response Action Toolbar */}
                      {!isUser && !msg.isStreaming && (
                        <div className="flex flex-wrap items-center gap-1 mt-1.5 px-1">
                          {/* Copy Answer */}
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(msg)}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                              copiedMessageId === msg.id
                                ? 'text-[#16A34A] bg-emerald-50 dark:bg-emerald-950/40'
                                : darkMode
                                ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/70'
                            }`}
                            title="Copy Answer"
                          >
                            {copiedMessageId === msg.id ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>

                          {/* Regenerate */}
                          <button
                            type="button"
                            onClick={() => handleRegenerateResponse(msg.id)}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                              darkMode
                                ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/70'
                            }`}
                            title="Regenerate response"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Regenerate</span>
                          </button>

                          {/* Like */}
                          <button
                            type="button"
                            onClick={() => handleFeedbackMessage(msg.id, 'liked')}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              msg.feedback === 'liked'
                                ? 'text-[#16A34A] bg-emerald-50 dark:bg-emerald-950/40'
                                : darkMode
                                ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/70'
                            }`}
                            title="Helpful response"
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                          </button>

                          {/* Dislike */}
                          <button
                            type="button"
                            onClick={() => handleFeedbackMessage(msg.id, 'disliked')}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              msg.feedback === 'disliked'
                                ? 'text-[#DC2626] bg-red-50 dark:bg-red-950/40'
                                : darkMode
                                ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/70'
                            }`}
                            title="Unhelpful response"
                          >
                            <ThumbsDown className="w-3.5 h-3.5" />
                          </button>

                          {/* Read Aloud (shown when browser SpeechSynthesis is supported) */}
                          {speechSynthesisSupported && (
                            <div className="inline-flex items-center">
                              <button
                                type="button"
                                onClick={() => handleReadAloud(msg)}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                                  speakingMessageId === msg.id
                                    ? 'text-[#0984E3] bg-[#0984E3]/10'
                                    : darkMode
                                    ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                                    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/70'
                                }`}
                                title={
                                  speakingMessageId === msg.id ? 'Stop reading aloud' : 'Read Aloud'
                                }
                              >
                                {speakingMessageId === msg.id ? (
                                  <>
                                    <VolumeX className="w-3.5 h-3.5" />
                                    <span>Stop</span>
                                  </>
                                ) : (
                                  <>
                                    <Volume2 className="w-3.5 h-3.5" />
                                    <span>Read Aloud</span>
                                  </>
                                )}
                              </button>
                              {speakingMessageId === msg.id && (
                                <button
                                  type="button"
                                  onClick={handleToggleSpeechPause}
                                  className="p-1 rounded-lg text-[#0984E3] hover:bg-[#0984E3]/10 ml-0.5"
                                  title={isSpeechPaused ? 'Resume reading' : 'Pause reading'}
                                >
                                  {isSpeechPaused ? (
                                    <Play className="w-3.5 h-3.5" />
                                  ) : (
                                    <Pause className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              )}
                            </div>
                          )}

                          {/* Share */}
                          <button
                            type="button"
                            onClick={() => handleShareMessage(msg)}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                              sharedMessageId === msg.id
                                ? 'text-[#0984E3]'
                                : darkMode
                                ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/70'
                            }`}
                            title="Share response"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>Share</span>
                          </button>

                          {/* Save */}
                          <button
                            type="button"
                            onClick={() => handleSaveMessage(msg.id)}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                              msg.saved
                                ? 'text-[#00CEC9] bg-[#00CEC9]/10'
                                : darkMode
                                ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/70'
                            }`}
                            title={msg.saved ? 'Saved' : 'Save response'}
                          >
                            {msg.saved ? (
                              <BookmarkCheck className="w-3.5 h-3.5" />
                            ) : (
                              <Bookmark className="w-3.5 h-3.5" />
                            )}
                            <span>{msg.saved ? 'Saved' : 'Save'}</span>
                          </button>

                          {/* Report Response */}
                          <button
                            type="button"
                            onClick={() =>
                              setReportingMessage({
                                convId: activeConversation.id,
                                msgId: msg.id,
                              })
                            }
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                              msg.reported
                                ? 'text-[#F59E0B]'
                                : darkMode
                                ? 'text-slate-500 hover:text-slate-300 hover:bg-slate-800'
                                : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/70'
                            }`}
                            title="Report response"
                          >
                            <Flag className="w-3 h-3" />
                            <span>{msg.reported ? 'Reported' : 'Report'}</span>
                          </button>
                        </div>
                      )}

                      {/* Suggested Follow-Up Questions */}
                      {isLastAssistantMsg &&
                        !msg.isStreaming &&
                        workspaceSettings.showFollowUpSuggestions &&
                        msg.followUps &&
                        msg.followUps.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2 max-w-full">
                            {msg.followUps.map((followUp) => (
                              <button
                                key={followUp}
                                type="button"
                                onClick={() => handleSendMessage(followUp)}
                                className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-xl border transition-all cursor-pointer ${
                                  darkMode
                                    ? 'bg-[#141B20] border-slate-800 text-slate-300 hover:border-[#0984E3] hover:text-white'
                                    : 'bg-white border-[#E2E8F0] text-slate-700 hover:border-[#0984E3] hover:text-[#0984E3]'
                                }`}
                              >
                                <Sparkles className="w-3 h-3 text-[#00CEC9] shrink-0" />
                                <span className="truncate">{followUp}</span>
                              </button>
                            ))}
                          </div>
                        )}
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            )}

            {/* Floating Scroll-To-Bottom Button */}
            {showScrollBottomBtn && (
              <button
                type="button"
                onClick={() => scrollToBottom('smooth')}
                className="sticky bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1E272E] text-white text-xs font-semibold shadow-lg hover:bg-[#0984E3] transition-colors cursor-pointer"
                title="Jump to latest message"
              >
                <ArrowDown className="w-3.5 h-3.5" />
                <span>Latest messages</span>
              </button>
            )}
          </div>

          {/* AREA C: BOTTOM MESSAGE COMPOSER */}
          <div
            className={`px-3 sm:px-6 py-3 border-t shrink-0 ${
              darkMode
                ? 'bg-[#141B20] border-slate-800'
                : 'bg-white border-[#E2E8F0]'
            }`}
          >
            <div className="max-w-3xl mx-auto">
              {/* Unsupported file or upload error notice */}
              {attachmentError && (
                <div className="mb-2.5 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-xs text-[#DC2626]">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{attachmentError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAttachmentError(null)}
                    className="p-0.5 hover:bg-red-100 dark:hover:bg-red-900/40 rounded"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Pending File Attachments Preview Bar */}
              {pendingAttachments.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-2.5">
                  {pendingAttachments.map((att) => (
                    <div
                      key={att.id}
                      className={`relative flex items-center gap-2.5 pl-2.5 pr-7 py-1.5 rounded-xl border text-xs ${
                        darkMode
                          ? 'bg-slate-900 border-slate-700 text-slate-200'
                          : 'bg-[#F5F6FA] border-[#E2E8F0] text-[#1E272E]'
                      }`}
                    >
                      {att.previewUrl ? (
                        <img
                          src={att.previewUrl}
                          alt={att.name}
                          className="w-8 h-8 rounded-lg object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-lg bg-[#0984E3]/10 text-[#0984E3] flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold truncate max-w-[160px]">{att.name}</p>
                        <div className="flex items-center gap-2 text-[10px] text-slate-400">
                          <span>{(att.size / 1024).toFixed(1)} KB</span>
                          {att.status === 'uploading' && <span>• {att.progress}%</span>}
                          {att.status === 'ready' && (
                            <span className="text-[#16A34A] font-medium">• Ready</span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingAttachments((prev) => prev.filter((item) => item.id !== att.id))
                        }
                        className="absolute right-1.5 top-1.5 p-1 rounded-full text-slate-400 hover:text-[#DC2626] hover:bg-slate-200/60"
                        title="Remove file"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Composer Rounded Container */}
              <div
                className={`rounded-2xl border transition-all p-2 ${
                  darkMode
                    ? 'bg-[#0F1418] border-slate-700 focus-within:border-[#0984E3]'
                    : 'bg-[#F5F6FA] border-[#E2E8F0] focus-within:border-[#0984E3] focus-within:bg-white focus-within:shadow-xs'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.docx,.xlsx,.csv,.txt,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => {
                    handleFilesSelected(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />

                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={inputPrompt}
                  onChange={(e) => setInputPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (
                      e.key === 'Enter' &&
                      !e.shiftKey &&
                      workspaceSettings.enterToSend
                    ) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  placeholder="Ask GOLDNIFI anything..."
                  disabled={isStreaming}
                  className={`w-full resize-none px-3 py-1.5 text-sm bg-transparent focus:outline-none leading-relaxed ${
                    darkMode
                      ? 'text-slate-100 placeholder-slate-500'
                      : 'text-[#1E272E] placeholder-slate-400'
                  }`}
                />

                {/* Bottom Action Controls inside Composer */}
                <div className="flex items-center justify-between gap-2 pt-1.5 px-1">
                  <div className="flex items-center gap-1.5">
                    {/* Attachment Button */}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isStreaming}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                        darkMode
                          ? 'text-slate-300 hover:bg-slate-800'
                          : 'text-slate-600 hover:bg-slate-200/70'
                      }`}
                      title="Attach PDF, DOCX, XLSX, CSV, TXT, or Image"
                    >
                      <Paperclip className="w-4 h-4 text-[#0984E3]" />
                      <span className="hidden sm:inline">Attach</span>
                    </button>

                    {/* Web Search Toggle Button */}
                    <button
                      type="button"
                      onClick={() => setWebSearchEnabled((prev) => !prev)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                        webSearchEnabled
                          ? 'bg-[#0984E3]/15 border-[#0984E3] text-[#0984E3] font-semibold'
                          : darkMode
                          ? 'border-transparent text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                          : 'border-transparent text-slate-600 hover:bg-slate-200/70'
                      }`}
                      title={
                        webSearchEnabled
                          ? 'Web Search Grounding Enabled'
                          : 'Enable Live Web Search'
                      }
                    >
                      <Globe className="w-4 h-4" />
                      <span className="hidden sm:inline">Web Search</span>
                    </button>

                    {/* Microphone Voice Input Button (shown only if SpeechRecognition is supported) */}
                    {speechRecognitionSupported && (
                      <button
                        type="button"
                        onClick={handleToggleVoiceRecording}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                          isRecordingVoice
                            ? 'bg-[#DC2626] text-white animate-pulse'
                            : darkMode
                            ? 'text-slate-300 hover:bg-slate-800'
                            : 'text-slate-600 hover:bg-slate-200/70'
                        }`}
                        title={
                          isRecordingVoice
                            ? 'Stop voice recording'
                            : 'Voice Input (Speech-to-Text)'
                        }
                      >
                        {isRecordingVoice ? (
                          <>
                            <MicOff className="w-4 h-4" />
                            <span>Listening…</span>
                          </>
                        ) : (
                          <>
                            <Mic className="w-4 h-4" />
                            <span className="hidden sm:inline">Voice</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Right: Stop Generating or Send Button */}
                  <div className="flex items-center gap-2">
                    {isStreaming ? (
                      <button
                        type="button"
                        onClick={handleStopGenerating}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                        title="Stop Generating"
                      >
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <span>Stop Generating</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSendMessage()}
                        disabled={
                          !inputPrompt.trim() &&
                          pendingAttachments.filter((a) => a.status === 'ready').length === 0
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0984E3] hover:bg-[#0873c7] disabled:opacity-40 text-white text-xs font-semibold shadow-xs transition-all cursor-pointer disabled:cursor-not-allowed"
                        title="Send message"
                      >
                        <span>Send</span>
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between mt-1.5 px-1 text-[10px] text-slate-400">
                <span>
                  GOLDNIFI AI • VYAPARRISE (Powered by GOLDEN BAZAAR). Verify critical tax & financial filings.
                </span>
                <span className="hidden sm:inline">
                  {workspaceSettings.enterToSend
                    ? 'Enter to send • Shift+Enter for new line'
                    : 'Click Send to submit'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* MODAL 1: DELETE CONVERSATION CONFIRMATION */}
        {deletingConvId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <div
              className={`w-full max-w-md rounded-2xl border p-6 shadow-xl ${
                darkMode
                  ? 'bg-[#141B20] border-slate-800 text-slate-100'
                  : 'bg-white border-[#E2E8F0] text-[#1E272E]'
              }`}
            >
              <h3 className="text-base font-bold">Delete Conversation?</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                This will permanently remove this conversation from your GOLDNIFI AI history. This action cannot be undone.
              </p>
              <div className="flex items-center justify-end gap-2.5 mt-6">
                <button
                  type="button"
                  onClick={() => setDeletingConvId(null)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                    darkMode
                      ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteConversation}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#DC2626] hover:bg-red-700 text-white cursor-pointer"
                >
                  Delete Conversation
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL 2: REPORT RESPONSE */}
        {reportingMessage && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <form
              onSubmit={handleSubmitReport}
              className={`w-full max-w-md rounded-2xl border p-6 shadow-xl ${
                darkMode
                  ? 'bg-[#141B20] border-slate-800 text-slate-100'
                  : 'bg-white border-[#E2E8F0] text-[#1E272E]'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-bold">Report AI Response</h3>
                <button
                  type="button"
                  onClick={() => setReportingMessage(null)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <label className="block text-xs font-semibold mb-1.5">Reason</label>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl border text-xs mb-3 ${
                  darkMode
                    ? 'bg-slate-900 border-slate-700 text-white'
                    : 'bg-[#F5F6FA] border-[#E2E8F0] text-[#1E272E]'
                }`}
              >
                <option value="Inaccurate calculation or GST rule">
                  Inaccurate calculation or GST rule
                </option>
                <option value="Incomplete or unhelpful answer">
                  Incomplete or unhelpful answer
                </option>
                <option value="Formatting or code issue">Formatting or code issue</option>
                <option value="Other feedback">Other feedback</option>
              </select>

              <label className="block text-xs font-semibold mb-1.5">
                Additional Details (optional)
              </label>
              <textarea
                rows={3}
                value={reportNotes}
                onChange={(e) => setReportNotes(e.target.value)}
                placeholder="Describe what could be improved…"
                className={`w-full px-3 py-2 rounded-xl border text-xs ${
                  darkMode
                    ? 'bg-slate-900 border-slate-700 text-white'
                    : 'bg-[#F5F6FA] border-[#E2E8F0] text-[#1E272E]'
                }`}
              />
              <div className="flex items-center justify-end gap-2 mt-4">
                <button
                  type="button"
                  onClick={() => setReportingMessage(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#0984E3] text-white"
                >
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        )}

        {/* MODAL 3: AI TOOLS WORKSPACE */}
        {showToolsModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <div
              className={`w-full max-w-2xl rounded-2xl border p-6 shadow-2xl max-h-[88vh] overflow-y-auto ${
                darkMode
                  ? 'bg-[#141B20] border-slate-800 text-slate-100'
                  : 'bg-white border-[#E2E8F0] text-[#1E272E]'
              }`}
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#00CEC9]/15 text-[#00CEC9] flex items-center justify-center">
                    <Wrench className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold">GOLDNIFI AI Tools & Capabilities</h3>
                    <p className="text-xs text-slate-500">
                      Specialized business intelligence, GST HSN lookup, and multimodal tools
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowToolsModal(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Interactive AI HSN & GST Finder */}
              <div
                className={`mt-4 p-4 rounded-xl border ${
                  darkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-[#F5F6FA] border-[#E2E8F0]'
                }`}
              >
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#0984E3] mb-2">
                  Instant AI HSN & GST Rate Finder
                </h4>
                <form onSubmit={handleRunHsnLookup} className="flex gap-2">
                  <input
                    type="text"
                    value={hsnQuery}
                    onChange={(e) => setHsnQuery(e.target.value)}
                    placeholder="Enter product or service name (e.g. Cotton Shirt, LED TV, Basmati Rice)..."
                    className={`flex-1 px-3 py-2 rounded-xl border text-xs focus:outline-none focus:border-[#0984E3] ${
                      darkMode
                        ? 'bg-slate-950 border-slate-700 text-white'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                  <button
                    type="submit"
                    disabled={hsnLoading}
                    className="px-4 py-2 rounded-xl bg-[#0984E3] hover:bg-[#0873c7] text-white text-xs font-semibold cursor-pointer"
                  >
                    {hsnLoading ? 'Searching…' : 'Lookup HSN'}
                  </button>
                </form>

                {hsnResults.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {hsnResults.map((item) => (
                      <div
                        key={item.hsnCode}
                        className={`flex items-center justify-between gap-3 p-2.5 rounded-lg border text-xs ${
                          darkMode
                            ? 'bg-slate-900 border-slate-800'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-[#0984E3]">
                              HSN {item.hsnCode}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-[#16A34A] font-bold text-[10px]">
                              {item.gstRate}% GST
                            </span>
                            <span className="text-[11px] text-slate-400">{item.category}</span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                            {item.description}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setShowToolsModal(false);
                            handleSendMessage(
                              `Explain the GST invoicing rules, CGST/SGST split, and compliance requirements for HSN ${item.hsnCode} (${item.description}) taxed at ${item.gstRate}%.`
                            );
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#0984E3]/10 text-[#0984E3] font-semibold shrink-0 hover:bg-[#0984E3] hover:text-white transition-colors"
                        >
                          Ask in Chat
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Tool Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                <div
                  className={`p-4 rounded-xl border ${
                    darkMode ? 'border-slate-800 bg-slate-900/40' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold">Live Web Search Grounding</span>
                    <button
                      type="button"
                      onClick={() => {
                        setWebSearchEnabled((prev) => !prev);
                        setShowToolsModal(false);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                        webSearchEnabled
                          ? 'bg-[#16A34A] text-white'
                          : 'bg-[#0984E3] text-white'
                      }`}
                    >
                      {webSearchEnabled ? 'Enabled' : 'Enable Now'}
                    </button>
                  </div>
                  <p className="text-xs text-slate-500">
                    Connects GOLDNIFI AI to Google Search for up-to-date GST circulars, market rates, and verified web citations.
                  </p>
                </div>

                <div
                  className={`p-4 rounded-xl border ${
                    darkMode ? 'border-slate-800 bg-slate-900/40' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold">Document & Spreadsheet Analyzer</span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowToolsModal(false);
                        fileInputRef.current?.click();
                      }}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#0984E3] text-white"
                    >
                      Upload File
                    </button>
                  </div>
                  <p className="text-xs text-slate-500">
                    Upload PDF, DOCX, XLSX, CSV, TXT, or invoice images for extraction, reconciliation, and Q&A.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODAL 4: GOLDNIFI AI SETTINGS */}
        {showSettingsModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <div
              className={`w-full max-w-lg rounded-2xl border p-6 shadow-2xl max-h-[88vh] overflow-y-auto ${
                darkMode
                  ? 'bg-[#141B20] border-slate-800 text-slate-100'
                  : 'bg-white border-[#E2E8F0] text-[#1E272E]'
              }`}
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#0984E3]/15 text-[#0984E3] flex items-center justify-center">
                    <Settings className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold">GOLDNIFI AI Workspace Settings</h3>
                    <p className="text-xs text-slate-500">
                      Customize appearance, chat behavior, voice synthesis, and privacy
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSettingsModal(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4 mt-4 text-xs">
                {/* Theme Toggle */}
                <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <p className="font-bold">Workspace Theme</p>
                    <p className="text-slate-500">Switch between VYAPARRISE Light and Dark theme</p>
                  </div>
                  <button
                    type="button"
                    onClick={toggleDarkMode}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold flex items-center gap-1.5"
                  >
                    {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
                    <span>{darkMode ? 'Dark Mode' : 'Light Mode'}</span>
                  </button>
                </div>

                {/* Text Size */}
                <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <p className="font-bold">Message Font Size</p>
                    <p className="text-slate-500">Adjust reading comfort inside the chat area</p>
                  </div>
                  <div className="flex gap-1">
                    {(['compact', 'comfortable', 'large'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() =>
                          setWorkspaceSettings((prev) => ({ ...prev, fontSize: sz }))
                        }
                        className={`px-2.5 py-1 rounded-lg capitalize font-semibold ${
                          workspaceSettings.fontSize === sz
                            ? 'bg-[#0984E3] text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Enter to send */}
                <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <p className="font-bold">Press Enter to Send</p>
                    <p className="text-slate-500">
                      When enabled, Enter sends message and Shift+Enter adds a new line
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={workspaceSettings.enterToSend}
                    onChange={(e) =>
                      setWorkspaceSettings((prev) => ({
                        ...prev,
                        enterToSend: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 accent-[#0984E3]"
                  />
                </div>

                {/* Show Follow-Up Suggestions */}
                <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <p className="font-bold">Suggested Follow-Up Questions</p>
                    <p className="text-slate-500">
                      Show clickable follow-up prompts below AI responses
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={workspaceSettings.showFollowUpSuggestions}
                    onChange={(e) =>
                      setWorkspaceSettings((prev) => ({
                        ...prev,
                        showFollowUpSuggestions: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 accent-[#0984E3]"
                  />
                </div>

                {/* Voice Read-Aloud Speed */}
                <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <p className="font-bold">Read-Aloud Speech Speed</p>
                    <p className="text-slate-500">Adjust Web Speech synthesis playback rate</p>
                  </div>
                  <select
                    value={workspaceSettings.voiceRate}
                    onChange={(e) =>
                      setWorkspaceSettings((prev) => ({
                        ...prev,
                        voiceRate: Number(e.target.value),
                      }))
                    }
                    className={`px-2.5 py-1.5 rounded-lg border ${
                      darkMode
                        ? 'bg-slate-900 border-slate-700 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    <option value={0.85}>0.85x (Slower)</option>
                    <option value={1.0}>1.0x (Normal)</option>
                    <option value={1.15}>1.15x (Faster)</option>
                    <option value={1.3}>1.3x (Rapid)</option>
                  </select>
                </div>

                {/* Security & Isolation Notice */}
                <div
                  className={`p-3 rounded-xl border flex items-start gap-2.5 ${
                    darkMode
                      ? 'bg-slate-900/70 border-slate-800 text-slate-300'
                      : 'bg-[#F5F6FA] border-[#E2E8F0] text-slate-600'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-800 dark:text-slate-100">
                      Strict User & Business Data Isolation
                    </p>
                    <p className="text-[11px] mt-0.5">
                      Your conversations are isolated to user ID{' '}
                      <code className="font-mono">{currentUserId}</code> under business{' '}
                      <code className="font-mono">{business.name}</code>. API keys remain strictly on the server.
                    </p>
                  </div>
                </div>

                {/* Clear All Conversation History */}
                <div className="pt-2 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-[#DC2626]">Clear All Conversation History</p>
                    <p className="text-slate-500">
                      Permanently delete all your saved and recent chats
                    </p>
                  </div>
                  {!confirmClearAll ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(true)}
                      className="px-3 py-1.5 rounded-xl border border-red-200 dark:border-red-800 text-[#DC2626] font-semibold hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      Clear History
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmClearAll(false)}
                        className="px-2.5 py-1.5 rounded-lg border text-xs"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleClearAllConversations}
                        className="px-3 py-1.5 rounded-lg bg-[#DC2626] text-white font-semibold text-xs"
                      >
                        Confirm Delete All
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </EntitlementGuard>
  );
};
