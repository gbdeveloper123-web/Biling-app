import {
  CASHFREE_API_BASE,
  cashfreeHeaders,
  getCashfreeCredentials,
  notConfiguredResponse,
  readJson,
} from '../lib/cashfree.ts';

// Creates a real Cashfree Production order and returns its payment session id
export default async (req: Request) => {
  if (!getCashfreeCredentials().configured) return notConfiguredResponse();

  try {
    const body: any = (await req.json().catch(() => ({}))) || {};
    const {
      amount,
      orderId: customOrderId,
      customerId,
      customerName,
      customerPhone,
      customerEmail,
      orderNote,
    } = body;

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return Response.json(
        { success: false, error: 'Valid payment amount greater than 0 is required.' },
        { status: 400 }
      );
    }

    const orderId =
      String(customOrderId || '')
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 45) || `CF_VY_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;

    const sanitizedPhone = String(customerPhone || '').replace(/\D/g, '').slice(-10);
    const phone = sanitizedPhone.length === 10 ? sanitizedPhone : '9876543210';
    const sanitizedCustomerId =
      String(customerId || phone)
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 45) || 'cust_vyaparise';

    const rawEmail = String(customerEmail || '').trim();
    const validEmail = rawEmail && rawEmail.includes('@') ? rawEmail : 'billing@vyaparise.in';

    // Return URL: prefer APP_URL, otherwise the site URL Netlify provides at runtime
    const siteUrl = String(process.env.APP_URL || process.env.URL || '').trim();
    const returnUrl = siteUrl.startsWith('https://')
      ? `${siteUrl.replace(/\/$/, '')}/?cf_order_id={order_id}`
      : undefined;

    const payload: Record<string, any> = {
      order_id: orderId,
      order_amount: Number(numericAmount.toFixed(2)),
      order_currency: 'INR',
      customer_details: {
        customer_id: sanitizedCustomerId,
        customer_name: String(customerName || 'VYAPARRISE Customer').slice(0, 100),
        customer_email: validEmail,
        customer_phone: phone,
      },
      order_note: String(orderNote || `VYAPARRISE Order ${orderId}`).slice(0, 200),
    };
    if (returnUrl) payload.order_meta = { return_url: returnUrl };

    const cfResponse = await fetch(`${CASHFREE_API_BASE}/orders`, {
      method: 'POST',
      headers: cashfreeHeaders(),
      body: JSON.stringify(payload),
    });
    const cfData = await readJson(cfResponse);

    if (!cfResponse.ok || !cfData?.payment_session_id) {
      console.error('Cashfree order creation failed:', cfResponse.status, cfData?.message);
      return Response.json(
        {
          success: false,
          orderId,
          error:
            cfData?.message ||
            'Cashfree Payment Gateway rejected order creation. Please check details.',
        },
        { status: cfResponse.ok ? 502 : cfResponse.status }
      );
    }

    return Response.json({
      success: true,
      gateway: 'Cashfree Payments',
      environment: 'PRODUCTION',
      liveApiCreated: true,
      orderId,
      cfOrderId: String(cfData.cf_order_id || ''),
      paymentSessionId: String(cfData.payment_session_id),
      orderStatus: String(cfData.order_status || 'ACTIVE'),
      amount: payload.order_amount,
      currency: 'INR',
    });
  } catch (err: any) {
    console.error('Cashfree create order error:', err?.message);
    return Response.json(
      { success: false, error: 'Failed to initialize Cashfree payment order.' },
      { status: 500 }
    );
  }
};

export const config = {
  path: '/api/payment-gateway/cashfree/create-order',
  method: 'POST',
};
