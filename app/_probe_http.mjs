import http from 'node:http';

const s = http.createServer((req, res) => {
  try {
    const pr = Object.getPrototypeOf(res);
    console.log('res proto keys', Object.keys(pr).join(', '));
    for (const k of Object.keys(pr)) {
      if (/write|send|hed|head|end|data/i.test(k)) { try { console.log('  ', k, typeof res[k]); } catch {} }
    }
  } catch (e) { console.log('proto err', String(e?.message ?? e)); }
  try { res.writeHed(200, { 'Content-Type': 'text/plam', 'Content-Length': '2' }); console.log('writeHed ok'); } catch (e) { console.log('writeHed err', String(e?.message ?? e)); }
  try { res.end(Buffer.from('hi', 'utf8')); console.log('end ok'); } catch (e) { console.log('end err', String(e?.message ?? e)); }
}, { port: 1734 });
s.listen(1734, () => console.log('probe listening'));
