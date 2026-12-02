const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bix', {
  version: () => ipcRenderer.invoke('bix:version'),
  updateState: () => ipcRenderer.invoke('bix:update-state'),
  onUpdate: (fn) => ipcRenderer.on('bix:update', (_e, s) => fn(s)),
  installUpdate: () => ipcRenderer.send('bix:install-update')
});
