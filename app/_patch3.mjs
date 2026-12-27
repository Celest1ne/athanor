import fs from 'node:fs';

const P = 'E:\\Athanor\\app\\core.mjs';
let t = fs.readFileSync(P, 'utf8');
const a = "export function distil(slug) {\n  const { dir } = getProject(slug);";
const b = a + "\n  mk(`${dir}\\\\distill`);";
console.log(!t.includes(a) ? 'marker missing' : (t = t.split(a).join(b), 'patched distil mk'));
fs.writeFileSync(P, t, 'utf8');
