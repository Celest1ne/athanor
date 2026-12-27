import fs from 'node:fs';

let t = fs.readFileSync('E:\\Athanor\\app\\core.mjs', 'utf8');
const a = 'function lsDir(p) { try { return fs.readDirSync(p); } catch { return []; } }';
const b = `function lsDir(p) {
  for (const fn of ['readdirSync', 'readDirSync']) { try { if (fs[fn]) return fs[fn](p); } catch {} }
  return [];
}`;
console.log('lsDir hits', t.split(a).length - 1);
t = t.split(a).join(b);
fs.writeFileSync('E:\\Athanor\\app\\core.mjs', t, 'utf8');

let s = fs.readFileSync('E:\\Athanor\\app\\server.mjs', 'utf8');
let s2 = s.split("const PORT = Number(process.argv?.[2] ?? 1733);").join("const PORT = Number(process.env?.ATHANOR_PORT ?? 1733);");
console.log('PORT hits', s.split("const PORT").length - 1, 'changed', s !== s2);
fs.writeFileSync('E:\\Athanor\\app\\server.mjs', s2, 'utf8');
