const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // Async calls for backup or heavy operations
  dbQuery: (query, params) => ipcRenderer.invoke('db:query', { query, params }),
  dbTransaction: (queries) => ipcRenderer.invoke('db:transaction', queries),
  createBackup: () => ipcRenderer.invoke('backup:create'),
  listBackups: () => ipcRenderer.invoke('backup:list'),

  // Sync calls for absolute drop-in compatibility with React store/page queries
  dbQuerySync: (query, params) => ipcRenderer.sendSync('db:query-sync', { query, params }),
  dbTransactionSync: (queries) => ipcRenderer.sendSync('db:transaction-sync', queries),
});
