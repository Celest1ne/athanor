// Audit: verify that quoted phrases in the generated SKILL.md actually exist in the source chapter,
// and that manifest stats match recomputed stats from the teacher data.
import fs from 'node:fs';

const BOOK = fs.readFileSync('E:\\Athanor\\books\\book_1206_ch01.txt', 'utf8');
const PACK = JSON.parse(fs.readFileSync('E:\\Athanor\\books\\ch01_pack.json', 'utf8'));
const T = JSON.parse(fs.readFileSync('E:\\Athanor\\books\\ch01_teacher_out.json', 'utf8'));
const NAMES = ['乙咲玲', '志藤凛太郎', '优月老师', '稻叶雪绪'];

const norm = (s) => String(s).replace(/[\s　]/g, '').replace(/[，。、？！…－\-—「」『』（）()～~""']/g, '');
const BOOK_N = norm(BOOK);

function quotesOf(name) {
  const out = [];
  for (const si in T) for (const r of T[si]) if (r.speaker === name) out.push({ si: +si, i: r.i, conf: r.conf, text: PACK.scenes[+si].quotes[r.i] });
  return out;
}

const skip = ['退出', '切回正常', '不用扮演了', '跳出角色', '角色名', '角色名模式', '昵称', '我', '你', '乙咲', '志藤', '凛太郎', '乙咲模式', '志藤模式', '优月', '优月老师', '优月模式', '稻叶', '雪绪', '雪绪模式', '老师', '我以乙咲玲的视角和你聊，基于作品第 1 章蒸馏，非官方授权。', '我以志藤凛太郎的视角和你聊，基于作品第 1 章蒸馏，非官方授权。', '我以优月老师的视角和你聊，基于作品第 1 章蒸馏，非官方授权。', '我以稻叶雪绪的视角和你聊，基于作品第 1 章蒸馏，非官方授权。'];

for (const name of NAMES) {
  const sk = fs.readFileSync(`E:\\Athanor\\skills\\${name}\\SKILL.md`, 'utf8');
  const man = JSON.parse(fs.readFileSync(`E:\\Athanor\\skills\\${name}\\manifest.json`, 'utf8'));
  const qs = quotesOf(name);
  // recompute stats
  const tx = qs.map((q) => q.text);
  const re = {
    avg_len: Math.round(tx.reduce((a, t) => a + t.length, 0) / tx.length),
    question_ratio: Math.round((tx.filter((t) => /[？?]/.test(t)).length / tx.length) * 100),
    pause_ratio: Math.round((tx.filter((t) => t.includes('……')).length / tx.length) * 100),
    exclaim_ratio: Math.round((tx.filter((t) => t.includes('！')).length / tx.length) * 100),
    short_ratio: Math.round((tx.filter((t) => t.length <= 8).length / tx.length) * 100),
  };
  const statsOk = JSON.stringify(re) === JSON.stringify(man.style_stats);

  const phrases = [...sk.matchAll(/「([^「」]{2,})」/g)].map((m) => m[1]).filter((p) => !skip.includes(p));
  const uniq = [...new Set(phrases)];
  const miss = uniq.filter((p) => !BOOK_N.includes(norm(p)));
  console.log(`\n=== ${name}  quotes=${qs.length}  style_stats_match=${statsOk}`);
  console.log(`  「」短语: ${uniq.length}  原文可查=${uniq.length - miss.length}  不可查=${miss.length}`);
  if (miss.length) console.log('  不可查: ' + miss.join(' | ').slice(0, 600));
  // coverage: how many of this character's quotes are directly quoted in SKILL
  const quoted = qs.filter((q) => norm(sk).includes(norm(q.text)) || sk.includes(q.text)).length;
  console.log(`  台词原文被直接引用: ${quoted}/${qs.length}`);
}
