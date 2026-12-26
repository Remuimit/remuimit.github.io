import { WIDTH } from './spells.js?v=2';

export const WAVE_DURATION = 30;
export const waves = [
  { name: '黄瓜雨', mark: '雨', hint: '看准瓜雨的空隙，留意三连瓜片。', color: '#a4fa78' },
  { name: '螺旋瓜阵', mark: '旋', hint: '跟着瓜片旋转的方向，小步穿过缝隙。', color: '#99f5da' },
  { name: '追踪风暴', mark: '追', hint: '红圈瓜片会转弯，先引向一侧再折返。', color: '#ffadbc' },
  { name: '巨瓜来袭', mark: '巨', hint: '每四轮扇形弹中有一轮瞄准你的巨瓜。', color: '#ffda75' }
];

export const waveShots = {
  cucumber: { color: '#53df89', radius: 7, half: 8 },
  big:      { color: '#ffc952', radius: 13, half: 15 },
  chip:     { color: '#97de43', radius: 10, half: 0 },
  homing:   { color: '#ff576a', radius: 10, half: 0 }
};

const TAU = 2 * Math.PI;
const rand = (lo, hi) => lo + Math.random() * (hi - lo);

export function createWave(index, round) {
  const order = (round - 1) * waves.length + index;
  return { index, order, rainAt: 0, specialAt: order === 0 ? 3.8 : 1.4, volley: 0 };
}

function addBullet(list, x, y, vx, vy, kind) {
  list.push({ x, y, vx, vy, kind, angle: rand(0, TAU), spin: rand(-1.6, 1.6), age: 0 });
}

function fan(list, x, y, aim, count, gap, speed, kind = 'chip') {
  for (let i = 0; i < count; i++) {
    const a = aim + (i - (count - 1) / 2) * gap;
    addBullet(list, x, y, Math.cos(a) * speed, Math.sin(a) * speed, kind);
  }
}

// 道中始终有随风偏移的瓜雨，四波各自的攻击叠在这层瓜雨上。
export function fireWave(wave, list, player, source, top, height, elapsed) {
  const { index, order, volley } = wave;
  const time = order * WAVE_DURATION + elapsed;
  if (elapsed >= wave.rainAt) {
    const big = time > 6 && Math.random() < .12;
    const speed = rand(121, 181) + Math.min(85, time * .78);
    const wind = Math.sin(time * .8) * 27;
    addBullet(list, rand(20, WIDTH - 20), top - 33, wind, big ? speed * .8 : speed, big ? 'big' : 'cucumber');
    const gap = Math.max(.12, .29 - Math.min(25, time) * .0045 - order * .013);
    wave.rainAt = elapsed + rand(.86, 1.14) * (500 / WIDTH) * gap * (index === 0 ? 1 : 1.53);
  }
  if (index === 3) source.x = WIDTH * (.5 + .32 * Math.sin(elapsed * 1.45));
  if (elapsed < wave.specialAt) return;

  const hard = Math.min(1, time / 155);
  if (index === 0) {
    const x = rand(45, WIDTH - 45);
    fan(list, x, top - 12, Math.atan2(player.y - top, player.x - x), 3, .34, 175 + hard * 80);
    wave.specialAt = elapsed + rand(2.4, 3.7);
  } else if (index === 1) {
    fan(list, WIDTH / 2, top + 15, elapsed * 1.67, 6, TAU / 6, 160 + hard * 65);
    wave.specialAt = elapsed + .325 - hard * .07;
  } else if (index === 2) {
    const x = volley % 2 ? WIDTH + 10 : -10;
    const y = top + rand(10, (height - top) * .52);
    fan(list, x, y, Math.atan2(player.y - y, player.x - x), 5, .27, 140 + hard * 45, 'homing');
    wave.specialAt = elapsed + 1.65 - hard * .3;
  } else {
    const y = top + 55;
    if (volley % 4 === 3) {
      fan(list, source.x, y, Math.atan2(player.y - y, player.x - source.x), 3, .48, 176, 'big');
    } else {
      fan(list, source.x, y, Math.PI / 2 + Math.sin(volley * 2) * .21, 11, .277, 144 + hard * 45);
    }
    wave.specialAt = elapsed + 1.04 - hard * .21;
  }
  wave.volley++;
}

export function advanceWaveShot(b, dt, player) {
  b.age += dt;
  if (b.kind === 'homing' && b.age < 1.28) {
    const angle = Math.atan2(b.vy, b.vx);
    const speed = Math.hypot(b.vx, b.vy);
    const delta = Math.atan2(player.y - b.y, player.x - b.x) - angle;
    const turn = Math.max(-dt * .72, Math.min(dt * .72, Math.atan2(Math.sin(delta), Math.cos(delta))));
    b.vx = Math.cos(angle + turn) * speed;
    b.vy = Math.sin(angle + turn) * speed;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.angle += b.spin * dt;
  // 原版黄瓜贴图的长轴竖直，判定胶囊与贴图一起旋转。
  b.cos = -Math.sin(b.angle);
  b.sin = Math.cos(b.angle);
}
