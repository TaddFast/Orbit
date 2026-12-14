const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('orbitDesktop', {
  version: (process.argv.find((a) => a.startsWith('--orbit-version=')) || '').split('=')[1],
  onUpdateReady: (cb) => ipcRenderer.on('update-ready', (_e, version) => cb(version)),
  installUpdate: () => ipcRenderer.send('install-update'),
  focus: () => ipcRenderer.send('focus-window'),
  flash: () => ipcRenderer.send('flash'),
  setBadge: (dataUrl, count) => ipcRenderer.send('set-badge', dataUrl, count),
});
