const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('overlay', { toggle: () => ipcRenderer.send('overlay'),
  version: () => ipcRenderer.invoke('version'),
  update: () => ipcRenderer.invoke('update'),
  notify: (kind, text) => ipcRenderer.send('notify', kind, text),
  keys: map => ipcRenderer.invoke('keys', map),
  point: (x, y) => ipcRenderer.send('point', x, y),
  shake: () => ipcRenderer.send('shake'),
  transfer: data => ipcRenderer.send('transfer', data),
  talkers: names => ipcRenderer.send('talkers', names),
  processes: () => ipcRenderer.invoke('processes'),
  windows: () => ipcRenderer.invoke('windows'),
  lang: l => ipcRenderer.send('lang', l),
  sources: () => ipcRenderer.invoke('sources'),
  pickSource: id => ipcRenderer.invoke('pick-source', id)
});
