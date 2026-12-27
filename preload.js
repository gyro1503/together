const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('overlay', { toggle: () => ipcRenderer.send('overlay'),
  version: () => ipcRenderer.invoke('version'),
  update: () => ipcRenderer.invoke('update'),
  notify: (kind, text) => ipcRenderer.send('notify', kind, text)
});
