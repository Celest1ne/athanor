// Quality check for our CSP-adapted skills (mirrors CSP quality_check.py checks).
import fs from 'node:fs';

const target = process.argv[2] ?? 'E:\\Athanor\\skills\\乙咲玲';
const dir = fs.statSync(target).isDirectory() ? target : target.replace(/[\\/][^\\/]+$/, '');
const skPath = fs.statSync(target).isDirectory() ? `${target}\\SKILL.md` : target;
const sk = fs.readFileSync(skPath, 'utf8');

function countMatches(re) {
  return (sk.match(re) ?? []).length;
}

function section(text, reStart) {
  const m = text.match(reStart);
  if (!m) return '';
  const rest = text.slice(m.index + m[0].length);
  const nxt = rest.match(/^##\s+/m);
  return nxt ? rest.slice(0, nxt.index) : rest;
}

const results = [];
function push(name, ok, detail) {
  results.push({ name, ok, detail });
}

const bd = section(sk, /^##\s+.*(行为动态|行为模式).*$/m);
const bdSubs = (bd.match(/^###\s+/gm) ?? []).length;
push('行为子节 3-8', bdSubs >= 3 && bdSubs <= 8, `${bdSubs}`);

const markers = ['句式', '词汇', '语尾', '自称', '敬语', '节奏', '沉默', '口癖', '语气', '停顿', '情绪'];
const fnd = markers.filter((m) => sk.includes(m)).length;
push('表达质感', sk.includes('表达质感') && fnd >= 4, `markers=${fnd}`);

const hb = section(sk, /^##\s+.*(诚实边界|局限).*$/m);
const hbItems = (hb.match(/^[-*]\s+/gm) ?? []).length;
push('诚实边界>=3条', hbItems >= 3, `${hbItems}`);

const contr = countMatches(/矛盾|张力|冲突|既.*又|虽然.*但是/g);
push('矛盾被保留', contr >= 1, `${contr}`);

const ex = countMatches(/^###\s+场景[一二三四五六七八九十\d]/gm);
push('行为示例 3-8', ex >= 3 && ex <= 8, `${ex}`);

const hasRules = sk.includes('角色扮演规则');
const hasExit = /退出|exit/i.test(sk);
const hasFirst = /用「我」|第一人称|直接以/.test(sk);
push('扮演规则', hasRules && hasExit && hasFirst, `rules=${hasRules} exit=${hasExit} 1st=${hasFirst}`);

const hasUrls = /https?:\/\/[^\s)]+/.test(sk);
const hasSrcSec = /调研来源|来源|source/i.test(sk);
let hasSrcJson = false;
try { hasSrcJson = fs.existsSync(`${dir}\\references\\sources.json`); } catch {}
push('来源交代', hasUrls || hasSrcSec || hasSrcJson, `urls=${hasUrls} sec=${hasSrcSec} json=${hasSrcJson}`);

let manifest = null;
try { manifest = JSON.parse(fs.readFileSync(`${dir}\\manifest.json`, 'utf8')); } catch {}
const req = ['schema_version', 'name', 'character', 'work', 'generated_at', 'research_completed_at', 'latest_source_checked_at', 'covered_until', 'source_count'];
const missing = req.filter((k) => !manifest || manifest[k] === undefined || manifest[k] === null || manifest[k] === '');
push('manifest 字段', missing.length === 0, missing.length ? `missing ${missing.join(',')}` : 'ok');

let sj = null;
try { sj = JSON.parse(fs.readFileSync(`${dir}\\references\\sources.json`, 'utf8')); } catch {}
const recs = sj ? (sj.records ?? sj) : [];
const withDate = (Array.isArray(recs) ? recs : []).filter((r) => r.retrieved_at).length;
push('sources 检索日期', withDate >= 1, `${withDate}`);

let pass = 0;
console.log(`Quality Check: ${skPath}`);
for (const r of results) {
  if (r.ok) pass++;
  console.log(`  ${r.name}  ${r.ok ? 'PASS' : 'FAIL'}  ${r.detail}`);
}
console.log(`Result: ${pass}/${results.length}`);
process.exit(pass >= results.length - 1 ? 0 : 1);
