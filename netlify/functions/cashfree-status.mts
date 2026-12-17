import { CASHFREE_API_VERSION, getCashfreeCredentials } from '../lib/cashfree.ts';

// Cashfree Payment Gateway status (never exposes the secret key)
export default async () => {
  const { appId, configured } = getCashfreeCredentials();
  return Response.json({
    success: true,
    gateway: 'Cashfree Payments',
    environment: 'PRODUCTION',
    active: configured,
    appIdPrefix: appId ? `${appId.slice(0, 8)}...${appId.slice(-4)}` : '',
    apiVersion: CASHFREE_API_VERSION,
  });
};

export const config = {
  path: '/api/payment-gateway/status',
  method: 'GET',
};
