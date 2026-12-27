import fs from 'node:fs';

for (const f of ['ccv3.json', 'ccv2.json', 'ooba.json', 'ccv3.png', 'charx']) {
  const p = 'E:/Athanor/projects/vol1/cards/乙咲玲.' + f;
  console.log(f, fs.statSync(p).size);
}
const png = fs.readFileSync('E:/Athanor/projects/vol1/cards/乙咲玲.ccv3.png', 'utf8');
const pngB = fs.readFileSync('E:/Athanor/projects/vol1/cards/乙咲玲.ccv3.png');
console.log('png magic', pngB.subarray(0, 4).toString('base64'), 'has tEXt', pngB.subarray(0, 3000).toString('ascii').includes('tEXt'), 'has ccv3', pngB.subarray(0, 3000).toString('ascii').includes('ccv3'));
const r = await fetch('http://127.0.0.1:1733/');
const h = await r.text();
console.log('ui', r.status, h.slice(0, 60));
