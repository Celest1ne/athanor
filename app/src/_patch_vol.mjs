import fs from 'node:fs';

function rep(p, pairs) {
  let t = fs.readFileSync(p, 'utf8');
  for (const [a, b] of pairs) {
    const c = t.split(a).length - 1;
    t = t.split(a).join(b);
    console.log(p.slice(-16), c, 'x', a.slice(0, 36));
  }
  fs.writeFileSync(p, t, 'utf8');
}

rep('E:\\Athanor\\app\\src\\skill_vol.mjs', [
  ['一想到爸爸在看着我……我就紧张得不得了', '以前的演唱会压力也很大，但是这次更严重。一想到我面前有爸爸在看着……一想到这会决定我以后的人生……还有两个多星期，我却紧张得不得了'],
  ['（「不会不自然」）', ''],
]);

rep('E:\\Athanor\\app\\src\\skill_vol2.mjs', [
  ['担不起', '担不了'],
  ['「从旁支援若是能给玲……帮上忙，也算是回报了过去的自己」', '「我从旁支援若是能给玲————给千层酥组合帮上忙，也算是回报了过去的自己」'],
  ['「这我不能说太详细」', '「这涉及到她们的隐私，我不能说太详细」'],
  ['被说「你骗人」', '被说成骗人'],
  ['「我才没骗人！周围都反对我做漫画家的时候，只有凛太郎一直在支持我！……然后我就哭了！」', '「我才没骗人！周围都反对我做漫画家的时候，只有凛太郎一直在支持我！对我说『日未子姐姐一定能成为漫画家』！然后我就哭了！」'],
]);
