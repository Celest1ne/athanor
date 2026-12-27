const fs = require('node:fs');
const path = require('node:path');

const { app, BrowserWindow } = require('electron');

app.on('ready', () => {
  import('./server.mjs').then(() => {
    setTimeout(() => {
      const iconPath = app.isPackaged
        ? path.join(process.resourcesPath, 'app', 'ui', 'icon.png')
        : path.join(app.getAppPath(), 'ui', 'icon.png');
      const w = new BrowserWindow({
        width: 1320,
        height: 860,
        show: true,
        icon: fs.existsSync(iconPath) ? iconPath : undefined,
      });
      try { w.setMenu(null); } catch {}
      w.loadURL('http://127.0.0.1:1733');
    }, 500);
  });
});
