import { WIDTH, CORE, GRAZE, shots } from './spells.js?v=1';

const TAU = Math.PI * 2;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

function circle(ctx, x, y, r, fill, stroke, width = 1) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

// 发光和多层描边只绘制一次。密集弹幕按弹种共用纹理。
function makeSprite(kind) {
  const sprite = document.createElement('canvas');
  const { radius: r, half, color } = shots[kind];
  const size = (r + half + 11) * 2;
  sprite.width = sprite.height = Math.ceil(size * 3);
  const ctx = sprite.getContext('2d');
  ctx.translate(sprite.width / 2, sprite.height / 2);
  ctx.scale(3, 3);
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.ellipse(0, 0, r + half + .7, r + .7, 0, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#001230';
  ctx.lineWidth = .9;
  ctx.stroke();
  if (kind === 'giant' || kind === 'melon') {
    ctx.beginPath();
    ctx.roundRect(-r - half, -r, 2 * (half + r), 2 * r, r);
    ctx.fillStyle = '#62cc48';
    ctx.fill();
    ctx.strokeStyle = kind === 'giant' ? '#ffc952' : '#e3ff95';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-half, -r * .5);
    ctx.lineTo(half, -r * .5);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#dbff9b';
    ctx.lineWidth = r * .27;
    ctx.stroke();
    for (let i = -2; i <= 2; i++) circle(ctx, i * half * .48, (i % 2 === 0 ? .35 : 0) * r, .15 * r, '#178342');
  } else if (kind === 'slice') {
    circle(ctx, 0, 0, r * .82, '#f5ffc8', '#349838', 1.2);
    for (let i = 0; i < 3; i++) {
      ctx.rotate(TAU / 3);
      circle(ctx, 0, 2.5, 1.1, '#86cc52');
    }
  } else {
    ctx.beginPath();
    ctx.ellipse(0, 0, (r + half) * .65, r * .62, 0, 0, TAU);
    ctx.fillStyle = '#fffdf3';
    ctx.fill();
  }
  return { sprite, size };
}

function picture(ctx, img, x, y, size) {
  if (img.complete && img.naturalWidth) ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
}

function portrait(ctx, img, r, color) {
  circle(ctx, 0, 0, r + 1, '#172744', color, 2);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.clip();
  picture(ctx, img, 0, 0, r * 2);
  ctx.restore();
}

function drawHalo(ctx, boss, time, color, twins) {
  ctx.save();
  ctx.translate(boss.x, boss.y);
  if (twins) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(side * 70, 50, side * 137, 18);
      ctx.strokeStyle = color + '65';
      ctx.stroke();
      circle(ctx, side * 137, 18, 14, '#162855', side < 0 ? '#89e9ff' : '#ff95b8', 2);
      circle(ctx, side * 137, 18, 7, '#fff6d4');
    }
  }
  ctx.save();
  ctx.rotate(time * .3);
  circle(ctx, 0, 0, 64, color + '13', color + '75');
  circle(ctx, 0, 0, 59, null, color + '95');
  ctx.strokeStyle = color + '96';
  ctx.lineWidth = .8;
  for (let i = 0; i < 3; i++) {
    ctx.strokeRect(-41, -41, 82, 82);
    ctx.rotate(TAU / 12);
  }
  for (let i = 0; i < 24; i++) {
    ctx.rotate(TAU / 24);
    const gem = i % 4 === 0;
    ctx.fillStyle = gem ? '#ffe1a6' : color;
    ctx.beginPath();
    ctx.moveTo(0, gem ? -73 : -63);
    ctx.lineTo(gem ? 4 : 1.3, -58);
    ctx.lineTo(0, gem ? -49 : -55);
    ctx.lineTo(gem ? -4 : -1.3, -58);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

function drawPlayer(ctx, player, image, time, gut, inv, focused, nearby) {
  ctx.save();
  ctx.translate(player.x, player.y);
  if (inv > 0) circle(ctx, 0, 0, 33, '#54e5ff46', '#95ecff', 2);
  ctx.save();
  if (focused || nearby) ctx.globalAlpha = focused ? .25 : .54;
  ctx.rotate(time * (.64 + .012 * gut));
  portrait(ctx, image, 23, gut >= 70 ? '#ff7c91' : '#96ffeb');
  ctx.restore();
  if (focused) {
    circle(ctx, 0, 0, CORE + GRAZE, null, '#a1faffbf', 1);
    ctx.rotate(-time * 2);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(TAU / 4);
      circle(ctx, 28, 0, 2.6, '#ecffff', '#43edff');
    }
  }
  ctx.restore();
}

function drawCore(ctx, p, inv) {
  // 红色实心部分与碰撞检测共享半径，外侧高对比描边仅作为瞄准辅助。
  circle(ctx, p.x, p.y, CORE + 2, '#fff', '#160c2e', 1.7);
  circle(ctx, p.x, p.y, CORE, inv > 0 ? '#0b9ee9' : '#fb1344');
}

function label(ctx, text, x, y, color, size) {
  ctx.font = 'bold ' + size + 'px system-ui,"PingFang SC",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#040f2b';
  ctx.lineWidth = 3;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function createPainter(board, face) {
  const ctx = board.getContext('2d');
  const bossImage = new Image();
  const vomit = new Image();
  bossImage.src = 'boss.jpg';
  vomit.src = 'vomit.png';
  const sprites = Object.fromEntries(Object.keys(shots).map(kind => [kind, makeSprite(kind)]));
  const stars = Array.from({ length: 65 }, () => ({ x: Math.random() * WIDTH, y: Math.random(), r: Math.random() * 1.25 + .3 }));

  function drawShot(x, y, kind, angle) {
    const { sprite, size } = sprites[kind];
    if (shots[kind].half) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
      ctx.restore();
    } else ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
  }

  function preview(boss, time, height) {
    // 开场时沿两侧展开，留出中央按钮和头像的空间。
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 28; i++) {
        const f = (i / 28 + time * .055) % 1;
        const x = boss.x + sign * Math.sin(f * 2.55) * 218;
        const y = boss.y + f * f * height * .67;
        ctx.globalAlpha = Math.min(1, f * 6, (1 - f) * 6);
        drawShot(x, y, i % 4 ? 'leaf' : 'slice', 1.57 - sign * Math.cos(f * 2.55));
        drawShot(x - sign * Math.sin(f * 8) * 35, y - 30, 'pink', 0);
      }
    }
    ctx.globalAlpha = 1;
  }

  return function paint(frame) {
    const { boss, player, bullets, items, fx, height, spell, inv, ring, flash, gut } = frame;
    const time = reduce.matches ? 0 : frame.time;
    ctx.setTransform(board.width / WIDTH, 0, 0, board.height / height, 0, 0);
    ctx.clearRect(0, 0, WIDTH, height);
    for (const star of stars) {
      const y = (star.y * height + time * 7 * star.r) % height;
      circle(ctx, star.x, y, star.r, '#cefaff5c');
    }
    if (frame.ice > 0) {
      ctx.fillStyle = '#47c5ff29';
      ctx.fillRect(0, 0, WIDTH, height);
    }
    if (frame.preview) preview(boss, time, height);
    drawHalo(ctx, boss, time, spell.color, frame.twins);
    drawPlayer(ctx, player, face, time, gut, inv, frame.focused, frame.nearby);
    for (const item of items) {
      const r = 15 + Math.sin(time * 4);
      circle(ctx, item.x, item.y, r + 2, '#102544', '#ffefae', 1.8);
      label(ctx, ['🥛','🧊','🤮','×2'][item.kind], item.x, item.y, '#ffe198', 19);
    }
    for (const b of bullets) {
      if (b.kind === 'bud') circle(ctx, b.x, b.y, 11 + b.age * 14, null, '#ffa1cfac', 1.2);
      drawShot(b.x, b.y, b.kind, b.angle);
    }
    // 新弹从头像边缘显现，密集弹幕也不会遮住发射者。
    ctx.save();
    ctx.translate(boss.x, boss.y);
    circle(ctx, 0, 0, 40, '#08352b', '#ffe9ae', 1.3);
    portrait(ctx, bossImage, 35, spell.color);
    ctx.restore();
    if (ring > 0) {
      const r = frame.clearRadius * (1 - (ring / .55) ** 2);
      ctx.globalAlpha = Math.min(1, ring * 3);
      circle(ctx, player.x, player.y, r, '#87ffd21a', '#fff3b8', 3);
      circle(ctx, player.x, player.y, r * .92, null, '#67edd6', 1.7);
      for (let i = 0; i < 15; i++) {
        const a = TAU * i / 15;
        drawShot(player.x + r * Math.sin(a), player.y + r * Math.cos(a), 'amber', 0);
      }
    }
    for (const e of fx) {
      ctx.globalAlpha = Math.min(1, e.life / e.duration * 2);
      if (e.vomit) picture(ctx, vomit, e.x, e.y, e.r * 2);
      else if (e.text) label(ctx, e.text, Math.max(50, Math.min(WIDTH - 50, e.x)), e.y, e.color, 16);
      else circle(ctx, e.x, e.y, e.r, e.color);
    }
    ctx.globalAlpha = 1;
    if (flash > 0 || gut >= 70) {
      const v = ctx.createRadialGradient(WIDTH / 2, height / 2, WIDTH * .34, WIDTH / 2, height / 2, height * .62);
      v.addColorStop(0, '#ff434300');
      v.addColorStop(1, 'rgba(255,63,83,' + (flash + (gut >= 70 ? .22 + .05 * Math.sin(time * 5) : 0)) + ')');
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, WIDTH, height);
    }
    drawCore(ctx, player, inv);
  };
}
