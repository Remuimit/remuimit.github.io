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

  const darkMode = matchMedia('(prefers-color-scheme: dark)');
  const board = $('board'),
    ctx = board.getContext('2d'),
    field = $('field');
  const touch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0;
  const mobileQuery = matchMedia(
    '(pointer: coarse), (max-width: 600px), (max-height: 500px) and (max-width: 1000px)'
  );
  let mobile = mobileQuery.matches || touch,
    waiting = false,
    prevTap = null;
  const game = $('game');
  function syncMobileLayout() {
    mobile = touch || mobileQuery.matches;
    game.dataset.mobile = mobile ? 'on' : 'off';
  }
  syncMobileLayout();
  if (mobileQuery.addEventListener) mobileQuery.addEventListener('change', syncMobileLayout);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)),
    rand = (lo, hi) => lo + Math.random() * (hi - lo);
  const tau = Math.PI * 2,
    phases = ['黄瓜雨', '螺旋瓜阵', '追踪风暴', '巨瓜来袭'];
  const icons = ['🥛', '🧊', '🤮'],
    names = ['反胃值 −20', '冰冻 5 秒', '全屏清除', '双倍计数 8 秒'];
  const player = $('face'),
    sprites = {};
  for (const n of ['fluent', 'vomit']) {
    const img = new Image();
    img.src = n + '.png';
    sprites[n] = img;
  }
  function svgImage(markup) {
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup);
    return img;
  }
  sprites.pick =
    svgImage(`<svg width="156" height="340" viewBox="0 0 78 170" xmlns="http://www.w3.org/2000/svg">
<path d="M32 9L28 2l-8 3 4 9" fill="#7ed948" stroke="#105542" stroke-width="4"/>
<path d="M8 34C-1 4 50-6 60 25Q87 86 63 147C53 179 1 167 11 131Q25 87 8 34" fill="#078253" stroke="#07543f" stroke-width="5"/>
<path d="M10 32C5 11 42 0 49 29Q70 91 50 142Q35 166 15 145C7 136 35 104 10 32" fill="#54c638"/>
<path d="M18 29Q19 17 32 19M28 41Q40 85 29 118" stroke="#b6ee63" stroke-width="8" stroke-linecap="round" fill="none"/>
<g fill="#10794e"><circle cx="44" cy="40" r="4"/><circle cx="51" cy="74" r="3"/><circle cx="25" cy="137" r="4"/><circle cx="43" cy="115" r="3"/></g>
<path d="M15 28q1-7 8-8" stroke="white" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`);
  sprites.slice = svgImage(
    `<svg width="120" height="120" xmlns="http://www.w3.org/2000/svg"><circle cx="60" cy="60" r="56" fill="#6dd735" stroke="#016454" stroke-width="7"/><circle cx="60" cy="60" r="43" fill="#e5ff8a"/>${[0, 120, 240].map((a) => '<g transform="rotate(' + a + ' 60 60)"><ellipse cx="53" cy="36" rx="5" ry="12" fill="#a0d52f"/><ellipse cx="67" cy="36" rx="5" ry="12" fill="#a0d52f"/></g>').join('')}</svg>`
  );
  let state = 'home',
    W = 0,
    H = 0,
    u = 1,
    dpr = 1,
    p,
    items = [],
    bullets = [],
    fx = [],
    bubbles = [],
    keys = new Set(),
    drag = null;
  let t, elapsed, stage, dodged, uses, gut, cd, inv, ice, double, flash, shake, spin, ring, ending, clearFX;
  let rainAt,
    specialAt,
    giftAt,
    chatAt,
    volley,
    chatIndex,
    toastUntil,
    last = 0,
    best = 0,
    muted = false,
    audio,
    run = 0;
  try {
    best = Number(localStorage.getItem('hg-best-v1')) || 0;
    muted = localStorage.getItem('hg-muted') === '1';
  } catch {}
  function resize() {
    const oldW = W,
      oldH = H,
      oldU = u;
    W = board.clientWidth;
    H = board.clientHeight;
    if (!W || !H) {
      W = oldW;
      H = oldH;
      return;
    }
    const scale = Math.min(devicePixelRatio || 1, 2);
    if (p && oldW === W && oldH === H && scale === dpr) return;
    dpr = scale;
    u = clamp(Math.min(W, H) / (mobile ? 474 : 500), mobile ? 0.65 : 0.58, 1.36);
    board.width = Math.round(W * dpr);
    board.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (p && oldW && oldH) {
      const sx = W / oldW,
        sy = H / oldH;
      for (const b of [...bullets, ...items, p]) {
        b.x *= sx;
        b.y *= sy;
        if (b.vx != null) {
          b.vx *= u / oldU;
          b.vy *= u / oldU;
        }
      }
      p.tx *= sx;
      p.ty *= sy;
      for (const e of fx) {
        e.x *= sx;
        e.y *= sy;
      }
      if (
        (mobile || touch) &&
        (Math.abs(sx - 1) > 0.32 || Math.abs(sy - 1) > 0.45) &&
        state === 'playing' &&
        !waiting
      )
        pause();
    }
    $('chats').replaceChildren();
  }
  new ResizeObserver(() => {
    if (state !== 'home') {
      resize();
      if (waiting || state === 'paused' || state === 'over') render();
    }
  }).observe(field);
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
  function soundIcon() {
    $('audio')
      .querySelector('use')
      .setAttribute('href', muted ? '#mute' : '#sound');
    $('audio').setAttribute('aria-label', muted ? '开启声音' : '关闭声音');
  }
  $('audio').onclick = () => {
    muted = !muted;
    wake();
    soundIcon();
    sound(630, 880);
    try {
      localStorage.setItem('hg-muted', muted ? '1' : '0');
    } catch {}
  };
  function inputsOff() {
    prevTap = null;
    drag = null;
    keys.clear();
    if (p) {
      p.tx = p.x;
      p.ty = p.y;
    }
  }
  function home() {
    if (directPlay) {
      location.replace('/');
      return;
    }
    ++run;
    state = 'home';
    inputsOff();
    $('veil').hidden = $('game').hidden = true;
    game.inert = false;
    document.body.dataset.mode = 'home';
    document.title = '黄瓜酱~';
    jumpScene.showJumpScene(true);
    $('chats').replaceChildren();
  }
  let practice = 0;
  function start(which = 0) {
    syncMobileLayout();
    practice = Number.isInteger(which) ? which : 0;
    if (state === 'home') jumpScene?.showJumpScene(false);
    ++run;
    wake();
    soundIcon();
    document.title = '黄瓜酱的极限忍耐';
    document.body.dataset.mode = 'game';
    $('game').hidden = false;
    $('veil').hidden = true;
    game.inert = false;
    state = 'playing';
    inputsOff();
    bullets = [];
    items = [];
    bubbles = [];
    fx = [];
    p = null;
    resize();
    const py = H * (mobile ? 0.63 : 0.71);
    p = { x: W / 2, y: py, tx: W / 2, ty: py };
    waiting = mobile;
    t = mobile ? 0 : -2.5;
    elapsed =
      stage =
      dodged =
      uses =
      gut =
      cd =
      inv =
      ice =
      double =
      flash =
      shake =
      spin =
      ring =
      ending =
      clearFX =
        0;
    stage = practice;
    rainAt = 0;
    specialAt = practice ? 1 : 3.8;
    giftAt = 6;
    volley = 0;
    chatIndex = 1;
    chatAt = -0.5;
    last = performance.now();
    $('tip').textContent = touch ? '点击释放 · 冷却 8 秒' : '空格释放 · 冷却 8 秒';
    announce(
      '黄瓜酱的极限忍耐',
      mobile
        ? '在场内滑动手指开始<br>躲开黄瓜，反胃值别到 100%'
        : '移动鼠标或用方向键躲开黄瓜<br>反胃值达到 100% 就会吐！',
      (practice ? '练习 · ' : '第一波 · ') + phases[stage % 4],
      0
    );
    if (!mobile) say('黄瓜酱~', true);
    sound(440, 660);
    sound(660, 880, 0.18, 'sine', 0.12);
    hud();
    render();
    loop(run);
  }
  $('start').onclick = start;
  function announce(title, desc, upper, until) {
    $('intro').removeAttribute('aria-hidden');
    $('intro').innerHTML = '<em>' + upper + '</em>' + title + '<small>' + desc + '</small>';
    $('intro').style.opacity = '1';
    toastUntil = until;
  }
  function say(str, right) {
    const margin = (innerWidth - field.offsetWidth) / 2;
    if (mobile || margin < 190) {
      bubbles = [{ text: str, right, life: 2.25 }];
      return;
    }
    const el = document.createElement('div');
    el.className = 'balloon' + (right ? ' right' : '');
    el.innerHTML = '<i></i><span>' + str + '</span>';
    const list = $('chats');
    list.appendChild(el);
    el.style[right ? 'right' : 'left'] = Math.min(38, margin * 0.08) + 'px';
    if (el.offsetWidth > margin * 0.9) el.style.fontSize = '12px';
    if (list.childElementCount > 10) list.firstElementChild.remove();
    Array.from(list.children)
      .reverse()
      .forEach((e, i) => {
        e.style.transition = 'bottom .32s,opacity .35s';
        e.style.bottom = 11 + i * 8.4 + '%';
        e.style.opacity = 1 - i * 0.073;
      });
  }
  function chat() {
    const high = gut >= 70;
    const lines = high
      ? ['再吃一根？', '真的要吐了…', '🥒🥒🥒', '救命啊！']
      : ['黄瓜酱~', '别过来啊', '🥒🥒🥒', '我还能忍！', '来根黄瓜？', '不要，谢谢。'];
    const i = chatIndex++ % lines.length;
    say(lines[i], i % 2 === 0);
  }
  function put(id, x) {
    const el = $(id),
      str = String(x);
    if (el.textContent !== str) el.textContent = str;
  }
  function hud() {
    put('seconds', Math.max(0, t).toFixed(1));
    put('level', gut + '%');
    put('count', dodged);
    put(
      'wave',
      (practice ? '练习' : mobile ? '第' + (stage + 1) + '波' : '第 ' + (stage + 1) + ' 波') +
        ' · ' +
        phases[stage % 4]
    );
    put('mood', gut < 30 ? '😐' : gut < 60 ? '😰' : gut < 90 ? '🤢' : '🤮');
    $('fill').style.width = gut + '%';
    $('fill').style.backgroundColor = gut < 40 ? '#21c99d' : gut < 70 ? '#ffb22f' : '#ff5266';
    const off = cd > 0 || t < 0 || state !== 'playing' || waiting;
    game.dataset.wait = waiting ? 'yes' : 'no';
    if ($('blast').disabled !== off) $('blast').disabled = off;
    $('blast').style.setProperty('--progress', String(1 - cd / 8));
    put(
      'ready',
      cd > 0 ? (mobile ? '' : '冷却 ') + Math.max(0.1, cd).toFixed(1) + 's' : mobile ? '冲击波' : '呕吐冲击波'
    );
    if (mobile) put('tip', waiting ? '滑动后可用' : cd > 0 ? '冷却中' : '也可双击场地');
    else put('tip', '空格释放 · 冷却 8 秒');
    const status =
      (ice > 0 ? '<span>🧊 ' + Math.ceil(ice) + 's</span>' : '') +
      (double > 0 ? '<span>×2 躲避 ' + Math.ceil(double) + 's</span>' : '');
    if ($('status').innerHTML !== status) $('status').innerHTML = status;
  }
  function pop(x, y, text, color = '#178bdc') {
    fx.push({ x, y, text, color, life: 1, dur: 1, vy: -47 * u, vx: 0 });
  }
  function sparks(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, tau),
        v = rand(32, 196) * u,
        dur = rand(0.24, 0.58);
      fx.push({ x, y, color, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: dur, dur, r: rand(2, 6) * u });
    }
  }
  // 弹幕类型依次为普通黄瓜、巨型黄瓜、瓜片和追踪瓜片。
  function addBullet(x, y, vx, vy, type = 0) {
    bullets.push({ x, y, vx, vy, type, angle: rand(0, tau), tw: rand(-1.6, 1.6), age: 0 });
  }
  function falling() {
    const big = t > 6 && Math.random() < 0.12;
    const x = rand(20 * u, W - 20 * u),
      speed = (rand(121, 181) + Math.min(85, t * 0.78)) * u;
    const wind = Math.sin(t * 0.8) * 27 * u;
    addBullet(x, -33 * u, wind, big ? speed * 0.8 : speed, big ? 1 : 0);
  }
  function fan(x, y, aim, n, gap, speed, type = 2) {
    for (let i = 0; i < n; i++) {
      let a = aim + (i - (n - 1) / 2) * gap;
      addBullet(x, y, Math.cos(a) * speed * u, Math.sin(a) * speed * u, type);
    }
  }
  function bossX() {
    return W * (0.5 + 0.32 * Math.sin(elapsed * 1.45));
  }
  function volleyFire() {
    const k = stage % 4,
      hard = Math.min(1, t / 155);
    if (k === 0) {
      const x = rand(45 * u, W - 45 * u);
      fan(x, -12 * u, Math.atan2(p.y, p.x - x), 3, 0.34, 175 + hard * 80);
      specialAt = t + rand(2.4, 3.7);
    } else if (k === 1) {
      const a = elapsed * 1.67;
      fan(W / 2, 15 * u, a, 6, tau / 6, 160 + hard * 65);
      specialAt = t + 0.325 - hard * 0.07;
    } else if (k === 2) {
      const x = volley % 2 ? W + 10 * u : -10 * u,
        y = rand(10, H * 0.52);
      const a = Math.atan2(p.y - y, p.x - x);
      fan(x, y, a, 5, 0.27, 140 + hard * 45, 3);
      specialAt = t + 1.65 - hard * 0.3;
    } else {
      const x = bossX(),
        y = 55 * u;
      if (volley % 4 === 3) {
        fan(x, y, Math.atan2(p.y - y, p.x - x), 3, 0.48, 176, 1);
      } else fan(x, y, Math.PI / 2 + Math.sin(volley * 2) * 0.21, 11, 0.277, 144 + hard * 45);
      specialAt = t + 1.04 - hard * 0.21;
    }
    volley++;
  }
  function gift() {
    let kind = gut >= 40 && Math.random() < 0.54 ? 0 : Math.floor(rand(0, 4));
    if (t < 10) kind = gut > 0 ? 0 : 1;
    items.push({ x: rand(34 * u, W - 34 * u), y: -23 * u, kind, age: 0 });
    giftAt = t + rand(5, 7);
  }
  function clearArea(full) {
    const radius = u * 230;
    bullets = bullets.filter((b) => {
      if (!full && Math.hypot(b.x - p.x, b.y - p.y) > radius) return true;
      if (b.x > 0 && b.x < W && b.y > 0 && b.y < H) {
        sparks(b.x, b.y, 4, '#53df89');
        dodged += double > 0 ? 2 : 1;
      }
      return false;
    });
    ring = 0.56;
    clearFX = full ? Math.hypot(W, H) : radius;
    inv = Math.max(inv, 0.68);
    shake = 4;
    sound(110, 612, 0.42, 'triangle');
  }
  function blast() {
    if (state !== 'playing' || cd > 0 || t < 0 || waiting) return;
    cd = 8;
    uses++;
    clearArea(false);
    say('忍不住了！', false);
    hud();
  }
  $('blast').onclick = blast;
  function collect(a) {
    if (a.kind === 0) gut = Math.max(0, gut - 20);
    if (a.kind === 1) ice = 5;
    if (a.kind === 2) clearArea(true);
    if (a.kind === 3) double = 8;
    pop(a.x, a.y, names[a.kind]);
    sparks(a.x, a.y, 14, '#1db4ff');
    sound(600, 1040, 0.19);
    sound(870, 1350, 0.14, 'sine', 0.09);
  }
  function hit(b) {
    const amount = b.type === 1 ? 30 : 10;
    gut = Math.min(100, gut + amount);
    shake = mobile ? 3 : 9;
    flash = mobile ? 0.24 : 0.33;
    inv = 1.1;
    pop(p.x, p.y - 29 * u, '+' + amount + '%', '#f83e5b');
    sparks(b.x, b.y, 12, '#ff6371');
    sound(255, 77, 0.22, 'triangle');
    if (gut >= 100) {
      state = 'ending';
      ending = 1.15;
      inputsOff();
      ring = 0.65;
      clearFX = Math.hypot(W, H);
      shake = 13;
      for (let i = 0; i < 45; i++) {
        const a = rand(0, tau),
          v = rand(70, 510) * u;
        fx.push({
          vomit: true,
          x: p.x,
          y: p.y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          life: 1.3,
          dur: 1.3,
          r: rand(10, 27) * u
        });
      }
      sound(420, 50, 0.82, 'sawtooth', 0.08);
    }
  }
  function move(dt) {
    const ax =
      Number(keys.has('ArrowRight') || keys.has('KeyD')) - Number(keys.has('ArrowLeft') || keys.has('KeyA'));
    const ay =
      Number(keys.has('ArrowDown') || keys.has('KeyS')) - Number(keys.has('ArrowUp') || keys.has('KeyW'));
    const r = Math.min(26 * u, W / 4, H / 4),
      top = stage % 4 === 3 ? Math.min(92 * u, H * 0.34) : r;
    if (ax || ay) {
      const v = (dt * u * 330) / Math.hypot(ax, ay);
      p.tx = p.x + v * ax;
      p.ty = p.y + v * ay;
    }
    p.tx = clamp(p.tx, r, W - r);
    p.ty = clamp(p.ty, top, H - r);
    const f = ax || ay ? 1 : 1 - Math.exp(-(mobile ? 43 : 26) * dt);
    p.x += (p.tx - p.x) * f;
    p.y += (p.ty - p.y) * f;
    spin += dt * (0.92 + gut * 0.048);
  }
  // 时间以秒计。切换波次时清除上波弹幕，保留道具和累计成绩。
  function update(dt) {
    if (waiting) return;
    ring = Math.max(0, ring - dt);
    shake = Math.max(0, shake - dt * 38);
    flash = Math.max(0, flash - dt);
    for (const e of fx) {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.life -= dt;
      if (e.vomit) e.vy += dt * 240 * u;
    }
    fx = fx.filter((e) => e.life > 0);
    if (state === 'ending') {
      ending -= dt;
      if (ending <= 0) finish();
      return;
    }
    t += dt;
    if (t >= toastUntil && $('intro').style.opacity !== '0') {
      $('intro').style.opacity = 0;
      $('intro').setAttribute('aria-hidden', 'true');
    }
    for (const a of bubbles) a.life -= dt;
    if (t >= chatAt) {
      chat();
      chatAt = t + 2.4;
    }
    cd = Math.max(0, cd - dt);
    inv = Math.max(0, inv - dt);
    ice = Math.max(0, ice - dt);
    double = Math.max(0, double - dt);
    if (t < 0) {
      move(dt);
      return;
    }
    const phase = practice + Math.floor(t / 30);
    elapsed = t % 30;
    if (phase !== stage) {
      stage = phase;
      volley = 0;
      specialAt = t + 1.4;
      inv = 1.45;
      bullets = [];
      announce(
        phases[stage % 4],
        ['当心大黄瓜！', '找准弹幕之间的空隙', '黄瓜会转弯！', '小心巨瓜的扇形弹幕'][stage % 4],
        '第 ' + (stage + 1) + ' 波',
        t + 1.45
      );
      sound(500, 800, 0.25);
      sound(700, 1100, 0.2, 'sine', 0.16);
    }
    move(dt);
    if (t >= rainAt) {
      falling();
      rainAt =
        t +
        rand(0.86, 1.14) *
          clamp((500 * u) / W, 0.48, 1.35) *
          Math.max(0.12, 0.29 - Math.min(25, t) * 0.0045 - stage * 0.013) *
          (stage % 4 === 0 ? 1 : 1.53);
    }
    if (t >= specialAt) volleyFire();
    if (t >= giftAt) gift();
    const step = ice > 0 ? dt * 0.38 : dt;
    for (const b of bullets) {
      b.age += step;
      if (b.type === 3 && b.age < 1.28) {
        const angle = Math.atan2(b.vy, b.vx),
          speed = Math.hypot(b.vx, b.vy),
          delta = Math.atan2(p.y - b.y, p.x - b.x) - angle;
        const turn = clamp(Math.atan2(Math.sin(delta), Math.cos(delta)), -step * 0.72, step * 0.72);
        b.vx = Math.cos(angle + turn) * speed;
        b.vy = Math.sin(angle + turn) * speed;
      }
      b.x += b.vx * step;
      b.y += b.vy * step;
      b.angle += b.tw * step;
      const dx = p.x - b.x,
        dy = p.y - b.y;
      if (inv <= 0 && Math.abs(dx) < 55 * u && Math.abs(dy) < 55 * u) {
        const half = [8, 15, 0, 0][b.type] * u,
          r = ([7, 13, 10, 10][b.type] + 10) * u;
        const along = clamp(-dx * Math.sin(b.angle) + dy * Math.cos(b.angle), -half, half);
        if (Math.hypot(dx + along * Math.sin(b.angle), dy - along * Math.cos(b.angle)) < r) {
          b.gone = true;
          hit(b);
          if (state === 'ending') break;
        }
      }
      if (b.x < -42 * u || b.x > W + 42 * u || b.y > H + 42 * u || b.y < -42 * u || b.age > 12) {
        b.gone = true;
        if (b.seen) dodged += double > 0 ? 2 : 1;
      } else if (b.x > 0 && b.x < W && b.y > 0 && b.y < H) b.seen = true;
    }
    bullets = bullets.filter((b) => !b.gone);
    if (state === 'ending') return;
    for (const a of items) {
      a.age += dt;
      a.y += dt * 98 * u;
      if (Math.hypot(p.x - a.x, p.y - a.y) < 37 * u) {
        collect(a);
        a.gone = true;
      }
    }
    items = items.filter((a) => !a.gone && a.y < H + 28 * u);
  }
  function circle(x, y, r, fill, stroke, lw = 2) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.lineWidth = lw;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }
  function label(text, x, y, size, color, border = 0) {
    ctx.font = 'bold ' + size + 'px system-ui,"PingFang SC",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (border) {
      ctx.strokeStyle = darkMode.matches ? '#071221' : '#fff';
      ctx.lineWidth = border;
      ctx.lineJoin = 'round';
      ctx.strokeText(text, x, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }
  function picture(img, x, y, w, h = w) {
    if (img.complete && img.naturalWidth) ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
  }
  function face(x, y, r, angle = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    circle(0, 0, r, null);
    ctx.clip();
    picture(player, 0, 0, 2 * r);
    ctx.restore();
  }
  function enemy(b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(u, u);
    if (b.type === 3) {
      const a = Math.atan2(b.vy, b.vx);
      ctx.rotate(a);
      ctx.fillStyle = '#ff66788c';
      ctx.beginPath();
      ctx.moveTo(-28, 0);
      ctx.lineTo(-6, -7);
      ctx.lineTo(-6, 7);
      ctx.fill();
      circle(0, 0, 12, '#fff', '#ff576a', 2);
      ctx.rotate(b.angle);
    } else ctx.rotate(b.angle);
    if (b.type >= 2) picture(sprites.slice, 0, 0, 22);
    else {
      if (b.type === 1) {
        ctx.scale(1.88, 1.88);
        ctx.shadowBlur = 6;
        ctx.shadowColor = '#ff9f00';
      }
      picture(sprites.pick, 0, 0, 16, 35);
    }
    ctx.restore();
  }
  function drawBoss() {
    ctx.save();
    ctx.translate(bossX(), 30 * u);
    ctx.scale(u, u);
    ctx.rotate(0.12 * Math.sin(t * 3));
    ctx.rotate(Math.PI / 2);
    picture(sprites.pick, 0, 0, 64, 143);
    ctx.rotate(-Math.PI / 2);
    for (const side of [-1, 1]) {
      circle(17 * side, 0, 8, 'white', '#153649', 2);
      circle(16 * side, 2, 4, '#173354');
      ctx.beginPath();
      ctx.moveTo(6 * side, -3);
      ctx.lineTo(26 * side, -11);
      ctx.strokeStyle = '#103048';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    label('▼', 0, 11, 14, '#163253');
    ctx.restore();
  }
  function render() {
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (ice > 0) {
      ctx.fillStyle = '#69cdff38';
      ctx.fillRect(0, 0, W, H);
    }
    if (shake > 0) ctx.translate(rand(-1, 1) * shake, rand(-1, 1) * shake);
    for (const b of bubbles)
      if (b.life > 0) {
        const x = b.right ? W - 30 : 30,
          y = 33;
        ctx.save();
        ctx.globalAlpha = Math.min(darkMode.matches ? 0.72 : 0.45, b.life);
        if (b.right) picture(sprites.fluent, x, y, 31);
        else face(x, y, 16);
        const bx = b.right ? x - 68 : x + 68;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx - 46, y - 16, 92, 32, 11);
        else ctx.rect(bx - 46, y - 16, 92, 32);
        ctx.fillStyle = darkMode.matches ? (b.right ? '#1467b5' : '#344e6d') : (b.right ? '#32aaff' : 'white');
        ctx.fill();
        label(b.text, bx, y, 13, b.right || darkMode.matches ? 'white' : '#314569');
        ctx.restore();
      }
    if (stage % 4 === 3) drawBoss();
    if (stage % 4 === 1 && t >= 0) {
      ctx.save();
      ctx.translate(W / 2, 15 * u);
      ctx.rotate(elapsed * 1.67);
      circle(0, 0, 23 * u, '#fff', '#65c035', 2);
      picture(sprites.slice, 0, 0, 42 * u);
      ctx.restore();
    }
    for (const b of bullets) enemy(b);
    for (const a of items) {
      const x = a.x,
        y = a.y,
        r = (21 + Math.sin(a.age * 5)) * u,
        col = a.kind === 3 ? '#ffac00' : '#009bff';
      circle(x, y, r + 4 * u, '#ffffffaa');
      circle(x, y, r, a.kind === 3 ? '#fff194' : '#fff', col, 2.6 * u);
      if (a.kind === 3) label('×2', x, y, 20 * u, '#b55b00');
      else label(icons[a.kind], x, y + u, 25 * u, '#123');
    }
    const x = p.x,
      y = p.y,
      r = 25 * u;
    if (inv > 0) circle(x, y, r + 7 * u, '#2ab1ff35', '#13a7ff', 2 * u);
    ctx.save();
    ctx.shadowColor = '#0b6dc366';
    ctx.shadowBlur = 9;
    ctx.shadowOffsetY = 3;
    circle(x, y, r + 2 * u, 'white', gut >= 70 ? '#ff5353' : gut >= 40 ? '#ffa30b' : '#009aff', 2.5 * u);
    ctx.restore();
    face(x, y, r - 1.6 * u, spin);
    if (inv > 0.75 && Math.sin(t * 25) > 0) circle(x, y, r, '#ffffff94');
    if (ring > 0) {
      const radius = clearFX * (1 - (ring / 0.65) ** 2);
      ctx.save();
      ctx.globalAlpha = Math.min(1, ring * 3);
      circle(x, y, radius, '#79db4566', '#fff', 6 * u);
      circle(x, y, radius * 0.95, null, '#31c489', 3 * u);
      for (let i = 0; i < 18; i++) {
        const a = (tau * i) / 18;
        picture(sprites.vomit, x + radius * Math.sin(a), y + radius * Math.cos(a), 32 * u);
      }
      ctx.restore();
    }
    for (const a of fx) {
      ctx.globalAlpha = Math.min(1, (a.life / a.dur) * 2);
      if (a.vomit) picture(sprites.vomit, a.x, a.y, a.r * 2);
      else if (a.text) label(a.text, clamp(a.x, 45, W - 45), Math.max(18, a.y), 19 * u + 2, darkMode.matches ? (a.color === '#f83e5b' ? '#ff96a3' : '#8cdbff') : a.color, 4);
      else circle(a.x, a.y, a.r, a.color);
    }
    ctx.restore();
    if (gut >= 70 || flash > 0) {
      const v = ctx.createRadialGradient(
        W / 2,
        H / 2,
        Math.min(W, H) * 0.32,
        W / 2,
        H / 2,
        Math.hypot(W, H) * 0.51
      );
      v.addColorStop(0, '#ff434300');
      v.addColorStop(
        1,
        'rgba(255,63,83,' + (flash * 1.3 + (gut >= 70 ? 0.22 + 0.06 * Math.sin(t * 5) : 0)) + ')'
      );
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, W, H);
    }
  }
  let hudTick = 0;
  // 重开或暂停后旧帧失效，避免重复计时。
  function loop(id) {
    if (id !== run || !['playing', 'ending'].includes(state)) return;
    const now = performance.now();
    let dt = Math.min(0.1, (now - last) * 0.001);
    last = now;
    for (; dt > 0 && ['playing', 'ending'].includes(state); dt -= 1 / 100) update(Math.min(dt, 0.01));
    if (now - hudTick >= 80 && !waiting) {
      hud();
      hudTick = now;
    }
    render();
    if (!waiting && (state === 'playing' || state === 'ending')) requestAnimationFrame(() => loop(id));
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
  function pause() {
    if (state !== 'playing') return;
    hud();
    state = 'paused';
    inputsOff();
    ++run;
    dialog(
      '暂停一下',
      `<strong>黄瓜酱的极限忍耐 · ${Math.max(0, t).toFixed(1)} 秒${practice ? '（练习）' : ''}</strong>
 <p>${mobile ? '在场内任意位置滑动即可移动头像。点技能键、双击场地或滑动时用另一指轻点，都能释放冲击波。' : '移动鼠标或用方向键、WASD 躲避，空格释放冲击波。'}每 30 秒换一波，反胃值满就会吐。</p>
 <details ${mobile ? '' : 'open'}><summary>道具与伤害</summary>
 <div class="pickup"><i>🥒</i>普通黄瓜和瓜片 +10%，大黄瓜 +30%</div>
 <div class="pickup"><i>🥛</i>牛奶降低 20% 反胃值</div>
 <div class="pickup"><i>🧊</i>冰块让弹幕减速 5 秒</div>
 <div class="pickup"><i>🤮</i>道具清全屏，主动技能清除身边黄瓜</div>
 <div class="pickup"><i>🟡</i>金色 ×2 让躲避计数翻倍 8 秒</div></details>
 <div class="practice">直接练习后续波次 · 将结束本局，不计纪录
 <div>${phases
   .slice(1)
   .map((n, i) => '<button class="select" data-wave="' + (i + 1) + '">' + n + '</button>')
   .join('')}</div></div>`,
      [
        ['继续游戏', resume],
        [directPlay ? '返回主页' : '返回黄瓜雨', home],
        ['重新开始', () => start(practice)]
      ]
    );
    for (const button of document.querySelectorAll('.select'))
      button.onclick = () => start(+button.dataset.wave);
  }
  function resume() {
    state = 'playing';
    $('veil').hidden = true;
    game.inert = false;
    wake();
    if (mobile && !waiting) {
      waiting = true;
      announce('准备好了吗？', '在场内滑动手指继续', '第 ' + (stage + 1) + ' 波 · ' + phases[stage % 4], t);
    }
    last = performance.now();
    hud();
    loop(++run);
  }
  function finish() {
    state = 'over';
    hud();
    const fresh = !practice && t > best;
    if (!practice) best = Math.max(t, best);
    try {
      localStorage.setItem('hg-best-v1', best);
    } catch {}
    const title =
      t >= 120
        ? '瓜田传说'
        : t >= 90
          ? '巨瓜挑战者'
          : t >= 60
            ? '闪避高手'
            : t >= 30
              ? '黄瓜幸存者'
              : '反胃新手';
    const share =
      (practice ? '【练习】' : '') +
      '我在《黄瓜酱的极限忍耐》里坚持了 ' +
      t.toFixed(1) +
      ' 秒，躲过了 ' +
      dodged +
      ' 根黄瓜，获得称号「' +
      title +
      '」！';
    dialog(
      '黄瓜酱吐了！',
      `<img class="resultpic" alt="黄瓜酱"><div class="big">${t.toFixed(1)} <small>秒</small></div>
 <strong>${practice ? '练习模式 · 不计入纪录' : (fresh ? '刷新纪录！' : '个人最佳 ') + best.toFixed(1) + ' 秒'}</strong><br><div class="badge">${title}</div>
 <p>第 ${stage + 1} 波 · ${phases[stage % 4]}<br>躲过 <strong>${dodged}</strong> 根黄瓜　释放 <strong>${uses}</strong> 次冲击波</p>`,
      [
        ['再忍一次', () => start(practice)],
        [directPlay ? '返回主页' : '返回黄瓜雨', home],
        [
          '复制战绩',
          async (b) => {
            try {
              await navigator.clipboard.writeText(share);
              b.textContent = '已复制！';
            } catch {
              const ta = document.createElement('textarea');
              ta.readOnly = true;
              ta.value = share;
              ta.style = 'width:100%;height:65px;font-size:15px;user-select:text';
              $('info').appendChild(ta);
              ta.select();
              b.textContent = document.execCommand('copy') ? '已复制！' : '请手动复制';
              b.disabled = true;
            }
          }
        ]
      ]
    );
    document.querySelector('.resultpic').src = player.src;
  }
  $('stop').onclick = pause;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  window.addEventListener('blur', pause);
  window.addEventListener('pagehide', pause);
  window.addEventListener('orientationchange', () => {
    if (!waiting) pause();
  });
  player.addEventListener('load', () => {
    if (waiting && state === 'playing') render();
  });
  const movement = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];
  window.addEventListener('keydown', (e) => {
    if (state === 'home') return;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (!e.repeat) {
        if (state === 'paused') resume();
        else pause();
      }
      return;
    }
    if (state !== 'playing') return;
    if (movement.includes(e.code)) {
      activate();
      keys.add(e.code);
      e.preventDefault();
    }
    if (e.code === 'Space' || e.code === 'KeyE') {
      e.preventDefault();
      if (waiting) activate();
      else if (!e.repeat) blast();
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  function point(e) {
    const rect = board.getBoundingClientRect();
    p.tx = e.clientX - rect.left;
    p.ty = e.clientY - rect.top;
  }
  function activate() {
    if (!waiting || state !== 'playing') return;
    waiting = false;
    prevTap = null;
    $('intro').style.opacity = '0';
    $('intro').setAttribute('aria-hidden', 'true');
    if (t > 0) inv = Math.max(inv, 0.6);
    last = performance.now();
    hud();
    loop(++run);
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
  board.addEventListener('pointerdown', (e) => {
    if (state !== 'playing' || secondFinger(e)) return;
    if (e.pointerType === 'mouse' && !mobile) {
      activate();
      point(e);
      return;
    }
    const opening = waiting;
    const x = e.clientX,
      y = e.clientY,
      now = performance.now();
    const twice = prevTap && now - prevTap.time < 285 && Math.hypot(x - prevTap.x, y - prevTap.y) < 38;
    prevTap = null;
    if (twice) blast();
    drag = { id: e.pointerId, x, y, startX: x, startY: y, time: now, moved: !!twice || opening };
    grab(board, e);
  });
  board.addEventListener('pointermove', (e) => {
    if (state !== 'playing') return;
    if (e.pointerType === 'mouse' && !mobile) {
      activate();
      point(e);
      return;
    }
    if (drag && drag.id === e.pointerId) {
      if (waiting) {
        if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 3) return;
        activate();
      }
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 8) drag.moved = true;
      const gain = mobile ? 1.35 : 1.24;
      p.tx = clamp(p.tx + dx * gain, 26 * u, W - 26 * u);
      p.ty = clamp(p.ty + dy * gain, 26 * u, H - 26 * u);
      drag.x = e.clientX;
      drag.y = e.clientY;
    }
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    board.addEventListener(type, (e) => {
      if (drag?.id !== e.pointerId) return;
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
  if (directPlay) start();
}
