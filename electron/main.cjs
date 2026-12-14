const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;

const ALLOWED_COLLECTIONS = new Set([
  'invoices',
  'purchases',
  'products',
  'customers',
  'suppliers',
  'khata',
  'expenses',
  'stockMovements',
  'salesReturns',
  'purchaseReturns',
  'drafts',
  'syncQueue',
  'syncHistory',
  'conflicts',
  'pendingAttachments',
  'meta',
]);

function createEmptyDatabase() {
  return {
    schemaVersion: 2,
    invoices: [],
    purchases: [],
    products: [],
    customers: [],
    suppliers: [],
    khata: [],
    expenses: [],
    stockMovements: [],
    salesReturns: [],
    purchaseReturns: [],
    drafts: [],
    syncQueue: [],
    syncHistory: [],
    conflicts: [],
    pendingAttachments: [],
    meta: [],
    lastSyncedAt: null,
    updatedAt: new Date().toISOString(),
  };
}

function getDatabaseDir() {
  const userDataPath = app.getPath('userData');
  const dbDir = path.resolve(userDataPath, 'data');
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }
  return dbDir;
}

function getDatabasePaths() {
  const dbDir = getDatabaseDir();
  return {
    dbDir,
    primary: path.join(dbDir, 'vyaparrise_offline_v2.json'),
    legacy: path.join(dbDir, 'vyaprix_offline.json'),
    backup: path.join(dbDir, 'vyaparrise_offline_v2.bak.json'),
    temp: path.join(dbDir, 'vyaparrise_offline_v2.tmp.json'),
  };
}

let cachedDb = null;

function readLocalDatabase() {
  if (cachedDb) return cachedDb;
  const paths = getDatabasePaths();

  // Migrate safely from v1 file if v2 does not exist yet (preserving all existing records)
  const sourceFile = fs.existsSync(paths.primary)
    ? paths.primary
    : fs.existsSync(paths.legacy)
    ? paths.legacy
    : null;

  if (!sourceFile) {
    const initial = createEmptyDatabase();
    writeLocalDatabaseAtomic(initial);
    return initial;
  }

  try {
    const parsed = JSON.parse(fs.readFileSync(sourceFile, 'utf8'));
    cachedDb = { ...createEmptyDatabase(), ...parsed, schemaVersion: 2 };
    if (sourceFile === paths.legacy) {
      writeLocalDatabaseAtomic(cachedDb);
    }
    return cachedDb;
  } catch (err) {
    console.error('Primary offline store unreadable, attempting backup recovery:', err);
    if (fs.existsSync(paths.backup)) {
      try {
        const recovered = JSON.parse(fs.readFileSync(paths.backup, 'utf8'));
        cachedDb = { ...createEmptyDatabase(), ...recovered, schemaVersion: 2 };
        writeLocalDatabaseAtomic(cachedDb);
        return cachedDb;
      } catch (bakErr) {
        console.error('Backup recovery failed:', bakErr);
      }
    }
    cachedDb = createEmptyDatabase();
    return cachedDb;
  }
}

/**
 * Crash-safe atomic write: writes to temp file, preserves previous good copy as .bak,
 * then atomically renames temp into primary file so power loss / abrupt close never corrupts data.
 */
function writeLocalDatabaseAtomic(data) {
  const paths = getDatabasePaths();
  const payload = {
    ...data,
    schemaVersion: 2,
    updatedAt: new Date().toISOString(),
  };
  const serialized = JSON.stringify(payload);
  fs.writeFileSync(paths.temp, serialized, { encoding: 'utf8', flush: true });
  if (fs.existsSync(paths.primary)) {
    try {
      fs.copyFileSync(paths.primary, paths.backup);
    } catch {
      // Non-fatal backup copy error
    }
  }
  fs.renameSync(paths.temp, paths.primary);
  cachedDb = payload;
}

function upsertRecord(collection, record) {
  const keyField = record.id !== undefined ? 'id' : record.key !== undefined ? 'key' : null;
  if (!keyField) return [record, ...collection];
  return [record, ...collection.filter((item) => item[keyField] !== record[keyField])];
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 700,
    title: 'VYAPARRISE POS & Billing',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
  if (isDev && process.env.ELECTRON_START_URL) {
    mainWindow.loadURL(process.env.ELECTRON_START_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('close', () => {
    // Guarantee flush before window closes so zero pending records are lost
    if (cachedDb) {
      try {
        writeLocalDatabaseAtomic(cachedDb);
      } catch (err) {
        console.error('Flush on window close failed:', err);
      }
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// IPC Handlers
ipcMain.handle('get-hardware-id', async () => {
  return `WIN_${process.env.COMPUTERNAME || 'PC'}_${process.arch}`;
});

ipcMain.handle('get-storage-stats', async () => {
  try {
    const paths = getDatabasePaths();
    const stat = fs.existsSync(paths.primary) ? fs.statSync(paths.primary) : null;
    const usedBytes = stat ? stat.size : 0;
    // Check free disk space when Node fs.statfsSync is available (Node 18.15+)
    let quotaBytes = 500 * 1024 * 1024;
    if (typeof fs.statfsSync === 'function') {
      const sfs = fs.statfsSync(paths.dbDir);
      const freeBytes = Number(sfs.bavail) * Number(sfs.bsize);
      quotaBytes = usedBytes + freeBytes;
    }
    return {
      usedBytes,
      quotaBytes,
      persisted: true,
      storageEngine: 'windows_atomic_store',
    };
  } catch {
    return {
      usedBytes: 0,
      quotaBytes: 500 * 1024 * 1024,
      persisted: true,
      storageEngine: 'windows_atomic_store',
    };
  }
});

ipcMain.handle('sqlite-query', async (_event, collectionName) => {
  if (!ALLOWED_COLLECTIONS.has(String(collectionName))) {
    return [];
  }
  const db = readLocalDatabase();
  return Array.isArray(db[collectionName]) ? db[collectionName] : [];
});

ipcMain.handle('sqlite-execute', async (_event, action, payload) => {
  try {
    const db = readLocalDatabase();

    // Backward-compatible v1 actions
    if (action === 'save_invoice' && payload) {
      db.invoices = upsertRecord(db.invoices || [], payload);
      writeLocalDatabaseAtomic(db);
      return { success: true };
    }
    if (action === 'save_sync_queue' && Array.isArray(payload)) {
      db.syncQueue = payload;
      writeLocalDatabaseAtomic(db);
      return { success: true };
    }

    // Generic v2 collection actions (strict allowlist enforced)
    if (action === 'put_record' && payload && ALLOWED_COLLECTIONS.has(String(payload.collection))) {
      const col = String(payload.collection);
      db[col] = upsertRecord(db[col] || [], payload.record);
      writeLocalDatabaseAtomic(db);
      return { success: true };
    }

    if (action === 'replace_collection' && payload && ALLOWED_COLLECTIONS.has(String(payload.collection))) {
      const col = String(payload.collection);
      db[col] = Array.isArray(payload.records) ? payload.records : [];
      writeLocalDatabaseAtomic(db);
      return { success: true };
    }

    if (action === 'delete_record' && payload && ALLOWED_COLLECTIONS.has(String(payload.collection))) {
      const col = String(payload.collection);
      const idVal = payload.id;
      db[col] = (db[col] || []).filter((item) => item.id !== idVal && item.key !== idVal);
      writeLocalDatabaseAtomic(db);
      return { success: true };
    }

    if (action === 'flush') {
      writeLocalDatabaseAtomic(db);
      return { success: true };
    }

    return { success: false, error: 'Unsupported storage action' };
  } catch (err) {
    return { success: false, error: err && err.message ? err.message : 'Local disk write failed' };
  }
});

ipcMain.handle('print-receipt', async (_event, htmlContent) => {
  if (!mainWindow) return { success: false };
  let printWindow = new BrowserWindow({ show: false, width: 300, height: 600 });
  printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(htmlContent)}`);
  printWindow.webContents.on('did-finish-load', () => {
    printWindow.webContents.print({ silent: true, printBackground: true }, () => {
      if (printWindow) {
        printWindow.close();
        printWindow = null;
      }
    });
  });
  return { success: true };
});

app.whenReady().then(() => {
  readLocalDatabase();
  createWindow();
});

app.on('before-quit', () => {
  if (cachedDb) {
    try {
      writeLocalDatabaseAtomic(cachedDb);
    } catch (err) {
      console.error('Flush on before-quit failed:', err);
    }
  }
});

app.on('window-all-closed', () => {
  if (cachedDb) {
    try {
      writeLocalDatabaseAtomic(cachedDb);
    } catch {}
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
