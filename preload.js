const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('purrAPI', {
  isElectron: true,
  setMode: (mode) => ipcRenderer.invoke('set-mode', mode),
  setCompactCollapsed: (collapsed) => ipcRenderer.invoke('set-compact-collapsed', collapsed),
  snapToClock: () => ipcRenderer.invoke('snap-to-clock'),
  setAlwaysOnTop: (flag) => ipcRenderer.invoke('set-always-on-top', flag),
  getAlwaysOnTop: () => ipcRenderer.invoke('get-always-on-top'),
  loadState: () => ipcRenderer.invoke('load-state'),
  saveState: (state) => ipcRenderer.invoke('save-state', state),
  hideToTray: () => ipcRenderer.invoke('hide-to-tray'),
  quitApp: () => ipcRenderer.invoke('quit-app'),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  googleSignIn: () => ipcRenderer.invoke('purr:google-sign-in'),
  installUpdate: () => ipcRenderer.invoke('purr:install-update'),
  onUpdateStatus: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('update-status', listener);
    return () => ipcRenderer.removeListener('update-status', listener);
  },
  onTrayAction: (callback) => {
    const listener = (_event, action) => callback(action);
    ipcRenderer.on('tray-action', listener);
    return () => ipcRenderer.removeListener('tray-action', listener);
  },
  onModeChanged: (callback) => {
    const listener = (_event, mode) => callback(mode);
    ipcRenderer.on('mode-changed', listener);
    return () => ipcRenderer.removeListener('mode-changed', listener);
  },
});

