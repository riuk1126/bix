const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bix', {
  version: () => ipcRenderer.invoke('bix:version'),
  updateState: () => ipcRenderer.invoke('bix:update-state'),
  onUpdate: (fn) => ipcRenderer.on('bix:update', (_e, s) => fn(s)),
  checkUpdate: () => ipcRenderer.invoke('bix:check-update'),
  installUpdate: () => ipcRenderer.send('bix:install-update')
});
