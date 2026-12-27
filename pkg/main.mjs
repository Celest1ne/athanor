import { app, BrowserWindow } from 'electron';
import './server.mjs';
import fs from 'node:fs';
import path from 'node:path';

app.on('ready', () => {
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
  setTimeout(() => w.loadURL('http://127.0.0.1:1733'), 600);
});
