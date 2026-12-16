const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopApp', {
  platform: 'desktop-app',
  version: '1.0.0',
  openInBrowser: (url) => {
    if (typeof url === 'string' && (url.startsWith('http://') || url.startsWith('https://'))) {
      ipcRenderer.send('open-external-url', url);
    }
  },
});
