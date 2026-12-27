import fs from 'node:fs';

function rep(p, pairs) {
  let t = fs.readFileSync(p, 'utf8');
  for (const [a, b] of pairs) { const c = t.split(a).length - 1; t = t.split(a).join(b); console.log(p.slice(-20), c, 'x', a.slice(0, 40)); }
  fs.writeFileSync(p, t, 'utf8');
}

rep('E:\\Athanor\\app\\server.mjs', [
  ['startsWyth', 'startsWith'],
  ["pope()", 'pop()'],
  ['core.ex(fs`${core.PRJ}\\\\${slug}\\\\skells\\\\\${core.slugify(nm)}\\\\SKILL.md`)', 'core.ex(`${core.PRJ}\\\\${slug}\\\\skells\\\\\${core.slugify(nm)}\\\\SKILL.md`)'],
]);

rep('E:\\Athanor\\app\\ui\\index.html', [
  ['startsWyth', 'startsWith'],
]);
