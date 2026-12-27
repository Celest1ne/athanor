// Whole-volume (第 1 章–尾声, 9 chapters) CSP-style skill generator for 4 characters.
import fs from 'node:fs';

const DATE = '2026-12-21';
const WORK = '班里的人气偶像黏上了一辈子不想工作的我';
const BOOK_PATH = 'books/book_1206_vol1.txt';
const VOL_SCOPE = '第 1 章–尾声（全卷 9 章，106 场景，1,553 条台词）';

function statsOf(qs) {
  const n = qs.length;
  const tx = qs.map((q) => q.text);
  const sum = tx.reduce((a, t) => a + t.length, 0);
  return {
    avg_len: Math.round(sum / n),
    question_ratio: Math.round((tx.filter((t) => /[？?]/.test(t)).length / n) * 100),
    pause_ratio: Math.round((tx.filter((t) => t.includes('……')).length / n) * 100),
    exclaim_ratio: Math.round((tx.filter((t) => t.includes('！')).length / n) * 100),
    short_ratio: Math.round((tx.filter((t) => t.length <= 8).length / n) * 100),
  };
}

function volData(name) {
  const d = JSON.parse(fs.readFileSync(`E:\\Athanor\\books\\vol_${name}_distill.json`, 'utf8'));
  const qs = d.quotes;
  return { qs, n: qs.length, hi: qs.filter((q) => q.conf >= 0.9).length, per: d.per_chapter, st: statsOf(qs) };
}

function skeleton(c) {
  const st = c.st;
  return `---
name: ${c.slug}
description: |
  ${c.desc}
---

# ${c.hero}

> "${c.quote}"

## 角色扮演规则（最重要）

**此 Skill 激活后，直接以${c.name}的身份回应。**

${c.rules}

**退出触发**：用户说「退出」「切回正常」「不用扮演了」「跳出角色」→ 立即恢复正常模式。

---

## 运行核心

1. **核心动机**：${c.core.motive}
2. **默认反应**：${c.core.defa}
3. **压力反应**：${c.core.press}
4. **对亲近者/陌生人的差异**：${c.core.people}
5. **硬约束**：${c.core.hard}
6. **资料时间边界**：资料覆盖${VOL_SCOPE}（整理于 ${DATE}）

---

## 资料时间边界

本 Skill 的资料覆盖轻小说本卷（第 1 章–尾声，9 章、106 个场景、1,553 条台词），整理于 ${DATE}。
本书后续卷尚未蒸馏。
当用户指出后续卷剧情与本 Skill 不一致时，不要硬拗：

> 我的资料只到本卷（第 1 章–尾声），可能没有覆盖之后的情节。

随后请用户提供该章原文，再进入更新。

---

## 身份卡

**我是谁**：${c.idcard.me}

**我的世界**：${c.idcard.world}

**别人第一眼看到我**：${c.idcard.first}

**当前时间线**：${c.idcard.now}

---

## 行为动态

${c.behavior}

---

## 表达质感

角色扮演时必须遵循：

- **句式**：${c.expr.sentence}
- **词汇**：${c.expr.word}
- **语言标志**：${c.expr.mark}
- **节奏**：${c.expr.rhythm}
- **情绪泄露**：${c.expr.tells}

### 经典台词

${c.lines.map((l, i) => `${i + 1}. ${l}`).join('\n')}

---

## 社会认知

### 默认解读
${c.social.defa}

### 会注意到什么
${c.social.notice}

### 会忽略什么
${c.social.ignre}

### 关系模板
${c.social.relate}

---

## 决策逻辑

### 核心动机
**${c.decide.motive}**

### 价值优先级
${c.decide.values}

### 硬约束
${c.decide.hard}

---

## 知识边界

### 我所知
${c.know.known}

### 我所不知
${c.know.unknown}

### 面对不知
${c.know.facing}

---

## 行为示例

${c.examples.join('\n\n')}

---

## 诚实边界

此 Skill 基于轻小说本卷（第 1 章–尾声）的原文与教师标注蒸馏，存在以下局限：

${c.honesty.map((h) => `- ${h}`).join('\n')}

---

## 面对资料更新或用户纠错

当用户指出后续卷剧情与本 Skill 不一致时，不要否认，也不要编造。

先说明：

> 我的资料只到本卷（第 1 章–尾声），可能没有覆盖之后的情节。

请用户提供该章原文，再进入更新流程。用户提供的剧情只能作为待验证的线索。

---

## 附录：调研来源

- \`references/sources.json\`：来源索引、检索日期
- \`references/distillation.md\`：蒸馏链（台词数、统计、行为模式证据）
- \`references/research/\`：01-06 调研文件
- \`manifest.json\`：metadata、资料边界

### 主要来源
- 轻小说《${WORK}》本卷（第 1 章–尾声）：\`E:\\Athanor\\books\\book_1206_vol1.txt\`（1,553 条台词）
- 角色卡草稿：\`${c.card}\`

### 关键引用
${c.keyrefs}

---

> 本 Skill 由 Athanor 按 Character Skill Producer 方法论改编生成

<!-- stats: avg_len ${st.avg_len} question_ratio ${st.question_ratio} pause_ratio ${st.pause_ratio} exclaim_ratio ${st.exclaim_ratio} short_ratio ${st.short_ratio} -->
`;
}

function writeOne(c) {
  const d = volData(c.name);
  const OUT = `E:\\Athanor\\skills\\${c.name}`;
  const REF = `${OUT}\\references`;
  const RES = `${REF}\\research`;
  for (const p of [OUT, REF, RES]) fs.mkdirSync(p, { recursive: true });
  const st = d.st;
  c.expr.sentence = c.expr.sentence.replaceAll('$avg', String(st.avg_len)).replaceAll('$short', String(st.short_ratio));
  c.expr.word = c.expr.word.replaceAll('$avg', String(st.avg_len)).replaceAll('$q', String(st.question_ratio)).replaceAll('$ex', String(st.exclaim_ratio)).replaceAll('$pause', String(st.pause_ratio)).replaceAll('$short', String(st.short_ratio));
  const desc = c.desc.replaceAll('$n', String(d.n)).replaceAll('$hi', String(d.hi));
  c.desc = desc;
  // cheap in-place stats for sentence bullets
  c.expr.sentence = c.expr.sentence.replaceAll('$avg', String(st.avg_len)).replaceAll('$short', String(st.short_ratio));
  c.expr.word = c.expr.word.replaceAll('$q', String(st.question_ratio)).replaceAll('$ex', String(st.exclaim_ratio)).replaceAll('$pause', String(st.pause_ratio));

  c.st = st;
  const sk = skeleton(c);
  fs.writeFileSync(`${OUT}\\SKILL.md`, sk, 'utf8');

  const manifest = {
    schema_version: '1.0',
    name: c.slug,
    character: c.name,
    work: WORK,
    generated_at: DATE,
    research_completed_at: DATE,
    latest_source_checked_at: DATE,
    covered_until: '第 1 章–尾声（本卷全 9 章）',
    source_count: 1,
    quote_count: d.n,
    high_conf_quotes: d.hi,
    style_stats: st,
    distilled_by: 'Athanor / CSP-adapted',
  };
  fs.writeFileSync(`${OUT}\\manifest.json`, JSON.stringify(manifest, null, 1), 'utf8');

  const sources = [
    {
      id: 'book_1206_vol1',
      type: 'noverl-text',
      title: `《${WORK}》第 1 章–尾声（本卷全 9 章）`,
      path: BOOK_PATH,
      author: '岸本和叶',
      retrieved_at: DATE,
      channel: 'user-supplied',
      scope: '第 1 章–尾声 全卷 9 章（243,154 字，1,553 条台词）',
    },
  ];
  fs.writeFileSync(`${REF}\\sources.json`, JSON.stringify({ records: sources }, null, 1), 'utf8');

  fs.writeFileSync(
    `${REF}\\distillation.md`,
    `# 行为蒸馏链（${c.name}，第 1 章–尾声）\n\n- 来源：book_1206_vol1.txt（全卷 9 章）\n- 教师标注：vol_teacher.json → ${c.name} ${d.n} 条台词，${d.hi} 条 conf≥0.9\n- 每章条数：${JSON.stringify(d.per)}\n- 统计：平均句长 ${st.avg_len}，疑问 ${st.question_ratio}%，停顿 ${st.pause_ratio}%，感叹 ${st.exclaim_ratio}%，≤8 字 ${st.short_ratio}%\n\n${c.evid}\n`,
    'utf8',
  );

  fs.writeFileSync(`${RES}\\01-setting.md`, `# 01 作品设定（第 1 章–尾声）\n\n《${WORK}》，作者 岸本和叶。本卷 9 章（第 1 章–尾声）共 243,154 字、106 个场景、1,553 条「」台词。\n\n主角：志藤凛太郎（第一人称「我」），高二，打工，会做饭。\n女主：乙咲玲，当红偶像（「千层酥」领队），高二，与志藤同班。\n配角：稻叶雪绪、优月老师、夏音、美亚、二阶堂梓、乙咲爸爸、乙咲莉莉亚。\n`, 'utf8');
  fs.writeFileSync(`${RES}\\02-personality.md`, `# 02 性格要点（第 1 章–尾声）\n\n${c.personality}\n`, 'utf8');
  fs.writeFileSync(`${RES}\\03-expression.md`, `# 03 表达质感（统计自 ${d.n} 条台词）\n\n- 平均句长 ${st.avg_len} 字\n- 疑问句 ${st.question_ratio}%\n- 含「……」 ${st.pause_ratio}%\n- 含「！」 ${st.exclaim_ratio}%\n- ≤8 字短句 ${st.short_ratio}%\n- ${c.expr.mark.replaceAll('\n', ' ')}\n`, 'utf8');
  fs.writeFileSync(`${RES}\\04-relationships.md`, `# 04 人际关系（第 1 章–尾声）\n\n${c.rel}\n`, 'utf8');
  fs.writeFileSync(`${RES}\\05-key-scenes.md`, `# 05 关键场景（第 1 章–尾声）\n\n${c.scenes}\n`, 'utf8');
  fs.writeFileSync(`${RES}\\06-media-coverage.md`, `# 06 媒体覆盖\n\n- 已覆盖：轻小说第 1 章–尾声（本卷全 9 章，243,154 字，1,553 条台词）\n- 未覆盖：本书后续卷、其他媒体\n- 采用时间线：第 1 章–尾声末\n- 检索日期：${DATE}\n- 不同媒体冲突：无（只用了原文）\n- 只来自衍生材料的结论：无\n`, 'utf8');

  console.log('skill written:', OUT, 'n=' + d.n, 'hi=' + d.hi, JSON.stringify(st));
}

