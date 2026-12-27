// _test_api.mjs — end-to-end API smoke test against the local server (standard Node)
import fs from 'node:fs';

const BASE = 'http://127.0.0.1:1733/api/';
const J = async (p, b) => {
  const r = await fetch(BASE + p, b ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) } : {});
  const t = await r.text();
  try { return JSON.parse(t); } catch { return { ok: false, raw: t.slice(0, 300), code: r.status }; }
};

const roles = [
  { name: '乙咲玲', aliases: ['玲', '乙咲'] },
  { name: '志藤凛太郎', aliases: ['志藤', '凛太郎'] },
  { name: '优月老师', aliases: ['日未子'] },
  { name: '稻叶雪绪', aliases: ['雪绪', '稻叶'] },
];
const text = fs.readFileSync('E:\\Athanor\\books\\book_1206_vol1.txt', 'utf8');

const c = await J('project/create', { name: 'vol1', work: '班里的人气偶像黏上了一辈子不想工作的我', roles, text });
console.log('create', c.ok, c.slug, c.error ?? '');
const slug = c.slug;

const sp = await J('split', { slug });
console.log('split', sp.ok, sp.summary ? `${sp.summary.chapters.length} ch / ${sp.summary.scenes} sc / ${sp.summary.quots} q` : sp.error);
if (sp.summary) console.log(JSON.stringify(sp.summary.perChapter));

const ti = await J('teacher/import', { slug, path: 'E:\\Athanor\\books\\vol_teacher.json' });
console.log('teacher/import', JSON.stringify(ti));

const di = await J('distill', { slug });
console.log('distill', JSON.stringify(di).slice(0, 600));

const sk = await J('skell', { slug, name: '乙咲玲' });
console.log('skell', sk.ok, sk.dir ?? sk.error, 'quality', sk.quality?.pass + '/' + sk.quality?.of);
if (sk.quality) console.log(JSON.stringify(sk.quality.results.filter((r) => !r.ok)));

const au = await J('audit', { slug });
console.log('audit', JSON.stringify(au).slice(0, 800));

const cd = await J('card', { slug, name: '乙咲玲' });
console.log('card', JSON.stringify(cd).slice(0, 300));
