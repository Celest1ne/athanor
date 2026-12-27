import fs from 'node:fs';
if (!fs.existsSync('E:\\Athanor\\pkg\\node_modules\\electron')) {
  console.log('copy electron module...');
  fs.cpSync('E:\\awe\\node_modules\\electron', 'E:\\Athanor\\pkg\\node_modules\\electron', { recursive: true });
}
let p = JSON.parse(fs.readFileSync('E:\\Athanor\\pkg\\package.json', 'utf8'));
p.author = 'Athanor';
fs.writeFileSync('E:\\Athanor\\pkg\\package.json', JSON.stringify(p, null, 2), 'utf8');
console.log('deps ready');
