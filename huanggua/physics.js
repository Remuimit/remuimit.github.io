// Matter.js 使用传统脚本格式。让两个入口共享加载和失败重试逻辑。
let loading;
export function loadMatter() {
  if (window.Matter) return Promise.resolve();
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL('./matter.min.js', import.meta.url);
    script.onload = resolve;
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error('物理引擎加载失败'));
    };
    document.head.append(script);
  });
  return loading;
}

// 图片和刚体一同出生、一同移除，飞行途中不会更换表情。
export function createRain(sky, avatar, header, assetPath = '') {
  const { Bodies, Body, Composite, Engine, Events } = Matter;
  const engine = Engine.create();
  const step = 1000 / 120;
  const cucumbers = [
    { src: 'fluent.png', length: 1, thickness: .45 },
    { src: 'noto.png', length: 1.05, thickness: .68 },
    { src: 'twemoji.png', length: 1.22, thickness: .39 }
  ];
  const drops = new Map();
  let boundaries = [];
  let floor, bumper;
  let width = 0;
  let height = 0;
  let entryY, scale, interval;
  let nextCucumber = 0;
  let nextSpawn = 0;
  let facesUntil = 0;

  function resize() {
    const area = sky.getBoundingClientRect();
    if (!area.width || !area.height) return;
    if (width === area.width && height === area.height) return;
    const firstLayout = !bumper;
    for (const body of drops.keys()) {
      Body.setPosition(body, {
        x: body.position.x * area.width / width,
        y: body.position.y * area.height / height
      });
    }
    width = area.width;
    height = area.height;
    entryY = header.offsetHeight;
    scale = Math.max(.68, Math.min(width / 1180, height / 780, 1.32));
    const targetCount = Math.max(16, Math.min(56, width * height / (30000 * scale * scale)));
    interval = 3200 / targetCount;
    // 用视口高度标定加速度，手机和桌面的自由落体时间相近。
    engine.gravity.scale = height * .7 / 1e6;

    Composite.remove(engine.world, boundaries);
    const rect = avatar.getBoundingClientRect();
    bumper = Bodies.circle(width / 2, rect.top + rect.height / 2, avatar.offsetWidth / 2,
      { isStatic: true, label: 'Avatar' }, 48);
    // 圆形边界只需提供切向速度，接触物体就能受到旋转摩擦力。
    const spin = avatar.querySelector('img').getAnimations()[0];
    if (spin) Body.setAngularVelocity(bumper, 2 * Math.PI * step / spin.effect.getTiming().duration);
    floor = Bodies.rectangle(width / 2, height + 50, width + 200, 100, { isStatic: true, label: 'Floor' });
    boundaries = [
      bumper, floor,
      Bodies.rectangle(-50, 0, 100, height * 2 + 200, { isStatic: true }),
      Bodies.rectangle(width + 50, 0, 100, height * 2 + 200, { isStatic: true })
    ];
    Composite.add(engine.world, boundaries);
    // 预演一段自由落体，让首帧已经有三种黄瓜在空中。
    if (firstLayout) advance(height / 2, Math.round(1650 / step));
    else render();
  }

  function spawn(time) {
    const face = time < facesUntil;
    const size = Math.round((36 + Math.random() * 28) * scale);
    const x = size + Math.random() * (width - size * 2);
    const y = entryY - size * .4;
    const options = { restitution: .58, friction: .28, frictionAir: .006 };
    const img = new Image(size, size);
    img.alt = '';
    let body;
    if (face) {
      img.src = assetPath + 'vomit.png';
      body = Bodies.circle(x, y, size * .46, options);
    } else {
      const shape = cucumbers[nextCucumber++ % cucumbers.length];
      img.src = assetPath + shape.src;
      const thickness = size * shape.thickness;
      body = Bodies.rectangle(x, y, size * shape.length, thickness, {
        ...options, chamfer: { radius: thickness * .46, quality: 4 }
      });
      Body.setAngle(body, Math.random() * Math.PI - Math.PI / 2);
    }
    Body.setVelocity(body, { x: (Math.random() - .5) * 2.4, y: 1.6 });
    Body.setAngularVelocity(body, (Math.random() - .5) * (face ? .006 : .05));
    // 黄瓜素材是斜放的，碰撞体的长轴则从水平方向开始。
    drops.set(body, { img, angleOffset: face ? 0 : Math.PI / 4, expires: time + 7000 });
    Composite.add(engine.world, body);
    sky.append(img);
    nextSpawn = time + interval;
  }

  // 落地后留出反弹、翻滚的时间，再淡出，避免在底部堆满。
  Events.on(engine, 'collisionStart', ({ pairs }) => {
    for (const { bodyA, bodyB } of pairs) {
      if (bodyA !== floor && bodyB !== floor) continue;
      const drop = drops.get(bodyA === floor ? bodyB : bodyA);
      drop.expires = Math.min(drop.expires, engine.timing.timestamp + 1450);
    }
  });

  function render() {
    for (const [body, drop] of drops) {
      const remaining = drop.expires - engine.timing.timestamp;
      if (remaining <= 0) {
        Composite.remove(engine.world, body);
        drop.img.remove();
        drops.delete(body);
        continue;
      }
      const { x, y } = body.position;
      const angle = body.angle + drop.angleOffset;
      drop.img.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) rotate(${angle}rad)`;
      drop.img.style.opacity = .83 * Math.min(1, remaining / 340);
    }
  }

  function advance(targetY, steps) {
    // 按固定时间步移动头像碰撞体，起跳时将速度传给碰到的雨滴。
    for (let left = steps; left > 0; left--) {
      const dy = (targetY - bumper.position.y) / left;
      const y = bumper.position.y + Math.max(-height * .012, Math.min(height * .012, dy));
      Body.setPosition(bumper, { x: width / 2, y }, true);
      if (engine.timing.timestamp >= nextSpawn) spawn(engine.timing.timestamp);
      Engine.update(engine, step);
    }
    render();
  }

  let lastFrame = 0;
  let elapsed = 0;
  let frameId;
  function frame(now) {
    elapsed = Math.min(elapsed + Math.max(now - lastFrame, 0), 50);
    lastFrame = now;
    const steps = Math.floor(elapsed / step);
    if (bumper && steps > 0) {
      const rect = avatar.getBoundingClientRect();
      advance(rect.top + rect.height / 2, steps);
      elapsed -= steps * step;
    }
    frameId = requestAnimationFrame(frame);
  }

  function setPaused(paused) {
    cancelAnimationFrame(frameId);
    if (!paused) {
      lastFrame = performance.now();
      frameId = requestAnimationFrame(frame);
    }
  }

  function burst() {
    const now = engine.timing.timestamp;
    if (now >= facesUntil) nextSpawn = now;
    facesUntil = now + 1000;
  }

  resize();
  new ResizeObserver(resize).observe(sky);
  setPaused(false);
  return { burst, setPaused };
}
