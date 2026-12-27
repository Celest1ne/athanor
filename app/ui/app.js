'use strict';

/* Athanor 工作台前端：单步舞台 + 过渡动画 + 视觉反馈 */

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmt = (n) => Number(n ?? 0).toLocaleString('zh-CN');
const pad2 = (n) => String(n).padStart(2, '0');

const STEPS = [
  { k: '切分', s: '切分' },
  { k: '教师标注', s: '标注' },
  { k: '逐角蒸馏', s: '蒸馏' },
  { k: 'SKILL 生成 + 检验', s: 'SKILL' },
  { k: '导出角色卡', s: '导出' },
];

const A = {
  slug: '',
  st: null,
  stage: 0,
  projects: [],
  prjPage: 0,
  chPage: 0,
  chsPage: 0,
  curChar: '',
  curChar2: '',
  aud: null,
  audPage: 0,
  poll: null,
  raw: { lines: [], page: 0, per: 28 },
};

async function api(path, body) {
  const r = await fetch('/api/' + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  return await r.json();
}

/* ---------- 步骤状态 ---------- */

function stStepDone(i) {
  const st = A.st;
  if (!st) return false;
  if (i === 0) return !!st.pack;
  if (i === 1) return !!st.teacher?.has && (st.teacher?.labeled ?? 0) > 0;
  if (i === 2) return !!st.distil && st.distil.length > 0;
  if (i === 3) return Object.values(st.skillMap ?? {}).some((x) => x.has);
  if (i === 4) return Object.values(st.cardMap ?? {}).some((x) => x.length > 0);
  return false;
}
function stStepOpen(i) {
  const st = A.st;
  if (!st) return i === 0;
  if (i === 0) return true;
  if (i === 1) return !!st.pack;
  if (i === 2) return stStepDone(1);
  if (i === 3 || i === 4) return stStepDone(2);
  return false;
}
function needText(i) {
  if (i === 1) return '先完成 ① 切分';
  if (i === 2) return '先完成 ② 教师标注';
  if (i === 3 || i === 4) return '先完成 ③ 逐角蒸馏';
  return '';
}
function autoStage() {
  for (let i = 0; i < 5; i++) if (stStepOpen(i) && !stStepDone(i)) return i;
  return 0;
}

/* ---------- 小部件 ---------- */

function toast(msg, kind = 'info') {
  const box = $('toasts');
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
  t.textContent = msg;
  box.append(t);
  setTimeout(() => { t.className += ' out'; }, 2400);
  setTimeout(() => { t.remove(); }, 2700);
}

function emptyHtml(title, sub) {
  return '<div class="empty"><b>' + esc(title) + '</b><span>' + esc(sub) + '</span></div>';
}
function statHtml(n, label) {
  return '<div class="stat"><b data-num="' + n + '">0</b><span>' + esc(label) + '</span></div>';
}
function pagerHtml(page, pages, act) {
  if (pages <= 1) return '';
  return '<button data-do="' + act + '" data-d="-1"' + (page <= 0 ? ' disabled' : '') + '>‹</button><span>' + (page + 1) + ' / ' + pages + '</span><button data-do="' + act + '" data-d="1"' + (page >= pages - 1 ? ' disabled' : '') + '>›</button>';
}

function setBusy(btn, label) {
  if (!btn) return () => {};
  const old = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<i class="spin"></i><span>' + esc(label) + '</span>';
  return () => { btn.disabled = false; btn.innerHTML = old; };
}
async function runBtn(btn, label, fn) {
  const done = setBusy(btn, label);
  try { return await fn(); }
  catch (e) { console.error(e); toast('出错了：' + String(e?.message ?? e), 'bad'); }
  finally { done(); }
}

/* ---------- 动效 ---------- */

function playNums(root) {
  if (!root) return;
  for (const el of root.querySelectorAll('[data-num]')) {
    const to = Number(el.getAttribute('data-num'));
    if (el.played === to) { el.textContent = fmt(to); continue; }
    el.played = to;
    const t0 = Date.now();
    const dur = 650;
    const tick = () => {
      const p = Math.min(1, (Date.now() - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(Math.round(to * e));
      if (p < 1) requestAnimationFrame(tick);
    };
    tick();
  }
}
function playBars(root) {
  if (!root) return;
  const els = [...root.querySelectorAll('[data-w]')];
  for (const el of els) el.style.width = '0%';
  requestAnimationFrame(() => requestAnimationFrame(() => {
    for (const el of els) el.style.width = el.getAttribute('data-w') + '%';
  }));
}

/* ---------- 渲染：侧栏 ---------- */

function prjStatus(p) {
  if (p.error) return '读取失败';
  if (!p.hasPack) return '待切分';
  if (!p.hasTeacher) return '已切分';
  if (!p.distill) return '已标注';
  if (p.skills) return '已蒸馏 · ' + p.skills + ' 个 SKILL';
  return '已蒸馏';
}
const PRJ_PER = 7;
function renderProjects() {
  const box = $('projlist');
  const tot = A.projects.length;
  const pages = Math.max(1, Math.ceil(tot / PRJ_PER));
  if (A.prjPage >= pages) A.prjPage = pages - 1;
  if (A.prjPage < 0) A.prjPage = 0;
  const from = A.prjPage * PRJ_PER, to = Math.min(tot, from + PRJ_PER);
  let h = '';
  for (let i = from; i < to; i++) {
    const p = A.projects[i];
    h += '<div class="proj' + (p.slug === A.slug ? ' on' : '') + '" data-prj="' + esc(p.slug) + '"><span class="dot"></span><span class="nm"><b>' + esc(p.name ?? p.slug) + '</b><small>' + esc(prjStatus(p)) + '</small></span></div>';
  }
  if (!h) h = '<div class="muted" style="padding:8px 6px">还没有项目</div>';
  box.innerHTML = h;
  $('prj-pager').innerHTML = pagerHtml(A.prjPage, pages, 'prjpage');
  $('prj-pager').style.display = pages > 1 ? 'flex' : 'none';
}

/* ---------- 渲染：步骤条与底部 ---------- */

function renderStepper() {
  let h = '';
  for (let i = 0; i < 5; i++) {
    const done = stStepDone(i), open = stStepOpen(i), act = i === A.stage;
    const cls = 'step' + (act ? ' act' : '') + (done ? ' done' : '') + (!open ? ' lock' : '') + (i < A.stage ? ' pased' : '');
    h += '<div class="' + cls + '" data-step="' + i + '"><span class="bulb">' + (done && !act ? '✓' : (i + 1)) + '</span><span class="lbl">' + STEPS[i].s + '</span>' + (i < 4 ? '<i class="seg"></i>' : '') + '</div>';
  }
  $('stepper').innerHTML = h;
}
function renderNav() {
  const prv = $('btn-prev'), nxt = $('btn-next'), hint = $('navhint');
  prv.style.visibility = A.stage === 0 ? 'hidden' : 'visible';
  const ni = A.stage + 1;
  const can = ni <= 4 && stStepOpen(ni);
  nxt.style.visibility = A.stage === 4 ? 'hidden' : 'visible';
  nxt.disabled = !can;
  nxt.title = can ? '' : needText(ni);
  let h = '第 ' + (A.stage + 1) + ' / 5 步';
  if (A.st) {
    if (!stStepDone(A.stage)) h += ' · 这一步还没完成';
    else if (ni <= 4) h += ' · 可以继续';
  }
  hint.textContent = h;
}

/* ---------- 舞台切换 ---------- */

function showStage(n, anema = true) {
  n = Math.min(4, Math.max(0, n));
  const oldI = A.stage;
  const same = n === oldI;
  if (anema && !same) {
    const oldP = $('pnl-' + oldI), newP = $('pnl-' + n);
    const dir = n > oldI ? 'fwd' : 'bck';
    if (oldP) {
      oldP.className = 'panel';
      oldP.style.transform = 'translateX(' + (dir === 'fwd' ? '-26px' : '26px') + ')';
      oldP.style.opacity = '0';
      setTimeout(() => { oldP.style.transform = ''; oldP.style.opacity = ''; }, 330);
    }
    if (newP) {
      newP.style.transform = 'translateX(' + (dir === 'fwd' ? '26px' : '-26px') + ')';
      newP.style.opacity = '0';
      newP.getBoundingClientRect();
      newP.style.transform = '';
      newP.style.opacity = '';
      newP.className = 'panel act';
    }
  } else {
    for (let i = 0; i < 5; i++) {
      const p = $('pnl-' + i);
      p.className = 'panel' + (i === n ? ' act' : '');
      p.style.transform = '';
      p.style.opacity = '';
    }
  }
  A.stage = n;
  renderStepper();
  renderNav();
  const actP = $('pnl-' + n);
  playNums(actP);
  playBars(actP);
}

/* ---------- 渲染：各步面板 ---------- */

function renderBody0() {
  const box = $('body-0');
  const pk = A.st?.pack;
  if (!pk || !(pk.perChapter ?? []).length) {
    box.innerHTML = emptyHtml('还没有切分结果', '点右上角「重新切分」把原文整理成 章 / 场景 / 台词。');
    return;
  }
  const chs = pk.perChapter;
  const total = chs.length;
  const per = 4;
  const pages = Math.max(1, Math.ceil(total / per));
  if (A.chPage >= pages) A.chPage = pages - 1;
  if (A.chPage < 0) A.chPage = 0;
  const from = A.chPage * per, to = Math.min(total, from + per);
  let rows = '';
  for (let i = from; i < to; i++) {
    const c = chs[i];
    rows += '<div class="rowi"><span class="idx">' + pad2(i + 1) + '</span><span class="nm2">' + esc(c.chapter) + '</span><span class="mt">' + fmt(c.scenes) + ' 场 · ' + fmt(c.quots) + ' 条</span></div>';
  }
  box.innerHTML =
    '<div class="stets">' +
      statHtml(pk.chapters?.length ?? total, '章') +
      statHtml(pk.scenes ?? 0, '场景') +
      statHtml(pk.quots ?? 0, '条「」台词') +
    '</div>' +
    '<div class="card"><div class="chead"><b>章节</b><span class="muted">' + fmt(total) + ' 章</span><div class="pager">' + pagerHtml(A.chPage, pages, 'chpage') + '</div></div><div class="rows">' + rows + '</div></div>';
  playNums(box);
}

function renderBody1() {
  const box = $('body-1');
  const st = A.st;
  if (!st) { box.innerHTML = ''; return; }
  const t = st.teacher ?? { has: false };
  const prg = st.progress;
  const apiC = st.project?.api ?? {};
  let h = '';
  if (!apiC.baseUrl || !apiC.apiKey) {
    h += '<div class="notice"><span>还没配置 LLM API：到右上角「设置」里填 Base URL 与 API Key；或者直接用上面的「导入 teacher.json」。</span><button data-do="openset" class="ghost">去设置</button></div>';
  }
  if (prg && prg.running) {
    const total = prg.total ?? 0, done = prg.done ?? 0;
    const pc = total ? Math.round(done / total * 100) : 0;
    const logs = prg.log ?? [];
    const lastLog = logs[logs.length - 1] ?? '';
    h += '<div class="card"><div class="chead"><b>LLM 正在逐章标注…</b><span class="muted">' + esc(prg.current ?? '') + '</span></div>' +
      '<div class="runbox"><div class="runline"><span>已处理 <b>' + done + '</b> / ' + total + ' 章</span><span>' + pc + '%</span></div>' +
      '<div class="pbar"><i data-w="' + pc + '"></i></div>' +
      (lastLog ? '<div class="runlog">最近：' + esc(lastLog) + '</div>' : '') +
      '</div></div>';
  }
  if (t.has) {
    const total = t.total ?? 0, lab = t.labeled ?? 0;
    const pc = total ? Math.round(lab / total * 100) : 0;
    const ent = Object.entries(t.speakers ?? {}).sort((a, b) => b[1] - a[1]);
    const top = ent.slice(0, 6);
    const max = top.length ? top[0][1] : 1;
    let sp = '';
    for (const [nm, n] of top) {
      sp += '<div class="spk"><span class="nm3">' + esc(nm) + '</span><span class="tr"><i data-w="' + Math.round(n / max * 100) + '"></i></span><span class="ct">' + fmt(n) + '</span></div>';
    }
    const rest = ent.slice(6).reduce((a, e) => a + e[1], 0);
    h += '<div class="card"><div class="chead"><b>标注结果</b><span class="muted">' + fmt(lab) + ' / ' + fmt(total) + ' 条已标 · ' + pc + '%</span></div>' +
      '<div class="pbar"><i data-w="' + pc + '"></i></div>' +
      '<div class="spks">' + sp + (rest ? '<div class="muted" style="padding-top:6px">其余 ' + (ent.length - 6) + ' 个角色共 ' + fmt(rest) + ' 条</div>' : '') + '</div></div>';
  } else if (!(prg && prg.running)) {
    h += '<div class="empty"><b>还没有标注</b><span>点右上角「开始 LLM 标注」，或导入现成的 teacher.json。</span></div>';
  }
  box.innerHTML = h;
  playBars(box);
}

function renderBody2() {
  const box = $('body-2');
  const ds = A.st?.distil;
  if (!ds || !ds.length) {
    box.innerHTML = emptyHtml('还没有蒸馏结果', '点右上角「开始蒸馏」，逐角汇总台词与说话风格。');
    return;
  }
  const per = 6;
  const pages = Math.max(1, Math.ceil(ds.length / per));
  if (A.chsPage >= pages) A.chsPage = pages - 1;
  if (A.chsPage < 0) A.chsPage = 0;
  const from = A.chsPage * per, to = Math.min(ds.length, from + per);
  let cs = '';
  for (let i = from; i < to; i++) {
    const d = ds[i], s = d.stats ?? {};
    cs += '<div class="chare"><div class="top2"><b>' + esc(d.name) + '</b><span class="pill">' + fmt(d.n) + ' 条</span></div>' +
      '<div class="meta">高置信 ' + fmt(d.hi) + ' 条 · 平均 ' + (s.avg_len ?? 0) + ' 字</div>' +
      '<div class="meta">疑问 ' + (s.question_ratio ?? 0) + '% · 停顿 ' + (s.pause_ratio ?? 0) + '% · 感叹 ' + (s.exclaim_ratio ?? 0) + '% · 短句 ' + (s.short_ratio ?? 0) + '%</div></div>';
  }
  box.innerHTML = '<div class="card" style="flex:1"><div class="chead"><b>角色 <span class="muted">共 ' + ds.length + ' 个</span></b><div class="pager">' + pagerHtml(A.chsPage, pages, 'chspage') + '</div></div><div class="chars">' + cs + '</div></div>';
}

function fillCharsSel() {
  const ds = A.st?.distil ?? [];
  const names = ds.map((d) => d.name);
  for (const id of ['sel-char', 'sel-char2']) {
    const s = $(id);
    const cur = id === 'sel-char' ? A.curChar : A.curChar2;
    s.innerHTML = names.map((n) => '<option value="' + esc(n) + '">' + esc(n) + '</option>').join('');
    s.style.display = names.length ? '' : 'none';
    if (names.includes(cur)) s.value = cur;
    else {
      s.value = names[0] ?? '';
      if (id === 'sel-char') A.curChar = s.value;
      else A.curChar2 = s.value;
    }
  }
}

function renderBody3() {
  const box = $('body-3');
  fillCharsSel();
  const nm = A.curChar || $('sel-char').value;
  if (!nm) { box.innerHTML = emptyHtml('还没有角色', '先完成「③ 逐角蒸馏」。'); return; }
  const sk = (A.st?.skillMap ?? {})[nm];
  let h = '';
  if (sk && sk.has && sk.quality) {
    const q = sk.quality;
    let qs = '';
    (q.results ?? []).forEach((r, i) => {
      qs += '<div class="qi' + (r.ok ? '' : ' bad') + '" style="--i:' + i + '"><span class="mk">' + (r.ok ? '✓' : '✕') + '</span><span class="t"><b>' + esc(r.name) + '</b><small>' + esc(r.detail ?? '') + '</small></span></div>';
    });
    h += '<div class="card"><div class="chead"><b>质量门 · ' + esc(nm) + '</b><span class="pill">' + q.pass + ' / ' + q.of + '</span></div><div class="qgrid">' + qs + '</div></div>';
  } else {
    h += '<div class="empty"><b>还没有为「' + esc(nm) + '」生成 SKILL</b><span>点右上角「生成 SKILL」，然后这里会出现质量门的结果。</span></div>';
  }
  if (A.aud && A.aud.length) {
    const per = 6;
    const pages = Math.max(1, Math.ceil(A.aud.length / per));
    if (A.audPage >= pages) A.audPage = pages - 1;
    if (A.audPage < 0) A.audPage = 0;
    const from = A.audPage * per, to = Math.min(A.aud.length, from + per);
    let rs = '';
    for (let i = from; i < to; i++) {
      const r = A.aud[i];
      const bad = (r.miss ?? []).length;
      rs += '<div class="rowi"><span class="nm2">' + esc(r.name) + '</span><span class="mt">引语 ' + r.ok + '/' + r.phrases + (bad ? '（编造 ' + bad + '）' : '') + ' · 引用 ' + fmt(r.quoted) + '/' + fmt(r.n) + ' · 质量门 ' + esc(r.quality) + '</span></div>';
    }
    h += '<div class="card"><div class="chead"><b>全量现检</b><span class="muted">引语逐条比对原文 · 质量门复检</span><div class="pager">' + pagerHtml(A.audPage, pages, 'audpage') + '</div></div><div class="aud">' + rs + '</div></div>';
  }
  box.innerHTML = h;
}

function renderBody4() {
  const box = $('body-4');
  fillCharsSel();
  const nm = A.curChar2 || $('sel-char2').value;
  if (!nm) { box.innerHTML = emptyHtml('还没有角色', '先完成「③ 逐角蒸馏」。'); return; }
  const has = A.st?.cardMap?.[nm] ?? [];
  const slots = [['ccv3.json', '.ccv3.json'], ['ccv2.json', '.ccv2.json'], ['ooba.json', '.ooba.json'], ['ccv3.png', '.ccv3.png'], ['charx', '.charx']];
  let arts = '';
  for (const [lbl, ext] of slots) {
    const on = has.includes(ext);
    arts += '<div class="art' + (on ? ' on' : '') + '"><span class="tick">' + (on ? '✓' : '·') + '</span><b>' + esc(nm) + '.' + lbl + '</b><small>' + (on ? '已生成' : '未生成') + '</small></div>';
  }
  let right = '';
  if (has.includes('.ccv3.png')) {
    right = '<div class="prevbox"><img src="/api/card/png?slug=' + encodeURIComponent(A.slug) + '&name=' + encodeURIComponent(nm) + '&t=' + Date.now() + '" alt="ccv3.png 预览"><span class="cap">ccv3.png · 角色卡预览</span></div>';
  }
  box.innerHTML = '<div class="artwrap"><div class="arts">' + arts + '</div>' + right + '</div>';
}

/* ---------- 状态读取 ---------- */

function renderAll() {
  renderProjects();
  renderBody0();
  renderBody1();
  renderBody2();
  renderBody3();
  renderBody4();
  renderStepper();
  renderNav();
}

async function refreshProjects() {
  const j = await api('projects');
  A.projects = j.projects ?? [];
  if (!A.slug && A.projects.length) {
    A.slug = A.projects[0].slug;
    renderProjects();
    await loadState(true);
    return;
  }
  renderProjects();
}

async function loadState(resetStage = false) {
  if (!A.slug) return;
  const st = await api('state?slug=' + encodeURIComponent(A.slug));
  if (!st.ok) { toast('读取项目失败：' + (st.error ?? ''), 'bad'); return; }
  A.st = st;
  $('prjname').textContent = st.project?.name ?? A.slug;
  $('workname').textContent = st.project?.work ? '《' + st.project.work + '》' : '';
  renderAll();
  if (resetStage || !stStepOpen(A.stage)) showStage(autoStage(), false);
  else showStage(A.stage, false);
}

async function selectProject(slug) {
  if (!slug || slug === A.slug) return;
  A.slug = slug;
  A.chPage = 0; A.chsPage = 0; A.aud = null; A.curChar = ''; A.curChar2 = '';
  renderProjects();
  await loadState(true);
}

/* ---------- 动作 ---------- */

async function doSplit() {
  if (!A.slug) return;
  await runBtn($('btn-split'), '切分中…', async () => {
    const j = await api('split', { slug: A.slug });
    if (!j.ok) throw new Error(j.error ?? '切分失败');
    A.chPage = 0;
    await loadState();
    toast('已切分：' + (j.summary?.chapters?.length ?? 0) + ' 章 / ' + fmt(j.summary?.scenes) + ' 场景 / ' + fmt(j.summary?.quots) + ' 条台词', 'ok');
    refreshProjects();
  });
}

function startPoll() {
  stopPoll();
  A.poll = setInterval(async () => {
    if (!A.slug) return;
    try {
      const j = await api('teacher/progress?slug=' + encodeURIComponent(A.slug));
      if (j.ok && j.progress) {
        A.st = A.st ?? {};
        A.st.progress = j.progress;
        if (A.stage === 1) renderBody1();
      }
    } catch {}
  }, 600);
}
function stopPoll() {
  if (A.poll) { clearInterval(A.poll); A.poll = null; }
}

async function doLlm() {
  if (!A.slug) return;
  const apiC = A.st?.project?.api ?? {};
  if (!apiC.baseUrl || !apiC.apiKey) {
    toast('先在「设置」里填 Base URL 和 API Key', 'bad');
    openSet();
    return;
  }
  startPoll();
  await runBtn($('btn-llm'), '标注中…', async () => {
    const j = await api('teacher/run', { slug: A.slug, api: apiC });
    if (!j.ok) throw new Error(j.error ?? '标注失败');
    const s = j.status ?? {};
    toast('标注完成：' + fmt(s.labeled) + ' / ' + fmt(s.total) + ' 条已标', 'ok');
    stopPoll();
    A.st.progress = null;
    await loadState();
    refreshProjects();
  });
  stopPoll();
  await loadState();
}

async function doImport() {
  const f = $('tfile').files[0];
  if (!f) return;
  await runBtn($('btn-tpick'), '导入中…', async () => {
    const j = await api('teacher/import', { slug: A.slug, data: await f.text() });
    if (!j.ok) throw new Error(j.error ?? '导入失败');
    toast('已导入 teacher.json：' + fmt(j.labeled) + ' / ' + fmt(j.quotes) + ' 条已标', 'ok');
    await loadState();
    refreshProjects();
  });
  $('tfile').value = '';
}

async function doDistill() {
  if (!A.slug) return;
  await runBtn($('btn-distill'), '蒸馏中…', async () => {
    const j = await api('distill', { slug: A.slug });
    if (!j.ok) throw new Error(j.error ?? '蒸馏失败');
    A.chsPage = 0;
    await loadState();
    toast('已蒸馏 ' + (j.distil?.length ?? 0) + ' 个角色', 'ok');
    refreshProjects();
  });
}

async function doSkill() {
  const nm = $('sel-char').value;
  if (!nm) return;
  await runBtn($('btn-skill'), '生成中…', async () => {
    const j = await api('skell', { slug: A.slug, name: nm });
    if (!j.ok) throw new Error(j.error ?? '生成失败');
    A.curChar = nm;
    await loadState();
    toast('已生成 ' + nm + ' 的 SKILL（质量门 ' + (j.quality?.pass ?? '?') + '/' + (j.quality?.of ?? '?') + '）', 'ok');
    refreshProjects();
  });
}

async function doRead() {
  const nm = $('sel-char').value;
  if (!nm) return;
  await runBtn($('btn-read'), '读取中…', async () => {
    const j = await api('skell/read', { slug: A.slug, name: nm });
    if (!j.ok) throw new Error(j.error ?? '还没有生成 SKILL');
    openDrawer('SKILL.md · ' + nm, j.md ?? '');
  });
}

async function doAudit() {
  if (!A.slug) return;
  await runBtn($('btn-audit'), '现检中…', async () => {
    const j = await api('audit', { slug: A.slug });
    if (!j.ok) throw new Error(j.error ?? '现检失败');
    A.aud = j.rows ?? [];
    A.audPage = 0;
    renderBody3();
    toast('全量现检完成', 'ok');
  });
}

async function doCard() {
  const nm = $('sel-char2').value;
  if (!nm) return;
  await runBtn($('btn-card'), '导出中…', async () => {
    const j = await api('card', { slug: A.slug, name: nm });
    if (!j.ok) throw new Error(j.error ?? '导出失败');
    A.curChar2 = nm;
    await loadState();
    toast('已导出 ' + nm + ' 的角色卡（' + (j.files?.length ?? 0) + ' 个文件）', 'ok');
    refreshProjects();
  });
}

/* ---------- 抽屉 ---------- */

function openDrawer(title, text) {
  $('dtitle').textContent = title;
  A.raw.lines = String(text ?? '').split(/\n/);
  A.raw.page = 0;
  renderDrawer();
  $('drawer').className = 'drawer on';
  $('scrim').className = 'scrim on';
}
function renderDrawer() {
  const ln = A.raw.lines, per = A.raw.per;
  const pages = Math.max(1, Math.ceil(ln.length / per));
  if (A.raw.page >= pages) A.raw.page = pages - 1;
  if (A.raw.page < 0) A.raw.page = 0;
  const a = A.raw.page * per, b = Math.min(ln.length, a + per);
  $('dpre').textContent = ln.slice(a, b).join('\n');
  $('dmeta').textContent = '共 ' + ln.length + ' 行';
  $('dpage-lbl').textContent = (A.raw.page + 1) + ' / ' + pages;
  $('dpage-prev').disabled = A.raw.page <= 0;
  $('dpage-next').disabled = A.raw.page >= pages - 1;
}
function closeDrawer() {
  $('drawer').className = 'drawer';
  $('scrim').className = 'scrim';
}
function rawPayload() {
  const st = A.st ?? {};
  if (A.stage === 0) return { step: '切分', pack: st.pack };
  if (A.stage === 1) return { step: '教师标注', teacher: st.teacher, progress: st.progress };
  if (A.stage === 2) return { step: '逐角蒸馏', distil: st.distil };
  if (A.stage === 3) return { step: 'SKILL 与质量门', skillMap: st.skillMap };
  return { step: '导出产物', cardMap: st.cardMap };
}
function openRaw() {
  if (!A.st) return;
  openDrawer('原始数据 · ' + STEPS[A.stage].k, JSON.stringify(rawPayload(), null, 1));
}

/* ---------- 弹层 ---------- */

function openModal(id) { $(id).className = 'modal on'; }
function closeModal(id) { $(id).className = 'modal'; }

function openSet() {
  const cfg = A.st?.project?.api ?? {};
  $('f-baseurl').value = cfg.baseUrl ?? '';
  $('f-apikey').value = cfg.apiKey ?? '';
  $('f-model').value = cfg.model ?? '';
  openModal('modal-set');
  setSetTab(A.lastSetTab || 'model');
  syncLookControls();
  setTimeout(() => { if ((A.lastSetTab || 'model') === 'model') $('f-baseurl').focus(); }, 260);
}
async function saveSet() {
  if (!A.slug) { toast('先选择一个项目', 'bad'); return; }
  await runBtn($('btn-set-save'), '保存中…', async () => {
    const j = await api('project/api', { slug: A.slug, api: { baseUrl: $('f-baseurl').value.trim(), apiKey: $('f-apikey').value.trim(), model: $('f-model').value.trim() } });
    if (!j.ok) throw new Error(j.error ?? '保存失败');
    closeModal('modal-set');
    toast('已保存 LLM API 设置', 'ok');
    await loadState();
  });
}
function openNew() {
  $('f-pname').value = '';
  $('f-pwork').value = '';
  $('f-pfile').value = '';
  openModal('modal-new');
}
async function doCreate() {
  await runBtn($('btn-create'), '创建并切分…', async () => {
    const f = $('f-pfile').files[0];
    if (!f) throw new Error('先选一份 txt 原文');
    const text = await f.text();
    const roles = $('f-proles').value.split(/\n/).map((l) => l.trim()).filter(Boolean).map((l) => { const p = l.split(/\s+/); return { name: p[0], aliases: p.slice(1) }; });
    const name = $('f-pname').value.trim() || f.name.replace(/\.\w+$/, '');
    const j = await api('project/create', { name, work: $('f-pwork').value.trim() || name, roles, text });
    if (!j.ok) throw new Error(j.error ?? '创建失败');
    A.slug = j.slug;
    const s = await api('split', { slug: j.slug });
    if (!s.ok) throw new Error(s.error ?? '切分失败');
    closeModal('modal-new');
    A.chPage = 0; A.chsPage = 0; A.aud = null; A.curChar = ''; A.curChar2 = '';
    await refreshProjects();
    await loadState(true);
    toast('已创建并切分：' + (s.summary?.chapters?.length ?? 0) + ' 章 / ' + fmt(s.summary?.scenes) + ' 场景 / ' + fmt(s.summary?.quots) + ' 条台词', 'ok');
  });
}

/* ---------- 事件 ---------- */

const DO = {
  openset: () => openSet(),
  prjpage: (el) => { A.prjPage += Number(el.getAttribute('data-d')); renderProjects(); },
  chpage: (el) => { A.chPage += Number(el.getAttribute('data-d')); renderBody0(); playNums($('body-0')); },
  chspage: (el) => { A.chsPage += Number(el.getAttribute('data-d')); renderBody2(); },
  audpage: (el) => { A.audPage += Number(el.getAttribute('data-d')); renderBody3(); },
};

function onStepClick(i, el) {
  if (!stStepOpen(i)) {
    el.className += ' sake';
    setTimeout(() => { el.className = el.className.replace(' sake', ''); }, 360);
    toast(needText(i), 'info');
    return;
  }
  showStage(i);
}

document.body.onclick = (ev) => {
  const ce = ev.target.closest?.('[data-close]');
  if (ce) { closeModal(ce.getAttribute('data-close')); return; }
  const pr = ev.target.closest?.('[data-prj]');
  if (pr) { selectProject(pr.getAttribute('data-prj')); return; }
  const stp = ev.target.closest?.('[data-step]');
  if (stp) { onStepClick(Number(stp.getAttribute('data-step')), stp); return; }
  const el = ev.target.closest?.('[data-do]');
  if (el) { const fn = DO[el.getAttribute('data-do')]; if (fn) fn(el, ev); }
};
document.onkeydown = (ev) => {
  if (ev.key === 'Esc' || ev.key === 'Escape') {
    closeDrawer();
    for (const m of ['modal-set', 'modal-new', 'modal-about']) closeModal(m);
  }
};

$('btn-refresh').onclick = async () => { await runBtn($('btn-refresh'), '刷新中…', async () => { await refreshProjects(); await loadState(); toast('已刷新', 'ok'); }); };
$('btn-newprj').onclick = openNew;
$('btn-about').onclick = () => openModal('modal-about');
$('btn-set').onclick = openSet;
$('btn-split').onclick = doSplit;
$('btn-llm').onclick = doLlm;
$('btn-tpick').onclick = () => $('tfile').click();
$('tfile').onchange = doImport;
$('btn-distill').onclick = doDistill;
$('btn-skill').onclick = doSkill;
$('btn-read').onclick = doRead;
$('btn-audit').onclick = doAudit;
$('btn-card').onclick = doCard;
$('btn-set-save').onclick = saveSet;
$('btn-create').onclick = doCreate;
$('sel-char').onchange = () => { A.curChar = $('sel-char').value; renderBody3(); };
$('sel-char2').onchange = () => { A.curChar2 = $('sel-char2').value; renderBody4(); };
$('btn-prev').onclick = () => showStage(A.stage - 1);
$('btn-next').onclick = () => { if (stStepOpen(A.stage + 1)) showStage(A.stage + 1); };
$('btn-raw').onclick = openRaw;
$('dclose').onclick = closeDrawer;
$('scrim').onclick = closeDrawer;
$('dpage-prev').onclick = () => { A.raw.page -= 1; renderDrawer(); };
$('dpage-next').onclick = () => { A.raw.page += 1; renderDrawer(); };

/* ---------- 起飞 ---------- */
renderStepper();
renderNav();
showStage(0, false);
(async () => { await refreshProjects(); })();

/* ============================================================
   v0.3 · 主题 / 背景系统 / 命令面板 / 设置两栏
   ============================================================ */

const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
};
function prefersReducedMotion() {
  try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
}

/* ---------- 主题 ---------- */
function effectiveDark(mode) {
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  try { return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); } catch (e) { return false; }
}
function applyTheme(mode) {
  const m = (mode === 'light' || mode === 'dark' || mode === 'auto') ? mode : (A.themeMode || 'auto');
  A.themeMode = m;
  LS.set('athanor.theme', m);
  const dark = effectiveDark(m);
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  document.querySelectorAll('#seg-theme button').forEach((b) => b.classList.toggle('on', b.getAttribute('data-th') === m));
}
function cycleTheme() {
  const order = ['light', 'dark', 'auto'];
  const i = order.indexOf(A.themeMode || 'auto');
  const nx = order[(i + 1) % order.length];
  applyTheme(nx);
  toast('主题：' + ({ light: '亮色', dark: '暗色', auto: '跟随系统' })[nx], 'info');
}

/* ---------- 背景系统（13 款 preset + 自定义） ---------- */
const BG_LIST = [
  { id: 'paper', name: '纸纹', kind: 'css' },
  { id: 'mist', name: '晨雾', kind: 'css' },
  { id: 'ink', name: '墨晕', kind: 'css' },
  { id: 'aurora', name: '极光', kind: 'css' },
  { id: 'silk', name: '丝缎', kind: 'css' },
  { id: 'haze', name: '烟霞', kind: 'css' },
  { id: 'sand', name: '流沙', kind: 'css' },
  { id: 'beam', name: '天光', kind: 'css' },
  { id: 'mesh', name: '弥散', kind: 'css' },
  { id: 'firefly', name: '流萤', kind: 'cv' },
  { id: 'stars', name: '星幕', kind: 'cv' },
  { id: 'flow', name: '汇流', kind: 'cv' },
  { id: 'grid', name: '点阵', kind: 'css' },
];

const BG_ART = {
  firefly(ctx, w, h, t) {
    const N = 70;
    for (let i = 0; i < N; i++) {
      const sx = ((i * 97.13) % 100) / 100;
      const sy = ((i * 57.71 + 13) % 100) / 100;
      const x = ((((sx + Math.sin(t * 0.12 + i) * 0.05) % 1) + 1) % 1) * w;
      const y = ((((sy - t * 0.008 * (0.4 + (i % 5) / 6)) % 1) + 1) % 1) * h;
      const r = 1 + ((i * 31) % 7) * 0.35;
      let a = 0.35 + 0.35 * Math.sin(t * (0.6 + (i % 9) * 0.07) + i * 1.7);
      if (a < 0.04) a = 0.04;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 7);
      g.addColorStop(0, 'rgba(255, 222, 130,' + a.toFixed(2) + ')');
      g.addColorStop(0.35, 'rgba(255, 200, 90,' + (a * 0.35).toFixed(2) + ')');
      g.addColorStop(1, 'rgba(255, 200, 90, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r * 7, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  stars(ctx, w, h, t) {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    const N = 120;
    for (let i = 0; i < N; i++) {
      const x = (((i * 73.31) % 100) / 100) * w;
      const y = (((i * 39.17 + 7) % 100) / 100) * h;
      const s = 0.8 + ((i * 13) % 5) * 0.35;
      const tw = Math.max(0.05, 0.35 + 0.35 * Math.sin(t * (0.5 + (i % 7) * 0.13) + i));
      ctx.fillStyle = dark ? 'rgba(214, 226, 255,' + tw.toFixed(2) + ')' : 'rgba(64, 82, 140,' + (tw * 0.6).toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(x, y, s, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  flow(ctx, w, h, t, st) {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    const N = 260;
    const pts = [];
    for (let i = 0; i < N; i++) {
      const bx = (((i * 61.7 + 3) % 100) / 100) * w;
      const by = (((i * 37.3 + 11) % 100) / 100) * h;
      const x = bx + Math.sin(t * 0.18 + i * 0.7) * w * 0.05 + Math.cos(t * 0.11 + i * 1.7) * w * 0.025;
      const y = by + Math.cos(t * 0.15 + i * 1.3) * h * 0.05 + Math.sin(t * 0.09 + i * 0.4) * h * 0.025;
      pts.push({ x: ((x % w) + w) % w, y: ((y % h) + h) % h });
    }
    const rgb = dark ? '150, 175, 255' : '61, 84, 199';
    const D = Math.min(w, h) * 0.12;
    ctx.lineWidth = 1;
    for (let i = 0; i < N; i += 2) {
      const p = pts[i];
      for (let j = i + 1; j < N; j += 3) {
        const q = pts[j];
        const dx = p.x - q.x, dy = p.y - q.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < D * D) {
          const a = (1 - Math.sqrt(d2) / D) * 0.28;
          ctx.strokeStyle = 'rgba(' + rgb + ',' + a.toFixed(3) + ')';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.stroke();
        }
      }
    }
    for (let i = 0; i < N; i++) {
      const p = pts[i];
      ctx.fillStyle = dark ? 'rgba(180, 198, 255, .7)' : 'rgba(61, 84, 199, .55)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (st && st.ripples && st.ripples.length) {
      for (const r of st.ripples) {
        const age = t - r.t;
        if (age < 0 || age > 1.6) continue;
        const rad = age * Math.max(w, h) * 0.16;
        const a = Math.max(0, 1 - age / 1.6) * 0.7;
        ctx.strokeStyle = 'rgba(' + rgb + ',' + a.toFixed(2) + ')';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  },
};

const bgState = { id: 'paper', raf: 0, last: 0, t: 0, ripples: [] };
let BG_INT = 60, BG_MOTION = true, BG_CUSTOM = '';

function isCanvasBg(id) { return BG_LIST.some((b) => b.id === id && b.kind === 'cv'); }
function bgCanvasEl() { return document.getElementById('bgc'); }
function sizeBgCanvas() {
  const c = bgCanvasEl();
  if (!c) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  c._w = w; c._h = h; c._dpr = dpr;
}
function drawBgOnce() {
  const c = bgCanvasEl();
  const art = BG_ART[bgState.id];
  if (!c || !art) return;
  const ctx = c.getContext('2d');
  if (!ctx) return;
  const w = c._w || window.innerWidth, h = c._h || window.innerHeight;
  ctx.setTransform(c._dpr || 1, 0, 0, c._dpr || 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  art(ctx, w, h, bgState.t || 3.2, bgState);
}
function stopBg() {
  if (bgState.raf) cancelAnimationFrame(bgState.raf);
  bgState.raf = 0;
}
function bgTick(ts) {
  bgState.raf = requestAnimationFrame(bgTick);
  if (ts - bgState.last < 32) return; // 30fps 上限
  bgState.last = ts;
  bgState.t = ts / 1000;
  drawBgOnce();
  if (bgState.ripples && bgState.ripples.length) bgState.ripples = bgState.ripples.filter((r) => bgState.t - r.t < 1.7);
}
function startBg() {
  const c = bgCanvasEl();
  stopBg();
  if (!c || !isCanvasBg(bgState.id)) { if (c) c.style.display = 'none'; return; }
  c.style.display = 'block';
  sizeBgCanvas();
  bgState.last = 0;
  if (!BG_MOTION || prefersReducedMotion() || document.hidden || typeof requestAnimationFrame !== 'function') {
    bgState.t = 3.2;
    drawBgOnce();
    return;
  }
  bgState.raf = requestAnimationFrame(bgTick);
}
function applyBg(id) {
  const el = $('bg');
  if (!el) return;
  let item = BG_LIST.filter((b) => b.id === id)[0];
  const custom = id === 'custom' && BG_CUSTOM;
  if (custom) item = { id: 'custom', name: '自定义图片', kind: 'img' };
  if (!item) item = BG_LIST[0];
  bgState.id = item.id;
  el.style.backgroundImage = custom ? 'url("' + BG_CUSTOM + '")' : '';
  el.className = custom ? 'bgsc bg-custom' : ('bgsc scene-' + item.id);
  el.style.opacity = (BG_INT / 100).toFixed(2);
  if (item.kind !== 'cv') {
    const c = bgCanvasEl();
    if (c) c.style.display = 'none';
    stopBg();
  } else {
    startBg();
  }
  const now = $('bg-now');
  if (now) now.textContent = custom ? item.name : ('· ' + item.name);
  refreshTileSel();
}
function setBg(id) { LS.set('athanor.bg', id); applyBg(id); }
function setBgIntensity(v) {
  BG_INT = Math.max(0, Math.min(100, Number(v) || 0));
  LS.set('athanor.bgIntensity', String(BG_INT));
  const el = $('bg');
  if (el) el.style.opacity = (BG_INT / 100).toFixed(2);
  const r = $('bg-range');
  if (r) r.value = BG_INT;
  const l = $('bg-range-lbl');
  if (l) l.textContent = BG_INT + '%';
}
function setBgMotion(on) {
  BG_MOTION = !!on;
  LS.set('athanor.bgMotion', on ? '1' : '0');
  document.body.classList.toggle('bg-static', !BG_MOTION);
  const m = $('bg-motion');
  if (m) m.checked = BG_MOTION;
  if (isCanvasBg(bgState.id)) startBg();
}
function drawMiniCanvases(root) {
  root.querySelectorAll('canvas.bgmini').forEach((cv) => {
    const art = BG_ART[cv.getAttribute('data-art')];
    const ctx = cv.getContext && cv.getContext('2d');
    if (!art || !ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, 164, 104);
    try { art(ctx, 164, 104, 3.2, { ripples: [] }); } catch (e) {}
  });
}
function refreshTileSel() {
  document.querySelectorAll('#bg-grid .bgtile').forEach((t) => t.classList.toggle('on', t.getAttribute('data-bgid') === bgState.id));
}
function buildBgGrid() {
  const grid = $('bg-grid');
  if (!grid || grid.childElementCount > 0) return;
  let h = '';
  for (const b of BG_LIST) {
    h += '<button class="bgtile" data-bgid="' + b.id + '" title="' + esc(b.name) + '">' +
      '<span class="bgsc scene-' + b.id + '">' +
      (b.kind === 'cv' ? '<canvas class="bgmini" width="164" height="104" data-art="' + b.id + '"></canvas>' : '') +
      '</span><span class="bglbl">' + esc(b.name) + '</span></button>';
  }
  h += '<button class="bgtile" data-bgid="custom" title="自定义图片"><span class="bgsc bg-custom-mini"></span><span class="bglbl">自定义</span></button>';
  grid.innerHTML = h;
  drawMiniCanvases(grid);
  grid.querySelectorAll('.bgtile').forEach((t) => {
    t.onclick = () => {
      const id = t.getAttribute('data-bgid');
      if (id === 'custom') {
        if (BG_CUSTOM) setBg('custom');
        else { const f = $('bg-file'); if (f) f.click(); }
      } else {
        setBg(id);
      }
      refreshTileSel();
    };
  });
  refreshTileSel();
}
function syncLookControls() {
  const m = A.themeMode || 'auto';
  document.querySelectorAll('#seg-theme button').forEach((b) => b.classList.toggle('on', b.getAttribute('data-th') === m));
  const r = $('bg-range');
  if (r) r.value = BG_INT;
  const l = $('bg-range-lbl');
  if (l) l.textContent = BG_INT + '%';
  const mo = $('bg-motion');
  if (mo) mo.checked = BG_MOTION;
  const now = $('bg-now');
  if (now) {
    const it = BG_LIST.filter((b) => b.id === bgState.id)[0];
    now.textContent = it ? ('· ' + it.name) : '· 自定义图片';
  }
  refreshTileSel();
}
function setSetTab(name) {
  A.lastSetTab = name;
  document.querySelectorAll('.settabs .settab').forEach((b) => b.classList.toggle('on', b.getAttribute('data-tab') === name));
  document.querySelectorAll('.setpane .settab-panel').forEach((p) => p.classList.toggle('act', p.getAttribute('data-pane') === name));
  if (name === 'look') { buildBgGrid(); syncLookControls(); }
  if (name === 'data') { const s = $('set-slug'); if (s) s.textContent = A.slug || '—'; }
}

/* ---------- 命令面板 ---------- */
const CMD_CATS = ['all', '步骤', '动作', '项目', '角色', '外观'];
const CmdState = { cat: 'all', q: '', idx: 0, list: [] };

function cmdItems() {
  const out = [];
  for (let i = 0; i < 5; i++) {
    const s = STEPS[i];
    out.push({
      cat: '步骤', label: '跳到：' + s.k, hint: '第 ' + (i + 1) + ' / 5 步',
      run: () => { closeModal('modal-cmd'); if (stStepOpen(i)) showStage(i); else toast(needText(i), 'info'); },
    });
  }
  out.push({ cat: '动作', label: '重新切分', hint: '当前项目', run: () => { closeModal('modal-cmd'); doSplit(); } });
  out.push({ cat: '动作', label: '开始 LLM 标注', hint: '② 教师标注', run: () => { closeModal('modal-cmd'); doLlm(); } });
  out.push({ cat: '动作', label: '开始逐角蒸馏', hint: '③ 逐角蒸馏', run: () => { closeModal('modal-cmd'); doDistill(); } });
  out.push({ cat: '动作', label: '生成 SKILL', hint: '④ SKILL', run: () => { closeModal('modal-cmd'); doSkill(); } });
  out.push({ cat: '动作', label: '查看 SKILL.md', hint: '④ SKILL', run: () => { closeModal('modal-cmd'); doRead(); } });
  out.push({ cat: '动作', label: '全量现检', hint: '④ SKILL', run: () => { closeModal('modal-cmd'); doAudit(); } });
  out.push({ cat: '动作', label: '导出角色卡', hint: '⑤ 导出', run: () => { closeModal('modal-cmd'); doCard(); } });
  out.push({ cat: '动作', label: '查看原始数据', hint: '当前步骤', run: () => { closeModal('modal-cmd'); openRaw(); } });
  out.push({ cat: '动作', label: '刷新项目列表', hint: '重新读取磁盘', run: () => { closeModal('modal-cmd'); $('btn-refresh').click(); } });
  out.push({ cat: '动作', label: '新建项目', hint: '读取 txt 并切分', run: () => { closeModal('modal-cmd'); openNew(); } });
  out.push({ cat: '动作', label: '打开设置', hint: '模型 / 外观 / 数据', run: () => { closeModal('modal-cmd'); openSet(); } });
  out.push({ cat: '动作', label: '关于 Athanor', hint: '', run: () => { closeModal('modal-cmd'); openModal('modal-about'); } });
  for (const p of (A.projects || [])) {
    out.push({
      cat: '项目', label: '切换项目：' + (p.name || p.slug), hint: (p.work || '') + ' · ' + p.slug,
      run: () => { closeModal('modal-cmd'); selectProject(p.slug); },
    });
  }
  for (const d of ((A.st && A.st.distil) || [])) {
    out.push({
      cat: '角色', label: '查看角色：' + d.name, hint: fmt(d.n) + ' 条台词',
      run: () => { closeModal('modal-cmd'); A.curChar = d.name; if (stStepOpen(3)) { showStage(3); renderBody3(); } },
    });
  }
  out.push({ cat: '外观', label: '主题：亮色', hint: '', run: () => { closeModal('modal-cmd'); applyTheme('light'); } });
  out.push({ cat: '外观', label: '主题：暗色', hint: '', run: () => { closeModal('modal-cmd'); applyTheme('dark'); } });
  out.push({ cat: '外观', label: '主题：跟随系统', hint: '', run: () => { closeModal('modal-cmd'); applyTheme('auto'); } });
  out.push({ cat: '外观', label: '切换主题（循环）', hint: '亮 / 暗 / 跟随', run: () => { closeModal('modal-cmd'); cycleTheme(); } });
  out.push({ cat: '外观', label: '切换下一款背景', hint: '13 款 + 自定义', run: () => { closeModal('modal-cmd'); nextBg(); } });
  return out;
}
function nextBg() {
  const i = BG_LIST.findIndex((b) => b.id === bgState.id);
  const nx = BG_LIST[(i + 1 + BG_LIST.length) % BG_LIST.length];
  if (nx) { setBg(nx.id); toast('背景：' + nx.name, 'info'); }
}
function cmdRender() {
  const q = (CmdState.q || '').trim().toLowerCase();
  const list = cmdItems().filter((it) => (CmdState.cat === 'all' || it.cat === CmdState.cat) && (!q || (it.label + ' ' + (it.hint || '')).toLowerCase().indexOf(q) >= 0));
  CmdState.list = list;
  if (CmdState.idx >= list.length) CmdState.idx = Math.max(0, list.length - 1);
  if (CmdState.idx < 0) CmdState.idx = 0;
  let h = '';
  let lastCat = '';
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    if (it.cat !== lastCat) { h += '<div class="cmdgrp">' + esc(it.cat) + '</div>'; lastCat = it.cat; }
    h += '<div class="cmditem' + (i === CmdState.idx ? ' on' : '') + '" data-cmd-i="' + i + '"><span class="ci-t">' + esc(it.label) + '</span>' +
      (it.hint ? '<span class="ci-h">' + esc(it.hint) + '</span>' : '') + '</div>';
  }
  if (!list.length) h = '<div class="cmdempty">没有匹配的命令</div>';
  $('cmd-results').innerHTML = h;
  document.querySelectorAll('#cmd-cats .cmdcat').forEach((c) => c.classList.toggle('on', c.getAttribute('data-cat') === CmdState.cat));
  const on = $('cmd-results').querySelector('.cmditem.on');
  if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' });
}
function cmdRunIdx(i) { const it = CmdState.list[i]; if (it) it.run(); }
function openCmd() {
  openModal('modal-cmd');
  CmdState.q = ''; CmdState.idx = 0; CmdState.cat = 'all';
  const inp = $('cmd-input');
  if (inp) { inp.value = ''; setTimeout(() => inp.focus(), 50); }
  cmdRender();
}

/* ---------- 绑定与初始化 ---------- */
(function bindV03() {
  const cmdBtn = $('btn-cmd');
  if (cmdBtn) cmdBtn.onclick = openCmd;
  const thBtn = $('btn-theme');
  if (thBtn) thBtn.onclick = cycleTheme;
  document.querySelectorAll('#seg-theme button').forEach((b) => { b.onclick = () => applyTheme(b.getAttribute('data-th')); });
  document.querySelectorAll('.settabs .settab').forEach((b) => { b.onclick = () => setSetTab(b.getAttribute('data-tab')); });
  const rng = $('bg-range');
  if (rng) rng.oninput = () => setBgIntensity(rng.value);
  const mo = $('bg-motion');
  if (mo) mo.onchange = () => setBgMotion(mo.checked);
  const bf = $('bg-file');
  if (bf) bf.onchange = (ev) => {
    const f = ev.target.files && ev.target.files[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      const d = String(rd.result || '');
      if (d.length > 3200000) { toast('图片太大（>3MB），换小一点的', 'bad'); return; }
      BG_CUSTOM = d;
      LS.set('athanor.bgCustom', d);
      setBg('custom');
      refreshTileSel();
      toast('已应用自定义背景', 'ok');
    };
    rd.readAsDataURL(f);
  };
  const bc = $('btn-bg-clear');
  if (bc) bc.onclick = () => {
    BG_CUSTOM = '';
    LS.set('athanor.bgCustom', '');
    if (bgState.id === 'custom') setBg('paper');
    refreshTileSel();
    toast('已清除自定义背景', 'ok');
  };
  const rl = $('btn-reset-look');
  if (rl) rl.onclick = () => {
    applyTheme('auto');
    BG_CUSTOM = '';
    LS.set('athanor.bgCustom', '');
    setBg('paper');
    setBgIntensity(60);
    setBgMotion(true);
    syncLookControls();
    toast('已恢复默认外观', 'ok');
  };
  const inp = $('cmd-input');
  if (inp) {
    inp.oninput = () => { CmdState.q = inp.value; CmdState.idx = 0; cmdRender(); };
    inp.onkeydown = (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); CmdState.idx = Math.min(Math.max(0, CmdState.list.length - 1), CmdState.idx + 1); cmdRender(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); CmdState.idx = Math.max(0, CmdState.idx - 1); cmdRender(); }
      else if (e.key === 'Enter') { e.preventDefault(); cmdRunIdx(CmdState.idx); }
      else if (e.key === 'Tab') { e.preventDefault(); const i = CMD_CATS.indexOf(CmdState.cat); CmdState.cat = CMD_CATS[(i + 1) % CMD_CATS.length]; CmdState.idx = 0; cmdRender(); }
    };
  }
  const res = $('cmd-results');
  if (res) res.onclick = (ev) => {
    let el = ev.target;
    while (el && el !== res) {
      if (el.classList && el.classList.contains('cmditem')) { cmdRunIdx(Number(el.getAttribute('data-cmd-i'))); return; }
      el = el.parentNode;
    }
  };
  document.querySelectorAll('#cmd-cats .cmdcat').forEach((c) => {
    c.onclick = () => { CmdState.cat = c.getAttribute('data-cat'); CmdState.idx = 0; cmdRender(); };
  });
  document.addEventListener('keydown', (ev) => {
    const tg = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : '';
    const typing = tg === 'input' || tg === 'textarea' || tg === 'select';
    if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'k' || ev.key === 'K')) { ev.preventDefault(); openCmd(); return; }
    if (ev.key === '/' && !typing) { ev.preventDefault(); openCmd(); return; }
    if (ev.key === 'Escape' || ev.key === 'Esc') { closeModal('modal-cmd'); return; }
  });
  window.addEventListener('pointerdown', (ev) => {
    if (bgState.id === 'flow' && BG_MOTION) {
      bgState.ripples.push({ x: ev.clientX, y: ev.clientY, t: bgState.t || 0 });
      if (bgState.ripples.length > 6) bgState.ripples.shift();
    }
  }, { passive: true });
  let rz = 0;
  window.addEventListener('resize', () => {
    clearTimeout(rz);
    rz = setTimeout(() => { if (isCanvasBg(bgState.id)) startBg(); }, 180);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopBg();
    else if (isCanvasBg(bgState.id)) startBg();
  });
  try {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq && mq.addEventListener) mq.addEventListener('change', () => { if ((A.themeMode || 'auto') === 'auto') applyTheme('auto'); });
  } catch (e) {}
})();

function initLook() {
  applyTheme(LS.get('athanor.theme', 'auto'));
  let n = Number(LS.get('athanor.bgIntensity', '60'));
  if (isNaN(n)) n = 60;
  BG_INT = Math.max(0, Math.min(100, n));
  BG_MOTION = LS.get('athanor.bgMotion', '1') !== '0';
  BG_CUSTOM = LS.get('athanor.bgCustom', '') || '';
  document.body.classList.toggle('bg-static', !BG_MOTION);
  const saved = LS.get('athanor.bg', 'paper');
  applyBg(saved === 'custom' && !BG_CUSTOM ? 'paper' : saved);
  const el = $('bg');
  if (el) el.style.opacity = (BG_INT / 100).toFixed(2);
}
initLook();
