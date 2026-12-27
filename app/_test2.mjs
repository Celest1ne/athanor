const BASE = 'http://127.0.0.1:1733/api/';
const J = async (p, b) => {
  const r = await fetch(BASE + p, b ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) } : {});
  const t = await r.text();
  try { return JSON.parse(t); } catch { return { ok: false, raw: t.slice(0, 200) }; }
};
const au = await J('audit', { slug: 'vol1' });
console.log('audit', JSON.stringify(au));
const s2 = await J('skell', { slug: 'vol1', name: '志藤凛太郎' });
console.log('skell 志藤', s2.ok, s2.quality?.pass + '/' + s2.quality?.of, JSON.stringify(s2.quality?.results?.filter((r) => !r.ok) ?? []));
const st = await J('state?slug=vol1');
console.log('state.ok', st.ok, 'skills', JSON.stringify(st.skills));
