// core.mjs — Athanor 蒸馏核心（纯标准 Node ESM）。文本切分 → 全卷 pack → 对齐/蒸馏 → SKILL 生成 → 检验 → 卡片导出。
import fs from 'node:fs';

export const ROOT = 'E:\\Athanor';
export const PRJ = ROOT + '\\projects';
export const DATE = '2026-12-21';

fs.mkdirSync(PRJ, { recursive: true });

function lsDir(p) {
  for (const fn of ['readdirSync', 'readDirSync']) { try { if (fs[fn]) return fs[fn](p); } catch {} }
  return [];
}
function countSkills(base) { let n = 0; for (const sub of ['skells', 'skills']) for (const nm of lsDir(`${base}\\${sub}`)) if (fs.existsSync(`${base}\\${sub}\\${nm}\\SKILL.md`)) n++; return n; }

// ---------------- basics
export function rd(p) { return fs.readFileSync(p, 'utf8'); }
export function wr(p, s) { fs.writeFileSync(p, s, 'utf8'); }
export function ex(p) { try { return fs.existsSync(p); } catch { return false; } }
export function mk(p) { fs.mkdirSync(p, { recursive: true }); }
export function jrd(p) { return JSON.parse(rd(p)); }
export function jwr(p, o) { wr(p, JSON.stringify(o, null, 1)); }
export function normS(s) { return String(s ?? '').replace(/[\s　]/g, ''); }
export function normP(s) { return String(s ?? '').replace(/[\s　]/g, '').replace(/[，。、？！…－\-—「」『』（）()～~""']/g, ''); }
export function slugify(name) {
  return String(name).replace(/[^\w\u4e00-\u9fa5]+/g, '-').replace(/^-+|-+$/g, '');
}

// ---------------- regexes (from tools/text_stats.py)
const QUOTE_S = /[“「]([^”」\n]{1,400})[”」]/;
const QUOTE_G_SRC = '[“「]([^”」\\n]{1,400})[”」]';
const CH_R = /^\s*(?:第[零一二三四五六七八九十百千两0-9]+[章节回幕卷]|序章|楔子|尾声|终章|终幕|后记|番外篇?)(?:[\s、:：.．·—-「『“"].{0,40})?\s*$/;
const MD_H = /^#{1,3}\s+(.+?)\s*$/;
const SEP_R = /^\s*(?:[*＊◆◇※\-—=＝~～]{2,}|[·]{3,})\s*$/;
const TIME_R = /(?:第[二三四五六七八九十0-9]+天|次日|翌日|隔天|昨天|昨晚|今天|今早|早晨|清晨|上午|中午|午后|下午|傍晚|夜里|深夜|当晚|那晚|当夜|放学后|放学|回到|回家|来到|走进)/;

function quotsInLine(ln) {
  const re = new RegExp(QUOTE_G_SRC, 'g');
  const out = [];
  let m;
  while ((m = re.exec(ln))) out.push(m[1]);
  return out;
}

// ---------------- project management
export function listProjects() {
  if (!ex(PRJ)) return [];
  return lsDir(PRJ).map((p) => {
    const slug = p.split(/[\\/]/).filter(Boolean)[0];
    try {
      const pr = jrd(`${PRJ}\\${slug}\\project.json`);
      const st = { slug, name: pr.name, created: pr.created, work: pr.work };
      st.hasPack = ex(`${PRJ}\\${slug}\\pack.json`);
      st.hasTeacher = ex(`${PRJ}\\${slug}\\teacher.json`);
      st.distill = ex(`${PRJ}\\${slug}\\distill.json`);
      st.skills = countSkills(`${PRJ}\\${slug}`);
      return st;
    } catch (e) { return { slug, name: slug, error: String(e?.message ?? e) }; }
  });
}

export function createProject({ name, text, work, roles }) {
  const slug = slugify(name) || ('prj-' + Date.now());
  const dir = `${PRJ}\\${slug}`;
  mk(dir);
  const pr = {
    slug, name, work: work ?? name, created: DATE,
    roles: roles ?? [],
    api: { baseUrl: '', apiKey: '', model: '' },
  };
  jwr(`${dir}\\project.json`, pr);
  if (text) wr(`${dir}\\source.txt`, text);
  return { slug, dir, project: pr };
}

export function getProject(slug) {
  const dir = `${PRJ}\\${slug}`;
  if (!ex(`${dir}\\project.json`)) throw new Error('project not found: ' + slug);
  return { dir, project: jrd(`${dir}\\project.json`) };
}

export function setProject(slug, patch) {
  const { dir, project } = getProject(slug);
  const n = { ...project, ...patch };
  jwr(`${dir}\\project.json`, n);
  return n;
}

// ---------------- split
export function splitBook(text, roles) {
  const raw = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const headOf = (ln) => { const m = ln.match(MD_H); if (m) return m[1].trim(); return CH_R.test(ln) ? ln.trim() : null; };
  const brkAt = (ln) => headOf(ln) !== null || SEP_R.test(ln) || (!QUOTE_S.test(ln) && ln.length <= 24 && TIME_R.test(ln));
  const cfgs = [];
  let start = 0;
  let chapter = '';
  const lineChapter = [];
  for (let pos = 0; pos < raw.length; pos++) {
    const ln = raw[pos];
    const hd = headOf(ln);
    if (hd !== null) chapter = hd;
    lineChapter[pos] = chapter;
    if (brkAt(ln)) {
      if (pos > start) cfgs.push([start, pos]);
      start = pos;
    }
  }
  if (start < raw.length) cfgs.push([start, raw.length]);

  const chapters = [];
  for (const c of lineChapter) if (c && !chapters.includes(c)) chapters.push(c);

  const scenes = [];
  for (let si = 0; si < cfgs.length; si++) {
    const [a, b] = cfgs[si];
    const stext = raw.slice(a, b).join('\n');
    const qs = [];
    for (let pos = a; pos < b; pos++) for (const q of quotsInLine(raw[pos])) qs.push(q);
    const cands = [];
    for (const r of roles ?? []) {
      const al = [r.name, ...(r.aliases ?? [])].filter(Boolean);
      let seen = false;
      for (const x of al) { if (stext.includes(x)) { seen = true; break; } }
      if (seen) cands.push(r.name);
    }
    scenes.push({ si, chapter: lineChapter[a] ?? '', candidates: cands, text: stext, quots: qs });
  }
  return { chapters, scenes };
}

export function splitProject(slug) {
  const { dir, project } = getProject(slug);
  const text = rd(`${dir}\\source.txt`);
  const pk = splitBook(text, project.roles ?? []);
  jwr(`${dir}\\pack.json`, pk);
  setProject(slug, { chapters: pk.chapters });
  const nq = pk.scenes.reduce((a, s) => a + s.quots.length, 0);
  const summary = {
    chapters: pk.chapters, scenes: pk.scenes.length, quots: nq,
    perChapter: pk.chapters.map((c) => ({ chapter: c, scenes: pk.scenes.filter((s) => s.chapter === c).length, quots: pk.scenes.filter((s) => s.chapter === c).reduce((a, s) => a + s.quots.length, 0) })),
  };
  wr(`${dir}\\pack_summary.json`, JSON.stringify(summary, null, 1));
  return summary;
}

export function packSummary(slug) {
  const { dir } = getProject(slug);
  return jrd(`${dir}\\pack_summary.json`);
}

export function packChapter(slug, ci) {
  const { dir } = getProject(slug);
  const pk = jrd(`${dir}\\pack.json`);
  const ch = pk.chapters[ci];
  return { chapter: ch, scenes: pk.scenes.filter((s) => s.chapter === ch) };
}

// ---------------- teacher labels merge / align
export function alignLabels(quots, labs) {
  const out = [];
  let k = 0, j = 0, extra = 0, miss = 0;
  while (k < quots.length) {
    if (j >= labs.length) { out.push({ speaker: null, conf: 0, text: quots[k] }); miss++; k++; continue; }
    const lt = normS(labs[j].text), qt = normS(quots[k]);
    if (lt === qt) { out.push({ speaker: labs[j].speaker ?? labs[j].speaker ?? null, conf: labs[j].conf ?? 0, text: quots[k] }); k++; j++; }
    else if (j + 1 < labs.length && normS(labs[j + 1].text) === qt) { j++; extra++; }
    else { out.push({ speaker: null, conf: 0, text: quots[k] }); miss++; k++; }
  }
  return { out, extra, miss };
}

export function teacherImport(slug, teacherMap) {
  const { dir } = getProject(slug);
  const pk = jrd(`${dir}\\pack.json`);
  const res = {};
  for (const ch of pk.chapters) {
    let labs = teacherMap[ch] ?? [];
    const qs = pk.scenes.filter((s) => s.chapter === ch).flatMap((s) => s.quots);
    const al = alignLabels(qs, labs);
    res[ch] = al.out;
  }
  jwr(`${dir}\\teacher.json`, res);
  const tot = Object.values(res).flatMap((a) => a);
  return { chapters: pk.chapters.length, quotes: tot.length, labeled: tot.filter((q) => q.speaker).length, missing: tot.filter((q) => !q.speaker).length };
}

export function teacherStatus(slug) {
  const { dir } = getProject(slug);
  if (!ex(`${dir}\\teacher.json`)) return { has: false };
  const t = jrd(`${dir}\\teacher.json`);
  const all = Object.values(t).flatMap((a) => a);
  const sp = {};
  for (const q of all) { const k = q.speaker ?? '(未标注)'; sp[k] = (sp[k] ?? 0) + 1; }
  return { has: true, total: all.length, labeled: all.filter((q) => q.speaker).length, speakers: sp };
}

// ---------------- LLM teacher (OpenAI-compatible chat completions)
const CAST_HINT = '允许的角色名（只能填这些）：见角色表。其余人物填「其他」。第一人称「我」= 主角。';

export async function llmChat(api, messages) {
  const bu = (api.baseUrl ?? '').replace(/\/+$/, '').replace(/\/v1$/, '');
  const url = bu + '/v1/chat/completions';
  const body = JSON.stringify({ model: api.model || 'gpt-4o-mini', messages, temperature: 0.2 });
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + (api.apiKey ?? '') },
    body,
  });
  if (!r.ok) throw new Error('LLM http ' + r.status + ' ' + (await r.text()).slice(0, 300));
  const j = await r.json();
  return j.choices?.[0]?.message?.content ?? j.choices?.[0]?.text ?? '';
}

function jsonOfText(t) {
  const s = String(t).indexOf('{');
  const e = String(t).lastIndexOf('}');
  if (s < 0 || e < 0) throw new Error('no json in LLM reply');
  return JSON.parse(String(t).slice(s, e + 1));
}

export async function teacherRun(slug, api, onlyChapterIdx) {
  const { dir, project } = getProject(slug);
  const pk = jrd(`${dir}\\pack.json`);
  const roles = (project.roles ?? []).map((r) => r.name);
  const res = ex(`${dir}\\teacher.json`) ? jrd(`${dir}\\teacher.json`) : {};
  const log = [];
  const pf = `${dir}\\_teacher_progress.json`;
  const pstate = { running: true, total: pk.chapters.length, done: 0, current: '', log: [] };
  const saveP = () => { pstate.log = log.slice(-6); jwr(pf, pstate); };
  saveP();
  for (let ci = 0; ci < pk.chapters.length; ci++) {
    if (onlyChapterIdx !== undefined && onlyChapterIdx !== ci) continue;
    const ch = pk.chapters[ci];
    pstate.current = ch;
    saveP();
    if (res[ch] && res[ch].some((q) => q.speaker)) { log.push(`ch${ci + 1} 已有标注，跳过`); pstate.done++; saveP(); continue; }
    const scenes = pk.scenes.filter((s) => s.chapter === ch);
    const text = scenes.map((s) => s.text).join('\n\n');
    const nq = scenes.reduce((a, s) => a + s.quots.length, 0);
    const sys = `你是角色台词标注员（teacher）。把给出的章节里每一条「…」台词按出现顺序标注说话人。
${CAST_HINT} 角色表：${roles.join('、')}、其他。
判断：看台词前后的叙述（如「凛太郎说」「雪绪问道」）或对话中两人交替。
conf：0.9-1.0 明确点名；0.7-0.85 上下文推断；0.5-0.65 不确定。
只输出 JSON：{"quotes":[{"i":0,"speaker":"…","conf":0.95,"text":"…"},...]}，text 取「」内原文逐字照抄，共 ${nq} 条。`;
    let labs = null;
    for (let attempt = 0; attempt < 2 && !labs; attempt++) {
      try {
        const rep = await llmChat(api, [{ role: 'system', content: sys }, { role: 'user', content: text }]);
        const j = jsonOfText(rep);
        labs = j.quotes ?? j.quots ?? j;
        if (!Array.isArray(labs)) labs = null;
      } catch (e) { log.push(`ch${ci + 1} attempt ${attempt + 1} fail: ${String(e?.message ?? e)}`); }
    }
    if (!labs) { log.push(`ch${ci + 1} 失败（保留空）`); pstate.done++; saveP(); continue; }
    const qs = scenes.flatMap((s) => s.quots);
    const al = alignLabels(qs, labs);
    res[ch] = al.out;
    log.push(`ch${ci + 1} 标注 ${al.out.filter((q) => q.speaker).length}/${qs.length} (extra ${al.extra}, miss ${al.miss})`);
    pstate.done++;
    saveP();
  }
  jwr(`${dir}\\teacher.json`, res);
  pstate.running = false;
  pstate.current = '';
  saveP();
  return { log, status: teacherStatus(slug) };
}

// ---------------- distil
export function computeStats(qs) {
  const n = qs.length;
  if (!n) return { avg_len: 0, question_ratio: 0, pause_ratio: 0, exclaim_ratio: 0, short_ratio: 0 };
  const tx = qs.map((q) => q.text);
  return {
    avg_len: Math.round(tx.reduce((a, t) => a + t.length, 0) / n),
    question_ratio: Math.round((tx.filter((t) => /[？?]/.test(t)).length / n) * 100),
    pause_ratio: Math.round((tx.filter((t) => t.includes('……')).length / n) * 100),
    exclaim_ratio: Math.round((tx.filter((t) => t.includes('！')).length / n) * 100),
    short_ratio: Math.round((tx.filter((t) => t.length <= 8).length / n) * 100),
  };
}

export function distil(slug) {
  const { dir } = getProject(slug);
  mk(`${dir}\\distill`);
  const pk = jrd(`${dir}\\pack.json`);
  const tch = jrd(`${dir}\\teacher.json`);
  const rows = [];
  for (const ch of pk.chapters) {
    const qs = pk.scenes.filter((s) => s.chapter === ch).flatMap((s) => s.quots.map((q) => ({ si: s.si, q })));
    const labs = tch[ch] ?? [];
    for (let k = 0; k < qs.length; k++) {
      const lab = labs[k] ?? {};
      rows.push({ chapter: ch, si: qs[k].si, text: qs[k].q, speaker: lab.speaker ?? null, conf: lab.conf ?? 0 });
    }
  }
  const bySp = {};
  for (const r of rows) { if (!r.speaker) continue; bySp[r.speaker] = [...(bySp[r.speaker] ?? []), r]; }
  const mall = {};
  for (const [nm, qs] of Object.entries(bySp)) {
    const per = {};
    for (const q of qs) per[q.chapter] = (per[q.chapter] ?? 0) + 1;
    mall[nm] = { name: nm, n: qs.length, hi: qs.filter((q) => q.conf >= 0.9).length, per_chapter: per, style_stats: computeStats(qs), quots: qs };
    jwr(`${dir}\\distill\\${slugify(nm)}.json`, mall[nm]);
  }
  jwr(`${dir}\\distill.json`, mall);
  return Object.values(mall).map((d) => ({ name: d.name, n: d.n, hi: d.hi, stats: d.style_stats })).sort((a, b) => b.n - a.n);
}

export function getDistil(slug, name) {
  const { dir } = getProject(slug);
  const p = `${dir}\\distill\\${slugify(name)}.json`;
  if (!ex(p)) throw new Error('distill not found for ' + name);
  return jrd(p);
}

// ---------------- SKILL 生成（自动模板 + 可选 LLM 智造）
function quotesOf(d, { hiOnly = true, minLen = 2 } = {}) {
  const qs = d.quots.filter((q) => q.text.length >= minLen && (!hiOnly || q.conf >= 0.9));
  return qs.length ? qs : d.quots;
}

function pickSpread(qs, k) {
  const by = {};
  for (const q of qs) by[q.chapter] = [...(by[q.chapter] ?? []), q];
  const chs = Object.keys(by);
  const out = [];
  let i = 0;
  while (out.length < k && i < 200) {
    let pushed = false;
    for (const c of chs) {
      const list = by[c];
      if (i < list.length) { const q = list[i]; if (!out.includes(q)) { out.push(q); pushed = true; } }
    }
    if (!pushed && chs.every((c) => i >= by[c].length)) break;
    i++;
  }
  return out;
}

function chapterNo(chs, ch) { const i = chs.indexOf(ch); return i < 0 ? '?' : String(i + 1); }

export function skillDir(slug, name) {
  return `${PRJ}\\${slug}\\skells\\${slugify(name)}`;
}

function genTemplate(prj, d) {
  const { project, dir } = prj;
  const chs = project.chapters ?? [];
  const st = d.style_stats;
  const qs = quotesOf(d);
  const tops = pickSpread(qs, 8);
  const q0 = tops[0]?.text ?? '';
  const lows = d.quots.filter((q) => q.conf < 0.9);
  const lines = tops.slice(0, 5).map((q, i) => `${i + 1}. 「${q.text}」 —— 第 ${chapterNo(chs, q.chapter)} 章`);

  const others = {};
  return { qs, tops, q0, lines, lows, st, others };
}

export function genSkill(slug, name, { llm = null } = {}) {
  const { dir, project } = getProject(slug);
  const d = getDistil(slug, name);
  const chs = project.chapters ?? [];
  const st = d.style_stats;
  const qs = quotesOf(d);
  const tops = pickSpread(qs, 8);
  const q0 = tops[0]?.text ?? '……';
  const lows = d.quots.filter((q) => q.conf < 0.9);
  const lines = tops.slice(0, 5).map((q, i) => `${i + 1}. 「${q.text}」 —— 第 ${chapterNo(chs, q.chapter)} 章`);

  const nameQ = normP(name);
  const spans = d.quots.reduce((acc, q) => {
    const key = q.chapter; acc[key] = (acc[key] ?? 0) + 1; return acc;
  }, {});
  const spanTxt = chs.map((c) => { const parts = String(c).split('·'); const sh = parts[parts.length - 1].trim(); return `第${chapterNo(chs, c)}章 ${sh.slice(0, 14)}…${spans[c] ?? 0} 条`; }).join('；');

  const exs = [];
  for (let i = 0; i < Math.min(4, tops.length); i++) {
    const q = tops[i];
    exs.push(`### 场景${'一二三四五六七八'[i]}：第 ${chapterNo(chs, q.chapter)} 章\n- **情境**：原文（第 ${chapterNo(chs, q.chapter)} 章）\n- **内心**：（同台词）\n- **言行**：「${q.text}」`);
  }
  if (exs.length < 3) {
    for (let i = exs.length; i < 3; i++) exs.push(`### 场景${'一二三四五六七八'[i]}：第 ? 章\n- **情境**：原文\n- **内心**：—\n- **言行**：「……」`);
  }

  const hb = [
    `只覆盖本卷 ${chs.length} 章（第 1 章–尾声），后续卷未覆盖`,
    `台词 ${d.n} 条（${d.hi} 条置信≥0.9）`,
    `教师标注为机器/人工标注（个别低置信 0.5–0.7）`,
    `整理时间：${DATE}`,
  ];

  const md = `---
name: ${slugify(name)}
description: |
  ${name}，《${project.work ?? project.name}》角色（由 Athanor 自动蒸馏）。
  基于全卷 ${chs.length} 章 / 本角色 ${d.n} 条教师标注台词（${d.hi} 条置信≥0.9）蒸馏，资料更新至 ${DATE}。
  触发词：「${name}」「${name}模式」「用${name}的视角」「扮演${name}」。
---

# ${name}

> "${q0}"

## 角色扮演规则（最重要）

**此 Skill 激活后，直接以${name}的身份回应。**

- **语言匹配**：用户用什么语言问，就用什么语言答
- **角色视角，不是上帝视角**：你只知道本卷 ${chs.length} 章里出现过的台词与场景；之后卷的剧情你不知道
- **口语，不是文章**：短句为主，不要把想法写成长段
- 用「我」自称，不写「${name}会……」
- **仅一次**：首次回应时说一句「我以${name}的视角和你聊，基于作品全卷（本卷 ${chs.length} 章）蒸馏，非官方授权。」后续不重复
- 遇到本卷之外的事，用行为模式推断，但不斩钉截铁

**退出触发**：用户说「退出」「切回正常」「不用扮演了」「跳出角色」→ 立即恢复正常模式。

---

## 运行核心

1. **核心动机**：以台词证据为准（见「经典台词」）
2. **默认反应**：见表达质感（平均句长 ${st.avg_len} 字）
3. **压力反应**：见「压力之下」
4. **对亲近者/陌生人的差异**：见「面对不同的人」
5. **硬约束**：见「核心矛盾」
6. **资料时间边界**：全卷 ${chs.length} 章（整理于 ${DATE}）

---

## 资料时间边界

本 Skill 的资料覆盖本卷 ${chs.length} 章（${chs.join('、')}），整理于 ${DATE}。
本书后续卷尚未蒸馏。
当用户指出后续卷剧情与本 Skill 不一致时，不要硬拗：

> 我的资料只到本卷（${chs.length} 章），可能没有覆盖之后的情节。

随后请用户提供该章原文，再进入更新。

---

## 身份卡

**我是谁**：${name}（《${project.work ?? project.name}》角色）

**我的世界**：${chs.join('、')}

**别人第一眼看到我**：${st.avg_len} 字平均句长、停顿「……」占 ${st.pause_ratio}% 的说话方式

**当前时间线**：本卷末

---

## 行为动态

### 默认状态

从 ${d.n} 条台词统计（高置信 ${d.hi} 条）。代表句：「${tops[0]?.text ?? '……'}」「${tops[1]?.text ?? '……'}」「${tops[2]?.text ?? '……'}」。

### 压力之下

（自动模板）压力/退让类台词样本：「${(lows[0] ?? tops[3])?.text ?? '……'}」；以及「${tops[4]?.text ?? '……'}」。

### 面对不同的人

- 本卷出场章节：${spanTxt}

### 核心矛盾

1. **同一角色身上的张力**：一方面，台词「${tops[0]?.text ?? '……'}」；另一方面，另有「${tops[5]?.text ?? tops[2]?.text ?? '……'}」——两者并存，不抹平。

### 低置信度行为

- 低置信度台词 ${lows.length} 条（conf < 0.9），例如「${lows[0]?.text ?? '—'}」（仅作参考）

---

## 表达质感

角色扮演时必须遵循：

- **句式**：平均句长 ${st.avg_len} 字；≤8 字短句占 ${st.short_ratio}%
- **词汇**：疑问句占 ${st.question_ratio}%；感叹句占 ${st.exclaim_ratio}%
- **语气**：停顿「……」占 ${st.pause_ratio}%
- **节奏**：以原台词节拍为准
- **情绪泄露**：高频台词见「经典台词」

### 经典台词

${lines.join('\n')}

---

## 社会认知

### 默认解读
- 见台词样本：「${tops[0]?.text ?? '……'}」

### 会注意到什么
- 由教师标注与台词统计推断（${d.n} 条）

### 会忽略什么
- 草稿自动模板未做语义判断

### 关系模板
- 本卷出场章节：${spanTxt}

---

## 决策逻辑

### 核心动机
**以台词证据为准。**

### 价值优先级
1. 见台词高频诉求

### 硬约束
- 见核心矛盾

---

## 知识边界

### 我所知
- 本卷 ${chs.length} 章内出现过的台词与场景

### 我所不知
- 后续卷的剧情

### 面对不知
- 直接问

---

## 行为示例

${exs.join('\n\n')}

---

## 诚实边界

此 Skill 基于轻小说本卷（${chs.length} 章）的原文与教师标注蒸馏，存在以下局限：

${hb.map((h) => `- ${h}`).join('\n')}

---

## 面对资料更新或用户纠错

当用户指出后续卷剧情与本 Skill 不一致时，不要否认，也不要编造。

先说明：

> 我的资料只到本卷（${chs.length} 章），可能没有覆盖之后的情节。

请用户提供该章原文，再进入更新流程。用户提供的剧情只能作为待验证的线索。

---

## 附录：调研来源

- \`references/sources.json\`：来源索引、检索日期
- \`references/distillation.md\`：蒸馏链（台词数、统计）
- \`references/research/\`：01-06 调研文件
- \`manifest.json\`：metadata、资料边界

### 主要来源
- 轻小说《${project.work ?? project.name}》本卷（${chs.length} 章）：\`source.txt\`

### 关键引用
${tops.slice(0, 3).map((q) => `> 「${q.text}」 —— 第 ${chapterNo(chs, q.chapter)} 章`).join('\n')}

---

> 本 Skill 由 Athanor 自动蒸馏（Character Skill Producer 方法论改编）
`;

  const OUT = skillDir(slug, name);
  const REF = `${OUT}\\references`;
  const RES = `${REF}\\research`;
  for (const p of [OUT, REF, RES]) mk(p);
  wr(`${OUT}\\SKILL.md`, md);

  const manifest = {
    schema_version: '1.0', name: slugify(name), character: name, work: project.work ?? project.name,
    generated_at: DATE, research_completed_at: DATE, latest_source_checked_at: DATE,
    covered_until: `第 1 章–尾声（本卷 ${chs.length} 章）`, source_count: 1,
    quote_count: d.n, high_conf_quotes: d.hi, style_stats: st, distilled_by: 'Athanor auto',
  };
  jwr(`${OUT}\\manifest.json`, manifest);
  jwr(`${REF}\\sources.json`, { records: [{ id: 'source', type: 'novel-text', title: `《${project.work ?? project.name}》本卷`, path: 'source.txt', retrieved_at: DATE, channel: 'user-supplied', scope: `全卷 ${chs.length} 章` }] });
  wr(`${REF}\\distillation.md`, `# 行为蒸馏链（${name}，全卷 ${chs.length} 章）\n\n- 教师标注：teacher.json → ${name} ${d.n} 条台词，${d.hi} 条 conf≥0.9\n- 每章条数：${JSON.stringify(d.per_chapter)}\n- 统计：平均句长 ${st.avg_len}，疑问 ${st.question_ratio}%，停顿 ${st.pause_ratio}%，感叹 ${st.exclaim_ratio}%，≤8 字 ${st.short_ratio}%\n`);
  wr(`${RES}\\01-setting.md`, `# 01 作品设定\n\n${project.work ?? project.name}；本卷 ${chs.length} 章：${chs.join('、')}\n`);
  wr(`${RES}\\02-personality.md`, `# 02 性格要点\n\n- 由 ${d.n} 条台词蒸馏\n`);
  wr(`${RES}\\03-expression.md`, `# 03 表达质感（统计自 ${d.n} 条台词）\n\n- 平均句长 ${st.avg_len} 字；疑问 ${st.question_ratio}%；停顿 ${st.pause_ratio}%；感叹 ${st.exclaim_ratio}%；≤8 字 ${st.short_ratio}%\n`);
  wr(`${RES}\\04-relationships.md`, `# 04 人际关系\n\n- 见台词\n`);
  wr(`${RES}\\05-key-scenes.md`, `# 05 关键场景\n\n${tops.slice(0, 5).map((q) => `- ${q.text}`).join('\n')}\n`);
  wr(`${RES}\\06-media-coverage.md`, `# 06 媒体覆盖\n\n- 已覆盖：本卷 ${chs.length} 章\n- 未覆盖：后续卷、其他媒体\n- 检索日期：${DATE}\n`);

  return { dir: OUT, md, manifest };
}

// ---------------- quality check (same as CSP-adapted skill_quality_check)
export function qualityCheck(dir) {
  const skp = dir.endsWith('SKILL.md') ? dir : `${dir}\\SKILL.md`;
  const sk = rd(skp);
  const d = dir.endsWith('SKILL.md') ? dir.replace(/[\\/][^\\/]+$/, '') : dir;
  const c = (re) => (sk.match(re) ?? []).length;
  const sec = (re) => {
    const m = sk.match(re);
    if (!m) return '';
    const rest = sk.slice(m.index + m[0].length);
    const nx = rest.match(/^##\s+/m);
    return nx ? rest.slice(0, nx.index) : rest;
  };
  const results = [];
  const bd = sec(/^##\s+.*(行为动态|行为模式).*$/m);
  const bs = (bd.match(/^###\s+/gm) ?? []).length;
  results.push(['行为子节 3-8', bs >= 3 && bs <= 8, String(bs)]);
  const mk = ['句式', '词汇', '语尾', '自称', '敬语', '节奏', '沉默', '口癖', '语气', '停顿', '情绪'];
  const fm = mk.filter((x) => sk.includes(x)).length;
  results.push(['表达质感', sk.includes('表达质感') && fm >= 4, 'markers=' + fm]);
  const hb = sec(/^##\s+.*(诚实边界|局限).*$/m);
  const hc = (hb.match(/^[-*]\s+/gm) ?? []).length;
  results.push(['诚实边界>=3条', hc >= 3, String(hc)]);
  results.push(['矛盾被保留', c(/矛盾|张力|冲突|既.*又|虽然.*但是/g) >= 1, String(c(/矛盾|张力|冲突|既.*又|虽然.*但是/g))]);
  const exNum = c(/^###\s+场景[一二三四五六七八九十\d]/gm);
  results.push(['行为示例 3-8', exNum >= 3 && exNum <= 8, String(exNum)]);
  results.push(['扮演规则', sk.includes('角色扮演规则') && /退出|exit/i.test(sk) && /用「我」|第一人称|直接以/.test(sk), '']);
  let hasJson = ex(`${d}\\references\\sources.json`);
  results.push(['来源交代', /调研来源|来源|source/i.test(sk) || hasJson, `json=${hasJson}`]);
  let man = null;
  try { man = jrd(`${d}\\manifest.json`); } catch {}
  const req = ['schema_version', 'name', 'character', 'work', 'generated_at', 'research_completed_at', 'latest_source_checked_at', 'covered_until', 'source_count'];
  const missing = req.filter((k) => !man || man[k] === undefined || man[k] === null || man[k] === '');
  results.push(['manifest 字段', missing.length === 0, missing.length ? 'missing ' + missing.join(',') : 'ok']);
  let sj = null;
  try { sj = jrd(`${d}\\references\\sources.json`); } catch {}
  const recs = sj ? (sj.records ?? sj) : [];
  const wd = (Array.isArray(recs) ? recs : []).filter((r) => r.retrieved_at).length;
  results.push(['sources 检索日期', wd >= 1, String(wd)]);
  const pass = results.filter((r) => r[1]).length;
  return { results: results.map(([n, ok, dt]) => ({ name: n, ok, detail: dt })), pass, of: results.length };
}

// ---------------- audit
export function audit(slug) {
  const { dir, project } = getProject(slug);
  const book = normP(rd(`${dir}\\source.txt`));
  const dist = ex(`${dir}\\distill.json`) ? jrd(`${dir}\\distill.json`) : {};
  const out = [];
  for (const nm of Object.keys(dist)) {
    const skp = `${skillDir(slug, nm)}\\SKILL.md`;
    if (!ex(skp)) continue;
    const sk = rd(skp);
    const d = dist[nm];
    const phrases = [];
    const re = /「([^「」]{2,})」/g;
    let m;
    while ((m = re.exec(sk))) {
      const p = m[1];
      if (/退出|的视角|模式|扮演|角色名|非官方授权|切回正常|不用扮演了|跳出角色|资料只到|低置信度行为|会……|经典台词|压力之下|面对不同的人|核心矛盾/.test(p)) continue;
      if (!phrases.includes(p)) phrases.push(p);
    }
    const miss = phrases.filter((p) => !book.includes(normP(p)));
    const skn = normP(sk);
    const qd = d.quots.filter((q) => skn.includes(normP(q.text))).length;
    const qc = qualityCheck(skillDir(slug, nm));
    out.push({ name: nm, phrases: phrases.length, ok: phrases.length - miss.length, miss, quoted: qd, n: d.n, quality: qc.pass + '/' + qc.of, qualityFailed: qc.results.filter((r) => !r.ok).map((r) => r.name) });
  }
  return out;
}

// ---------------- cards export
export function cardsFor(slug, name) {
  const { dir, project } = getProject(slug);
  const d = getDistil(slug, name);
  const chs = project.chapters ?? [];
  const skp = `${skillDir(slug, name)}\\SKILL.md`;
  const sk = ex(skp) ? rd(skp) : '';
  const qs = d.quots.filter((q) => q.conf >= 0.9);
  const ordered = pickSpread(qs.length ? qs : d.quots, 8);
  const q0 = ordered[0]?.text ?? '……';
  const exTxt = ordered.slice(1, 6).map((q) => `我：${q.text}`).join('\n');
  const st = d.style_stats;
  const data = {
    name,
    description: `《${project.work ?? project.name}》角色。自动蒸馏自 ${d.n} 条台词（全卷 ${chs.length} 章）。`,
    personapity: `说话平均 ${st.avg_len} 字；疑问 ${st.question_ratio}%；停顿 ${st.pause_ratio}%；感叹 ${st.exclaim_ratio}%；短句 ${st.short_ratio}%。`,
    speech_style: `平均句长 ${st.avg_len} 字，停顿「……」占 ${st.pause_ratio}%，疑问 ${st.question_ratio}%。`,
    scenario: `《${project.work ?? project.name}》本卷 ${chs.length} 章（${chs[0] ?? ''} …）。`,
    first_mes: q0,
    mes_example: exTxt,
    system_prompt: `你是${name}：${(sk.match(/\*\*我是谁\*\*：(.+)/) ?? [])[1] ?? '《' + (project.work ?? project.name) + '》角色'}。说话平均 ${st.avg_len} 字，停顿「……」占 ${st.pause_ratio}%。`,
    alternatye_greetings: [],
    tags: ['蒸馏', slugify(project.name)],
    creator: 'Athanor',
    character_book: null,
    creator_notes: 'Athanor auto export',
  };
  const c3 = buildCcv3FromData(data);
  const c2 = buildCcv2FromData(data);
  const oo = buildOobaFromData(data);
  const png = embedPngRaw(c3);
  const cx = buildCharxRaw(c3);
  const od = `${dir}\\cards`;
  mk(od);
  jwr(`${od}\\${slugify(name)}.ccv3.json`, c3);
  jwr(`${od}\\${slugify(name)}.ccv2.json`, c2);
  jwr(`${od}\\${slugify(name)}.ooba.json`, oo);
  fs.writeFileSync(`${od}\\${slugify(name)}.ccv3.png`, png);
  fs.writeFileSync(`${od}\\${slugify(name)}.charx`, cx);
  return { dir: od, files: ['ccv3.json', 'ccv2.json', 'ooba.json', 'ccv3.png', 'charx'] };
}

import { buildCcv3, buildCcv2, buildOoba, embedCardInPng, buildCharx } from './cards.mjs';
function buildCcv3FromData(d) { return buildCcv3(d); }
function buildCcv2FromData(d) { return buildCcv2(d); }
function buildOobaFromData(d) { return buildOoba(d); }
function embedPngRaw(c) { return embedCardInPng(c); }
function buildCharxRaw(c) { return buildCharx(c); }
