import {
  CASHFREE_API_BASE,
  cashfreeHeaders,
  getCashfreeCredentials,
  notConfiguredResponse,
  readJson,
} from '../lib/cashfree.ts';

// Verifies an order's payment status directly with the Cashfree Production API
export default async (_req: Request, context: any) => {
  if (!getCashfreeCredentials().configured) return notConfiguredResponse();

  const orderId = String(context?.params?.orderId || '');
  if (!orderId) {
    return Response.json({ success: false, error: 'Order id is required.' }, { status: 400 });
  }

  try {
    const orderUrl = `${CASHFREE_API_BASE}/orders/${encodeURIComponent(orderId)}`;
    const cfResponse = await fetch(orderUrl, { headers: cashfreeHeaders() });
    const cfData = await readJson(cfResponse);

    if (!cfResponse.ok || !cfData) {
      return Response.json(
        {
          success: false,
          error: cfData?.message || 'Unable to verify order status from Cashfree.',
        },
        { status: cfResponse.ok ? 502 : cfResponse.status }
      );
    }

    const orderStatus = String(cfData.order_status || 'ACTIVE');
    const cfOrderId = String(cfData.cf_order_id || '');
    let paymentMethod = 'CASHFREE';
    let bankReference = cfOrderId || orderId;

    // Enrich with payment method / bank reference details
    try {
      const payRes = await fetch(`${orderUrl}/payments`, { headers: cashfreeHeaders() });
      const payments = payRes.ok ? await readJson(payRes) : null;
      if (Array.isArray(payments) && payments.length > 0) {
        const pay = payments.find((p: any) => p.payment_status === 'SUCCESS') || payments[0];
        if (pay?.payment_group) {
          paymentMethod = `CASHFREE_${String(pay.payment_group).toUpperCase()}`;
        }
        if (pay?.bank_reference || pay?.cf_payment_id) {
          bankReference = String(pay.bank_reference || pay.cf_payment_id);
        }
      }
    } catch {
      // Optional enrichment
    }

    return Response.json({
      success: true,
      paid: orderStatus === 'PAID',
      gateway: 'Cashfree Payments',
      orderId,
      cfOrderId,
      orderStatus,
      paymentMethod,
      transactionRef: bankReference ? `${orderId} (Ref: ${bankReference})` : orderId,
      amount: cfData.order_amount,
    });
  } catch (err: any) {
    console.error('Cashfree verify error:', err?.message);
    return Response.json(
      { success: false, error: 'Cashfree verification failed' },
      { status: 500 }
    );
  }
};

export const config = {
  path: '/api/payment-gateway/cashfree/verify-order/:orderId',
  method: 'GET',
};
