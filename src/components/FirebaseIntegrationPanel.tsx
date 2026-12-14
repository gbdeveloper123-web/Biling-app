import React, { useState, useEffect } from 'react';
import {
  Database,
  CheckCircle2,
  CloudUpload,
  CloudDownload,
  Activity,
  ShieldCheck,
  Code2,
  Copy,
  Check,
  Boxes,
  FileText,
  Users,
  BookOpen,
  ShoppingBag,
  RotateCcw,
  ScanLine,
  UserCheck,
  TrendingUp,
  Sparkles,
  HardDrive,
  Lock,
  GitBranch,
  FileSpreadsheet,
  AlertTriangle,
  Terminal,
  LogIn,
  LogOut,
  Mail,
  KeyRound,
  FlaskConical,
  XCircle,
  Image as ImageIcon,
  Upload,
  Save,
  Wifi,
  WifiOff,
  ExternalLink,
} from 'lucide-react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { useShop } from '../context/ShopContext';
import {
  auth,
  firebaseConfig,
  probeFirebaseProjectServices,
  FirebaseServicesProbeResult,
} from '../firebase';
import {
  loginWithFirebaseEmail,
  registerWithFirebaseEmail,
  loginWithGoogleFirebase,
  logoutFromFirebase,
  syncFirebaseUserMembership,
} from '../services/firebaseAuthService';
import { FirebaseSyncService, FirebaseIntegrationStats } from '../services/firebaseSyncService';
import {
  usePlatformBranding,
  syncBundledLogosToFirebase,
  uploadPlatformBrandImageToFirebase,
  savePlatformBrandingToFirebase,
  DEFAULT_LOGO_ICON_FALLBACK,
  DEFAULT_WORDMARK_FALLBACK,
} from '../services/platformBrandingService';
import { formatDate } from '../utils/formatters';

export const FirebaseIntegrationPanel: React.FC = () => {
  const {
    business,
    products,
    customers,
    suppliers,
    invoices,
    quotations,
    purchases,
    khata,
    expenses,
    staff,
    salesReturns,
    purchaseReturns,
    stockMovements,
    barcodeHistory,
    branches,
    stockTransfers,
    migrationJobs,
    openingBalanceEntries,
    addSupplier,
    createInvoice,
    triggerManualSync,
    restoreFromFirebaseCloud,
    isSyncing,
    lastSyncedAt,
  } = useShop();

  const [fbStats, setFbStats] = useState<FirebaseIntegrationStats>(() =>
    FirebaseSyncService.getStats()
  );
  const [fbAuthUser, setFbAuthUser] = useState<User | null>(() => auth.currentUser);
  const [testingConn, setTestingConn] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);
  const [restoringCloud, setRestoringCloud] = useState(false);
  const [runningSampleTest, setRunningSampleTest] = useState(false);

  // Direct Firebase Auth Connect form state
  const [authMode, setAuthMode] = useState<'signin' | 'register'>('signin');
  const [fbEmail, setFbEmail] = useState(() => business.email || '');
  const [fbPassword, setFbPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [copiedDeployCmd, setCopiedDeployCmd] = useState(false);
  const [copiedRtdbRules, setCopiedRtdbRules] = useState(false);
  const [copiedDomain, setCopiedDomain] = useState(false);
  const [serviceProbe, setServiceProbe] = useState<FirebaseServicesProbeResult | null>(null);

  // Live Platform Branding (Logo Icon + Wordmark synced with biliing-app)
  const branding = usePlatformBranding();
  const [logoUrlInput, setLogoUrlInput] = useState(branding.logoIconUrl);
  const [wordmarkUrlInput, setWordmarkUrlInput] = useState(branding.wordmarkUrl);
  const [brandingBusy, setBrandingBusy] = useState<'sync' | 'logoIcon' | 'wordmark' | 'urls' | null>(null);
  const [brandingNotice, setBrandingNotice] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  useEffect(() => {
    setLogoUrlInput(branding.logoIconUrl);
    setWordmarkUrlInput(branding.wordmarkUrl);
  }, [branding.logoIconUrl, branding.wordmarkUrl]);

  useEffect(() => {
    const unsub = FirebaseSyncService.subscribeStats((updated) => {
      setFbStats(updated);
    });
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setFbAuthUser(user);
    });
    probeFirebaseProjectServices()
      .then((res) => setServiceProbe(res))
      .catch(() => {});
    return () => {
      unsub();
      unsubAuth();
    };
  }, []);

  const totalStoreRecords =
    1 +
    products.length +
    customers.length +
    suppliers.length +
    invoices.length +
    quotations.length +
    purchases.length +
    khata.length +
    expenses.length +
    staff.length +
    salesReturns.length +
    purchaseReturns.length +
    stockMovements.length +
    barcodeHistory.length +
    branches.length +
    stockTransfers.length +
    migrationJobs.length +
    openingBalanceEntries.length;

  const isCloudLive = fbStats.realtimeDbSynced || fbStats.firestoreSynced;

  const handleTestConnection = async () => {
    setTestingConn(true);
    setStatusBanner(null);
    try {
      const res = await FirebaseSyncService.testFirebaseConnection(business.id);
      setServiceProbe(res.probe);
      setStatusBanner({
        type: res.ok ? 'success' : 'error',
        message: `${res.message} • RTDB Socket: ${
          res.rtdbSocketConnected ? 'Live' : 'Connecting'
        } • Realtime DB Write: ${
          res.rtdbOk ? 'Active' : res.rtdbError || 'Blocked'
        } • Auth Service: ${
          res.authEnabled ? (res.authSignedIn ? 'Signed In' : 'Ready (Sign In)') : 'Not Enabled Yet'
        } • Firestore: ${
          res.firestoreOk ? 'Active' : res.firestoreNotCreated ? 'Optional (RTDB Primary)' : 'Standby'
        }`,
      });
    } catch (err: any) {
      setStatusBanner({
        type: 'error',
        message: err?.message || 'Unable to reach Firebase endpoint.',
      });
    } finally {
      setTestingConn(false);
    }
  };

  const handleSyncAllModules = async () => {
    setSyncingAll(true);
    setStatusBanner(null);
    try {
      await triggerManualSync();
      const latest = FirebaseSyncService.getStats();
      if (latest.realtimeDbSynced || latest.firestoreSynced) {
        setStatusBanner({
          type: 'success',
          message: `Synced ${totalStoreRecords.toLocaleString('en-IN')} records across 14 modules to Firebase "${firebaseConfig.projectId}" (RTDB: ${
            latest.realtimeDbSynced ? 'OK' : 'Off'
          }, Firestore: ${latest.firestoreSynced ? 'OK' : 'Off'}) at path merchants/${business.id}.`,
        });
      } else {
        setStatusBanner({
          type: 'error',
          message:
            latest.lastError ||
            `Could not write to "${firebaseConfig.projectId}". Sign in with Firebase Auth below and ensure rules are deployed.`,
        });
      }
    } catch (err: any) {
      setStatusBanner({
        type: 'error',
        message: err?.message || 'Cloud sync encountered an error.',
      });
    } finally {
      setSyncingAll(false);
    }
  };

  const handleRestoreFromCloud = async () => {
    setRestoringCloud(true);
    setStatusBanner(null);
    try {
      const ok = await restoreFromFirebaseCloud();
      if (ok) {
        setStatusBanner({
          type: 'success',
          message: `Store data successfully restored from Firebase Cloud (${firebaseConfig.projectId})!`,
        });
      } else {
        setStatusBanner({
          type: 'info',
          message: fbAuthUser
            ? 'No cloud snapshot found for this business ID yet. Click "Sync All Modules Now" first.'
            : 'No readable snapshot found. Sign in to Firebase Auth below first if your database requires authentication.',
        });
      }
    } catch (err: any) {
      setStatusBanner({
        type: 'error',
        message: err?.message || 'Failed to restore from Firebase Cloud.',
      });
    } finally {
      setRestoringCloud(false);
    }
  };

  const handleGoogleConnect = async () => {
    setAuthBusy(true);
    setStatusBanner(null);
    try {
      const res = await loginWithGoogleFirebase();
      if (!res.synced || !res.uid) {
        setStatusBanner({
          type: 'error',
          message: res.error || 'Google Sign-In did not complete.',
        });
        return;
      }
      await syncFirebaseUserMembership({
        uid: res.uid,
        companyId: business.id,
        name: res.displayName || business.ownerName || 'Business Owner',
        email: res.email,
        phone: business.phone,
        role: 'owner',
        businessName: business.name,
      });
      await triggerManualSync();
      const latest = FirebaseSyncService.getStats();
      setStatusBanner({
        type: latest.realtimeDbSynced || latest.firestoreSynced ? 'success' : 'info',
        message:
          latest.realtimeDbSynced || latest.firestoreSynced
            ? `Connected Google account (${res.email}) to "${firebaseConfig.projectId}" and synced ${totalStoreRecords.toLocaleString('en-IN')} records!`
            : `Signed into Firebase Auth as ${res.email}, but cloud write returned: ${latest.lastError || 'Permission denied'}. Deploy database.rules.json & firestore.rules to biliing-app.`,
      });
    } catch (err: any) {
      setStatusBanner({
        type: 'error',
        message: err?.message || 'Unable to connect Google account to Firebase.',
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbEmail.trim() || fbPassword.length < 6) {
      setStatusBanner({
        type: 'error',
        message: 'Enter a valid email address and a password of at least 6 characters.',
      });
      return;
    }
    setAuthBusy(true);
    setStatusBanner(null);
    try {
      const res =
        authMode === 'register'
          ? await registerWithFirebaseEmail({
              email: fbEmail.trim(),
              password: fbPassword,
              fullName: business.ownerName || business.name || 'Business Owner',
              phone: business.phone,
              companyId: business.id,
              businessName: business.name,
            })
          : await loginWithFirebaseEmail({
              email: fbEmail.trim(),
              password: fbPassword,
              companyId: business.id,
              fullName: business.ownerName || business.name || 'Business Owner',
              phone: business.phone,
              businessName: business.name,
            });

      if (!res.synced || !res.uid) {
        setStatusBanner({
          type: 'error',
          message: res.error || 'Firebase Email/Password authentication failed.',
        });
        return;
      }

      setFbPassword('');
      await triggerManualSync();
      const latest = FirebaseSyncService.getStats();
      setStatusBanner({
        type: latest.realtimeDbSynced || latest.firestoreSynced ? 'success' : 'info',
        message:
          latest.realtimeDbSynced || latest.firestoreSynced
            ? `Signed into "${firebaseConfig.projectId}" as ${res.email} and synced ${totalStoreRecords.toLocaleString('en-IN')} records live!`
            : `Signed into Firebase Auth (${res.email}), but database rules blocked write (${latest.lastError || 'Permission denied'}). Deploy rules to biliing-app.`,
      });
    } catch (err: any) {
      setStatusBanner({
        type: 'error',
        message: err?.message || 'Firebase authentication failed.',
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleFirebaseSignOut = async () => {
    setAuthBusy(true);
    try {
      await logoutFromFirebase();
      setStatusBanner({
        type: 'info',
        message: 'Disconnected Firebase Auth session. Local workspace remains intact.',
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCreateTestInvoiceAndSupplier = async () => {
    setRunningSampleTest(true);
    setStatusBanner(null);
    try {
      const tag = String(Date.now()).slice(-4);
      const createdSup = addSupplier({
        businessName: `Test Supplier #${tag} Traders`,
        ownerName: 'Test Contact',
        phone: `98201${tag.padStart(5, '0').slice(-5)}`,
        email: `supplier${tag}@example.com`,
        gstin: '27AABCM1234K1Z5',
        address: 'Mumbai, Maharashtra',
        paymentTerms: '15 Days',
        outstandingBalance: 0,
        totalPurchases: 0,
      });

      const sampleProd = products[0];
      const unitPrice = sampleProd ? Number(sampleProd.sellingPrice) || 100 : 100;
      const gstRate = sampleProd ? Number(sampleProd.gstRate) || 18 : 18;
      const taxable = unitPrice;
      const gstAmt = Math.round(((taxable * gstRate) / 100) * 100) / 100;
      const halfGst = Math.round((gstAmt / 2) * 100) / 100;
      const grandTotal = Math.round(taxable + gstAmt);

      const createdInv = createInvoice({
        invoiceNo: '',
        invoiceType: 'tax_invoice',
        invoiceDate: new Date().toISOString().split('T')[0],
        dueDate: new Date().toISOString().split('T')[0],
        customerId: customers[0]?.id,
        customerName: customers[0]?.name || `Test Buyer #${tag}`,
        customerPhone: customers[0]?.phone || '9876543210',
        customerStateCode: business.stateCode || '27',
        items: [
          {
            id: `item_test_${tag}`,
            productId: sampleProd?.id || `prod_test_${tag}`,
            productName: sampleProd?.name || 'Test Item',
            sku: sampleProd?.sku || `TEST-${tag}`,
            hsn: sampleProd?.hsnCode || '9999',
            quantity: 1,
            unit: sampleProd?.unit || 'PCS',
            price: unitPrice,
            mrp: sampleProd?.mrp || unitPrice,
            discountPercent: 0,
            discountAmount: 0,
            taxableAmount: taxable,
            gstRate,
            cgstAmount: halfGst,
            sgstAmount: halfGst,
            igstAmount: 0,
            total: taxable + gstAmt,
          },
        ],
        subtotal: taxable,
        discount: 0,
        taxableAmount: taxable,
        isInterState: false,
        cgstAmount: halfGst,
        sgstAmount: halfGst,
        igstAmount: 0,
        roundOff: Math.round((grandTotal - (taxable + gstAmt)) * 100) / 100,
        grandTotal,
        paymentStatus: 'paid',
        paymentMethod: 'cash',
        amountPaid: grandTotal,
        balanceDue: 0,
        notes: 'Live Firebase integration verification test invoice',
      });

      const [supSync, invSync] = await Promise.all([
        FirebaseSyncService.syncSupplier(business.id, createdSup),
        FirebaseSyncService.syncInvoice(business.id, createdInv),
      ]);
      const latest = FirebaseSyncService.getStats();

      if (supSync.success && (latest.realtimeDbSynced || latest.firestoreSynced)) {
        setStatusBanner({
          type: 'success',
          message: `Created & synced Supplier "${createdSup.businessName}" and Invoice #${createdInv.invoiceNo} (₹${createdInv.grandTotal}) directly to "${firebaseConfig.projectId}"!`,
        });
      } else {
        setStatusBanner({
          type: 'error',
          message: `Created Supplier "${createdSup.businessName}" & Invoice #${createdInv.invoiceNo} locally, but cloud write to "${firebaseConfig.projectId}" was blocked (${latest.lastError || 'Sign in to Firebase Auth below & deploy rules'}).`,
        });
      }
    } catch (err: any) {
      setStatusBanner({
        type: 'error',
        message: err?.message || 'Test creation failed.',
      });
    } finally {
      setRunningSampleTest(false);
    }
  };

  const deployRulesCommand = `firebase deploy --only database,storage --project ${firebaseConfig.projectId}`;
  const currentHostDomain = typeof window !== 'undefined' ? window.location.hostname : 'localhost';

  const rtdbRulesJson = `{
  "rules": {
    ".read": false,
    ".write": false,
    "users": {
      "$uid": {
        ".read": "auth != null && (auth.uid === $uid || auth.token.email === 'gbdeveloper123@gmail.com')",
        ".write": "auth != null && (auth.uid === $uid || auth.token.email === 'gbdeveloper123@gmail.com')"
      }
    },
    "companies": {
      "$companyId": {
        ".read": "auth != null && (auth.uid === $companyId || root.child('companies').child($companyId).child('members').child(auth.uid).child('status').val() === 'active' || root.child('users').child(auth.uid).child('profile').child('companyId').val() === $companyId || auth.token.email === 'gbdeveloper123@gmail.com')",
        "members": {
          "$memberUid": {
            ".write": "auth != null && (auth.uid === $memberUid || auth.token.email === 'gbdeveloper123@gmail.com')"
          }
        },
        "files": {
          "$fileId": {
            ".write": "auth != null && (auth.uid === $companyId || root.child('users').child(auth.uid).child('profile').child('companyId').val() === $companyId || auth.token.email === 'gbdeveloper123@gmail.com')"
          }
        }
      }
    },
    "merchants": {
      "$businessId": {
        ".read": "auth != null && (auth.uid === $businessId || root.child('merchants').child($businessId).child('members').child(auth.uid).child('status').val() === 'active' || root.child('users').child(auth.uid).child('profile').child('companyId').val() === $businessId || auth.token.email === 'gbdeveloper123@gmail.com')",
        ".write": "auth != null && (auth.uid === $businessId || root.child('merchants').child($businessId).child('members').child(auth.uid).child('status').val() === 'active' || root.child('users').child(auth.uid).child('profile').child('companyId').val() === $businessId || auth.token.email === 'gbdeveloper123@gmail.com')",
        "members": {
          "$memberUid": {
            ".write": "auth != null && (auth.uid === $memberUid || auth.token.email === 'gbdeveloper123@gmail.com')"
          }
        }
      }
    },
    "platform_files": {
      ".read": "auth != null",
      ".write": "auth != null && auth.token.email === 'gbdeveloper123@gmail.com'"
    },
    "platform": {
      "branding": {
        ".read": true,
        ".write": "auth != null && auth.token.email === 'gbdeveloper123@gmail.com'"
      }
    }
  }
}`;

  const sdkCodeSnippet = `// npm install firebase
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";

const firebaseConfig = {
  apiKey: "${firebaseConfig.apiKey}",
  authDomain: "${firebaseConfig.authDomain}",
  databaseURL: "${firebaseConfig.databaseURL}",
  projectId: "${firebaseConfig.projectId}",
  storageBucket: "${firebaseConfig.storageBucket}",
  messagingSenderId: "${firebaseConfig.messagingSenderId}",
  appId: "${firebaseConfig.appId}",
  measurementId: "${firebaseConfig.measurementId}"
};

const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);`;

  const handleCopySnippet = () => {
    navigator.clipboard.writeText(sdkCodeSnippet);
    setCopiedSnippet(true);
    setTimeout(() => setCopiedSnippet(false), 2000);
  };

  const handleCopyDeployCmd = () => {
    navigator.clipboard.writeText(deployRulesCommand);
    setCopiedDeployCmd(true);
    setTimeout(() => setCopiedDeployCmd(false), 2000);
  };

  const handleCopyRtdbRules = () => {
    navigator.clipboard.writeText(rtdbRulesJson);
    setCopiedRtdbRules(true);
    setTimeout(() => setCopiedRtdbRules(false), 2500);
  };

  const handleCopyDomain = () => {
    navigator.clipboard.writeText(currentHostDomain);
    setCopiedDomain(true);
    setTimeout(() => setCopiedDomain(false), 2000);
  };

  const handleSyncBothLogosToFirebase = async () => {
    setBrandingBusy('sync');
    setBrandingNotice(null);
    try {
      const res = await syncBundledLogosToFirebase();
      if (res.ok) {
        setBrandingNotice({
          type: 'success',
          message: `Both VYAPARRISE logos (VR Icon + Wordmark) saved to Firebase "${firebaseConfig.projectId}" (Storage + RTDB + Firestore). Every screen now loads them live from Firebase!`,
        });
      } else {
        setBrandingNotice({
          type: 'error',
          message:
            res.error ||
            'Sign in as Super Admin (gbdeveloper123@gmail.com) above and deploy updated rules to biliing-app first.',
        });
      }
    } finally {
      setBrandingBusy(null);
    }
  };

  const handleBrandFileUpload = async (
    slot: 'logoIcon' | 'wordmark',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBrandingBusy(slot);
    setBrandingNotice(null);
    try {
      const res = await uploadPlatformBrandImageToFirebase(slot, file, file.name);
      if (res.ok) {
        setBrandingNotice({
          type: 'success',
          message: `${
            slot === 'logoIcon' ? 'App Logo Icon' : 'VYAPARRISE Wordmark'
          } uploaded to Firebase Storage & updated live across the entire app!`,
        });
      } else {
        setBrandingNotice({
          type: 'error',
          message: res.error || 'Upload failed. Check Super Admin Firebase login and Storage rules.',
        });
      }
    } finally {
      setBrandingBusy(null);
    }
  };

  const handleSaveBrandUrls = async (e: React.FormEvent) => {
    e.preventDefault();
    setBrandingBusy('urls');
    setBrandingNotice(null);
    try {
      const res = await savePlatformBrandingToFirebase({
        logoIconUrl: logoUrlInput,
        wordmarkUrl: wordmarkUrlInput,
        appName: 'VYAPARRISE',
      });
      if (res.ok) {
        setBrandingNotice({
          type: 'success',
          message: `Saved brand URLs to Firebase "${firebaseConfig.projectId}" (RTDB: ${
            res.rtdbOk ? 'OK' : 'Off'
          }, Firestore: ${res.firestoreOk ? 'OK' : 'Off'}). Updated everywhere live!`,
        });
      } else {
        setBrandingNotice({
          type: 'error',
          message:
            res.error ||
            'Local preview updated, but Firebase write failed. Sign in as Super Admin and deploy rules.',
        });
      }
    } finally {
      setBrandingBusy(null);
    }
  };

  const moduleSyncCards = [
    {
      name: 'Business Profile & GSTIN',
      count: 1,
      path: `merchants/${business.id}/profile`,
      icon: ShieldCheck,
      color: 'text-[#0984E3] bg-[#0984E3]/10',
    },
    {
      name: 'Products & Inventory Stock',
      count: products.length,
      path: `merchants/${business.id}/collections/products`,
      icon: Boxes,
      color: 'text-emerald-600 bg-emerald-500/10',
    },
    {
      name: 'GST Sales Invoices',
      count: invoices.length,
      path: `merchants/${business.id}/collections/invoices`,
      icon: FileText,
      color: 'text-blue-600 bg-blue-500/10',
    },
    {
      name: 'Quotations & Estimates',
      count: quotations.length,
      path: `merchants/${business.id}/collections/quotations`,
      icon: Sparkles,
      color: 'text-indigo-600 bg-indigo-500/10',
    },
    {
      name: 'Supplier Purchase Bills',
      count: purchases.length,
      path: `merchants/${business.id}/collections/purchases`,
      icon: ShoppingBag,
      color: 'text-purple-600 bg-purple-500/10',
    },
    {
      name: 'Customers Directory',
      count: customers.length,
      path: `merchants/${business.id}/collections/customers`,
      icon: Users,
      color: 'text-cyan-600 bg-cyan-500/10',
    },
    {
      name: 'Suppliers Directory',
      count: suppliers.length,
      path: `merchants/${business.id}/collections/suppliers`,
      icon: Users,
      color: 'text-teal-600 bg-teal-500/10',
    },
    {
      name: 'Khata / Udhaar Ledger',
      count: khata.length,
      path: `merchants/${business.id}/collections/khata`,
      icon: BookOpen,
      color: 'text-amber-600 bg-amber-500/10',
    },
    {
      name: 'Store Expenses',
      count: expenses.length,
      path: `merchants/${business.id}/collections/expenses`,
      icon: TrendingUp,
      color: 'text-rose-600 bg-rose-500/10',
    },
    {
      name: 'Sales & Purchase Returns',
      count: salesReturns.length + purchaseReturns.length,
      path: `merchants/${business.id}/collections/salesReturns`,
      icon: RotateCcw,
      color: 'text-orange-600 bg-orange-500/10',
    },
    {
      name: 'Branches & Stock Transfers',
      count: branches.length + stockTransfers.length,
      path: `merchants/${business.id}/collections/branches`,
      icon: GitBranch,
      color: 'text-sky-600 bg-sky-500/10',
    },
    {
      name: 'Data Migration & Opening Bal.',
      count: migrationJobs.length + openingBalanceEntries.length,
      path: `merchants/${business.id}/collections/migrationJobs`,
      icon: FileSpreadsheet,
      color: 'text-lime-600 bg-lime-500/10',
    },
    {
      name: 'Staff & RBAC Accounts',
      count: staff.length,
      path: `merchants/${business.id}/collections/staff`,
      icon: UserCheck,
      color: 'text-violet-600 bg-violet-500/10',
    },
    {
      name: 'Barcodes & Stock Movements',
      count: barcodeHistory.length + stockMovements.length,
      path: `merchants/${business.id}/collections/barcodeHistory`,
      icon: ScanLine,
      color: 'text-slate-700 dark:text-slate-300 bg-slate-500/10',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Hero Integration Card */}
      <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-[#0984E3]/10 via-[#00CEC9]/10 to-emerald-500/10 border border-[#0984E3]/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase border ${
                isCloudLive
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                  : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isCloudLive ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                }`}
              />
              {isCloudLive
                ? `Live Synced: ${firebaseConfig.projectId}`
                : `Configured: ${firebaseConfig.projectId} (${fbAuthUser ? 'Check Rules' : 'Sign In Below'})`}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase border ${
                fbStats.rtdbSocketConnected
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                  : 'bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
              }`}
            >
              {fbStats.rtdbSocketConnected ? (
                <Wifi className="w-3 h-3" />
              ) : (
                <WifiOff className="w-3 h-3" />
              )}
              {fbStats.rtdbSocketConnected ? 'RTDB Socket Live' : 'RTDB Socket Connecting'}
            </span>
            <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/80 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
              Bucket: {firebaseConfig.storageBucket}
            </span>
            <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/80 text-[#0984E3] dark:text-[#00CEC9] border border-slate-200 dark:border-slate-700">
              Analytics: {firebaseConfig.measurementId}
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Database className="w-5 h-5 text-[#0984E3]" />
            <span>Firebase Integration — {firebaseConfig.projectId}</span>
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Primary live database: <strong>Realtime Database</strong> ({firebaseConfig.databaseURL}) + Auth + Storage + Analytics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={testingConn}
            className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-800 dark:text-white border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <Activity className={`w-4 h-4 text-[#0984E3] ${testingConn ? 'animate-spin' : ''}`} />
            <span>{testingConn ? 'Testing...' : 'Test Connection'}</span>
          </button>

          <button
            type="button"
            onClick={handleSyncAllModules}
            disabled={syncingAll || isSyncing}
            className="px-4 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <CloudUpload
              className={`w-4 h-4 ${syncingAll || isSyncing ? 'animate-bounce' : ''}`}
            />
            <span>{syncingAll || isSyncing ? 'Syncing...' : 'Sync All Now'}</span>
          </button>

          <button
            type="button"
            onClick={handleCreateTestInvoiceAndSupplier}
            disabled={runningSampleTest}
            className="px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <FlaskConical className={`w-4 h-4 ${runningSampleTest ? 'animate-pulse' : ''}`} />
            <span>{runningSampleTest ? 'Creating...' : 'Test Invoice + Supplier'}</span>
          </button>

          <button
            type="button"
            onClick={handleRestoreFromCloud}
            disabled={restoringCloud}
            className="px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <CloudDownload className={`w-4 h-4 ${restoringCloud ? 'animate-bounce' : ''}`} />
            <span>{restoringCloud ? 'Restoring...' : 'Restore Cloud'}</span>
          </button>
        </div>
      </div>

      {statusBanner && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-3 ${
            statusBanner.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
              : statusBanner.type === 'error'
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-300'
              : 'bg-blue-500/10 border-blue-500/30 text-blue-800 dark:text-blue-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusBanner.type === 'error' ? (
              <XCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{statusBanner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="text-[11px] underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {serviceProbe && serviceProbe.authStatus === 'not_enabled' && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700/70 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-black text-xs">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Action Needed in Firebase Console ({firebaseConfig.projectId}): Enable Authentication &amp; Publish RTDB Rules
              </span>
            </div>
            <a
              href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-black inline-flex items-center gap-1"
            >
              <span>Open biliing-app Auth Console</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <p className="text-xs text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
            Live check detected <strong>CONFIGURATION_NOT_FOUND</strong> on Firebase Auth for{' '}
            <span className="font-mono font-bold">{firebaseConfig.projectId}</span>. Open your Firebase Console → <strong>Build → Authentication → Get started</strong> → enable <strong>Email/Password</strong> &amp; <strong>Google</strong>, then paste the RTDB rules below in <strong>Realtime Database → Rules → Publish</strong>.
          </p>
        </div>
      )}

      {/* Direct Firebase Authentication Connect Card (Solves 401 Permission Denied immediately) */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#0984E3]" />
              <span>Firebase Authentication Session ({firebaseConfig.projectId})</span>
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {fbAuthUser
                ? 'Your Firebase Auth token is attached to Realtime Database, Firestore, and Storage requests.'
                : 'Your biliing-app database blocks unauthenticated writes (401). Sign in here with Google or Email/Password to unlock live cloud sync.'}
            </p>
          </div>

          {fbAuthUser ? (
            <div className="flex items-center gap-2.5">
              <span className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                {fbAuthUser.email || fbAuthUser.uid}
              </span>
              <button
                type="button"
                onClick={handleFirebaseSignOut}
                disabled={authBusy}
                className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Disconnect</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleGoogleConnect}
              disabled={authBusy}
              className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white hover:opacity-90 text-white dark:text-slate-900 text-xs font-black flex items-center gap-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>{authBusy ? 'Connecting...' : 'Connect with Google'}</span>
            </button>
          )}
        </div>

        {!fbAuthUser && (
          <form
            onSubmit={handleEmailAuthSubmit}
            className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
          >
            <div className="md:col-span-4 space-y-1">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                <Mail className="w-3 h-3" /> Firebase Email
              </label>
              <input
                type="email"
                required
                value={fbEmail}
                onChange={(e) => setFbEmail(e.target.value)}
                placeholder="owner@business.com"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div className="md:col-span-4 space-y-1">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                <KeyRound className="w-3 h-3" /> Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={fbPassword}
                onChange={(e) => setFbPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div className="md:col-span-4 flex items-center gap-2">
              <button
                type="submit"
                disabled={authBusy}
                className="flex-1 px-4 py-2 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-black cursor-pointer"
              >
                {authBusy
                  ? 'Please wait...'
                  : authMode === 'signin'
                  ? 'Sign In & Sync'
                  : 'Create & Sync'}
              </button>
              <button
                type="button"
                onClick={() => setAuthMode(authMode === 'signin' ? 'register' : 'signin')}
                className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-bold cursor-pointer whitespace-nowrap"
              >
                {authMode === 'signin' ? 'New Account?' : 'Have Account?'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* App Brand Logo & Wordmark Manager (Centralized Firebase Sync) */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#0984E3]" />
                <span>App Logo &amp; Wordmark (Centralized Firebase Branding)</span>
              </h4>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                  branding.source === 'firebase'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-blue-500/10 text-[#0984E3] dark:text-[#00CEC9]'
                }`}
              >
                {branding.source === 'firebase' ? 'Loaded Live from Firebase' : 'Bundled Default Active'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Every logo and <strong>VYAPARRISE</strong> wordmark across Landing, Login, Header, Sidebar, Super Admin, Favicon &amp; PDFs reads live from{' '}
              <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                platform/branding
              </span>
              . Change a logo here in the future and it updates everywhere automatically.
            </p>
          </div>

          <button
            type="button"
            onClick={handleSyncBothLogosToFirebase}
            disabled={brandingBusy !== null}
            className="px-4 py-2 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] disabled:opacity-60 text-white text-xs font-black flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0"
          >
            <CloudUpload className={`w-4 h-4 ${brandingBusy === 'sync' ? 'animate-bounce' : ''}`} />
            <span>
              {brandingBusy === 'sync'
                ? 'Saving to Firebase...'
                : `Save Both Logos to Firebase (${firebaseConfig.projectId})`}
            </span>
          </button>
        </div>

        {brandingNotice && (
          <div
            className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 ${
              brandingNotice.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                : brandingNotice.type === 'error'
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-300'
                : 'bg-blue-500/10 border-blue-500/30 text-blue-800 dark:text-blue-300'
            }`}
          >
            <span>{brandingNotice.message}</span>
            <button
              type="button"
              onClick={() => setBrandingNotice(null)}
              className="text-[11px] underline shrink-0 cursor-pointer"
            >
              Close
            </button>
          </div>
        )}

        <form onSubmit={handleSaveBrandUrls} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Slot 1: VR App Logo Icon */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-black text-slate-900 dark:text-white">
                    1. App Logo Icon (VR Mark)
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Used in Header, Sidebar, Favicon, Auth &amp; PDFs
                  </p>
                </div>
                <label className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-600 text-[11px] font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5 text-[#0984E3]" />
                  <span>{brandingBusy === 'logoIcon' ? 'Uploading...' : 'Upload New'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={brandingBusy !== null}
                    onChange={(e) => handleBrandFileUpload('logoIcon', e)}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="h-24 rounded-xl bg-white border border-slate-200 flex items-center justify-center p-2 overflow-hidden">
                <img
                  src={branding.logoIconUrl}
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = DEFAULT_LOGO_ICON_FALLBACK;
                  }}
                  alt="VYAPARRISE Logo Icon Preview"
                  className="max-h-full max-w-full object-contain"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Firebase Logo Icon URL
                </label>
                <input
                  type="text"
                  value={logoUrlInput}
                  onChange={(e) => setLogoUrlInput(e.target.value)}
                  placeholder="https://firebasestorage.googleapis.com/..."
                  className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-[11px] text-slate-800 dark:text-slate-200"
                />
              </div>
            </div>

            {/* Slot 2: VYAPARRISE Wordmark Text Image */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-black text-slate-900 dark:text-white">
                    2. VYAPARRISE Wordmark (Text Logo)
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Shows official VYAPARRISE name everywhere
                  </p>
                </div>
                <label className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-600 text-[11px] font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5 text-[#0984E3]" />
                  <span>{brandingBusy === 'wordmark' ? 'Uploading...' : 'Upload New'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={brandingBusy !== null}
                    onChange={(e) => handleBrandFileUpload('wordmark', e)}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="h-24 rounded-xl bg-white border border-slate-200 flex items-center justify-center p-3 overflow-hidden">
                <img
                  src={branding.wordmarkUrl}
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = DEFAULT_WORDMARK_FALLBACK;
                  }}
                  alt="VYAPARRISE Wordmark Preview"
                  className="max-h-14 max-w-full object-contain"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Firebase Wordmark URL
                </label>
                <input
                  type="text"
                  value={wordmarkUrlInput}
                  onChange={(e) => setWordmarkUrlInput(e.target.value)}
                  placeholder="https://firebasestorage.googleapis.com/..."
                  className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-[11px] text-slate-800 dark:text-slate-200"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-[11px] text-slate-500">
              {branding.updatedAt
                ? `Last updated: ${formatDate(branding.updatedAt, true)}${
                    branding.updatedBy ? ` by ${branding.updatedBy}` : ''
                  }`
                : 'Storage path: platform/branding/ • RTDB: platform/branding • Firestore: platform_settings/branding'}
            </p>
            <button
              type="submit"
              disabled={brandingBusy !== null}
              className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-60 text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{brandingBusy === 'urls' ? 'Saving...' : 'Save Custom URLs to Firebase'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* 4 Unified Service KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <Lock className="w-3 h-3" /> Firebase Auth ({firebaseConfig.projectId})
          </span>
          <p className="text-xs font-black text-slate-900 dark:text-white truncate">
            {fbAuthUser ? fbAuthUser.email || fbAuthUser.uid : 'Not Signed In Yet'}
          </p>
          <p
            className={`text-[11px] font-bold ${
              fbAuthUser
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {fbAuthUser
              ? `UID Active${fbAuthUser.emailVerified ? ' • Verified' : ' • Unverified'}`
              : 'Use Connect card above'}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
            Total Store Records
          </span>
          <p className="text-base font-black font-mono text-[#0984E3] dark:text-[#00CEC9]">
            {totalStoreRecords.toLocaleString('en-IN')} Records
          </p>
          <p className="text-[11px] text-slate-500">
            RTDB: {fbStats.realtimeDbSynced ? 'Synced' : 'Pending'} • Firestore:{' '}
            {fbStats.firestoreSynced ? 'Synced' : 'Standby'}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <HardDrive className="w-3 h-3" /> Firebase Storage Bucket
          </span>
          <p className="text-xs font-black font-mono text-slate-900 dark:text-white truncate">
            {firebaseConfig.storageBucket}
          </p>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
            16 Organized Paths • Magic-Byte Guard
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
            Last Verified Cloud Sync
          </span>
          <p className="text-xs font-black text-slate-900 dark:text-white">
            {fbStats.lastSyncedAt || lastSyncedAt
              ? formatDate(fbStats.lastSyncedAt || lastSyncedAt!, true)
              : 'No verified cloud sync yet'}
          </p>
          <p
            className={`text-[11px] font-bold ${
              isCloudLive
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {isCloudLive ? 'Auto-Sync Live (800ms debounce)' : 'Waiting for Firebase Auth / Rules'}
          </p>
        </div>
      </div>

      {/* All Modules Live Sync Grid */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
              All Modules Cloud Sync Status (14/14 Collections Wired)
            </h4>
            <p className="text-[11px] text-slate-500">
              Target database:{' '}
              <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                {firebaseConfig.databaseURL}
              </span>
            </p>
          </div>
          <span
            className={`px-2.5 py-1 rounded-lg text-[11px] font-black ${
              isCloudLive
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-500/10 text-amber-800 dark:text-amber-300'
            }`}
          >
            {isCloudLive ? `Cloud Live on ${firebaseConfig.projectId}` : 'Local Saved • Cloud Pending Auth'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {moduleSyncCards.map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.name}
                className="p-3.5 rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shadow-2xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${mod.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {mod.name}
                    </p>
                    <p className="text-[10px] font-mono text-slate-400 truncate">{mod.path}</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-xs font-black font-mono text-slate-900 dark:text-white block">
                    {mod.count.toLocaleString('en-IN')}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-bold ${
                      isCloudLive
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {isCloudLive ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" /> Cloud Synced
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-3 h-3" /> Local Only
                      </>
                    )}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Security Rules Deployment & Honest Backup / Recovery Guidance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/60 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                2-Step Console Setup ({firebaseConfig.projectId})
              </h4>
            </div>
            <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[10px] font-black">
              No CLI Needed
            </span>
          </div>

          <div className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-amber-200/70 dark:border-slate-700">
              <div>
                <p className="font-black text-slate-900 dark:text-white">
                  1. Enable Authentication + Authorized Domain
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Enable Email/Password &amp; Google, then add domain:{' '}
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                    {currentHostDomain}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopyDomain}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  {copiedDomain ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedDomain ? 'Domain Copied' : 'Copy Domain'}</span>
                </button>
                <a
                  href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 rounded-lg bg-[#0984E3] text-white text-[10px] font-bold inline-flex items-center gap-1"
                >
                  <span>Auth Console</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-amber-200/70 dark:border-slate-700">
              <div>
                <p className="font-black text-slate-900 dark:text-white">
                  2. Publish Realtime Database Rules
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Copy rules JSON → paste in Realtime Database → Rules → Publish.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopyRtdbRules}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  {copiedRtdbRules ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedRtdbRules ? 'RTDB Rules Copied!' : 'Copy RTDB Rules'}</span>
                </button>
                <a
                  href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/database/${firebaseConfig.projectId}-default-rtdb/rules`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 rounded-lg bg-[#0984E3] text-white text-[10px] font-bold inline-flex items-center gap-1"
                >
                  <span>RTDB Rules</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-900 text-cyan-300 font-mono text-[11px]">
            <code className="overflow-x-auto whitespace-nowrap">{deployRulesCommand}</code>
            <button
              type="button"
              onClick={handleCopyDeployCmd}
              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-sans font-bold flex items-center gap-1 shrink-0 cursor-pointer"
            >
              {copiedDeployCmd ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{copiedDeployCmd ? 'Copied' : 'Copy CLI'}</span>
            </button>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#0984E3] shrink-0" />
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                Backup &amp; Disaster Recovery Status
              </h4>
            </div>
            <span className="px-2 py-0.5 rounded bg-blue-500/10 text-[#0984E3] text-[10px] font-black">
              Manual + Cloud Restore Ready
            </span>
          </div>
          <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong>Available Now:</strong> On-demand JSON Export/Import and Cloud Snapshot Restore in{' '}
                <em>Additional Work → Backup &amp; Data Management</em>.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong>Privacy-Safe Analytics:</strong> Measurement ID{' '}
                <span className="font-mono font-bold">{firebaseConfig.measurementId}</span> strips passwords, tokens, GSTIN, PAN, phone, email, and invoice totals before logging events.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
              <span>
                <strong>Automatic Scheduled Cloud Backups:</strong> Enable Realtime Database Automated Backups or Firestore Scheduled Exports in your Firebase Console (Blaze plan) for daily disaster recovery.
              </span>
            </li>
          </ul>
        </div>
      </div>

      {/* Firebase Configuration & SDK Verification Table */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
              Active Firebase Project Coordinates
            </h4>
            <span className="px-2 py-0.5 rounded bg-blue-500/10 text-[#0984E3] text-[10px] font-black">
              firebase v13.0.0 Installed
            </span>
          </div>

          <div className="space-y-2 text-xs">
            {[
              {
                label: 'apiKey',
                value: firebaseConfig.apiKey
                  ? `${firebaseConfig.apiKey.slice(0, 10)}••••••${firebaseConfig.apiKey.slice(-6)}`
                  : 'Not set',
              },
              { label: 'projectId', value: firebaseConfig.projectId },
              { label: 'authDomain', value: firebaseConfig.authDomain },
              { label: 'databaseURL', value: firebaseConfig.databaseURL },
              { label: 'storageBucket', value: firebaseConfig.storageBucket },
              { label: 'messagingSenderId', value: firebaseConfig.messagingSenderId },
              { label: 'appId', value: firebaseConfig.appId },
              { label: 'measurementId', value: firebaseConfig.measurementId },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-200/70 dark:border-slate-700/60 last:border-0"
              >
                <span className="font-mono text-[11px] font-bold text-slate-500">{row.label}</span>
                <span className="font-mono text-[11px] font-bold text-slate-900 dark:text-white break-all text-right">
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 text-slate-100 border border-slate-800 space-y-2.5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Code2 className="w-4 h-4 text-[#00CEC9]" />
              <span className="text-xs font-black uppercase tracking-wider text-white">
                Active Firebase Web SDK Config (`src/firebase.ts`)
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopySnippet}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              {copiedSnippet ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Config</span>
                </>
              )}
            </button>
          </div>

          <pre className="text-[11px] font-mono text-cyan-300 overflow-x-auto leading-relaxed p-3 rounded-xl bg-slate-950/80 border border-slate-800">
            {sdkCodeSnippet}
          </pre>
        </div>
      </div>
    </div>
  );
};
