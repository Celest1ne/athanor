// Turn chapter-1 teacher annotations into card-ready material (quote pool, stats, example pairs).
import fs from 'node:fs';

const PACK = JSON.parse(fs.readFileSync('E:\\Athanor\\books\\ch01_pack.json', 'utf8'));
const TOUT = JSON.parse(fs.readFileSync('E:\\Athanor\\books\\ch01_teacher_out.json', 'utf8'));

function outMap(si) {
  const m = new Map();
  for (const e of (TOUT[String(si)] ?? [])) m.set(e.i, e);
  return m;
}

function quotesOf(name) {
  const res = [];
  for (const sc of PACK.scenes) {
    const om = outMap(sc.si);
    for (let i = 0; i < sc.quotes.length; i++) {
      const e = om.get(i);
      if (e && e.speaker === name) res.push({ si: sc.si, i, text: sc.quotes[i], conf: e.conf });
    }
  }
  return res;
}

function dialogueExamples(name, userName, minConf = 0.9, max = 6) {
  const pairs = [];
  for (const sc of PACK.scenes) {
    const om = outMap(sc.si);
    for (let i = 0; i + 1 < sc.quotes.length; i++) {
      const a = om.get(i), b = om.get(i + 1);
      if (!a || !b) continue;
      if (a.speaker === userName && b.speaker === name && a.conf >= minConf && b.conf >= minConf) {
        pairs.push({ si: sc.si, i, user: sc.quotes[i], char: sc.quotes[i + 1] });
        if (pairs.length >= max) return pairs;
      }
    }
  }
  return pairs;
}

const name = '乙咲玲';
const qs = quotesOf(name);
const hi = qs.filter((q) => q.conf >= 0.9);
const lens = qs.map((q) => q.text.length);
const avg = Math.round(lens.reduce((a, b) => a + b, 0) / Math.max(lens.length, 1));
const pairs = dialogueExamples(name, '志藤凛太郎');

console.log('quotes', qs.length, 'high', hi.length, 'avgLen', avg);
console.log('examples', pairs.length);
for (const p of pairs) console.log(`  [${p.si}:${p.i}] U:${p.user} | C:${p.char}`);

const out = {
  name,
  quotes: qs,
  high_conf: hi.length,
  avg_len: avg,
  examples: pairs,
};
fs.writeFileSync('E:\\Athanor\\books\\ch01_乙咲玲_distill.json', JSON.stringify(out, null, 1), 'utf8');
console.log('wrote ch01_乙咲玲_distill.json');
