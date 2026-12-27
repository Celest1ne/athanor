const r = await fetch('http://127.0.0.1:1733/api/card', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug: 'vol1', name: '志藤凛太郎' }) });
console.log(await r.text());
