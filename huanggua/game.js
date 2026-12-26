import { WIDTH, CORE, GRAZE, DURATION, spells, shots, advanceShot, distanceToShot } from './spells.js?v=2';
import { WAVE_DURATION, waves, waveShots, createWave, fireWave, advanceWaveShot } from './waves.js?v=1';
import { createPainter } from './paint.js?v=2';

const phases = [...waves, ...spells];
const shapes = { ...waveShots, ...shots };
const HIT_DAMAGE = 25;
const MILK_CHANCE = .1;
const MILK_HEAL = 20;

export function initGame(jumpScene) {
  const directPlay = !jumpScene;
  const $ = (id) => document.getElementById(id);
  // 在桌面浏览器中用 ?mobile 预览窄屏操作布局。
  if (location.search === '?mobile' && window.self === window.top && innerWidth > 600) {
    jumpScene.showJumpScene(false);
    const frame = document.createElement('iframe');
    frame.title = '黄瓜酱手机试玩';
    frame.src = location.pathname;
    frame.style.cssText =
      'display:block;border:0;background:#eff2f6;width:min(390px,100vw);height:min(844px,100dvh);border-radius:16px;box-shadow:0 16px 56px #284c772b';
    document.body.classList.add('mobile-preview');
    document.body.style.cssText =
      'display:grid;place-items:center;height:100dvh;background:var(--preview-bg,linear-gradient(140deg,#d3eeff,#f1f9ff 60%,#cff4ea))';
    document.body.replaceChildren(frame);
    return;
  }

  const game = $('game');
  const board = $('board');
  const field = $('field');
  const intro = $('intro');
  const chats = $('chats');
  const music = $('bgm');
  const mobileQuery = matchMedia('(pointer: coarse), (max-width: 600px), (max-height: 500px) and (max-width: 1000px)');
  const touch = navigator.maxTouchPoints > 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const keys = new Set();
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);
  const player = { x: WIDTH / 2, y: 0, tx: WIDTH / 2, ty: 0, spin: 0 };
  const boss = { x: WIDTH / 2, y: 122 };
  const pickups = ['反胃值 −' + MILK_HEAL + '%', '冰冻 5 秒', '全屏清除', '双倍躲避 8 秒'];
  let height = 640, fieldTop = 0;
  let mobile, paint, audio, drag, prevTap;
  let state = 'home';
  let waiting = false;
  let last = 0;
  let run = 0;
  let hudTick = 0;
  let best = 0;
  let muted = false;
  let musicOff = false;
  let blocked = false;
  let focusLocked = false;
  let practice = null;
  let phaseIndex, round, phase, wave, duration, elapsed, survival, attackTime, nextAttack, volley;
  let dodged, grazes, uses, captures, eligible, gut, cd, inv, ice, double, flash, ring, clearRadius;
  let giftAt, toastUntil, ending, nearby;
  let chatIndex;
  let bullets, items, fx;

  function put(id, value) {
    const el = $(id);
    const text = String(value);
    if (el.textContent !== text) el.textContent = text;
  }

  function resize() {
    mobile = touch || mobileQuery.matches;
    game.dataset.mobile = mobile ? 'on' : 'off';
    if (!board.clientWidth || !board.clientHeight) return;
    const oldHeight = height;
    height = WIDTH * board.clientHeight / board.clientWidth;
    fieldTop = height * .076;
    const scale = Math.min(2, window.devicePixelRatio || 1);
    board.width = Math.round(board.clientWidth * scale);
    board.height = Math.round(board.clientHeight * scale);
    if (state === 'home') return;
    const ratio = height / oldHeight;
    for (const obj of [player, ...bullets, ...items, ...fx]) obj.y *= ratio;
    player.ty *= ratio;
    if (waiting) showOpening();
    if (state === 'playing' && !waiting && Math.abs(ratio - 1) > .2) pause();
    hud();
    render();
  }
  new ResizeObserver(resize).observe(field);
  mobileQuery.addEventListener('change', resize);

  try {
    best = Number(localStorage.getItem('hg-best-v1')) || 0;
    muted = localStorage.getItem('hg-muted') === '1';
    musicOff = localStorage.getItem('hg-music-off') === '1';
  } catch {}

  function remember(key, value) {
    try { localStorage.setItem(key, value); } catch {}
  }
  function sound(f, to, d = 0.15, type = 'sine', delay = 0) {
    if (!audio || muted) return;
    const osc = audio.createOscillator(),
      g = audio.createGain(),
      now = audio.currentTime + delay;
    osc.type = type;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(to, now + d);
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(0.075, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + d);
    osc.connect(g);
    g.connect(audio.destination);
    osc.start(now);
    osc.stop(now + d + 0.02);
  }
  function wake() {
    try {
      audio ??= new (window.AudioContext || window.webkitAudioContext)();
      audio.resume().catch(() => {});
    } catch {}
  }

  // 用媒体元素流式播放，首次操作前不请求音频。暂停、切后台、退出都停止播放。
  music.volume = .46;
  function audioControls() {
    $('audio').querySelector('use').setAttribute('href', muted ? '#mute' : '#sound');
    $('audio').setAttribute('aria-label', muted ? '开启声音' : '关闭声音');
    $('audio').title = muted ? '开启声音' : '关闭声音';
    const on = !muted && !musicOff && !blocked;
    $('music').setAttribute('aria-pressed', String(on));
    $('music').setAttribute('aria-label', on ? '关闭背景音乐' : '开启背景音乐');
    let label = '已关闭';
    if (blocked) label = '点击重试';
    else if (on && music.paused) label = '待播放';
    else if (on) label = music.readyState < 3 ? '缓冲中' : '播放中';
    put('music-state', label);
    $('music').title = '春日影 · Femme Cover · ' + label;
  }
  function playMusic() {
    if (musicOff || muted || state !== 'playing' || waiting || document.hidden) {
      music.pause();
      audioControls();
      return;
    }
    blocked = false;
    if (music.error) music.load();
    music.play().catch(error => {
      if (error.name === 'AbortError') return;
      blocked = true;
      audioControls();
    });
    audioControls();
  }
  for (const type of ['playing', 'pause', 'waiting']) music.addEventListener(type, audioControls);
  music.addEventListener('error', () => {
    blocked = true;
    audioControls();
  });
  $('audio').onclick = () => {
    muted = !muted;
    remember('hg-muted', muted ? '1' : '0');
    wake();
    playMusic();
    sound(630, 880);
  };
  $('music').onclick = () => {
    musicOff = !muted && !blocked && !musicOff;
    if (muted) {
      muted = false;
      remember('hg-muted', '0');
    }
    blocked = false;
    remember('hg-music-off', musicOff ? '1' : '0');
    playMusic();
  };

  function focused() {
    return focusLocked || keys.has('ShiftLeft') || keys.has('ShiftRight');
  }
  function inputsOff() {
    prevTap = null;
    drag = null;
    keys.clear();
    player.tx = player.x;
    player.ty = player.y;
  }
  function home() {
    music.pause();
    if (directPlay) {
      location.replace('/');
      return;
    }
    ++run;
    state = 'home';
    inputsOff();
    $('veil').hidden = game.hidden = true;
    game.inert = false;
    document.body.dataset.mode = 'home';
    document.title = '黄瓜酱~';
    jumpScene.showJumpScene(true);
  }

  function announce(title, desc, upper, seconds) {
    intro.removeAttribute('aria-hidden');
    $('announcement').innerHTML = (upper ? '<em>' + upper + '</em>' : '') + title + '<small>' + desc + '</small>';
    $('begin').hidden = $('training').hidden = !waiting;
    toastUntil = survival + seconds;
  }
  function showOpening() {
    const controls = mobile ? '滑动走位 · 轻点低速 · 双击清弹' : '鼠标或方向键移动 · 按住 Shift 低速 · 空格清弹';
    announce('守住中心红点', controls, '四波道中 · 关底六张符卡', Infinity);
  }

  // 延续黄瓜雨的 QQ 气泡，聊天只出现在战场外。
  function chat() {
    const lines = gut >= 60 ? ['再来一根？', '真要吐了！', '🥒🥒🥒', '救命啊！'] :
      ['黄瓜酱～', '干嘛呀？', '来根黄瓜？', '不要，谢谢。', '🥒🥒🥒', '我还能忍！'];
    const row = document.createElement('div');
    row.className = chatIndex % 2 ? 'balloon' : 'balloon friend';
    const bubble = document.createElement('span');
    bubble.textContent = lines[chatIndex++ % lines.length];
    row.append(bubble);
    chats.append(row);
    if (chats.children.length > 5) chats.firstElementChild.remove();
  }

  function loadPhase(index, offset = 0) {
    phaseIndex = index;
    phase = phases[index];
    wave = index < waves.length ? createWave(index, round) : null;
    duration = wave ? WAVE_DURATION : DURATION;
    elapsed = offset;
    attackTime = nextAttack = volley = 0;
    bullets = [];
    nearby = false;
    eligible = !wave;
    boss.x = WIDTH / 2;
    player.y = Math.max(player.y, movementTop());
    player.ty = Math.max(player.ty, movementTop());

    const group = wave ? waves : spells;
    const position = wave ? index : index - waves.length;
    const label = wave ? '道中' : '关底';
    const stamps = $('stamps');
    if (position === 0 || practice !== null) {
      stamps.setAttribute('aria-label', wave ? '道中进度' : '关底符卡收取记录');
      stamps.replaceChildren(...group.map(entry => {
        const stamp = document.createElement('li');
        stamp.textContent = entry.mark || entry.name[0];
        stamp.title = entry.name;
        return stamp;
      }));
    }
    stamps.children[position].className = 'active';
    game.dataset.phase = wave ? 'wave' : 'boss';
    game.style.setProperty('--accent', phase.color);
    field.style.setProperty('--aura', phase.color + '29');
    put('wave', (practice !== null ? '练习' : label) + ' ' + (position + 1) + '/' + group.length);
    put('spell-name', phase.name);
    put('round', practice !== null ? label + '练习' : '第 ' + round + ' 轮 · ' + label);
    put('hint', phase.hint);
    if (wave) put('eligibility', practice !== null ? '单波练习' : '下一波 · ' + (waves[index + 1]?.name || '关底符卡'));
  }

  function start(which = null, showTitle = false) {
    if (state === 'home') jumpScene?.showJumpScene(false);
    state = 'home';
    document.title = '黄瓜酱的极限忍耐';
    document.body.dataset.mode = 'game';
    game.hidden = false;
    $('veil').hidden = true;
    game.inert = false;
    paint ??= createPainter(board, $('face'));
    resize();
    inputsOff();
    player.x = player.tx = WIDTH / 2;
    const startY = showTitle || which >= waves.length ? .82 : mobile ? .63 : .71;
    player.y = player.ty = height * startY;
    player.spin = 0;
    focusLocked = nearby = false;
    items = [];
    fx = [];
    chats.replaceChildren();
    chatIndex = 0;
    for (let i = 0; i < 4; i++) chat();
    survival = dodged = grazes = uses = captures = 0;
    gut = cd = inv = ice = double = flash = ring = clearRadius = 0;
    giftAt = 6;
    practice = which;
    round = 1;
    loadPhase(practice ?? 0);
    music.pause();
    if (music.readyState) music.currentTime = 0;
    state = 'playing';
    waiting = showTitle;
    if (waiting) {
      showOpening();
      audioControls();
    } else beginPhase();
    hud();
    last = performance.now();
    loop(++run);
  }
  function beginPhase() {
    wake();
    playMusic();
    announce(phase.name, phase.hint, $('round').textContent, 1.18);
    sound(440, 660);
    sound(660, 880, .18, 'sine', .12);
  }
  function activate() {
    if (!waiting || state !== 'playing') return;
    waiting = false;
    prevTap = null;
    last = performance.now();
    beginPhase();
    hud();
  }
  $('start').onclick = () => start();
  $('begin').onclick = activate;
  $('training').onclick = () => pause(true);
  $('focus').onclick = () => {
    focusLocked = !focusLocked;
    hud();
  };

  function hud() {
    put('seconds', survival.toFixed(1));
    put('record', practice !== null ? '练习中' : '最佳 ' + best.toFixed(1) + 's');
    put('remaining', Math.max(0, duration - elapsed).toFixed(1));
    $('duration').style.transform = 'scaleX(' + Math.max(0, 1 - elapsed / duration) + ')';
    put('level', gut + '%');
    put('count', dodged);
    put('graze', grazes);
    put('captured', captures);
    if (!wave) put('eligibility', eligible ? '可收取' : '已破卡');
    put('mood', gut < 30 ? '😐' : gut < 60 ? '😰' : gut < 90 ? '🤢' : '🤮');
    $('fill').style.width = gut + '%';
    $('fill').style.backgroundColor = gut < 40 ? '#21c99d' : gut < 70 ? '#ffb22f' : '#ff5266';
    game.dataset.wait = waiting ? 'yes' : 'no';
    $('focus').setAttribute('aria-pressed', String(focused()));
    $('focus').querySelector('small').textContent = mobile ? (focused() ? '已开启' : '点按切换') : 'Shift';
    $('blast').disabled = cd > 0 || state !== 'playing' || waiting;
    $('blast').style.setProperty('--progress', String(1 - cd / 8));
    put('ready', cd > 0 ? Math.max(.1, cd).toFixed(1) + 's' : '冲击波');
    put('tip', mobile ? '双击场地' : 'Space');
    put('status', [ice > 0 ? '冰冻 ' + Math.ceil(ice) + 's' : '', double > 0 ? '×2 ' + Math.ceil(double) + 's' : '',
      mobile && !wave && !eligible ? '已破卡' : ''].filter(Boolean).join('  ·  '));
  }

  function pop(x, y, text, color = '#b9fff0') {
    fx.push({ x, y, text, color, life: .85, duration: .85, vy: -38, vx: 0 });
  }
  function sparks(x, y, count, color, vomit = false) {
    if (reduce.matches) return;
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2);
      const v = vomit ? rand(100, 430) : rand(32, 155);
      const duration = vomit ? 1.2 : rand(.18, .46);
      fx.push({ x, y, vomit, color, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: duration, duration, r: vomit ? rand(8, 21) : rand(1, 3) });
    }
  }
  function clearArea(full) {
    const radius = wave ? 230 : 168;
    bullets = bullets.filter(b => {
      if (!full && Math.hypot(b.x - player.x, b.y - player.y) > radius) return true;
      if (b.seen) {
        sparks(b.x, b.y, 2, shapes[b.kind].color);
        dodged += double > 0 ? 2 : 1;
      }
      return false;
    });
    ring = .55;
    clearRadius = full ? Math.hypot(WIDTH, height) : radius;
    inv = Math.max(inv, .72);
    sound(110, 612, .42, 'triangle');
  }
  function blast() {
    if (state !== 'playing' || cd > 0 || waiting) return;
    cd = 8;
    uses++;
    eligible = false;
    clearArea(false);
    hud();
  }
  $('blast').onclick = blast;
  function gift() {
    const kind = Math.random() < MILK_CHANCE ? 0 : Math.floor(rand(1, pickups.length));
    items.push({ x: rand(36, WIDTH - 36), y: wave ? fieldTop - 23 : 60, kind });
    giftAt = survival + (wave ? rand(5, 7) : rand(7, 10));
  }
  function collect(item) {
    if (item.kind === 0) gut = Math.max(0, gut - MILK_HEAL);
    if (item.kind === 1) ice = 5;
    if (item.kind === 2) clearArea(true);
    if (item.kind === 3) double = 8;
    pop(item.x, item.y, pickups[item.kind]);
    sparks(item.x, item.y, 12, '#62ceff');
    sound(600, 1040, .19);
    sound(870, 1350, .14, 'sine', .09);
  }
  function hit(b) {
    gut = Math.min(100, gut + HIT_DAMAGE);
    eligible = false;
    flash = reduce.matches ? 0 : .38;
    inv = wave ? 1.1 : .95;
    pop(player.x, player.y - 32, '+' + HIT_DAMAGE + '%', '#ff92a7');
    sparks(b.x, b.y, 12, '#ff6371');
    sound(255, 77, .22, 'triangle');
    if (gut === 100) {
      state = 'ending';
      music.pause();
      ending = reduce.matches ? .1 : 1;
      inputsOff();
      ring = .55;
      clearRadius = Math.hypot(WIDTH, height);
      sparks(player.x, player.y, 36, '#ff6371', true);
      sound(420, 50, .72, 'sawtooth', .08);
      hud();
    }
  }

  function movementTop() {
    if (!wave) return 184;
    return fieldTop + (wave.index === 3 ? 92 : 26);
  }

  // 道中保留原来的鼠标跟随手感，按低速键时与关底共用精细移动。
  function move(dt) {
    const ax = Number(keys.has('ArrowRight') || keys.has('KeyD')) - Number(keys.has('ArrowLeft') || keys.has('KeyA'));
    const ay = Number(keys.has('ArrowDown') || keys.has('KeyS')) - Number(keys.has('ArrowUp') || keys.has('KeyW'));
    const keyboard = ax || ay;
    const speed = focused() ? 123 : wave ? 330 : keyboard ? 315 : 515;
    const step = speed * dt;
    if (keyboard) {
      player.tx = player.x + ax * step;
      player.ty = player.y + ay * step;
    }
    const edge = wave ? 26 : 10;
    player.tx = clamp(player.tx, edge, WIDTH - edge);
    player.ty = clamp(player.ty, movementTop(), height - (wave ? 26 : 12));
    const dx = player.tx - player.x;
    const dy = player.ty - player.y;
    const fraction = wave && !keyboard && !focused()
      ? 1 - Math.exp(-(mobile ? 43 : 26) * dt)
      : Math.min(1, step / (Math.hypot(dx, dy) || 1));
    player.x += dx * fraction;
    player.y += dy * fraction;
    player.spin += dt * (wave ? .92 + gut * .048 : .64 + gut * .012);
    if (keyboard) {
      player.tx = player.x;
      player.ty = player.y;
    }
  }

  // 只清除上一段的弹幕。道具、反胃值、技能冷却和成绩贯穿整局。
  function nextPhase() {
    const captured = !wave && eligible;
    $('stamps').querySelector('.active').className = wave || captured ? 'collected' : 'missed';
    if (captured) captures++;
    bullets = [];
    sound(500, 800, .25);
    sound(700, 1100, .2, 'sine', .16);
    if (practice !== null) {
      finish(true);
      return;
    }
    const next = (phaseIndex + 1) % phases.length;
    let result = '道中 · 第 ' + (next + 1) + ' 波';
    if (next === waves.length) result = '道中通过 · 关底登场';
    if (!wave) result = (captured ? '符卡收取' : '符卡突破') + ' · ' + phase.name;
    if (next === 0) {
      round++;
      result = '关底通过 · 第 ' + round + ' 轮道中';
    }
    loadPhase(next, Math.max(0, elapsed - duration));
    inv = Math.max(inv, wave ? 1.45 : 1.1);
    announce(phase.name, phase.hint, result, 1.45);
    hud();
  }

  function barrage(dt) {
    let step;
    if (wave) {
      step = dt * (ice > 0 ? .38 : 1);
      fireWave(wave, bullets, player, boss, fieldTop, height, elapsed);
    } else {
      // 关底冰冻同时减缓发射和飞行，避免解冻后弹幕堆成墙。
      const pace = Math.min(1.75, 1 + (round - 1) * .14);
      step = dt * pace * (ice > 0 ? .42 : 1);
      attackTime += step;
      boss.x = WIDTH / 2 + phase.sway * Math.sin(attackTime * .91);
      if (attackTime >= nextAttack) {
        phase.fire(bullets, boss, player, volley++);
        nextAttack += phase.interval;
      }
    }
    const children = [];
    nearby = false;
    for (const b of bullets) {
      if (wave) advanceWaveShot(b, step, player);
      else advanceShot(b, step, children);
      if (b.gone) continue;
      if (b.x < -42 || b.x > WIDTH + 42 || b.y < fieldTop - 42 || b.y > height + 42 || b.age > 12) {
        b.gone = true;
        if (b.seen) dodged += double > 0 ? 2 : 1;
        continue;
      }
      if (b.x > 0 && b.x < WIDTH && b.y > fieldTop && b.y < height) b.seen = true;
      if (Math.abs(player.x - b.x) > 55 || Math.abs(player.y - b.y) > 55) continue;
      const distance = distanceToShot(b, player, shapes[b.kind]);
      if (distance < 28) nearby = true;
      if (inv > 0) continue;
      if (distance <= CORE) {
        b.gone = true;
        hit(b);
        if (state === 'ending') break;
      } else if (!b.grazed && distance <= CORE + GRAZE) {
        b.grazed = true;
        grazes++;
        sparks(b.x, b.y, 3, '#adfff5');
      }
    }
    bullets = bullets.filter(b => !b.gone);
    bullets.push(...children);
  }

  function update(dt) {
    ring = Math.max(0, ring - dt);
    flash = Math.max(0, flash - dt);
    for (const e of fx) {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.life -= dt;
      if (e.vomit) e.vy += dt * 240;
    }
    fx = fx.filter(e => e.life > 0);
    if (state === 'ending') {
      ending -= dt;
      if (ending <= 0) finish(false);
      return;
    }
    elapsed += dt;
    survival += dt;
    if (survival >= (chatIndex - 3) * 3.5) chat();
    if (survival >= toastUntil && !intro.hasAttribute('aria-hidden')) intro.setAttribute('aria-hidden', 'true');
    cd = Math.max(0, cd - dt);
    inv = Math.max(0, inv - dt);
    ice = Math.max(0, ice - dt);
    double = Math.max(0, double - dt);
    if (duration - elapsed < 1e-8) {
      nextPhase();
      return;
    }
    move(dt);
    if (wave || elapsed > 1.2) barrage(dt);
    if (state === 'ending') return;
    if (survival >= giftAt) gift();
    for (const item of items) {
      item.y += dt * (wave ? 98 : 115);
      if (Math.hypot(player.x - item.x, player.y - item.y) < (wave ? 37 : 34)) {
        collect(item);
        item.gone = true;
      }
    }
    items = items.filter(item => !item.gone && item.y < height + 24);
  }

  function render() {
    paint({ boss, player, bullets, items, fx, height, fieldTop, phase, wave, elapsed, inv, ring, clearRadius, flash, gut, ice, nearby,
      time: waiting ? performance.now() / 1000 : survival, focused: focused(), twins: phase === spells[1], preview: waiting });
  }
  function loop(id) {
    if (id !== run || (state !== 'playing' && state !== 'ending')) return;
    const now = performance.now();
    let dt = Math.min(.1, (now - last) / 1000);
    last = now;
    while (!waiting && dt > 0 && (state === 'playing' || state === 'ending')) {
      const step = Math.min(dt, 1 / 120);
      update(step);
      dt -= step;
    }
    if (now - hudTick >= 70 && !waiting) {
      hud();
      hudTick = now;
    }
    render();
    if (state === 'playing' || state === 'ending') requestAnimationFrame(() => loop(id));
  }
  function dialog(title, html, buttons) {
    $('caption').textContent = title;
    $('info').innerHTML = html;
    const actions = document.querySelector('.actions');
    actions.replaceChildren();
    buttons.forEach(([name, action], i) => {
      const b = document.createElement('button');
      b.className = i ? 'minor' : 'primary';
      b.textContent = name;
      b.onclick = () => action(b);
      actions.append(b);
    });
    $('veil').hidden = false;
    game.inert = true;
    document.querySelector('.dialog').scrollTop = 0;
    actions.firstChild.focus({ preventScroll: true });
  }

  const returnLabel = directPlay ? '返回主页' : '返回黄瓜雨';
  function practiceChoices(group, offset) {
    return group.map((entry, i) => '<button class="select" data-phase="' + (offset + i) + '">' + entry.name + '</button>').join('');
  }

  function pause(training = false) {
    if (state !== 'playing') return;
    state = 'paused';
    inputsOff();
    music.pause();
    hud();
    ++run;
    const controls = mobile ? '滑动移动，点击低速切换，双击场地或用第二指轻点清弹。' : '鼠标、方向键或 WASD 移动，按住 Shift 低速，空格清弹。';
    const rules = '<p>' + controls + '头像中心的红点碰到弹幕才会受伤。贴近弹幕可擦弹，每颗计一次。</p>' +
      '<details><summary>道具与伤害</summary>' +
      '<div class="pickup"><i>🥒</i>每次中弹 +' + HIT_DAMAGE + '%，满 100% 出局</div>' +
      '<div class="pickup"><i>🥛</i>牛奶降低 ' + MILK_HEAL + '% 反胃值，掉落概率 ' + MILK_CHANCE * 100 + '%</div>' +
      '<div class="pickup"><i>🧊</i>弹幕减速 5 秒</div>' +
      '<div class="pickup"><i>🤮</i>全屏清弹，仍可收取符卡</div>' +
      '<div class="pickup"><i>×2</i>躲避计数翻倍 8 秒</div></details>';
    const status = training ? '任选一波道中或一张关底符卡' : phase.name + ' · ' + survival.toFixed(1) + ' 秒' + (practice !== null ? '（练习）' : '');
    const menu = '<strong>' + status + '</strong>' + (training ? '' : rules) +
      '<p>闯过四波道中后挑战关底。每张符卡无伤且未主动使用冲击波即可收取。</p>' +
      '<div class="practice">道中 · 每波 ' + WAVE_DURATION + ' 秒<div>' + practiceChoices(waves, 0) + '</div></div>' +
      '<div class="practice">关底 · 每张符卡 ' + DURATION + ' 秒<div>' + practiceChoices(spells, waves.length) + '</div></div>' +
      '<small>' + (waiting ? '练习不计入最佳纪录' : '切换至练习将结束本局，练习不计纪录') + '</small>';
    const actions = [[training ? '返回挑战' : '继续游戏', resume], [returnLabel, home]];
    if (!training) actions.push(['重新开始', () => start(practice)]);
    dialog(training ? '分段练习' : '暂停一下', menu, actions);
    for (const button of document.querySelectorAll('.select')) button.onclick = () => start(Number(button.dataset.phase));
  }
  function resume() {
    state = 'playing';
    $('veil').hidden = true;
    game.inert = false;
    if (!waiting) {
      wake();
      playMusic();
    }
    last = performance.now();
    hud();
    loop(++run);
  }

  function finish(cleared) {
    state = 'over';
    music.pause();
    hud();
    const training = practice !== null;
    const fresh = !training && survival > best;
    if (fresh) {
      best = survival;
      remember('hg-best-v1', best);
    }
    const title = cleared ? (!wave && eligible ? '符卡收取！' : '练习通过！') : '黄瓜酱吐了！';
    const result = training ? '练习模式 · 不计入纪录' : (fresh ? '刷新纪录！' : '个人最佳 ') + best.toFixed(1) + ' 秒';
    const ranks = ['反胃新手', '黄瓜幸存者', '闪避高手', '巨瓜挑战者', '瓜田传说'];
    const rank = ranks[Math.min(ranks.length - 1, Math.floor(survival / WAVE_DURATION))];
    const reached = (wave ? '道中 · ' : '关底 · ') + phase.name;
    const share = '我在《黄瓜酱的极限忍耐》里坚持了 ' + survival.toFixed(1) +
      ' 秒，挑战到 ' + reached + '，躲过 ' + dodged + ' 颗弹幕，擦弹 ' + grazes + ' 次，收取 ' + captures + ' 张符卡，获得称号「' + rank + '」！';
    const summary = '<img class="resultpic" alt="黄瓜酱" src="avatar.webp"><div class="big">' + survival.toFixed(1) +
      ' <small>秒</small></div><strong>' + result + '</strong><p class="badge">' + (training ? '' : '「' + rank + '」<br>') + reached + '</p>' +
      '<p>擦弹 ' + grazes + ' 次　躲避 ' + dodged + ' 颗<br>收取 ' + captures + ' 张符卡　释放 ' + uses + ' 次冲击波</p>';
    const buttons = [[training ? '再练一次' : '再忍一次', () => start(practice)], [returnLabel, home]];
    if (training) buttons.push(['正式挑战', () => start()]);
    else buttons.push(['复制战绩', async button => {
      try {
        await navigator.clipboard.writeText(share);
        button.textContent = '已复制！';
      } catch {
        const text = document.createElement('textarea');
        text.readOnly = true;
        text.value = share;
        text.style = 'width:100%;height:65px;font-size:15px;user-select:text';
        $('info').appendChild(text);
        text.select();
        button.textContent = document.execCommand('copy') ? '已复制！' : '请手动复制';
        button.disabled = true;
      }
    }]);
    dialog(title, summary, buttons);
  }
  $('stop').onclick = () => pause();
  function suspend() {
    if (state === 'playing' && !waiting) pause();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend();
  });
  window.addEventListener('blur', suspend);
  window.addEventListener('pagehide', suspend);
  window.addEventListener('orientationchange', suspend);

  const movement = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];
  window.addEventListener('keydown', e => {
    if (state === 'home' || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (!e.repeat) {
        if (state === 'paused') resume();
        else pause();
      }
      return;
    }
    if (state !== 'playing') return;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      keys.add(e.code);
      hud();
    }
    if (movement.includes(e.code)) {
      activate();
      keys.add(e.code);
      e.preventDefault();
    }
    if (e.code === 'Space' || e.code === 'KeyE') {
      if (waiting && e.target.closest('button')) return;
      e.preventDefault();
      if (waiting) activate();
      else if (!e.repeat) blast();
    }
  });
  window.addEventListener('keyup', e => {
    keys.delete(e.code);
    if (state === 'playing' && e.code.startsWith('Shift')) hud();
  });
  function point(e) {
    const rect = board.getBoundingClientRect();
    player.tx = (e.clientX - rect.left) * WIDTH / rect.width;
    player.ty = (e.clientY - rect.top) * height / rect.height;
  }
  function grab(el, e) {
    try {
      el.setPointerCapture(e.pointerId);
    } catch {}
  }
  function secondFinger(e) {
    if (drag && drag.id !== e.pointerId) {
      if (e.pointerType === 'touch') blast();
      return true;
    }
    return false;
  }
  // 按相对位移控制头像，手指可以从场内任意位置开始拖动。
  field.addEventListener('pointerdown', (e) => {
    if (state !== 'playing' || secondFinger(e)) return;
    const onButton = e.target.closest('button');
    if (e.pointerType === 'mouse' && !mobile) {
      if (onButton) return;
      activate();
      point(e);
      return;
    }
    const opening = waiting;
    if (opening && !onButton) activate();
    const x = e.clientX,
      y = e.clientY,
      now = performance.now();
    const twice = prevTap && now - prevTap.time < 285 && Math.hypot(x - prevTap.x, y - prevTap.y) < 38;
    prevTap = null;
    if (twice) blast();
    drag = { id: e.pointerId, x, y, startX: x, startY: y, time: now, moved: !!twice || opening };
    if (!onButton) grab(field, e);
  });
  field.addEventListener('pointermove', (e) => {
    if (state !== 'playing') return;
    if (e.pointerType === 'mouse' && !mobile) {
      if (!waiting) point(e);
      return;
    }
    if (drag && drag.id === e.pointerId) {
      if (waiting) {
        // 从按钮开始的轻触保留点击语义，滑动则接管为走位。
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
        grab(field, e);
        activate();
      }
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 8) drag.moved = true;
      const gain = (focused() ? .55 : 1.3) * WIDTH / board.clientWidth;
      player.tx = clamp(player.tx + dx * gain, 10, WIDTH - 10);
      player.ty = clamp(player.ty + dy * gain, 184, height - 12);
      drag.x = e.clientX;
      drag.y = e.clientY;
    }
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    field.addEventListener(type, (e) => {
      if (type === 'lostpointercapture' && e.target !== field) return;
      if (drag?.id !== e.pointerId) return;
      if (type === 'pointerup' && blocked) playMusic();
      const now = performance.now();
      if (type === 'pointerup' && !drag.moved && now - drag.time < 215)
        prevTap = { time: now, x: e.clientX, y: e.clientY };
      drag = null;
    });
  $('blast').addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') {
      e.preventDefault();
      blast();
    }
  });
  if (directPlay) start(null, true);
}
