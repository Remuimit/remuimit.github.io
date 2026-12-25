// 所有素材同源，海报在浏览器里绘制，手机可直接长按保存。
export async function makePoster(avatar, night) {
  await Promise.all([avatar.decode(), night.decode(), document.fonts.ready]);
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1620;
  const ctx = canvas.getContext('2d');
  const cream = '#fff6de';
  const gold = '#ffdc95';
  const blue = '#091932';
  const sans = 'Inter, "PingFang SC", "Microsoft YaHei", sans-serif';
  const brush = 'Lettering, "Kaiti SC", KaiTi, serif';
  function write(text, x, y, font, color = cream, align = 'left') {
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
  }

  ctx.fillStyle = blue;
  ctx.fillRect(0, 0, 1080, 1620);
  ctx.drawImage(night, -350, 0, 1470, 980);
  const fade = ctx.createLinearGradient(0, 670, 0, 977);
  fade.addColorStop(0, '#09193200');
  fade.addColorStop(1, blue);
  ctx.fillStyle = fade;
  ctx.fillRect(0, 670, 1080, 310);
  write('2026   ·   年度聊天记录报告', 78, 106, '32px ' + sans, gold);
  ctx.save();
  ctx.translate(65, 288);
  ctx.rotate(-.06);
  write('致黄瓜酱的', 0, 0, '102px ' + brush);
  write('365', 0, 186, 'italic 600 214px Numbers, Georgia, serif', gold);
  write('天', 302, 181, '126px ' + brush, gold);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(150, 998, 77, 0, 2 * Math.PI);
  ctx.clip();
  ctx.drawImage(avatar, 73, 921, 154, 154);
  ctx.restore();
  ctx.lineWidth = 4;
  ctx.strokeStyle = gold;
  ctx.stroke();
  write('黄瓜酱', 260, 989, 'bold 54px ' + sans);
  write('群聊首席音频工程师', 262, 1048, '35px ' + sans, gold);
  ctx.fillStyle = '#99b4da50';
  ctx.fillRect(75, 1135, 930, 2);
  const stats = [['8,716 条', '留存文字消息'], ['没绷住', '年度中文口头禅'], ['？', '最常用的引用回复']];
  stats.forEach(([value, label], i) => {
    const x = 221 + i * 319;
    write(value, x, 1260, 'bold 52px ' + sans, cream, 'center');
    write(label, x, 1326, '30px ' + sans, '#c3cee7', 'center');
  });
  ctx.fillStyle = '#99b4da50';
  ctx.fillRect(75, 1402, 930, 2);
  write('圣诞快乐，黄瓜酱。', 540, 1527, '67px ' + brush, gold, 'center');
  return canvas.toDataURL('image/png');
}
