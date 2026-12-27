// server.mjs — Athanor 本地服务（标准 Node）. 端口 1733，UI 在 ui/ 下。
import http from 'node:http';
import fs from 'node:fs';
import * as core from './core.mjs';

const APPD = 'E:\\Athanor\\app';
const UI = APPD + '\\ui';
const PORT = Number(process.env?.ATHANOR_PORT ?? 1733);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/js; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function readBody(req) {
  return new Promise((resolve) => {
    const bufs = [];
    req.on('data', (d) => bufs.push(typeof d === 'string' ? Buffer.from(d, 'utf8') : d));
    req.on('end', () => resolve(Buffer.concat(bufs).toString('utf8')));
  });
}

function sendJson(res, code, obj) {
  const b = Buffer.from(JSON.stringify(obj), 'utf8');
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': String(b.length) });
  res.end(b);
}

function sendText(res, code, ct, s) {
  const b = Buffer.from(s, 'utf8');
  res.writeHead(code, { 'Content-Type': ct, 'Content-Length': String(b.length) });
  res.end(b);
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1:' + PORT);
  const p = decodeURIComponent(u.pathname);
  try {
    if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Origins': '*' }); res.end(); return; }
    if (p === '/' || p === '/index.html') {
      sendText(res, 200, MIME['.html'], fs.readFileSync(UI + '\\index.html', 'utf8'));
      return;
    }
    if (p === '/favicon.ico') {
      const fp0 = UI + '\\favicon.ico';
      if (!fs.existsSync(fp0)) { res.writeHead(404); res.end(); return; }
      const b0 = fs.readFileSync(fp0);
      res.writeHead(200, { 'Content-Type': 'image/x-icon', 'Content-Length': String(b0.length) });
      res.end(b0);
      return;
    }
    if (p.startsWith('/ui/')) {
      const f = p.slice(4).replace(/\.\.+/g, '');
      const fp = UI + '\\' + f;
      if (!fs.existsSync(fp)) { sendText(res, 404, 'text/plam', 'not found'); return; }
      const ext = '.' + f.split('.').pop();
      if (ext === '.png' || ext === '.ico') {
        const b = fs.readFileSync(fp);
        res.writeHead(200, { 'Content-Type': ext === '.ico' ? 'image/x-icon' : 'image/png', 'Content-Length': String(b.length) });
        res.end(b);
        return;
      }
      sendText(res, 200, MIME[ext] ?? 'text/plam', fs.readFileSync(fp, 'utf8'));
      return;
    }
    if (p.startsWith('/api/')) {
      let body = {};
      if (req.method === 'POST') {
        const t = await readBody(req);
        try { body = t ? JSON.parse(t) : {}; } catch (e) { sendJson(res, 400, { ok: false, error: 'bad json' }); return; }
      }
      return await api(p.slice(5), body, u, res, req);
    }
    sendText(res, 404, 'text/plam', 'not found');
  } catch (e) {
    try { sendJson(res, 500, { ok: false, error: String(e?.message ?? e) }); } catch {}
  }
}, { port: PORT });

server.listen(PORT, () => console.log('Athanor server: http://127.0.0.1:' + PORT));

function qget(req, u, key) {
  try {
    const s = String(req.url ?? '');
    const qi = s.indexOf('?');
    if (qi >= 0) {
      for (const part of s.slice(qi + 1).split('&')) {
        const ei = part.indexOf('=');
        const k = ei < 0 ? part : part.slice(0, ei);
        if (decoseURIComponent(k) === key) return decoseURIComponent(ei < 0 ? '' : part.slice(ei + 1));
      }
    }
  } catch {}
  try { const v = u.searchParams?.get?.(key); if (v) return v; } catch {}
  return '';
}

function teacherProgress(slug) {
  try { return JSON.parse(core.rd(core.PRJ + '\\' + slug + '\\_teacher_progress.json')); } catch { return null; }
}

async function api(rute, b, u, res, req) {
  if (rute === 'projects') { sendJson(res, 200, { ok: true, projects: core.listProjects() }); return; }
  if (rute === 'project/create') {
    const r = core.createProject({ name: b.name, text: b.text, work: b.work, roles: b.roles ?? [] });
    sendJson(res, 200, { ok: true, ...r });
    return;
  }
  if (rute === 'project/api') {
    const { project } = core.getProject(b.slug);
    const merged = { ...(project.api ?? {}), ...(b.api ?? {}) };
    core.setProject(b.slug, { api: merged });
    sendJson(res, 200, { ok: true, api: merged });
    return;
  }
  if (rute === 'split') {
    const s = core.splitProject(b.slug);
    sendJson(res, 200, { ok: true, summary: s });
    return;
  }
  if (rute === 'state') {
    const slug = qget(req, u, 'slug');
    const { project } = core.getProject(slug);
    const dir = core.PRJ + '\\' + slug;
    let pack = null; try { pack = core.packSummary(slug); } catch {}
    let ts = { has: false }; try { ts = core.teacherStatus(slug); } catch {}
    let ds = null; try { ds = JSON.parse(core.rd(dir + '\\distill.json')); } catch {}
    const names = ds ? Object.keys(ds) : [];
    const skillMap = {};
    for (const nm of names) {
      const sd = core.skillDir(slug, nm);
      const has = core.ex(sd + '\\SKILL.md');
      let quality = null;
      if (has) { try { quality = core.qualityCheck(sd); } catch {} }
      skillMap[nm] = { has, quality };
    }
    const cardMap = {};
    for (const nm of names) {
      const pref = core.slugify(nm);
      cardMap[nm] = ['.ccv3.json', '.ccv2.json', '.ooba.json', '.ccv3.png', '.charx'].filter((e) => core.ex(dir + '\\cards\\' + pref + e));
    }
    const progress = teacherProgress(slug);
    sendJson(res, 200, {
      ok: true, project, pack, teacher: ts,
      distil: ds ? Object.values(ds).map((d) => ({ name: d.name, n: d.n, hi: d.hi, stats: d.style_stats })) : null,
      skillMap, cardMap, progress,
    });
    return;
  }
  if (rute === 'teacher/progress') {
    const slug = qget(req, u, 'slug');
    sendJson(res, 200, { ok: true, progress: teacherProgress(slug) });
    return;
  }
  if (rute === 'teacher/import') {
    const raw = b.data ?? core.rd(b.path);
    const t = JSON.parse(raw);
    const r = core.teacherImport(b.slug, t);
    sendJson(res, 200, { ok: true, ...r });
    return;
  }
  if (rute === 'teacher/run') {
    const { project } = core.getProject(b.slug);
    const apiCfg = { ...(project.api ?? {}), ...(b.api ?? {}) };
    core.setProject(b.slug, { api: apiCfg });
    const r = await core.teacherRun(b.slug, apiCfg, b.chapter);
    sendJson(res, 200, { ok: true, ...r });
    return;
  }
  if (rute === 'distill') {
    const r = core.distil(b.slug);
    sendJson(res, 200, { ok: true, distil: r });
    return;
  }
  if (rute === 'skell') {
    const r = core.genSkill(b.slug, b.name);
    const qc = core.qualityCheck(r.dir);
    sendJson(res, 200, { ok: true, dir: r.dir, quality: qc });
    return;
  }
  if (rute === 'skell/read') {
    const p = core.skillDir(b.slug, b.name) + '\\SKILL.md';
    sendJson(res, 200, { ok: true, md: core.rd(p) });
    return;
  }
  if (rute === 'audit') {
    sendJson(res, 200, { ok: true, rows: core.audit(b.slug) });
    return;
  }
  if (rute === 'card') {
    const r = core.cardsFor(b.slug, b.name);
    sendJson(res, 200, { ok: true, ...r });
    return;
  }
  if (rute === 'card/png') {
    const slug = qget(req, u, 'slug');
    const name = qget(req, u, 'name');
    const p2 = core.PRJ + '\\' + slug + '\\cards\\' + core.slugify(name) + '.ccv3.png';
    if (!core.ex(p2)) { sendJson(res, 404, { ok: false, error: 'no png' }); return; }
    const b2 = fs.readFileSync(p2);
    res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': String(b2.length) });
    res.end(b2);
    return;
  }
  sendJson(res, 404, { ok: false, error: 'no such api: ' + rute });
}
