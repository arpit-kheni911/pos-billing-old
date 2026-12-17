/**
 * Electron preload — expose native desktop print API to the React renderer.
 * IPC only (no HTTP localhost bridge).
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopPrint', {
  isDesktop: true,
  status: () => ipcRenderer.invoke('desktop-print:status'),
  discover: () => ipcRenderer.invoke('desktop-print:discover'),
  print: (payload) => ipcRenderer.invoke('desktop-print:print', payload),
  printHtml: (payload) => ipcRenderer.invoke('desktop-print:print-html', payload),
  queues: () => ipcRenderer.invoke('desktop-print:queues'),
  jobs: (limit) => ipcRenderer.invoke('desktop-print:jobs', limit),
  retryJob: (jobId) => ipcRenderer.invoke('desktop-print:retry', jobId),
  cancelJob: (jobId) => ipcRenderer.invoke('desktop-print:cancel', jobId),
  onJobUpdate: (listener) => {
    const handler = (_event, job) => listener(job);
    ipcRenderer.on('desktop-print:job-update', handler);
    return () => ipcRenderer.removeListener('desktop-print:job-update', handler);
  },
});

contextBridge.exposeInMainWorld('desktopUpdate', {
  getState: () => ipcRenderer.invoke('desktop-update:get-state'),
  check: () => ipcRenderer.invoke('desktop-update:check'),
  download: () => ipcRenderer.invoke('desktop-update:download'),
  install: () => ipcRenderer.invoke('desktop-update:install'),
  onState: (listener) => {
    const handler = (_event, state) => listener(state);
    ipcRenderer.on('desktop-update:state', handler);
    return () => ipcRenderer.removeListener('desktop-update:state', handler);
  },
});

contextBridge.exposeInMainWorld('desktopBranding', {
  readConfig: () => ipcRenderer.invoke('desktop-branding:read-config'),
});
