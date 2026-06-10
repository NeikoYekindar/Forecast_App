const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  setUnityVisible: (visible) => ipcRenderer.send('unity-visibility', visible),
})
