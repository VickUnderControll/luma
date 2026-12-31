const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('aljarafe', { desktop: true, load: () => ipcRenderer.sendSync('load'), save: s => ipcRenderer.send('save', s), achieve: id => ipcRenderer.send('achieve', id), fullscreen: () => ipcRenderer.send('fullscreen'), quit: () => ipcRenderer.send('quit'), raton: () => ipcRenderer.send('raton') });
