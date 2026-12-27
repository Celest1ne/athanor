import fs from 'node:fs';
import * as core from './core.mjs';

const dir = 'E:\\Athanor\\projects\\vol1';
const book = core.normP(core.rd(dir + '\\source.txt'));
const sk = core.rd(dir + '\\skells\\乙咲玲\\SKILL.md');
console.log('normP func:', String(core.normP).slice(0, 300));
const t1 = '凛太郎，虽然你总是说自己不是粉丝，但还是会听她们的新歌呢';
console.log('book includes test1:', book.includes(core.normP(t1)));
const t2 = '……凛太郎，虽然你总是说自己不是粉丝，但还是会听她们的新歌呢';
console.log('with leading dots:', book.includes(core.normP(t2)), '| normP(t2)=', core.normP(t2).slice(0, 30));
const d = core.jrd(dir + '\\distill\\乙咲玲.json');
const q1 = d.quots.find((q) => q.text.includes('新歌挺新颖'));
console.log('q1:', q1 ? q1.text.slice(0, 60) : 'none');
if (q1) console.log('q1 in book:', book.includes(core.normP(q1.text)), '| normlen', core.normP(q1.text).length, '| textlen', q1.text.length, '| has comma', q1.text.includes(','));
const re = /「([^「」]{2,})」/g;
let m; let n = 0;
while ((m = re.exec(sk)) && n < 6) { n++; console.log('PHRASE', JSON.stringify(m[1].slice(0, 50)), 'inBook', book.includes(core.normP(m[1]))); }
