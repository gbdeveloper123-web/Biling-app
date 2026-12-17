// Shared Cashfree Payment Gateway (Production) helpers for Netlify Functions.
// Credentials are read only from environment variables — never hardcode them.

export const CASHFREE_API_BASE = 'https://api.cashfree.com/pg';
export const CASHFREE_API_VERSION = '2023-08-01';

export function getCashfreeCredentials() {
  const appId = (process.env.CASHFREE_APP_ID || '').trim();
  const secretKey = (process.env.CASHFREE_SECRET_KEY || '').trim();
  return { appId, secretKey, configured: Boolean(appId && secretKey) };
}

export function cashfreeHeaders(): Record<string, string> {
  const { appId, secretKey } = getCashfreeCredentials();
  return {
    'Content-Type': 'application/json',
    'x-api-version': CASHFREE_API_VERSION,
    'x-client-id': appId,
    'x-client-secret': secretKey,
  };
}

export function notConfiguredResponse() {
  return Response.json(
    {
      success: false,
      error:
        'Cashfree Payment Gateway is not configured on the server. Please contact support.',
    },
    { status: 503 }
  );
}

export async function readJson(res: globalThis.Response): Promise<any> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}
