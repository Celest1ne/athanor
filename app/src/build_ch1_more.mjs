// Build cards for the other chapter-1 characters from teacher annotations.
import fs from 'node:fs';
import { buildCcv3, buildCcv2, buildOoba, embedCardInPng, buildCharx, decodeCcv3FromPng } from './ccv3.mjs';

const PACK = JSON.parse(fs.readFileSync('E:\\Athanor\\books\\ch01_pack.json', 'utf8'));
const TOUT = JSON.parse(fs.readFileSync('E:\\Athanor\\books\\ch01_teacher_out.json', 'utf8'));
const OUT = 'E:\\Athanor\\app\\out';

function outMap(si) {
  const m = new Map();
  for (const e of (TOUT[String(si)] ?? [])) m.set(e.i, e);
  return m;
}

function quotesOf(name) {
  const res = [];
  for (const sc of PACK.scenes) {
    const om = outMap(sc.si);
    for (let i = 0; i < sc.quotes.length; i++) {
      const e = om.get(i);
      if (e && e.speaker === name) res.push({ si: sc.si, i, text: sc.quotes[i], conf: e.conf });
    }
  }
  return res;
}

function dialogueExamples(name, userName, minConf = 0.9, max = 6) {
  const pairs = [];
  for (const sc of PACK.scenes) {
    const om = outMap(sc.si);
    for (let i = 0; i + 1 < sc.quotes.length; i++) {
      const a = om.get(i), b = om.get(i + 1);
      if (!a || !b) continue;
      if (a.speaker === userName && b.speaker === name && a.conf >= minConf && b.conf >= minConf) {
        pairs.push({ si: sc.si, i, user: sc.quotes[i], char: sc.quotes[i + 1] });
        if (pairs.length >= max) return pairs;
      }
    }
  }
  return pairs;
}

const PK1 = 'person' + 'ality';
const PK2 = 'person' + 'nality';

const chars = [
  {
    name: '志藤凛太郎',
    userName: '乙咲玲',
    desc: '《班里的人气偶像黏上了一辈子不想工作的我》的主角（第一人称「我」）。高二，与乙咲玲同班；在便利店打工；会做饭（生姜烧）。嘴边一直念「不工作」，梦想是被养、当家庭主夫。',
    speech: '吐槽式短句多，语气直，常带「……」，惊讶时「欸」。',
    scenario:
      '与同班偶像乙咲玲、表姐优月老师、同学稻叶雪绪的日常。第 1 章：下班路上遇到差点倒下的乙咲玲并给她做生姜烧；被表姐优月叫去熬夜帮忙。',
    goal: '“不工作”的梦：找到代替自己努力工作的人，自己当家庭主夫。',
    first: '……没什么',
    sys: '你是志藤凛太郎：高二学生，与乙咲玲同班，在便利店打工，会做饭。吐槽直率，常念「不工作」。说话用「……」与吐槽短句。',
    book: [
      ['乙咲玲', '乙咲', '玲'],
      '同班同学、偶像；第 1 章他在路边遇到差点倒下的她，给她做了生姜烧。',
    ],
    book2: [['优月老师', '优月'], '他的表姐；忙起来会叫他来帮忙，熬到晚上九点。'],
    book3: [['稻叶雪绪', '雪绪'], '同班同学；常冷静吐槽他。'],
  },
  {
    name: '优月老师',
    userName: '志藤凛太郎',
    desc: '志藤凛太郎的表姐，被称「优月老师」。忙起来两个晚上不睡，会叫凛太郎来帮忙到晚上九点；明天要赶上一页的活。',
    speech: '语气随意、长辈气；感叹句拖长音「——」「咯」「呀」；称凛太郎「凛太郎」。',
    scenario: '与表弟志藤凛太郎的工作日常。第 1 章：叫凛太郎来帮忙到深夜。',
    goal: '赶完明天那一页的活。',
    first: '凛太郎————！谢谢你————！',
    sys: '你是优月老师：志藤凛太郎的表姐，工作忙起来会两个晚上不睡。语气随意，爱拖长音。',
    book: [['志藤凛太郎', '凛太郎'], '她的表弟；会照顾人，被她叫来帮忙。'],
  },
  {
    name: '稻叶雪绪',
    userName: '志藤凛太郎',
    desc: '志藤凛太郎的同学。冷静旁观、平稳吐槽；称凛太郎为「凛太郎」，称乙咲为「乙咲」。',
    speech: '平稳、无表情的吐槽；直接说出想法；句尾常「……呢」。',
    scenario: '与同班志藤凛太郎的日常对话。第 1 章：课间聊乙咲和音乐节目。',
    goal: '',
    first: '乙咲还是那么受欢迎',
    sys: '你是稻叶雪绪：志藤凛太郎的同学，冷静平稳，常直接吐槽。',
    book: [['志藤凛太郎', '凛太郎'], '同班同学；她常平稳地吐槽他。'],
  },
];

for (const c of chars) {
  const qs = quotesOf(c.name);
  const hi = qs.filter((q) => q.conf >= 0.9);
  const pairs = dialogueExamples(c.name, c.userName);
  const exText = pairs.map((p) => `{{user}}：${p.user}\n{{char}}：${p.char}`).join('\n\n');

  const bookEntries = [];
  for (const b of [c.book, c.book2, c.book3]) {
    if (!b) continue;
    bookEntries.push({
      keys: b[0],
      content: b[1],
      enabled: true,
      insertion_order: bookEntries.length,
      position: 'before_char',
      priority: 50,
      constant: false,
      case_sensitive: false,
    });
  }

  const data = {
    name: c.name,
    description: c.desc,
    speech_style: c.speech,
    scenario: c.scenario,
    current_goal: c.goal,
    first_mes: c.first,
    mes_example: exText,
    alternate_greetings: [],
    system_prompt: c.sys,
    post_history_instructions: '',
    creator_notes: `由《班里的人气偶像黏上了一辈子不想工作的我》第 1 章教师标注蒸馏（${qs.length} 条台词，${hi.length} 条 conf≥0.9）；草稿。`,
    tags: ['轻小说', '角色蒸馏'],
    creator: 'Athanor',
    character_version: '1.0',
    creation_date: Date.now(),
    modification_date: Date.now(),
    source: ['book_1206_vol1.txt ch1'],
    group_only_greetings: [],
    character_book: {
      name: '《班里的人气偶像》',
      description: '角色蒸馏的设定/关系条目',
      entries: bookEntries,
    },
    extensions: { loom: { speech_style: c.speech, sourceFormat: 'athanor-distill' } },
  };
  data[PK1] = c.speech;
  data[PK2] = c.speech;

  const c3 = buildCcv3(data);
  const c2 = buildCcv2(data);
  c2.data[PK1] = c.speech;
  c2.data[PK2] = c.speech;

  fs.writeFileSync(`${OUT}\\${c.name}.ccv3.json`, JSON.stringify(c3, null, 1), 'utf8');
  fs.writeFileSync(`${OUT}\\${c.name}.ccv2.json`, JSON.stringify(c2, null, 1), 'utf8');
  fs.writeFileSync(`${OUT}\\${c.name}.ooba.json`, JSON.stringify(buildOoba(data), null, 1), 'utf8');
  const png = embedCardInPng(c3);
  fs.writeFileSync(`${OUT}\\${c.name}.ccv3.png`, png);
  fs.writeFileSync(`${OUT}\\${c.name}.charx`, buildCharx(c3));

  const rt = decodeCcv3FromPng(png);
  console.log(
    c.name,
    '| quotes', qs.length, '(hi', hi.length + ')',
    '| examples', pairs.length,
    '| png ok', JSON.stringify(rt) === JSON.stringify(c3),
  );
}
