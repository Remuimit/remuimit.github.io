// 场地宽度固定为 480 个逻辑单位，纵向随手机屏幕延长。
export const WIDTH = 480;
export const DURATION = 24;
export const CORE = 3.2;
export const GRAZE = 13;
const TAU = 2 * Math.PI;
const down = Math.PI / 2;

// radius 是实心部分的半径，half 是胶囊中线的半长。发光边缘不参与判定。
export const shots = {
  jade:    { color: '#44e7b4', radius: 4.2, half: 0 },
  blue:    { color: '#50bdff', radius: 4.2, half: 0 },
  pink:    { color: '#ff5b9e', radius: 4.2, half: 0 },
  amber:   { color: '#ffb342', radius: 4.6, half: 0 },
  petal:   { color: '#c38aff', radius: 3.3, half: 4.5 },
  leaf:    { color: '#57edc6', radius: 3.3, half: 4.5 },
  slice:   { color: '#aeff66', radius: 6, half: 0 },
  melon:   { color: '#79eb75', radius: 6, half: 8 },
  giant:   { color: '#ffb54b', radius: 10, half: 14 },
  bud:     { color: '#ffa1cf', radius: 8, half: 0 }
};

export function distanceToShot(b, player, shape = shots[b.kind]) {
  const dx = player.x - b.x;
  const dy = player.y - b.y;
  const { half, radius } = shape;
  if (!half) return Math.hypot(dx, dy) - radius;
  const offset = Math.max(-half, Math.min(half, dx * b.cos + dy * b.sin));
  return Math.hypot(dx - offset * b.cos, dy - offset * b.sin) - radius;
}

function aim(origin, target) {
  return Math.atan2(target.y - origin.y, target.x - origin.x);
}

function shoot(list, origin, angle, speed, kind, turn = 0) {
  list.push({
    x: origin.x, y: origin.y, age: 0, angle, speed, kind, turn,
    sin: Math.sin(angle), cos: Math.cos(angle), grazed: false, seen: false
  });
}

function spread(list, origin, count, angle, gap, speed, kind, turn = 0) {
  for (let i = 0; i < count; i++) {
    shoot(list, origin, angle + (i - (count - 1) / 2) * gap, speed, kind, turn);
  }
}

// 每张符卡有自己的节拍、发射点与可读的躲避路线。弹速和密度随轮次提升。
export const spells = [
  {
    name: '翠符「千片青瓜」', color: '#a4fa78', hint: '从旋转的空隙穿过，小步引开黄瓜。',
    interval: .48, sway: 72,
    fire(list, boss, player, n) {
      spread(list, boss, 26, n * .105, TAU / 26, 144, n % 2 ? 'leaf' : 'jade');
      if (n % 3 === 0) spread(list, boss, 5, aim(boss, player), .16, 210, 'melon');
      if (n > 18 && n % 2) spread(list, boss, 11, down + Math.sin(n * .32) * .4, .22, 105, 'pink');
    }
  },
  {
    name: '镜符「双瓜并蒂」', color: '#8ad9ff', hint: '两侧交叉扫射，跟着一侧的弧线走。',
    interval: .29, sway: 0,
    fire(list, boss, player, n) {
      for (const side of [-1, 1]) {
        const source = { x: boss.x + side * 137, y: boss.y + 18 };
        const angle = down + side * (.67 * Math.sin(n * .24) - .35);
        spread(list, source, 9, angle, .236, 151, side < 0 ? 'blue' : 'pink');
      }
      if (n % 5 === 2) spread(list, boss, 7, aim(boss, player), .12, 214, 'slice');
    }
  },
  {
    name: '蔓符「缠枝回廊」', color: '#c6a2ff', hint: '藤蔓先弯后直，跟着同一条缝移动。',
    interval: .18, sway: 66,
    fire(list, boss, player, n) {
      const side = n % 2 ? 1 : -1;
      spread(list, boss, 15, down + side * n * .075, TAU / 15, 166, side > 0 ? 'petal' : 'leaf', side * .54);
      if (n % 9 === 0) spread(list, boss, 5, aim(boss, player), .29, 194, 'giant');
    }
  },
  {
    name: '雨符「黄瓜天降」', color: '#b2f789', hint: '沿瓜雨留下的缺口穿行，留心扇形弹。',
    interval: .52, sway: 143,
    fire(list, boss, player, n) {
      const gate = WIDTH / 2 + Math.sin(n * .42) * 163;
      for (let i = 0; i < 32; i++) {
        const x = (i + .5) * 15;
        if (Math.abs(x - gate) > 43) shoot(list, { x, y: 30 }, down, 192, i % 4 === 0 ? 'slice' : 'leaf');
      }
      if (n % 2 === 0) spread(list, boss, 13, aim(boss, player), .19, 134, 'amber');
    }
  },
  {
    name: '花符「瓜花流萤」', color: '#ffa6ce', hint: '粉色花苞会在上空绽开，先看外圈的来向。',
    interval: .52, sway: 82,
    fire(list, boss, player, n) {
      const angle = down + Math.sin(n * 1.8) * .88;
      shoot(list, boss, angle, 118, 'bud');
      for (let i = 0; i < 30; i++) {
        const a = TAU * i / 30;
        shoot(list, boss, a + n * .08, 128 + 47 * Math.cos(5 * a), 'petal');
      }
      if (n % 3 === 1) spread(list, boss, 5, aim(boss, player), .19, 218, 'melon');
    }
  },
  {
    name: '终符「万瓜归心」', color: '#ffcb76', hint: '回环弹和巨瓜交替，先引弹再反向切入。',
    interval: .22, sway: 95,
    fire(list, boss, player, n) {
      const sign = Math.cos(n * .12) > 0 ? 1 : -1;
      spread(list, boss, 16, n * .18, TAU / 16, 153, 'amber', sign * .26);
      spread(list, boss, 11, -n * .11, TAU / 11, 117, 'pink', -sign * .45);
      if (n % 7 === 0) spread(list, boss, 5, aim(boss, player), .165, 221, 'giant');
      if (n % 7 === 4) spread(list, boss, 9, down, .3, 213, 'leaf');
    }
  }
];

export function advanceShot(b, dt, children) {
  b.age += dt;
  if (b.turn && b.age <= 1.15) {
    b.angle += b.turn * dt;
    b.cos = Math.cos(b.angle);
    b.sin = Math.sin(b.angle);
  }
  b.x += b.cos * b.speed * dt;
  b.y += b.sin * b.speed * dt;
  if (b.kind === 'bud' && b.age >= .93) {
    spread(children, b, 16, b.angle, TAU / 16, 150, 'pink');
    b.gone = true;
  }
}
