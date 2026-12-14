// Official Cashfree Payments V3 JS SDK Integration Service (Production Mode)

declare global {
  interface Window {
    Cashfree?: (config: { mode: 'production' | 'sandbox' }) => {
      checkout: (options: {
        paymentSessionId: string;
        redirectTarget?: '_modal' | '_self' | '_blank' | HTMLElement;
      }) => Promise<{
        error?: { message?: string; code?: string; type?: string };
        redirect?: boolean;
        paymentDetails?: { paymentMessage?: string };
      }>;
    };
  }
}

export interface CashfreePaymentRequest {
  amount: number;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  orderNote?: string;
  orderId?: string;
}

export interface CashfreePaymentResult {
  paid: boolean;
  orderId: string;
  cfOrderId: string;
  orderStatus: string;
  paymentMethod: string;
  transactionRef: string;
  error?: string;
}

async function ensureCashfreeSdkLoaded(): Promise<boolean> {
  if (typeof window !== 'undefined' && typeof window.Cashfree === 'function') {
    return true;
  }

  return new Promise((resolve) => {
    const existingScript = document.querySelector(
      'script[src="https://sdk.cashfree.com/js/v3/cashfree.js"]'
    ) as HTMLScriptElement | null;

    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(typeof window.Cashfree === 'function'));
      existingScript.addEventListener('error', () => resolve(false));
      setTimeout(() => resolve(typeof window.Cashfree === 'function'), 1500);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.async = true;
    script.onload = () => resolve(typeof window.Cashfree === 'function');
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

/**
 * Creates a real Cashfree Production Order on the backend, opens the official
 * Cashfree V3 Checkout Modal, and verifies the payment status with Cashfree PG API.
 */
export async function launchCashfreePayment(
  req: CashfreePaymentRequest
): Promise<CashfreePaymentResult> {
  const sdkLoaded = await ensureCashfreeSdkLoaded();
  if (!sdkLoaded || typeof window.Cashfree !== 'function') {
    return {
      paid: false,
      orderId: '',
      cfOrderId: '',
      orderStatus: 'SDK_ERROR',
      paymentMethod: 'CASHFREE',
      transactionRef: '',
      error: 'Unable to load Cashfree V3 Payment Gateway SDK. Please check your internet connection.',
    };
  }

  const token =
    localStorage.getItem('vyaprix_auth_token') ||
    sessionStorage.getItem('vyaprix_auth_token');

  // 1. Create Real Cashfree Production Order via Server Proxy
  const createRes = await fetch('/api/payment-gateway/cashfree/create-order', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(req),
  });

  const createData = await createRes.json();
  if (!createRes.ok || !createData.success || !createData.paymentSessionId) {
    return {
      paid: false,
      orderId: createData.orderId || '',
      cfOrderId: createData.cfOrderId || '',
      orderStatus: 'CREATE_FAILED',
      paymentMethod: 'CASHFREE',
      transactionRef: '',
      error:
        createData.error ||
        'Failed to initialize order on Cashfree Payment Gateway. Please try again.',
    };
  }

  const { orderId, cfOrderId, paymentSessionId } = createData;

  // 2. Open Official Cashfree V3 Production Checkout Popup Modal
  const cashfree = window.Cashfree({ mode: 'production' });
  const checkoutResult = await cashfree.checkout({
    paymentSessionId,
    redirectTarget: '_modal',
  });

  if (checkoutResult?.error) {
    return {
      paid: false,
      orderId,
      cfOrderId,
      orderStatus: 'USER_DROPPED',
      paymentMethod: 'CASHFREE',
      transactionRef: '',
      error:
        checkoutResult.error.message ||
        'Payment was cancelled or could not be completed in Cashfree Checkout.',
    };
  }

  // 3. Verify Real Payment Status from Cashfree Production API
  const verifyRes = await fetch(
    `/api/payment-gateway/cashfree/verify-order/${encodeURIComponent(orderId)}`,
    {
      method: 'GET',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    }
  );
  const verifyData = await verifyRes.json();

  if (verifyRes.ok && verifyData.paid && verifyData.orderStatus === 'PAID') {
    return {
      paid: true,
      orderId,
      cfOrderId: verifyData.cfOrderId || cfOrderId,
      orderStatus: 'PAID',
      paymentMethod: verifyData.paymentMethod || 'CASHFREE',
      transactionRef: verifyData.transactionRef || `${orderId} (${cfOrderId})`,
    };
  }

  return {
    paid: false,
    orderId,
    cfOrderId: verifyData.cfOrderId || cfOrderId,
    orderStatus: verifyData.orderStatus || 'ACTIVE',
    paymentMethod: verifyData.paymentMethod || 'CASHFREE',
    transactionRef: '',
    error: `Payment not completed yet (Cashfree Order Status: ${
      verifyData.orderStatus || 'PENDING'
    }). Please complete the payment to activate your order.`,
  };
}
