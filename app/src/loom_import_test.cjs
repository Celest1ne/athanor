// Test: import a CCv3 PNG through Loom's own compiled db/parser code (same steps as ipc importCharacterFile).
const fs = require('node:fs');
const path = require('node:path');

const ROOT = 'C:/Users/ZY/AppData/Roaming/Loom';
const paths = {
  root: ROOT,
  assets: path.join(ROOT, 'assets'),
  cards: path.join(ROOT, 'assets', 'cards'),
  exports: path.join(ROOT, 'exports'),
  logs: path.join(ROOT, 'logs'),
  db: path.join(ROOT, 'loom.db'),
  ensurePaths() { return paths; },
  getPaths() { return paths; },
  isInsideAssets() { return true; },
  toAssetUrl(p) { return String(p || ''); },
  safeFileName(n) {
    return String(n).replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 80) || 'untitled';
  },
};
const pathsFile = path.resolve('E:/awe/dist-electron/electron/paths.js');
require.cache[pathsFile] = { id: pathsFile, filename: pathsFile, loaded: true, exports: paths, children: [], path: path.dirname(pathsFile) };

const db = require('E:/awe/dist-electron/electron/db.js');
const st = require('E:/awe/dist-electron/electron/sillytavern.js');
db.initDatabase();
console.log('before chars:', db.listCharacters().map((c) => c.name).join(' | '));

const cardPng = 'E:/Athanor/app/out/乙咲玲.ccv3.png';
const raw = fs.readFileSync(cardPng);
const parsed = st.parseCharacterCardBuffer(raw, '乙咲玲');
const created = db.createCharacter(parsed.fields, parsed.raw);
let wb = null;
if (parsed.worldbook && parsed.worldbook.entries.length) {
  wb = db.createImportedWorldbook(parsed.worldbook.name, parsed.worldbook.description, parsed.worldbook.entries);
  db.updateCharacter(created.id, { worldbookId: wb.id });
}
const avatarPath = path.join(paths.cards, `${created.id}.png`);
fs.writeFileSync(avatarPath, raw);
db.setCharacterAvatar(created.id, avatarPath);
db.updateSettings({ activeCharacterId: created.id });

const ch = db.getCharacter(created.id);
console.log('imported:', ch.name, '| id', ch.id, '| spec', ch.sourceFormat, '| greeting', JSON.stringify(ch.greeting).slice(0, 40));
console.log('worldbook:', wb ? wb.name + ' entries=' + wb.entries.length : null);
console.log('after chars:', db.listCharacters().map((c) => c.name).join(' | '));
db.closeDatabase();
