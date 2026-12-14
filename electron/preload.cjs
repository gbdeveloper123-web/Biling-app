const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  platform: process.platform,
  printReceipt: (htmlContent) => ipcRenderer.invoke('print-receipt', htmlContent),
  sqliteQuery: (collectionName) => ipcRenderer.invoke('sqlite-query', collectionName),
  sqliteExecute: (action, payload) => ipcRenderer.invoke('sqlite-execute', action, payload),
  getStorageStats: () => ipcRenderer.invoke('get-storage-stats'),
  getDeviceHardwareId: () => ipcRenderer.invoke('get-hardware-id'),
  onNetworkChange: (callback) => {
    ipcRenderer.on('network-status-changed', (_event, isOnline) => callback(isOnline));
  },
});
