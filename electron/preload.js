const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Securely resolve dropped File object to local path inside preload
  getPathForFile: (file) => {
    try {
      return webUtils.getPathForFile(file);
    } catch {
      return '';
    }
  },

  // File operations
  selectFiles: (options) => ipcRenderer.invoke('files:select', options),
  registerDroppedFiles: (payload) => ipcRenderer.invoke('files:registerDropped', payload),
  unregisterFile: (fileId) => ipcRenderer.invoke('files:unregister', fileId),
  selectFolder: (options) => ipcRenderer.invoke('files:selectFolder', options),
  selectSavePath: (options) => ipcRenderer.invoke('files:selectSavePath', options),
  readPdfBytes: (fileIdOrPath) => ipcRenderer.invoke('files:readPdfBytes', fileIdOrPath),
  readImagePreview: (fileIdOrPath) => ipcRenderer.invoke('files:readImagePreview', fileIdOrPath),
  openPath: (targetPath) => ipcRenderer.invoke('files:openPath', targetPath),
  showInFolder: (targetPath) => ipcRenderer.invoke('files:showInFolder', targetPath),
  clearTempFiles: () => ipcRenderer.invoke('files:clearTemp', undefined),

  // PDF & Conversion operations
  runPdfJob: (jobType, payload) => ipcRenderer.invoke('pdf:runJob', { jobType, payload }),
  cancelJob: (jobId) => ipcRenderer.invoke('pdf:cancelJob', jobId),
  checkCapabilities: () => ipcRenderer.invoke('pdf:capabilities'),
  saveRenderedImages: (payload) => ipcRenderer.invoke('pdf:saveRenderedImages', payload),

  // Job progress events (listener cleanup returned)
  onJobProgress: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('job:progress', handler);
    return () => ipcRenderer.removeListener('job:progress', handler);
  },

  // Settings & App Info
  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (partial) => ipcRenderer.invoke('settings:update', partial),
  getAppInfo: () => ipcRenderer.invoke('settings:appInfo'),

  // Conversion History
  getHistory: (filters) => ipcRenderer.invoke('history:list', filters),
  deleteHistoryItem: (id) => ipcRenderer.invoke('history:delete', id),
  clearHistory: () => ipcRenderer.invoke('history:clear'),

  // Device Authorization
  verifyDeviceAuth: () => ipcRenderer.invoke('auth:verify'),
  quitApp: () => ipcRenderer.invoke('auth:quit'),
});
