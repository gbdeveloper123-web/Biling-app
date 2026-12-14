/**
 * Platform Detection & Device Services
 * Identifies whether VYAPARRISE is executing on Web, Windows Desktop (Electron), or Android (Capacitor).
 */

export type PlatformType = 'web' | 'windows' | 'android' | 'ios';

declare global {
  interface Window {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      getPlatform?: () => string;
      Plugins?: {
        CapacitorSQLite?: {
          createConnection?: (opts: any) => Promise<any>;
          open?: (opts: any) => Promise<any>;
          execute?: (opts: any) => Promise<any>;
          query?: (opts: any) => Promise<{ values?: any[] }>;
          run?: (opts: any) => Promise<any>;
        };
        Preferences?: {
          get?: (opts: { key: string }) => Promise<{ value: string | null }>;
          set?: (opts: { key: string; value: string }) => Promise<void>;
          remove?: (opts: { key: string }) => Promise<void>;
        };
      };
    };
    electronAPI?: {
      isElectron: boolean;
      platform: string;
      printReceipt: (htmlContent: string) => Promise<{ success: boolean }>;
      sqliteQuery: (collectionName: string) => Promise<any[]>;
      sqliteExecute: (action: string, payload: any) => Promise<{ success: boolean; error?: string }>;
      getStorageStats?: () => Promise<{
        usedBytes: number;
        quotaBytes: number;
        persisted: boolean;
        storageEngine: string;
      }>;
      getDeviceHardwareId: () => Promise<string>;
      onNetworkChange: (callback: (isOnline: boolean) => void) => void;
    };
  }
}

export function detectPlatform(): PlatformType {
  if (typeof window !== 'undefined' && window.electronAPI?.isElectron) {
    return 'windows';
  }
  if (typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.()) {
    const platform = window.Capacitor.getPlatform?.();
    if (platform === 'android') return 'android';
    if (platform === 'ios') return 'ios';
  }
  return 'web';
}

export function getDeviceIdentifier(): string {
  const platform = detectPlatform();
  if (typeof localStorage === 'undefined') {
    return `${platform.toUpperCase()}_DEV_SERVER`;
  }
  const storedId = localStorage.getItem('vyaprix_device_id');
  if (storedId) return storedId;

  const generated = `${platform.toUpperCase()}_DEV_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .substring(2, 7)}`.toUpperCase();
  try {
    localStorage.setItem('vyaprix_device_id', generated);
  } catch {
    // Non-fatal if storage is temporarily unavailable
  }
  return generated;
}

/**
 * Compact 4-character alphanumeric device code used inside offline invoice numbers
 * (e.g., VY-2026-D7K2-0001) to eliminate multi-device invoice number collisions.
 */
export function getDeviceShortCode(): string {
  const id = getDeviceIdentifier().replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  const tail = id.slice(-4);
  return tail.length === 4 ? tail : tail.padStart(4, 'D');
}

export const currentPlatform = detectPlatform();
