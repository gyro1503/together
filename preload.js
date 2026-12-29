const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('overlay', { toggle: () => ipcRenderer.send('overlay'),
  version: () => ipcRenderer.invoke('version'),
  update: () => ipcRenderer.invoke('update'),
  notify: (kind, text) => ipcRenderer.send('notify', kind, text),
  keys: map => ipcRenderer.invoke('keys', map),
  lang: l => ipcRenderer.send('lang', l),
  sources: () => ipcRenderer.invoke('sources'),
  pickSource: id => ipcRenderer.invoke('pick-source', id)
});
