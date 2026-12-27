const BASE = 'http://127.0.0.1:1733/api/';
const J = async (p, b) => {
  const r = await fetch(BASE + p, b ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) } : {});
  return JSON.parse(await r.text());
};
for (const nm of ['优月老师', '稻叶雪绪']) {
  const s = await J('skell', { slug: 'vol1', name: nm });
  const c = await J('card', { slug: 'vol1', name: nm });
  console.log(nm, 'skell', s.ok, s.quality?.pass + '/' + s.quality?.of, 'card', c.ok);
}
const au = await J('audit', { slug: 'vol1' });
console.log('audit', JSON.stringify(au).slice(0, 700));
