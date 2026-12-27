import fs from 'node:fs';

const P = 'E:\\Athanor\\app\\core.mjs';
let t = fs.readFileSync(P, 'utf8');
const pairs = [
  ['资料只到|低置信度行为|会……', '资料只到|低置信度行为|会……|经典台词|压力之下|面对不同的人|核心矛盾'],
  ["const url = (api.baseUrl ?? '').replace(/\\/+$/, '') + '/v1/chat/completions';",
   "const bu = (api.baseUrl ?? '').replace(/\\/+$/, '').replace(/\\/v1$/, '');\n  const url = bu + '/v1/chat/completions';"],
];
for (const [a, b] of pairs) { const c = t.split(a).length - 1; console.log(c, 'x', a.slice(0, 40)); t = t.split(a).join(b); }
fs.writeFileSync(P, t, 'utf8');
console.log('done');
