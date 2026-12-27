import fs from 'node:fs';

const P = 'E:\\Athanor\\app\\core.mjs';
let t = fs.readFileSync(P, 'utf8');
const reps = [
  ["from 'node:./cards.mjs'", "from './cards.mjs'"],
  ['labs[j].speaker ?? labs[j].speaker', 'labs[j].speaker ?? labs[j].speaker'],
  ["jwr(`${dir}\\\\pack.json`, pk);", "jwr(`${dir}\\\\pack.json`, pk);\n  setProject(slug, { chapters: pkchapters });".replace('pkchapters', 'pk.chapters')],
  ["fs.globSync('*/project.json', { cwd: PRJ })", 'lsDir(PRJ)'],
  ["fs.globSync('skells/*/SKILL.md', { cwd: `${PRJ}\\\\${slug}` }).length\n        + fs.globSync('skills/*/SKILL.md', { cwd: `${PRJ}\\\\${slug}` }).length", 'countSkills(`${PRJ}\\\\${slug}`)'],
  ["fs.mkdirSync(PRJ, { recursive: true });", "fs.mkdirSync(PRJ, { recursive: true });\n\nfunction lsDir(p) { try { return fs.readDirSync(p); } catch { return []; } }\nfunction countSkills(base) { let n = 0; for (const sub of ['skells', 'skills']) for (const nm of lsDir(`${base}\\\\${sub}`)) if (fs.existsSync(`${base}\\\${sub}\\\${nm}\\SKILL.md`)) n++; return n; }"],
];
for (const [a, b] of reps) {
  const c = t.split(a).length - 1;
  t = t.split(a).join(b);
  console.log(c, 'x', a.slice(0, 44));
}
fs.writeFileSync(P, t, 'utf8');
console.log('patched');
