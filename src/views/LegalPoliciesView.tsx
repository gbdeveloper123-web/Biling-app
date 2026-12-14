import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Scale,
  ShieldCheck,
  FileText,
  CreditCard,
  RotateCcw,
  AlertTriangle,
  Award,
  Sparkles,
  LifeBuoy,
  Database,
  Cookie,
  Server,
  Search,
  Printer,
  Download,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Info,
  X,
  List,
  BookOpen,
  History,
  Building2,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import {
  ALL_LEGAL_POLICY_DOCUMENTS,
  LegalPolicyId,
  LegalPolicyDocument,
  LegalPolicySection,
  CURRENT_LEGAL_POLICY_VERSION,
  CURRENT_LEGAL_EFFECTIVE_DATE,
  CURRENT_LEGAL_LAST_UPDATED,
  DEFAULT_LEGAL_IDENTITY_CONFIG,
  LegalIdentityConfiguration,
  PolicyVersionRecord,
  resolveLegalPolicyFromPathname,
} from '../data/legalPoliciesData';
import { downloadTermsAndConditionsPdf } from '../utils/termsPdfGenerator';
import { UnpublishedPolicyView } from '../components/UnpublishedPolicyView';

interface LegalPoliciesViewProps {
  initialPolicyId?: LegalPolicyId;
  initialLanguage?: 'en' | 'hi';
  onBack?: () => void;
  backLabel?: string;
  isModal?: boolean;
  businessId?: string;
  businessName?: string;
  userName?: string;
  userEmail?: string;
  userPhone?: string;
}

const POLICY_ICONS: Record<LegalPolicyId, React.ElementType> = {
  terms_and_conditions: Scale,
  privacy_policy: ShieldCheck,
  subscription_and_payment_policy: CreditCard,
  cancellation_and_refund_policy: RotateCcw,
  acceptable_use_policy: AlertTriangle,
  software_licence_and_ip_policy: Award,
  gst_accounting_and_ai_disclaimer: Sparkles,
  contact_and_grievance_policy: LifeBuoy,
  data_processing_agreement: Database,
  cookie_and_local_storage_policy: Cookie,
  service_availability_and_maintenance_policy: Server,
};

function highlightMatchText(text: string, query: string): React.ReactNode {
  const trimmed = query.trim();
  if (!trimmed) return text;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, idx) =>
    part.toLowerCase() === trimmed.toLowerCase() ? (
      <mark
        key={idx}
        className="bg-amber-200 dark:bg-amber-500/40 text-[#1E272E] dark:text-white px-1 py-0.5 rounded-xs font-bold"
      >
        {part}
      </mark>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

export const LegalPoliciesView: React.FC<LegalPoliciesViewProps> = ({
  initialPolicyId = 'terms_and_conditions',
  onBack,
  backLabel,
  isModal = false,
  businessId = 'biz_01',
}) => {
  // Determine initial view mode ('policy' vs 'directory') and selected policy from URL pathname
  const initialRouteInfo = useMemo(() => {
    if (typeof window === 'undefined') {
      return { isDirectory: false, policyId: initialPolicyId };
    }
    const resolved = resolveLegalPolicyFromPathname(window.location.pathname);
    if (resolved.isDirectoryIndex) {
      return { isDirectory: true, policyId: initialPolicyId };
    }
    if (resolved.isLegalRoute && resolved.policy) {
      return { isDirectory: false, policyId: resolved.policy.id };
    }
    return { isDirectory: false, policyId: initialPolicyId };
  }, [initialPolicyId]);

  const [isDirectoryView, setIsDirectoryView] = useState<boolean>(initialRouteInfo.isDirectory);
  const [selectedPolicyId, setSelectedPolicyId] = useState<LegalPolicyId>(
    initialRouteInfo.policyId
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSectionId, setActiveSectionId] = useState<string>('introduction');
  const [mobileTocOpen, setMobileTocOpen] = useState<boolean>(false);
  const [showVersionHistoryDrawer, setShowVersionHistoryDrawer] = useState<boolean>(false);

  // Version & Legal Identity state synced with backend
  const [activeVersion, setActiveVersion] = useState(CURRENT_LEGAL_POLICY_VERSION);
  const [effectiveDate, setEffectiveDate] = useState(CURRENT_LEGAL_EFFECTIVE_DATE);
  const [lastUpdatedDate, setLastUpdatedDate] = useState(CURRENT_LEGAL_LAST_UPDATED);
  const [legalIdentity, setLegalIdentity] = useState<LegalIdentityConfiguration>(
    DEFAULT_LEGAL_IDENTITY_CONFIG
  );
  const [versionHistory, setVersionHistory] = useState<PolicyVersionRecord[]>([]);
  const [selectedHistoricalVersion, setSelectedHistoricalVersion] =
    useState<PolicyVersionRecord | null>(null);
  const [swipeFeedback, setSwipeFeedback] = useState<string | null>(null);

  // Refs for horizontal tab bar and deliberate swipe detection
  const policyTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const touchStartRef = useRef<{ x: number; y: number; time: number; targetTag: string } | null>(
    null
  );

  const currentDoc: LegalPolicyDocument = useMemo(() => {
    return (
      ALL_LEGAL_POLICY_DOCUMENTS.find((d) => d.id === selectedPolicyId) ||
      ALL_LEGAL_POLICY_DOCUMENTS[0]
    );
  }, [selectedPolicyId]);

  const currentPolicyIndex = useMemo(() => {
    return ALL_LEGAL_POLICY_DOCUMENTS.findIndex((d) => d.id === selectedPolicyId);
  }, [selectedPolicyId]);

  const prevPolicy: LegalPolicyDocument | null = useMemo(() => {
    return currentPolicyIndex > 0 ? ALL_LEGAL_POLICY_DOCUMENTS[currentPolicyIndex - 1] : null;
  }, [currentPolicyIndex]);

  const nextPolicy: LegalPolicyDocument | null = useMemo(() => {
    return currentPolicyIndex >= 0 && currentPolicyIndex < ALL_LEGAL_POLICY_DOCUMENTS.length - 1
      ? ALL_LEGAL_POLICY_DOCUMENTS[currentPolicyIndex + 1]
      : null;
  }, [currentPolicyIndex]);

  // Synchronize URL path, browser title, meta description, and canonical link
  const navigateToPolicyUrl = useCallback(
    (targetPolicyId: LegalPolicyId | 'directory', hashFragment?: string, replaceHistory = false) => {
      if (targetPolicyId === 'directory') {
        setIsDirectoryView(true);
        if (typeof window !== 'undefined' && !isModal) {
          const targetUrl = '/legal';
          if (window.location.pathname !== targetUrl) {
            if (replaceHistory) {
              window.history.replaceState({ legalRoute: targetUrl }, '', targetUrl);
            } else {
              window.history.pushState({ legalRoute: targetUrl }, '', targetUrl);
            }
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
      }

      const doc =
        ALL_LEGAL_POLICY_DOCUMENTS.find((d) => d.id === targetPolicyId) ||
        ALL_LEGAL_POLICY_DOCUMENTS[0];
      setIsDirectoryView(false);
      setSelectedPolicyId(doc.id);
      setSelectedHistoricalVersion(null);

      if (typeof window !== 'undefined' && !isModal) {
        const hashSuffix = hashFragment ? `#${hashFragment.replace(/^#/, '')}` : '';
        const targetUrl = `${doc.urlPath}${hashSuffix}`;
        if (
          window.location.pathname !== doc.urlPath ||
          (hashSuffix && window.location.hash !== hashSuffix)
        ) {
          if (replaceHistory) {
            window.history.replaceState({ legalPolicyId: doc.id }, '', targetUrl);
          } else {
            window.history.pushState({ legalPolicyId: doc.id }, '', targetUrl);
          }
        }
        if (hashFragment) {
          setTimeout(() => {
            const el = document.getElementById(hashFragment.replace(/^#/, ''));
            if (el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'start' });
              setActiveSectionId(hashFragment.replace(/^#/, ''));
            }
          }, 80);
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }
    },
    [isModal]
  );

  // Sync with initialPolicyId prop changes when opened internally
  useEffect(() => {
    if (typeof window !== 'undefined' && !isModal) {
      const resolved = resolveLegalPolicyFromPathname(window.location.pathname);
      if (resolved.isDirectoryIndex) {
        setIsDirectoryView(true);
        return;
      }
      if (resolved.isLegalRoute && resolved.policy) {
        setIsDirectoryView(false);
        setSelectedPolicyId(resolved.policy.id);
        return;
      }
    }
    setIsDirectoryView(false);
    setSelectedPolicyId(initialPolicyId);
  }, [initialPolicyId, isModal]);

  // Listen to browser back / forward (popstate) and hashchange
  useEffect(() => {
    if (typeof window === 'undefined' || isModal) return;

    const handlePopState = () => {
      const resolved = resolveLegalPolicyFromPathname(window.location.pathname);
      if (resolved.isDirectoryIndex) {
        setIsDirectoryView(true);
        return;
      }
      if (resolved.isLegalRoute && resolved.policy) {
        setIsDirectoryView(false);
        setSelectedPolicyId(resolved.policy.id);
        if (window.location.hash) {
          const id = window.location.hash.replace(/^#/, '');
          setActiveSectionId(id);
          setTimeout(() => {
            const el = document.getElementById(id);
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 60);
        }
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handlePopState);
    };
  }, [isModal]);

  // Ensure canonical URL, document.title, and meta description are always accurate
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const origin = window.location.origin;
    const currentPath = isDirectoryView ? '/legal' : currentDoc.urlPath;
    const pageTitle = isDirectoryView
      ? 'Legal Policies – VYAPARRISE | Powered by GOLDEN BAZAAR'
      : `Policy ${currentDoc.docNumber}: ${currentDoc.shortTitleEn} – VYAPARRISE | Powered by GOLDEN BAZAAR`;
    const pageDesc = isDirectoryView
      ? 'Official Legal Policies and Compliance Documentation for VYAPARRISE, a business unit of GOLDEN BAZAAR.'
      : currentDoc.summaryEn;

    document.title = pageTitle;

    let metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', pageDesc);
    }

    let canonicalLink = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.setAttribute('href', `${origin}${currentPath}`);

    // If not in modal and URL is not yet a /legal path, push the proper policy URL so direct refresh & back/forward work
    if (
      !isModal &&
      !window.location.pathname.startsWith('/legal')
    ) {
      window.history.pushState(
        { legalPolicyId: currentDoc.id },
        '',
        `${currentPath}${window.location.hash || ''}`
      );
    }
  }, [currentDoc, isDirectoryView, isModal]);

  // Scroll active tab into view in the horizontal 11-policy navigation bar
  useEffect(() => {
    const activeTabEl = policyTabRefs.current[selectedPolicyId];
    if (activeTabEl) {
      activeTabEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [selectedPolicyId, isDirectoryView]);

  // Scroll to URL fragment on mount if present (e.g. /legal/terms-and-conditions#subscription-and-payments)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.location.hash) {
      const targetId = window.location.hash.replace(/^#/, '');
      setActiveSectionId(targetId);
      const timer = setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [selectedPolicyId]);

  // Track active section while scrolling Policy 01
  useEffect(() => {
    if (isDirectoryView || !currentDoc.isPublished || currentDoc.sections.length === 0) return;

    const handleScroll = () => {
      const scrollPosition = window.scrollY + 190;
      let currentId = currentDoc.sections[0].id;
      for (const sec of currentDoc.sections) {
        const el = document.getElementById(sec.id);
        if (el && el.offsetTop <= scrollPosition) {
          currentId = sec.id;
        }
      }
      setActiveSectionId(currentId);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [currentDoc, isDirectoryView]);

  // Fetch active policy version, published/archived version history, and verified GOLDEN BAZAAR legal identity config
  useEffect(() => {
    fetch('/api/compliance/bootstrap')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.activePolicyVersion) setActiveVersion(data.activePolicyVersion);
        if (data?.effectiveDate) setEffectiveDate(data.effectiveDate);
        if (data?.lastUpdatedDate) setLastUpdatedDate(data.lastUpdatedDate);
        if (data?.legalIdentityConfig) {
          setLegalIdentity({
            ...DEFAULT_LEGAL_IDENTITY_CONFIG,
            ...data.legalIdentityConfig,
          });
        }
        if (Array.isArray(data?.versionHistory)) {
          // Public users only see Published and Archived versions (never Draft)
          const publicVersions = data.versionHistory.filter(
            (v: PolicyVersionRecord) => v.status === 'Published' || v.status === 'Archived'
          );
          setVersionHistory(publicVersions);
        }
      })
      .catch(() => {});
  }, [businessId]);

  // Deliberate Horizontal Swipe Gesture Detection (Mobile / Touch Devices)
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    const target = e.target as HTMLElement;
    const tagName = target?.tagName?.toLowerCase() || '';
    // Do not intercept swipes starting inside inputs, buttons, horizontal scrollable tab bar, or tables
    if (
      tagName === 'input' ||
      tagName === 'select' ||
      tagName === 'textarea' ||
      tagName === 'button' ||
      tagName === 'a' ||
      target.closest('[data-no-policy-swipe="true"]')
    ) {
      touchStartRef.current = null;
      return;
    }
    const touch = e.touches[0];
    touchStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      time: Date.now(),
      targetTag: tagName,
    };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touchStartRef.current || e.changedTouches.length !== 1 || isDirectoryView) return;
    // Do not swipe if user is selecting text
    const selection = typeof window !== 'undefined' ? window.getSelection() : null;
    if (selection && selection.toString().trim().length > 0) {
      touchStartRef.current = null;
      return;
    }

    const touch = e.changedTouches[0];
    const deltaX = touch.clientX - touchStartRef.current.x;
    const deltaY = touch.clientY - touchStartRef.current.y;
    const elapsed = Date.now() - touchStartRef.current.time;
    touchStartRef.current = null;

    // Require deliberate horizontal swipe: |deltaX| >= 85px, |deltaX| > |deltaY| * 2.2, and duration <= 750ms
    if (Math.abs(deltaX) >= 85 && Math.abs(deltaX) > Math.abs(deltaY) * 2.2 && elapsed <= 750) {
      if (deltaX < 0 && nextPolicy) {
        // Swipe Left -> Next policy in order
        setSwipeFeedback(`Navigating to Policy ${nextPolicy.docNumber}: ${nextPolicy.shortTitleEn}`);
        setTimeout(() => setSwipeFeedback(null), 1800);
        navigateToPolicyUrl(nextPolicy.id);
      } else if (deltaX > 0 && prevPolicy) {
        // Swipe Right -> Previous policy in order
        setSwipeFeedback(`Returning to Policy ${prevPolicy.docNumber}: ${prevPolicy.shortTitleEn}`);
        setTimeout(() => setSwipeFeedback(null), 1800);
        navigateToPolicyUrl(prevPolicy.id);
      }
    }
  };

  // Search filtering inside Policy 01 Terms & Conditions
  const matchingSections: LegalPolicySection[] = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return currentDoc.sections;
    return currentDoc.sections.filter((sec) => {
      const inTitle =
        sec.titleEn.toLowerCase().includes(q) || sec.number.toLowerCase().includes(q);
      const inParagraphs = sec.contentEn.some((p) => p.toLowerCase().includes(q));
      const inSubsections =
        sec.subsectionsEn?.some(
          (sub) =>
            sub.code.toLowerCase().includes(q) ||
            sub.heading.toLowerCase().includes(q) ||
            sub.paragraphs.some((p) => p.toLowerCase().includes(q)) ||
            (sub.bullets && sub.bullets.some((b) => b.toLowerCase().includes(q)))
        ) || false;
      const inBullets =
        sec.bulletsEn?.some((b) => b.toLowerCase().includes(q)) || false;
      return inTitle || inParagraphs || inSubsections || inBullets;
    });
  }, [currentDoc.sections, searchQuery]);

  const totalSearchMatchesCount = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return 0;
    let count = 0;
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'gi');
    matchingSections.forEach((sec) => {
      count += (sec.titleEn.match(regex) || []).length;
      sec.contentEn.forEach((p) => {
        count += (p.match(regex) || []).length;
      });
      sec.subsectionsEn?.forEach((sub) => {
        count += (sub.heading.match(regex) || []).length;
        sub.paragraphs.forEach((p) => {
          count += (p.match(regex) || []).length;
        });
        sub.bullets?.forEach((b) => {
          count += (b.match(regex) || []).length;
        });
      });
      sec.bulletsEn?.forEach((b) => {
        count += (b.match(regex) || []).length;
      });
    });
    return count;
  }, [matchingSections, searchQuery]);

  const displayedVersionNumber = selectedHistoricalVersion
    ? selectedHistoricalVersion.versionNumber || selectedHistoricalVersion.newVersion || activeVersion
    : activeVersion;
  const displayedEffectiveDate = selectedHistoricalVersion
    ? selectedHistoricalVersion.effectiveDate
    : effectiveDate;
  const displayedLastUpdatedDate = selectedHistoricalVersion
    ? selectedHistoricalVersion.lastUpdatedDate || selectedHistoricalVersion.effectiveDate
    : lastUpdatedDate;

  const handleJumpToSection = (sectionId: string) => {
    setActiveSectionId(sectionId);
    setMobileTocOpen(false);
    if (typeof window !== 'undefined') {
      const targetUrl = `${currentDoc.urlPath}#${sectionId}`;
      window.history.replaceState({ legalPolicyId: currentDoc.id }, '', targetUrl);
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  const handleDownloadRealPdf = () => {
    downloadTermsAndConditionsPdf({
      policy: currentDoc,
      versionNumber: displayedVersionNumber,
      effectiveDate: displayedEffectiveDate,
      lastUpdatedDate: displayedLastUpdatedDate,
      sections: currentDoc.sections,
      legalIdentity,
    });
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={`${
        isModal
          ? 'fixed inset-0 z-[120] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto'
          : 'min-h-screen bg-[#F5F6FA] dark:bg-[#0F1419] text-[#1E272E] dark:text-slate-100'
      } print:bg-white print:text-black`}
    >
      {/* Print-Specific Clean Stylesheet */}
      <style>{`
        @media print {
          body {
            background: #FFFFFF !important;
            color: #1E272E !important;
          }
          .no-print {
            display: none !important;
          }
          .print-full-width {
            max-width: 100% !important;
            width: 100% !important;
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .print-section-break {
            break-inside: avoid;
            page-break-inside: avoid;
          }
        }
      `}</style>

      <div
        className={`${
          isModal
            ? 'w-full max-w-7xl bg-[#F5F6FA] dark:bg-[#0F1419] rounded-2xl shadow-2xl border border-[#E2E8F0] dark:border-slate-800 max-h-[95vh] flex flex-col overflow-hidden'
            : 'max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-5'
        } print-full-width`}
      >
        {/* SWIPE FEEDBACK TOAST */}
        {swipeFeedback && (
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[140] px-4 py-2.5 rounded-xl bg-[#1E272E] text-white text-xs font-bold shadow-xl border border-[#0984E3] flex items-center gap-2 no-print">
            <Scale className="w-4 h-4 text-[#00CEC9]" />
            <span>{swipeFeedback}</span>
          </div>
        )}

        {/* =================================================================== */}
        {/* 1. PAGE HEADER (BRANDING, BREADCRUMB, TITLE & METADATA BAR)         */}
        {/* =================================================================== */}
        <header
          className={`${
            isModal
              ? 'px-4 sm:px-6 py-4 bg-white dark:bg-[#182026] border-b border-[#E2E8F0] dark:border-slate-800 shrink-0'
              : 'bg-white dark:bg-[#182026] rounded-2xl border border-[#E2E8F0] dark:border-slate-800 p-5 sm:p-7 shadow-xs'
          } space-y-4`}
        >
          {/* Top Brand & Breadcrumb Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8F0] dark:border-slate-800 pb-4">
            <div className="flex flex-wrap items-center gap-3">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0984E3]/10 hover:bg-[#0984E3]/20 text-[#0984E3] text-xs font-black transition cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{backLabel || 'Back to Application'}</span>
                </button>
              )}

              {/* VYAPARRISE Brand Identity */}
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0984E3] to-[#00CEC9] flex items-center justify-center text-white font-black text-base shadow-xs">
                  V
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black tracking-tight text-[#1E272E] dark:text-white">
                      {legalIdentity.platformBrand}
                    </span>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#0984E3]/10 text-[#0984E3]">
                      Powered by {legalIdentity.poweredBy}
                    </span>
                  </div>
                  <p className="text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                    {legalIdentity.tagline} • {legalIdentity.businessUnitStatement}
                  </p>
                </div>
              </div>
            </div>

            {/* Breadcrumb Navigation: Home / Legal Policies / Current Policy */}
            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#64748B] dark:text-slate-400"
            >
              {onBack ? (
                <button
                  type="button"
                  onClick={onBack}
                  className="hover:text-[#0984E3] transition cursor-pointer"
                >
                  Home
                </button>
              ) : (
                <a
                  href="/"
                  className="hover:text-[#0984E3] transition"
                >
                  Home
                </a>
              )}
              <span>/</span>
              <button
                type="button"
                onClick={() => navigateToPolicyUrl('directory')}
                className={`hover:text-[#0984E3] transition cursor-pointer ${
                  isDirectoryView ? 'text-[#0984E3] font-black' : ''
                }`}
              >
                Legal Policies
              </button>
              {!isDirectoryView && (
                <>
                  <span>/</span>
                  <span className="text-[#1E272E] dark:text-white font-black">
                    {currentDoc.shortTitleEn}
                  </span>
                </>
              )}
            </nav>
          </div>

          {/* Main Heading & Description */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-md bg-[#0984E3] text-white text-[11px] font-black uppercase tracking-wider">
                  {isDirectoryView
                    ? 'Official Legal Policy Framework (01–11)'
                    : `Policy ${currentDoc.docNumber}`}
                </span>
                {!isDirectoryView && currentDoc.isPublished && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#16A34A]/10 text-[#16A34A] text-[11px] font-black">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Published Official Version</span>
                  </span>
                )}
                {!isDirectoryView && !currentDoc.isPublished && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#F59E0B]/15 text-[#F59E0B] text-[11px] font-black">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Not Yet Published</span>
                  </span>
                )}
                {selectedHistoricalVersion && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px] font-black">
                    <History className="w-3.5 h-3.5" />
                    <span>Viewing Historical Version ({displayedVersionNumber})</span>
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-black text-[#1E272E] dark:text-white tracking-tight uppercase">
                {isDirectoryView
                  ? 'VYAPARRISE LEGAL POLICIES'
                  : currentDoc.id === 'terms_and_conditions'
                  ? 'TERMS & CONDITIONS'
                  : currentDoc.shortTitleEn.toUpperCase()}
              </h1>

              <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-300 leading-relaxed">
                {isDirectoryView
                  ? 'Central legal documentation hub for VYAPARRISE, a business unit of GOLDEN BAZAAR.'
                  : currentDoc.id === 'terms_and_conditions'
                  ? 'Please read these Terms & Conditions carefully before registering for, accessing, or using the VYAPARRISE platform.'
                  : currentDoc.summaryEn}
              </p>
            </div>

            {/* Top Action Buttons (Download PDF, Print, Version History) */}
            {!isDirectoryView && currentDoc.isPublished && (
              <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
                {versionHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowVersionHistoryDrawer((prev) => !prev)}
                    className="px-3.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#0984E3] text-xs font-bold text-[#1E272E] dark:text-slate-200 flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <History className="w-3.5 h-3.5 text-[#0984E3]" />
                    <span>Version History ({versionHistory.length})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleDownloadRealPdf}
                  className="px-4 py-2 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-black flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-bold text-[#1E272E] dark:text-slate-200 flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-[#0984E3]" />
                  <span>Print</span>
                </button>
              </div>
            )}
          </div>

          {/* Document Metadata Bar */}
          {!isDirectoryView && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-3 border-t border-[#E2E8F0] dark:border-slate-800 text-xs">
              <div className="p-2.5 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700/70">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                  Policy Number
                </span>
                <span className="font-black text-[#1E272E] dark:text-white">
                  {currentDoc.docNumber}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700/70">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                  Version Number
                </span>
                <span className="font-mono font-black text-[#0984E3]">
                  {currentDoc.isPublished ? displayedVersionNumber : 'Pending Publication'}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700/70">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                  Effective Date
                </span>
                <span className="font-black text-[#1E272E] dark:text-white">
                  {currentDoc.isPublished ? displayedEffectiveDate : 'Not Yet Published'}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700/70">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                  Last Updated Date
                </span>
                <span className="font-black text-[#1E272E] dark:text-white">
                  {currentDoc.isPublished ? displayedLastUpdatedDate : 'Not Yet Published'}
                </span>
              </div>
              <div className="col-span-2 sm:col-span-1 p-2.5 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700/70">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                  Applicable Region
                </span>
                <span className="font-black text-[#1E272E] dark:text-white">
                  {currentDoc.applicableRegion || 'India'}
                </span>
              </div>
            </div>
          )}

          {/* Published & Archived Version History Inspector Drawer */}
          {showVersionHistoryDrawer && !isDirectoryView && currentDoc.isPublished && (
            <div className="no-print p-4 rounded-xl bg-[#F5F6FA] dark:bg-slate-900 border border-[#0984E3]/30 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-[#0984E3]" />
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#1E272E] dark:text-white">
                    Policy 01 Published & Archived Version History
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowVersionHistoryDrawer(false)}
                  className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-[#64748B] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {versionHistory.map((ver) => {
                  const verNum = ver.versionNumber || ver.newVersion;
                  const isCurrentlySelected =
                    (selectedHistoricalVersion && selectedHistoricalVersion.id === ver.id) ||
                    (!selectedHistoricalVersion && ver.status === 'Published');
                  return (
                    <div
                      key={ver.id}
                      className={`p-3 rounded-xl border text-xs flex flex-col justify-between gap-2 ${
                        isCurrentlySelected
                          ? 'bg-white dark:bg-[#182026] border-[#0984E3] ring-1 ring-[#0984E3]'
                          : 'bg-white/70 dark:bg-slate-800/50 border-[#E2E8F0] dark:border-slate-700'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-black text-[#1E272E] dark:text-white">
                            {verNum}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                              ver.status === 'Published'
                                ? 'bg-[#16A34A]/15 text-[#16A34A]'
                                : 'bg-slate-200 dark:bg-slate-700 text-[#64748B] dark:text-slate-300'
                            }`}
                          >
                            {ver.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                          Effective: {ver.effectiveDate} • Author: {ver.updatedBy}
                        </p>
                        <p className="text-xs text-[#1E272E] dark:text-slate-200 leading-relaxed">
                          {ver.changeSummary}
                        </p>
                      </div>
                      <div className="flex justify-end pt-1">
                        {ver.status === 'Published' ? (
                          <button
                            type="button"
                            onClick={() => setSelectedHistoricalVersion(null)}
                            className="px-2.5 py-1 rounded-lg bg-[#0984E3] text-white text-[11px] font-black cursor-pointer"
                          >
                            {!selectedHistoricalVersion
                              ? 'Active Published Version'
                              : 'Switch to Latest Published'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSelectedHistoricalVersion(ver)}
                            className="px-2.5 py-1 rounded-lg border border-[#E2E8F0] dark:border-slate-700 hover:border-[#0984E3] text-[11px] font-bold text-[#1E272E] dark:text-slate-200 cursor-pointer"
                          >
                            {selectedHistoricalVersion?.id === ver.id
                              ? 'Viewing Archived Snapshot'
                              : 'Inspect Archived Version'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </header>

        {/* =================================================================== */}
        {/* 2. SHARED 11-POLICY HORIZONTAL NAVIGATION BAR                       */}
        {/* =================================================================== */}
        <div
          data-no-policy-swipe="true"
          className={`${
            isModal
              ? 'px-4 sm:px-6 py-2.5 bg-white dark:bg-[#182026] border-b border-[#E2E8F0] dark:border-slate-800 shrink-0'
              : 'bg-white dark:bg-[#182026] rounded-2xl border border-[#E2E8F0] dark:border-slate-800 p-2.5 shadow-xs'
          } no-print`}
        >
          <div className="flex items-center justify-between px-2 pb-1.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#64748B] dark:text-slate-400">
              Legal Policy Navigation (01 – 11) • Swipe Left/Right on Mobile or Click Any Policy Tab
            </span>
            <button
              type="button"
              onClick={() => navigateToPolicyUrl('directory')}
              className={`text-[11px] font-black transition cursor-pointer ${
                isDirectoryView ? 'text-[#0984E3] underline' : 'text-[#64748B] hover:text-[#0984E3]'
              }`}
            >
              View All 11 Policies Index
            </button>
          </div>

          <div
            role="tablist"
            aria-label="Legal Policies Navigation"
            className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin"
          >
            {ALL_LEGAL_POLICY_DOCUMENTS.map((doc) => {
              const isSelected = !isDirectoryView && doc.id === currentDoc.id;
              return (
                <button
                  key={doc.id}
                  ref={(el) => {
                    policyTabRefs.current[doc.id] = el;
                  }}
                  role="tab"
                  aria-selected={isSelected}
                  type="button"
                  onClick={() => navigateToPolicyUrl(doc.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowRight' && nextPolicy) {
                      navigateToPolicyUrl(nextPolicy.id);
                    } else if (e.key === 'ArrowLeft' && prevPolicy) {
                      navigateToPolicyUrl(prevPolicy.id);
                    }
                  }}
                  className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 border cursor-pointer ${
                    isSelected
                      ? 'bg-[#0984E3] text-white border-[#0984E3] shadow-xs'
                      : doc.isPublished
                      ? 'bg-[#F5F6FA] dark:bg-slate-800/80 hover:bg-slate-200/70 dark:hover:bg-slate-700 text-[#1E272E] dark:text-slate-200 border-[#E2E8F0] dark:border-slate-700'
                      : 'bg-slate-50/70 dark:bg-slate-900/50 hover:bg-slate-100 dark:hover:bg-slate-800 text-[#64748B] dark:text-slate-400 border-[#E2E8F0]/70 dark:border-slate-800'
                  }`}
                >
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-black ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : doc.isPublished
                        ? 'bg-[#0984E3]/10 text-[#0984E3]'
                        : 'bg-slate-200 dark:bg-slate-800 text-[#64748B]'
                    }`}
                  >
                    {doc.docNumber}
                  </span>
                  <span className="whitespace-nowrap">{doc.shortTitleEn}</span>
                  {doc.isPublished ? (
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isSelected ? 'bg-[#00CEC9]' : 'bg-[#16A34A]'
                      }`}
                      title="Published"
                    />
                  ) : (
                    <span
                      className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-[#64748B]"
                      title="Not Yet Published"
                    >
                      Draft
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* =================================================================== */}
        {/* 3. MAIN BODY CONTENT                                                */}
        {/* =================================================================== */}
        <div
          className={`${
            isModal ? 'flex-1 overflow-y-auto p-4 sm:p-6' : ''
          }`}
        >
          {/* CASE A: CENTRAL LEGAL POLICIES DIRECTORY INDEX (/legal) */}
          {isDirectoryView ? (
            <div className="bg-white dark:bg-[#182026] rounded-2xl border border-[#E2E8F0] dark:border-slate-800 p-5 sm:p-7 shadow-xs space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8F0] dark:border-slate-800 pb-4">
                <div>
                  <h2 className="text-lg sm:text-xl font-black text-[#1E272E] dark:text-white">
                    Official 11-Policy Legal & Compliance Framework
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    Contracting Entity: {legalIdentity.businessName} ({legalIdentity.businessStructure}) • GSTIN: {legalIdentity.gstin}
                  </p>
                </div>
                <span className="px-3 py-1 rounded-xl bg-[#16A34A]/10 text-[#16A34A] text-xs font-black">
                  1 Published • 10 Scheduled for Separate Publication
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {ALL_LEGAL_POLICY_DOCUMENTS.map((doc) => {
                  const IconComp = POLICY_ICONS[doc.id] || FileText;
                  return (
                    <div
                      key={doc.id}
                      className={`p-5 rounded-2xl border flex flex-col justify-between gap-4 transition ${
                        doc.isPublished
                          ? 'bg-white dark:bg-slate-900 border-[#0984E3] shadow-xs'
                          : 'bg-[#F5F6FA]/70 dark:bg-slate-800/40 border-[#E2E8F0] dark:border-slate-800'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2.5 py-1 rounded-lg bg-[#0984E3]/10 text-[#0984E3] text-xs font-mono font-black">
                            Policy {doc.docNumber}
                          </span>
                          {doc.isPublished ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#16A34A]/15 text-[#16A34A] text-[11px] font-black">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Published ({displayedVersionNumber})</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px] font-black">
                              <Clock className="w-3.5 h-3.5" />
                              <span>Policy Not Yet Published</span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-start gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-[#0984E3]/10 text-[#0984E3] flex items-center justify-center shrink-0 mt-0.5">
                            <IconComp className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="text-sm font-black text-[#1E272E] dark:text-white">
                              {doc.shortTitleEn}
                            </h3>
                            <p className="text-[11px] font-mono text-[#64748B] dark:text-slate-400">
                              {doc.urlPath}
                            </p>
                          </div>
                        </div>

                        <p className="text-xs text-[#64748B] dark:text-slate-300 leading-relaxed">
                          {doc.summaryEn}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => navigateToPolicyUrl(doc.id)}
                        className={`w-full py-2.5 px-4 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
                          doc.isPublished
                            ? 'bg-[#0984E3] hover:bg-[#0770C2] text-white'
                            : 'bg-white dark:bg-slate-800 hover:border-[#0984E3] text-[#1E272E] dark:text-slate-200 border border-[#E2E8F0] dark:border-slate-700'
                        }`}
                      >
                        <span>
                          {doc.isPublished
                            ? 'Read Complete Terms & Conditions'
                            : 'Open Policy Status Page'}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : !currentDoc.isPublished ? (
            /* CASE B: DEDICATED UNPUBLISHED POLICY VIEW FOR POLICIES 02–11 */
            <UnpublishedPolicyView
              policy={currentDoc}
              legalIdentity={legalIdentity}
              activeTermsVersion={displayedVersionNumber}
              onNavigateToPolicy={(targetId) => navigateToPolicyUrl(targetId)}
            />
          ) : (
            /* CASE C: POLICY 01 – COMPLETE 24-SECTION TERMS & CONDITIONS PAGE */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* LEFT SIDEBAR: STICKY TABLE OF CONTENTS (DESKTOP) & MOBILE COLLAPSIBLE MENU */}
              <aside className="no-print lg:col-span-4 xl:col-span-3 lg:sticky lg:top-4 space-y-3">
                {/* Search in Terms Box */}
                <div className="bg-white dark:bg-[#182026] rounded-2xl border border-[#E2E8F0] dark:border-slate-800 p-4 shadow-xs space-y-2.5">
                  <label
                    htmlFor="search-in-terms-input"
                    className="block text-[11px] font-black uppercase tracking-wider text-[#64748B] dark:text-slate-400"
                  >
                    Search in Terms
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="search-in-terms-input"
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search keywords (e.g. GSTIN, refund, branch)..."
                      className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-900 text-[#1E272E] dark:text-white focus:outline-none focus:border-[#0984E3]"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        title="Clear search"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#1E272E] dark:hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {searchQuery.trim() !== '' && (
                    <div className="pt-1 space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-[#0984E3]">
                          {totalSearchMatchesCount} match{totalSearchMatchesCount === 1 ? '' : 'es'} in{' '}
                          {matchingSections.length} section{matchingSections.length === 1 ? '' : 's'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          className="font-bold text-[#64748B] hover:text-[#1E272E] underline cursor-pointer"
                        >
                          Reset
                        </button>
                      </div>
                      {matchingSections.length > 0 && (
                        <div className="flex flex-wrap gap-1 max-h-28 overflow-y-auto">
                          {matchingSections.map((sec) => (
                            <button
                              key={sec.id}
                              type="button"
                              onClick={() => handleJumpToSection(sec.id)}
                              className="px-2 py-1 rounded-lg bg-[#0984E3]/10 hover:bg-[#0984E3]/20 text-[#0984E3] text-[10px] font-bold transition cursor-pointer text-left truncate max-w-full"
                            >
                              §{sec.number} {sec.titleEn}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Mobile Collapsible "On This Page" Button */}
                <div className="lg:hidden bg-white dark:bg-[#182026] rounded-2xl border border-[#E2E8F0] dark:border-slate-800 p-3.5 shadow-xs">
                  <button
                    type="button"
                    onClick={() => setMobileTocOpen((prev) => !prev)}
                    className="w-full flex items-center justify-between text-xs font-black text-[#1E272E] dark:text-white cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <List className="w-4 h-4 text-[#0984E3]" />
                      <span>On This Page (24 Sections Table of Contents)</span>
                    </span>
                    {mobileTocOpen ? (
                      <ChevronUp className="w-4 h-4 text-[#0984E3]" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#64748B]" />
                    )}
                  </button>

                  {mobileTocOpen && (
                    <div className="mt-3 pt-3 border-t border-[#E2E8F0] dark:border-slate-800 space-y-1 max-h-72 overflow-y-auto">
                      {currentDoc.sections.map((sec) => {
                        const isActive = activeSectionId === sec.id;
                        return (
                          <button
                            key={sec.id}
                            type="button"
                            onClick={() => handleJumpToSection(sec.id)}
                            className={`w-full text-left px-2.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                              isActive
                                ? 'bg-[#0984E3] text-white'
                                : 'text-[#64748B] dark:text-slate-300 hover:bg-[#F5F6FA] dark:hover:bg-slate-800'
                            }`}
                          >
                            <span className="font-mono text-[10px] font-black shrink-0">
                              {sec.number}.
                            </span>
                            <span className="truncate">{sec.titleEn}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Desktop Sticky Table of Contents */}
                <nav
                  aria-label="Table of Contents"
                  className="hidden lg:block bg-white dark:bg-[#182026] rounded-2xl border border-[#E2E8F0] dark:border-slate-800 p-4 shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-slate-800 pb-2.5">
                    <span className="text-xs font-black uppercase tracking-wider text-[#1E272E] dark:text-white flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-[#0984E3]" />
                      <span>On This Page</span>
                    </span>
                    <span className="text-[11px] font-mono font-bold text-[#0984E3]">
                      24 Sections
                    </span>
                  </div>

                  <div className="space-y-1 max-h-[64vh] overflow-y-auto pr-1">
                    {currentDoc.sections.map((sec) => {
                      const isActive = activeSectionId === sec.id;
                      return (
                        <button
                          key={sec.id}
                          type="button"
                          onClick={() => handleJumpToSection(sec.id)}
                          className={`w-full text-left px-2.5 py-2 rounded-xl text-xs transition flex items-start gap-2 cursor-pointer ${
                            isActive
                              ? 'bg-[#0984E3] text-white font-black shadow-2xs'
                              : 'text-[#64748B] dark:text-slate-300 hover:bg-[#F5F6FA] dark:hover:bg-slate-800 font-semibold'
                          }`}
                        >
                          <span
                            className={`font-mono text-[10px] font-black px-1.5 py-0.5 rounded shrink-0 ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-[#F5F6FA] dark:bg-slate-800 text-[#0984E3]'
                            }`}
                          >
                            {sec.number}
                          </span>
                          <span className="leading-snug">{sec.titleEn}</span>
                        </button>
                      );
                    })}
                  </div>
                </nav>
              </aside>

              {/* RIGHT DOCUMENT COLUMN: COMPLETE 24-SECTION TERMS & CONDITIONS */}
              <main className="lg:col-span-8 xl:col-span-9 space-y-6">
                {/* Contracting Legal Entity Notice Card */}
                <div className="bg-white dark:bg-[#182026] rounded-2xl border border-[#E2E8F0] dark:border-slate-800 p-5 sm:p-6 shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E2E8F0] dark:border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <Building2 className="w-5 h-5 text-[#0984E3]" />
                      <h2 className="text-sm sm:text-base font-black text-[#1E272E] dark:text-white">
                        Contracting Legal Identity & Platform Notice
                      </h2>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-[#00CEC9]/15 text-[#0f766e] dark:text-[#00CEC9] text-xs font-mono font-black">
                      GSTIN: {legalIdentity.gstin}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 text-xs">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-[#64748B] block">
                        Contracting Business
                      </span>
                      <span className="font-black text-[#1E272E] dark:text-white">
                        {legalIdentity.businessName} ({legalIdentity.businessStructure})
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-[#64748B] block">
                        Platform Brand & Unit
                      </span>
                      <span className="font-black text-[#1E272E] dark:text-white">
                        {legalIdentity.businessUnitStatement}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-[#64748B] block">
                        Region, Currency & Timezone
                      </span>
                      <span className="font-black text-[#1E272E] dark:text-white">
                        {legalIdentity.country} • {legalIdentity.currency} • {legalIdentity.defaultTimezone}
                      </span>
                    </div>
                  </div>
                </div>

                {/* No Search Results State */}
                {searchQuery.trim() !== '' && matchingSections.length === 0 ? (
                  <div className="bg-white dark:bg-[#182026] rounded-2xl border border-[#E2E8F0] dark:border-slate-800 p-8 text-center space-y-3">
                    <AlertCircle className="w-8 h-8 text-[#F59E0B] mx-auto" />
                    <h3 className="text-base font-black text-[#1E272E] dark:text-white">
                      No Matching Clauses Found in Terms & Conditions
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-slate-400 max-w-md mx-auto">
                      No section or clause in Policy 01 matched &ldquo;{searchQuery}&rdquo;. Try searching for terms like &ldquo;GSTIN&rdquo;, &ldquo;Branch&rdquo;, &ldquo;Subscription&rdquo;, &ldquo;Cashfree&rdquo;, or &ldquo;Termination&rdquo;.
                    </p>
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="px-4 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-black cursor-pointer"
                    >
                      Reset Search Filter
                    </button>
                  </div>
                ) : (
                  /* 24 Legal Sections List */
                  <div className="bg-white dark:bg-[#182026] rounded-2xl border border-[#E2E8F0] dark:border-slate-800 p-5 sm:p-8 shadow-xs space-y-8">
                    {matchingSections.map((sec) => (
                      <section
                        key={sec.id}
                        id={sec.id}
                        className="scroll-mt-24 print-section-break border-b border-[#E2E8F0] dark:border-slate-800 last:border-b-0 pb-8 last:pb-0 space-y-4"
                      >
                        {/* Section Heading */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <span className="px-2.5 py-1 rounded-lg bg-[#0984E3] text-white text-xs font-mono font-black">
                              SECTION {sec.number}
                            </span>
                            <h2 className="text-lg sm:text-xl font-black text-[#1E272E] dark:text-white tracking-tight">
                              {highlightMatchText(sec.titleEn, searchQuery)}
                            </h2>
                          </div>
                          <a
                            href={`${currentDoc.urlPath}#${sec.id}`}
                            onClick={(e) => {
                              e.preventDefault();
                              handleJumpToSection(sec.id);
                            }}
                            className="no-print text-[11px] font-mono font-bold text-[#64748B] hover:text-[#0984E3] transition"
                            title={`Direct link to Section ${sec.number}`}
                          >
                            #{sec.id}
                          </a>
                        </div>

                        {/* Overview Paragraphs */}
                        <div className="space-y-3 text-sm text-[#1E272E]/90 dark:text-slate-200 leading-relaxed max-w-[75ch]">
                          {sec.contentEn.map((paragraph, pIdx) => (
                            <p key={pIdx}>{highlightMatchText(paragraph, searchQuery)}</p>
                          ))}
                        </div>

                        {/* Numbered Subsections (1.1, 1.2, etc.) */}
                        {sec.subsectionsEn && sec.subsectionsEn.length > 0 && (
                          <div className="space-y-4 pt-2">
                            {sec.subsectionsEn.map((sub) => (
                              <div
                                key={sub.code}
                                className="p-4 sm:p-5 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/50 border border-[#E2E8F0] dark:border-slate-700/80 space-y-2.5"
                              >
                                <div className="flex items-baseline gap-2">
                                  <span className="font-mono text-xs font-black text-[#0984E3]">
                                    {sub.code}
                                  </span>
                                  <h3 className="text-sm sm:text-base font-black text-[#1E272E] dark:text-white">
                                    {highlightMatchText(sub.heading, searchQuery)}
                                  </h3>
                                </div>

                                <div className="space-y-2 text-xs sm:text-sm text-[#1E272E]/90 dark:text-slate-300 leading-relaxed max-w-[75ch]">
                                  {sub.paragraphs.map((sp, spIdx) => (
                                    <p key={spIdx}>{highlightMatchText(sp, searchQuery)}</p>
                                  ))}
                                </div>

                                {sub.bullets && sub.bullets.length > 0 && (
                                  <ul className="space-y-1.5 pt-1 pl-4 list-disc text-xs sm:text-sm text-[#1E272E]/90 dark:text-slate-300">
                                    {sub.bullets.map((b, bIdx) => (
                                      <li key={bIdx} className="leading-relaxed">
                                        {highlightMatchText(b, searchQuery)}
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Section Bullets */}
                        {sec.bulletsEn && sec.bulletsEn.length > 0 && (
                          <ul className="space-y-2 pt-1">
                            {sec.bulletsEn.map((bullet, bIdx) => (
                              <li
                                key={bIdx}
                                className="p-3 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700/70 text-xs sm:text-sm font-medium text-[#1E272E] dark:text-slate-200 flex items-start gap-2.5"
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-[#0984E3] mt-2 shrink-0" />
                                <span>{highlightMatchText(bullet, searchQuery)}</span>
                              </li>
                            ))}
                          </ul>
                        )}

                        {/* Section 24 Dynamic Verified Contact Information Card (Hides Unconfigured Fields on Public View) */}
                        {sec.id === 'contact-information' && (
                          <div className="p-5 rounded-2xl bg-[#F5F6FA] dark:bg-slate-900 border border-[#0984E3]/40 space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-black uppercase tracking-wider text-[#0984E3]">
                                Official Published Legal Identity & Verified Contact Details
                              </span>
                              <span className="text-[11px] font-bold text-[#16A34A]">
                                Verified Platform Record
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                              <div className="p-3 rounded-xl bg-white dark:bg-[#182026] border border-[#E2E8F0] dark:border-slate-800">
                                <span className="text-[10px] font-bold uppercase text-[#64748B] block">
                                  Platform Brand
                                </span>
                                <span className="font-black text-[#1E272E] dark:text-white">
                                  {legalIdentity.platformBrand} ({legalIdentity.tagline})
                                </span>
                              </div>
                              <div className="p-3 rounded-xl bg-white dark:bg-[#182026] border border-[#E2E8F0] dark:border-slate-800">
                                <span className="text-[10px] font-bold uppercase text-[#64748B] block">
                                  Business / Proprietor Name
                                </span>
                                <span className="font-black text-[#1E272E] dark:text-white">
                                  {legalIdentity.businessName}
                                </span>
                              </div>
                              <div className="p-3 rounded-xl bg-white dark:bg-[#182026] border border-[#E2E8F0] dark:border-slate-800">
                                <span className="text-[10px] font-bold uppercase text-[#64748B] block">
                                  Business Structure & Unit
                                </span>
                                <span className="font-black text-[#1E272E] dark:text-white">
                                  {legalIdentity.businessStructure} • {legalIdentity.businessUnitStatement}
                                </span>
                              </div>
                              <div className="p-3 rounded-xl bg-white dark:bg-[#182026] border border-[#E2E8F0] dark:border-slate-800">
                                <span className="text-[10px] font-bold uppercase text-[#64748B] block">
                                  GSTIN & Country
                                </span>
                                <span className="font-mono font-black text-[#0984E3]">
                                  {legalIdentity.gstin} ({legalIdentity.country})
                                </span>
                              </div>

                              {/* Optional verified fields: only displayed on public page when configured by admin */}
                              {legalIdentity.proprietorLegalName && (
                                <div className="p-3 rounded-xl bg-white dark:bg-[#182026] border border-[#E2E8F0] dark:border-slate-800">
                                  <span className="text-[10px] font-bold uppercase text-[#64748B] block">
                                    Proprietor Legal Name
                                  </span>
                                  <span className="font-black text-[#1E272E] dark:text-white">
                                    {legalIdentity.proprietorLegalName}
                                  </span>
                                </div>
                              )}
                              {legalIdentity.registeredAddress && (
                                <div className="p-3 rounded-xl bg-white dark:bg-[#182026] border border-[#E2E8F0] dark:border-slate-800">
                                  <span className="text-[10px] font-bold uppercase text-[#64748B] block">
                                    Registered Address
                                  </span>
                                  <span className="font-black text-[#1E272E] dark:text-white">
                                    {legalIdentity.registeredAddress}
                                  </span>
                                </div>
                              )}
                              {legalIdentity.supportEmail && (
                                <div className="p-3 rounded-xl bg-white dark:bg-[#182026] border border-[#E2E8F0] dark:border-slate-800">
                                  <span className="text-[10px] font-bold uppercase text-[#64748B] block">
                                    Support / Legal Email
                                  </span>
                                  <span className="font-black text-[#0984E3]">
                                    {legalIdentity.supportEmail}
                                  </span>
                                </div>
                              )}
                              {legalIdentity.contactNumber && (
                                <div className="p-3 rounded-xl bg-white dark:bg-[#182026] border border-[#E2E8F0] dark:border-slate-800">
                                  <span className="text-[10px] font-bold uppercase text-[#64748B] block">
                                    Contact Number
                                  </span>
                                  <span className="font-black text-[#1E272E] dark:text-white">
                                    {legalIdentity.contactNumber}
                                  </span>
                                </div>
                              )}
                              {legalIdentity.grievanceContact && (
                                <div className="p-3 rounded-xl bg-white dark:bg-[#182026] border border-[#E2E8F0] dark:border-slate-800 sm:col-span-2">
                                  <span className="text-[10px] font-bold uppercase text-[#64748B] block">
                                    Grievance Officer / Redressal Contact
                                  </span>
                                  <span className="font-black text-[#1E272E] dark:text-white">
                                    {legalIdentity.grievanceContact}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Highlight Callout Box */}
                        {sec.highlightBoxEn && (
                          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                            <Info className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                            <span>{highlightMatchText(sec.highlightBoxEn, searchQuery)}</span>
                          </div>
                        )}

                        {/* Cross-References to Related Policies in the 11-Policy Framework */}
                        {sec.policyLinks && sec.policyLinks.length > 0 && (
                          <div className="no-print flex flex-wrap items-center gap-2 pt-1">
                            <span className="text-[11px] font-bold text-[#64748B]">
                              Related Policy Route:
                            </span>
                            {sec.policyLinks.map((lnk) => (
                              <button
                                key={lnk.policyId}
                                type="button"
                                onClick={() => navigateToPolicyUrl(lnk.policyId)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0984E3]/10 hover:bg-[#0984E3]/20 text-[#0984E3] text-xs font-black transition cursor-pointer"
                              >
                                <span>{lnk.label}</span>
                                <ExternalLink className="w-3 h-3" />
                              </button>
                            ))}
                          </div>
                        )}
                      </section>
                    ))}
                  </div>
                )}

                {/* =================================================================== */}
                {/* 4. DOCUMENT FOOTER (METADATA, PDF, PRINT, NAVIGATION & COPYRIGHT)   */}
                {/* =================================================================== */}
                <footer className="bg-white dark:bg-[#182026] rounded-2xl border border-[#E2E8F0] dark:border-slate-800 p-5 sm:p-7 shadow-xs space-y-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E2E8F0] dark:border-slate-800 pb-5">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-black text-[#1E272E] dark:text-white">
                          {legalIdentity.platformBrand}
                        </span>
                        <span className="text-xs font-bold text-[#0984E3]">
                          • Powered by {legalIdentity.poweredBy}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#F5F6FA] dark:bg-slate-800 text-[11px] font-mono font-bold text-[#1E272E] dark:text-slate-300">
                          Terms & Conditions – Policy 01
                        </span>
                      </div>
                      <p className="text-xs text-[#64748B] dark:text-slate-400">
                        Version: <strong>{displayedVersionNumber}</strong> • Effective Date:{' '}
                        <strong>{displayedEffectiveDate}</strong> • Last Updated:{' '}
                        <strong>{displayedLastUpdatedDate}</strong>
                      </p>
                    </div>

                    {/* Footer Action Buttons */}
                    <div className="no-print flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDownloadRealPdf}
                        className="px-4 py-2 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download PDF</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="px-3.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-[#1E272E] dark:text-slate-200 flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5 text-[#0984E3]" />
                        <span>Print</span>
                      </button>
                    </div>
                  </div>

                  {/* Footer Policy Navigation Links */}
                  <div className="no-print flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => navigateToPolicyUrl('directory')}
                      className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 hover:border-[#0984E3] text-xs font-bold text-[#1E272E] dark:text-slate-200 flex items-center gap-2 transition cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5 text-[#0984E3]" />
                      <span>Back to Legal Policies</span>
                    </button>

                    {nextPolicy && (
                      <button
                        type="button"
                        onClick={() => navigateToPolicyUrl(nextPolicy.id)}
                        className="px-4 py-2.5 rounded-xl bg-[#1E272E] dark:bg-slate-800 hover:bg-[#0984E3] text-white text-xs font-black flex items-center gap-2 transition cursor-pointer"
                      >
                        <span>
                          Next Policy: {nextPolicy.shortTitleEn} (Policy {nextPolicy.docNumber})
                        </span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Balanced Copyright Statement */}
                  <div className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800 text-[11px] text-[#64748B] dark:text-slate-400 leading-relaxed">
                    © {new Date().getFullYear()} {legalIdentity.businessName} ({legalIdentity.platformBrand} – {legalIdentity.tagline}). All rights in the VYAPARRISE platform, software design, documentation, and branding are reserved by {legalIdentity.businessName}. Customer business records and transaction data remain the property of the respective Customer as set out in Section 14 of these Terms & Conditions.
                  </div>
                </footer>
              </main>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
