// build_exe.mjs — 组装 Athanor 便携 Electron 应用（dist\Athanor\Athanor.exe）
import fs from 'node:fs';

const ELE = 'E:\\awe\\node_modules\\electron\\dist';
const DST = 'E:\\Athanor\\dist\\Athanor';
const APP = DST + '\\resources\\app';
const SRC = 'E:\\Athanor\\app';

if (!fs.existsSync(DST)) {
  console.log('copy electron dist ->', DST);
  fs.cpSync(ELE, DST, { recursive: true });
}
if (fs.existsSync(DST + '\\electron.exe') && !fs.existsSync(DST + '\\Athanor.exe')) {
  fs.renameSync(DST + '\\electron.exe', DST + '\\Athanor.exe');
  console.log('renamed exe');
}
if (fs.existsSync(DST + '\\resources\\default_app.asar')) fs.unlinkSync(DST + '\\resources\\default_app.asar');

fs.mkdirSync(APP, { recursive: true });
fs.writeFileSync(APP + '\\package.json', JSON.stringify({
  name: 'athanor', version: '0.1.0', private: true, type: 'module', main: 'main.mjs',
  description: 'Athanor — 轻小说长篇蒸馏 → SKILL / 角色卡',
}, null, 2), 'utf8');
fs.writeFileSync(APP + '\\main.mjs', `import { app, BrowserWindow } from 'electron';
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
`, 'utf8');
for (const f of ['server.mjs', 'core.mjs', 'cards.mjs']) fs.cpSync(SRC + '\\' + f, APP + '\\' + f);
fs.mkdirSync(APP + '\\ui', { recursive: true });
fs.cpSync(SRC + '\\ui', APP + '\\ui', { recursive: true });
console.log('app files:', fs.readdirSync(APP).join(', '));
