// build_pkg.mjs — 一键更新 pkg 并重打 release（一条命令完成所有步骤）
//   1) app → pkg 源文件同步（server/core/cards/ui/*，含 favicon.ico）
//   2) 幂等写入 pkg/package.json、main.mjs、electron-builder.yml
//   3) 确保 release/win-unpacked 运行时存在（缺失时从 electronDist 复制）
//   4) pkg 源 → release/win-unpacked/resources/app.asar
//   5) win-unpacked/Athanor.exe 图标用 resedit 写进 exe（缺 64/128 尺寸时）
//   6) 重压 release/Athanor-<version>-win64.zip（纯 JS zip，deflate 用 node:zlib）
// 用法： node E:\Athanor\app\build_pkg.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ResEdit = require('E:/awe/node_modules/resedit');
const asar = require('E:/awe/node_modules/@electron/asar');

const ROOT = 'E:\\Athanor';
const SRC = path.join(ROOT, 'app');
const PKG = path.join(ROOT, 'pkg');
const REL = path.join(PKG, 'release');
const UNP = path.join(REL, 'win-unpacked');
const RES = path.join(UNP, 'resources');
const ASAR = path.join(RES, 'app.asar');
const ELE = 'E:\\awe\\node_modules\\electron\\dist';
const TMP = path.join(ROOT, 'tmp_icon', '_pkg_stage');

const log = (...a) => console.log('[build_pkg]', ...a);

// ---------- 1) 同步 app → pkg 源文件 ----------
fs.mkdirSync(path.join(PKG, 'ui'), { recursive: true });
for (const f of ['cards.mjs', 'core.mjs', 'server.mjs']) {
  fs.copyFileSync(path.join(SRC, f), path.join(PKG, f));
}
const srcUi = fs.readdirSync(path.join(SRC, 'ui'));
for (const f of srcUi) {
  fs.copyFileSync(path.join(SRC, 'ui', f), path.join(PKG, 'ui', f));
}
for (const f of fs.readdirSync(path.join(PKG, 'ui'))) {
  if (!srcUi.includes(f)) fs.unlinkSync(path.join(PKG, 'ui', f));
}
log('源同步完成：cards/core/server + ui[' + srcUi.length + ']');

// ---------- 2) pkg 专属文件（幂等） ----------
const pkgJsonPath = path.join(PKG, 'package.json');
let version = '0.1.0';
try { version = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8')).version || version; } catch {}
fs.writeFileSync(pkgJsonPath, JSON.stringify({
  name: 'athanor', version, private: true, type: 'module', main: 'main.mjs',
  description: 'Athanor — 长篇轻小说蒸馏 → SKILL / 角色卡',
}, null, 2) + '\n', 'utf8');

fs.writeFileSync(path.join(PKG, 'main.mjs'), `import { app, BrowserWindow } from 'electron';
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

fs.writeFileSync(path.join(PKG, 'electron-builder.yml'), `appId: com.athanor.app
productName: Athanor
copyright: Copyright © 2026 Athanor
electronDist: E:/awe/node_modules/electron/dist
directories:
  output: release
files:
  - "**/*"
  - "!release/**"
  - "!electron-builder.yml"
  - "!.electron-builder.yml"
asar: true
win:
  icon: build/icon.ico
  target:
    - target: zip
      arch:
        - x64
  artifactName: "\${productName}-\${version}-win64.\${ext}"
  signAndEditExecutable: false
`, 'utf8');

// 保持 pkg/ui 中 icon.png 与 build 图标一致由 build_icon.py 负责；这里只检查存在
if (!fs.existsSync(path.join(PKG, 'ui', 'icon.png'))) log('WARN: pkg/ui/icon.png 不存在');

// ---------- 3) 确保 win-unpacked 运行时 ----------
if (!fs.existsSync(UNP)) {
  log('win-unpacked 不存在，从 electronDist 复制');
  fs.cpSync(ELE, UNP, { recursive: true });
}
if (!fs.existsSync(path.join(UNP, 'Athanor.exe')) && fs.existsSync(path.join(UNP, 'electron.exe'))) {
  fs.renameSync(path.join(UNP, 'electron.exe'), path.join(UNP, 'Athanor.exe'));
  log('electron.exe → Athanor.exe');
}
if (fs.existsSync(path.join(RES, 'default_app.asar'))) fs.unlinkSync(path.join(RES, 'default_app.asar'));

// ---------- 4) 重打 app.asar ----------
fs.rmSync(TMP, { recursive: true, force: true });
fs.mkdirSync(path.join(TMP, 'ui'), { recursive: true });
for (const f of ['cards.mjs', 'core.mjs', 'main.mjs', 'main.cjs', 'package.json', 'server.mjs']) {
  if (fs.existsSync(path.join(PKG, f))) fs.copyFileSync(path.join(PKG, f), path.join(TMP, f));
}
for (const f of fs.readdirSync(path.join(PKG, 'ui'))) {
  fs.copyFileSync(path.join(PKG, 'ui', f), path.join(TMP, 'ui', f));
}
if (fs.existsSync(ASAR)) fs.unlinkSync(ASAR);
await asar.createPackage(TMP, ASAR);
fs.rmSync(TMP, { recursive: true, force: true });
log('app.asar 重打完成：' + fs.statSync(ASAR).size + ' B');

// ---------- 5) exe 图标 ----------
const EXE = path.join(UNP, 'Athanor.exe');
const ico = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(PKG, 'build', 'icon.ico')));
{
  const exeBuf = fs.readFileSync(EXE);
  const exe = ResEdit.NtExecutable.from(exeBuf, { ignoreCert: true });
  const res = ResEdit.NtExecutableResource.from(exe);
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
  const widths = groups.flatMap((g) => g.icons.map((i) => i.width || 256));
  const ok = groups.length > 0 && widths.includes(64) && widths.includes(128) && widths.includes(256);
  log('exe 图标尺寸：' + widths.join(','));
  if (!ok) {
    for (const g of groups) {
      ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, g.id, g.lang, ico.icons.map((i) => i.data));
    }
    res.outputResource(exe);
    const out = Buffer.from(exe.generate());
    const tmpExe = EXE + '.new';
    fs.writeFileSync(tmpExe, out);
    fs.copyFileSync(tmpExe, EXE);
    fs.unlinkSync(tmpExe);
    log('exe 图标已替换：' + exeBuf.length + ' → ' + out.length + ' B');
  } else {
    log('exe 图标已是最新，跳过');
  }
}

// ---------- 6) 重压 zip（纯 JS 实现） ----------
function crc32(buf) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    crc = (crc ^ buf[i]) >>> 0;
    for (let k = 0; k < 8; k++) crc = (crc & 1) ? ((crc >>> 1) ^ 0xEDB88320) : (crc >>> 1);
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
const u16 = (v) => Buffer.from([v & 255, (v >>> 8) & 255]);
const u32 = (v) => Buffer.from([v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]);

function walkFiles(dir, rel, out) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const r = rel ? rel + '/' + name : name;
    let st;
    try { st = fs.statSync(full); } catch { continue; }
    if (st.isDirectory()) walkFiles(full, r, out);
    else out.push({ full, name: r });
  }
}

function zipDirectory(src, dst) {
  const files = [];
  walkFiles(src, '', files);
  const chunks = [];
  const central = [];
  let offset = 0;
  const DOS_TIME = 38912; // 19:00:00
  const DOS_DATE = 23960; // 2026-12-24
  for (const f of files) {
    const data = Buffer.from(fs.readFileSync(f.full));
    const crc = crc32(data);
    const compressed = Buffer.from(zlib.deflateRawSync(data, { level: 6 }));
    const nameBuf = Buffer.from(f.name, 'utf8');
    const local = Buffer.concat([
      Buffer.from([0x50, 0x4b, 0x03, 0x04]),
      u16(20), u16(0x0800), u16(8), u16(DOS_TIME), u16(DOS_DATE),
      u32(crc), u32(compressed.length), u32(data.length),
      u16(nameBuf.length), u16(0), nameBuf,
    ]);
    chunks.push(local, compressed);
    central.push(Buffer.concat([
      Buffer.from([0x50, 0x4b, 0x01, 0x02]),
      u16(20), u16(20), u16(0x0800), u16(8), u16(DOS_TIME), u16(DOS_DATE),
      u32(crc), u32(compressed.length), u32(data.length),
      u16(nameBuf.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset), nameBuf,
    ]));
    offset += local.length + compressed.length;
    log('  zip +', f.name, data.length, '->', compressed.length);
  }
  const centralBuf = Buffer.concat(central);
  const eocd = Buffer.concat([
    Buffer.from([0x50, 0x4b, 0x05, 0x06]),
    u16(0), u16(0), u16(files.length), u16(files.length),
    u32(centralBuf.length), u32(offset), u16(0),
  ]);
  const out = Buffer.concat([...chunks, centralBuf, eocd]);
  fs.writeFileSync(dst, out);
  return { files: files.length, size: out.length };
}

const zipName = 'Athanor-' + version + '-win64.zip';
const zipPath = path.join(REL, zipName);
const tmpZip = path.join(REL, '_Athanor-build.zip');
const zr = zipDirectory(UNP, tmpZip);
fs.copyFileSync(tmpZip, zipPath);
fs.unlinkSync(tmpZip);
log('zip 重压完成：' + zipName + ' ' + zr.size + ' B（' + zr.files + ' 项）');

log('完成：exe=' + fs.statSync(EXE).size + ' B, asar=' + fs.statSync(ASAR).size + ' B, zip=' + zipPath);
