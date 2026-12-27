// Audit whole-volume skills: verify every 「」 phrase exists in book_1206_vol1.txt,
// and that manifest style_stats match recomputed stats from vol_<name>_distill.json.
import fs from 'node:fs';

const bookRaw = fs.readFileSync('E:\\Athanor\\books\\book_1206_vol1.txt', 'utf8');
const norm = (s) => String(s).replace(/[\s　]/g, '').replace(/[，。、？！…－\-—「」『』（）()～~""']/g, '');
const bookNorm = norm(bookRaw);
const NAMES = ['乙咲玲', '志藤凛太郎', '优月老师', '稻叶雪绪'];
const skipRes = /的视角|模式|扮演|角色名|非官方授权|切回正常|不用扮演了|跳出角色|资料只到/;

for (const nm of NAMES) {
  const sk = fs.readFileSync(`E:\\Athanor\\skills\\${nm}\\SKILL.md`, 'utf8');
  const man = JSON.parse(fs.readFileSync(`E:\\Athanor\\skills\\${nm}\\manifest.json`, 'utf8'));
  const d = JSON.parse(fs.readFileSync(`E:\\Athanor\\books\\vol_${nm}_distill.json`, 'utf8'));
  const qs = d.quotes;
  const tx = qs.map((q) => q.text);
  const re = {
    avg_len: Math.round(tx.reduce((a, t) => a + t.length, 0) / tx.length),
    question_ratio: Math.round((tx.filter((t) => /[？?]/.test(t)).length / tx.length) * 100),
    pause_ratio: Math.round((tx.filter((t) => t.includes('……')).length / tx.length) * 100),
    exclaim_ratio: Math.round((tx.filter((t) => t.includes('！')).length / tx.length) * 100),
    short_ratio: Math.round((tx.filter((t) => t.length <= 8).length / tx.length) * 100),
  };
  const statsOk = JSON.stringify(re) === JSON.stringify(man.style_stats);
  const phrases = [...sk.matchAll(/「([^「」]{2,})」/g)].map((m) => m[1]).filter((p) => !skipRes.test(p));
  const uniq = [...new Set(phrases)];
  const miss = uniq.filter((p) => !bookNorm.includes(norm(p)));
  console.log(`\n=== ${nm}  quotes=${qs.length}  style_stats_match=${statsOk}`);
  console.log(`  「」短语: ${uniq.length}  原文可查=${uniq.length - miss.length}  不可查=${miss.length}`);
  if (miss.length) console.log('  不可查: ' + miss.join(' | ').slice(0, 900));
  const skn = norm(sk);
  const quoted = qs.filter((q) => skn.includes(norm(q.text)) || sk.includes(q.text)).length;
  console.log(`  台词原文被直接引用: ${quoted}/${qs.length}`);
}
