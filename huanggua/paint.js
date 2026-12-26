import { WIDTH, CORE, GRAZE, shots } from './spells.js?v=2';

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

function picture(ctx, img, x, y, width, height = width) {
  if (img.complete && img.naturalWidth) ctx.drawImage(img, x - width / 2, y - height / 2, width, height);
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

function drawPlayer(ctx, player, image, time, gut, inv, focused, nearby, wave) {
  ctx.save();
  ctx.translate(player.x, player.y);
  if (inv > 0) circle(ctx, 0, 0, 33, '#54e5ff46', wave ? '#13a7ff' : '#95ecff', 2);
  ctx.save();
  if (focused || nearby) ctx.globalAlpha = focused ? .25 : .54;
  ctx.rotate(reduce.matches ? 0 : player.spin);
  portrait(ctx, image, 23, gut >= 70 ? '#ff5266' : wave ? '#009aff' : '#96ffeb');
  ctx.restore();
  if (focused) {
    circle(ctx, 0, 0, CORE + GRAZE, null, wave ? '#006250' : '#a1faffbf', 1);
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

  // 道中沿用原版整瓜、瓜片和巨瓜的贴图。
  function svgImage(markup) {
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup);
    return img;
  }
  const pick =
    svgImage(`<svg width="156" height="340" viewBox="0 0 78 170" xmlns="http://www.w3.org/2000/svg">
<path d="M32 9L28 2l-8 3 4 9" fill="#7ed948" stroke="#105542" stroke-width="4"/>
<path d="M8 34C-1 4 50-6 60 25Q87 86 63 147C53 179 1 167 11 131Q25 87 8 34" fill="#078253" stroke="#07543f" stroke-width="5"/>
<path d="M10 32C5 11 42 0 49 29Q70 91 50 142Q35 166 15 145C7 136 35 104 10 32" fill="#54c638"/>
<path d="M18 29Q19 17 32 19M28 41Q40 85 29 118" stroke="#b6ee63" stroke-width="8" stroke-linecap="round" fill="none"/>
<g fill="#10794e"><circle cx="44" cy="40" r="4"/><circle cx="51" cy="74" r="3"/><circle cx="25" cy="137" r="4"/><circle cx="43" cy="115" r="3"/></g>
<path d="M15 28q1-7 8-8" stroke="white" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`);
  const slice = svgImage(
    `<svg width="120" height="120" xmlns="http://www.w3.org/2000/svg"><circle cx="60" cy="60" r="56" fill="#6dd735" stroke="#016454" stroke-width="7"/><circle cx="60" cy="60" r="43" fill="#e5ff8a"/>${[0, 120, 240].map((a) => '<g transform="rotate(' + a + ' 60 60)"><ellipse cx="53" cy="36" rx="5" ry="12" fill="#a0d52f"/><ellipse cx="67" cy="36" rx="5" ry="12" fill="#a0d52f"/></g>').join('')}</svg>`
  );

  function drawCucumber(b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    if (b.kind === 'homing') {
      ctx.rotate(Math.atan2(b.vy, b.vx));
      ctx.fillStyle = '#ff66788c';
      ctx.beginPath();
      ctx.moveTo(-28, 0);
      ctx.lineTo(-6, -7);
      ctx.lineTo(-6, 7);
      ctx.fill();
      circle(ctx, 0, 0, 12, '#fff', '#ff576a', 2);
    }
    ctx.rotate(b.angle);
    if (b.kind === 'homing' || b.kind === 'chip') picture(ctx, slice, 0, 0, 22);
    else {
      if (b.kind === 'big') {
        ctx.scale(1.88, 1.88);
        ctx.shadowBlur = 6;
        ctx.shadowColor = '#ff9f00';
      }
      picture(ctx, pick, 0, 0, 16, 35);
    }
    ctx.restore();
  }

  function drawWaveSource(index, x, top, elapsed) {
    ctx.save();
    if (index === 1) {
      ctx.translate(WIDTH / 2, top + 15);
      ctx.rotate(elapsed * 1.67);
      circle(ctx, 0, 0, 23, '#fff', '#65c035', 2);
      picture(ctx, slice, 0, 0, 42);
    } else if (index === 3) {
      ctx.translate(x, top + 30);
      ctx.rotate(.12 * Math.sin(elapsed * 3));
      ctx.rotate(Math.PI / 2);
      picture(ctx, pick, 0, 0, 64, 143);
      ctx.rotate(-Math.PI / 2);
      for (const side of [-1, 1]) {
        circle(ctx, 17 * side, 0, 8, 'white', '#153649', 2);
        circle(ctx, 16 * side, 2, 4, '#173354');
        ctx.beginPath();
        ctx.moveTo(6 * side, -3);
        ctx.lineTo(26 * side, -11);
        ctx.strokeStyle = '#103048';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      label(ctx, '▼', 0, 12, '#163253', 12);
    }
    ctx.restore();
  }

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

  function preview(time, height) {
    for (let i = 0; i < 26; i++) {
      const f = (i * .381 + time * (.095 + i % 3 * .011)) % 1;
      const x = 22 + (i * 167 % (WIDTH - 44)) + 12 * Math.sin(i + time);
      const y = f * height;
      const center = Math.abs(x - WIDTH / 2) < 165;
      ctx.globalAlpha = center ? Math.max(0, Math.min(1, (.35 - f) * 12)) : 1;
      drawCucumber({ x, y, kind: ['cucumber', 'chip', 'cucumber', 'big'][i % 4], angle: i + time * Math.cos(i) });
    }
    ctx.globalAlpha = 1;
  }

  return function paint(frame) {
    const { boss, bullets, items, fx, height, phase, wave, inv, ring, flash, gut } = frame;
    const time = reduce.matches ? 0 : frame.time;
    const player = frame.preview ? { ...frame.player, spin: time * .92 } : frame.player;
    ctx.setTransform(board.width / WIDTH, 0, 0, board.height / height, 0, 0);
    ctx.clearRect(0, 0, WIDTH, height);
    if (wave) {
      if (frame.preview) preview(time, height);
      drawWaveSource(wave.index, boss.x, frame.fieldTop, frame.elapsed);
    } else {
      for (const star of stars) {
        const y = (star.y * height + time * 7 * star.r) % height;
        circle(ctx, star.x, y, star.r, '#cefaff5c');
      }
      drawHalo(ctx, boss, time, phase.color, frame.twins);
    }
    if (frame.ice > 0) {
      ctx.fillStyle = '#47c5ff29';
      ctx.fillRect(0, 0, WIDTH, height);
    }
    drawPlayer(ctx, player, face, time, gut, inv, frame.focused, frame.nearby, wave);
    for (const item of items) {
      const r = (wave ? 21 : 15) + Math.sin(time * 4);
      if (wave) circle(ctx, item.x, item.y, r, '#fff', item.kind === 3 ? '#ffac00' : '#009bff', 2.6);
      else circle(ctx, item.x, item.y, r + 2, '#102544', '#ffefae', 1.8);
      label(ctx, ['🥛','🧊','🤮','×2'][item.kind], item.x, item.y, '#ffe198', wave ? 23 : 19);
    }
    for (const b of bullets) {
      if (wave) {
        drawCucumber(b);
        continue;
      }
      if (b.kind === 'bud') circle(ctx, b.x, b.y, 11 + b.age * 14, null, '#ffa1cfac', 1.2);
      drawShot(b.x, b.y, b.kind, b.angle);
    }
    // 新弹从头像边缘显现，密集弹幕也不会遮住发射者。
    if (!wave) {
      ctx.save();
      ctx.translate(boss.x, boss.y);
      circle(ctx, 0, 0, 40, '#08352b', '#ffe9ae', 1.3);
      portrait(ctx, bossImage, 35, phase.color);
      ctx.restore();
    }
    if (ring > 0) {
      const r = frame.clearRadius * (1 - (ring / .55) ** 2);
      ctx.globalAlpha = Math.min(1, ring * 3);
      circle(ctx, player.x, player.y, r, '#87ffd21a', '#fff3b8', 3);
      circle(ctx, player.x, player.y, r * .92, null, '#67edd6', 1.7);
      for (let i = 0; i < 15; i++) {
        const a = TAU * i / 15;
        const x = player.x + r * Math.sin(a);
        const y = player.y + r * Math.cos(a);
        if (wave) picture(ctx, vomit, x, y, 32);
        else drawShot(x, y, 'amber', 0);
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
