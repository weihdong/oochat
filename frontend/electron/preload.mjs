const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  platform: process.platform,
  sendControlCommand: (action) => ipcRenderer.send('remote-control-action', action),
  openSystemPreferences: (type) => ipcRenderer.send('open-system-preferences', type),
  checkPermissions: () => ipcRenderer.invoke('check-permissions'),
  onRemoteControlError: (callback) => ipcRenderer.on('remote-control-error', (event, msg) => callback(msg))
});

window.addEventListener('DOMContentLoaded', () => {
  document.documentElement.classList.add('is-electron');
  if (process.platform === 'darwin') {
    document.documentElement.classList.add('is-mac');
  }
});
