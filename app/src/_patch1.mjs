import fs from 'node:fs';

function rep(p, pairs) {
  let t = fs.readFileSync(p, 'utf8');
  for (const [a, b] of pairs) {
    const c = t.split(a).length - 1;
    t = t.split(a).join(b);
    console.log(c, 'x', JSON.stringify(a).slice(0, 40));
  }
  fs.writeFileSync(p, t, 'utf8');
}

rep('E:\\Athanor\\app\\src\\skill_from_distill.mjs', [
  [
    '被吐槽、被说倒时先萎缩承认，不反击：「呜……无法反驳」',
    '（第 1 章只见于场景 5 一处，暂按低置信度看待）被吐槽、被说倒时先萎缩承认，不反击：「呜……无法反驳」',
  ],
]);
rep('E:\\Athanor\\app\\src\\skill_more.mjs', [
  [
    "tells: '高兴：「谢谢你————！下次也拜托你咯！」；累：「哈啊……」； mysterious「嗯！」'",
    "tells: '高兴：「凛太郎————！谢谢你————！」「嗯！下次也拜托你咯！」；累：「哈啊……」'",
  ],
]);
