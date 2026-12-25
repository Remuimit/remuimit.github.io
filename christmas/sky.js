// 一颗星对应一天。排布只取决于视口大小，不用消息条数决定亮度。
export function createSky(openDay) {
  const canvas = document.querySelector('#stars');
  const context = canvas.getContext('2d');
  const portrait = document.querySelector('#portrait');
  const intro = document.querySelector('.opening');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let width, height, stars, target, start, frame;
  let page = 'intro';
  let hovered = -1;

  function layout() {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    const previousWidth = width;
    const previousHeight = height;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const scale = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = width * scale;
    canvas.height = height * scale;
    context.setTransform(scale, 0, 0, scale, 0, 0);
    if (page === 'intro' || !stars) {
      let seed = 20261225;
      function random() {
        seed = seed * 16807 % 2147483647;
        return seed / 2147483647;
      }
      const copy = intro.getBoundingClientRect();
      const action = document.querySelector('#begin').getBoundingClientRect();
      const top = document.querySelector('header').getBoundingClientRect().bottom;
      const bottom = document.querySelector('footer').getBoundingClientRect().top;
      stars = [];
      // 每次保留离现有星星较远的候选点，让相邻日期也可以单独点选。
      for (let index = 0; index < 365; index++) {
        let best = -1;
        let star;
        for (let candidate = 0; candidate < 9; candidate++) {
          const x = 10 + random() * (width - 20);
          const y = top + random() * Math.max(1, bottom - top);
          if (x > action.left - 4 && x < action.right + 4 && y > action.top - 4 && y < action.bottom + 4) {
            if (star || candidate < 8) continue;
          }
          const overArt = width > height ? x > width * .63 && y > height * .28 : x > width * .48 && y > height * .56;
          const subdued = overArt || (x > copy.left - 5 && x < copy.right + 5 && y > copy.top && y < copy.bottom);
          let distance = width * width + height * height;
          for (const other of stars) {
            distance = Math.min(distance, (other.x - x) ** 2 + (other.y - y) ** 2);
          }
          if (subdued) distance *= .13;
          if (distance > best) {
            best = distance;
            star = { x, y, subdued };
          }
        }
        star.phase = random() * 6.28;
        star.size = star.subdued ? .55 : .55 + random() ** 5 * 1.5;
        star.flare = !star.subdued && index % 17 === 0;
        stars.push(star);
      }
    } else {
      for (const star of stars) {
        star.x *= width / previousWidth;
        star.y *= height / previousHeight;
      }
    }
    if (page === 'clouds') target = portrait.getBoundingClientRect();
    paint();
  }

  function sparkle(x, y, r) {
    context.beginPath();
    context.moveTo(x - r, y);
    context.quadraticCurveTo(x, y, x, y - r * 1.38);
    context.quadraticCurveTo(x, y, x + r, y);
    context.quadraticCurveTo(x, y, x, y + r * 1.38);
    context.quadraticCurveTo(x, y, x - r, y);
    context.fill();
  }

  function paint() {
    cancelAnimationFrame(frame);
    if (document.hidden || !stars) return;
    const now = performance.now();
    const merging = page === 'clouds';
    const progress = reduced.matches ? 1 : Math.min(1, (now - start) / 1700);
    const t = merging ? progress * progress * (3 - 2 * progress) : 0;
    context.clearRect(0, 0, width, height);
    stars.forEach((star, index) => {
      let {x, y} = star;
      if (merging) {
        const radius = Math.sqrt((index + .5) / 365) * target.width / 2;
        const angle = index * 2.4 + (1 - t) * 3;
        x += t * (target.left + target.width / 2 + radius * Math.cos(angle) - x);
        y += t * (target.top + target.height / 2 + radius * Math.sin(angle) - y);
      }
      const pulse = reduced.matches ? 0 : Math.sin(now / 920 + star.phase);
      const focus = hovered === index && page === 'intro';
      context.globalAlpha = focus ? 1 : (.76 + pulse * .22) * (star.subdued && !merging ? .55 : 1);
      context.fillStyle = index % 3 ? '#f9f7ff' : '#ffe7a5';
      if (star.flare || focus) {
        context.shadowBlur = focus ? 15 : 7;
        context.shadowColor = '#ffe6a3';
        sparkle(x, y, focus ? 9 : 2.6 + star.size + pulse);
        context.shadowBlur = 0;
      } else {
        context.beginPath();
        context.arc(x, y, star.size + t * 1.9, 0, Math.PI * 2);
        context.fill();
      }
    });
    if (!reduced.matches && (page === 'intro' || (merging && progress < 1))) {
      frame = requestAnimationFrame(paint);
    }
  }

  function findStar(event) {
    let distance = event.pointerType === 'mouse' ? 18 : 29;
    let nearest = -1;
    stars.forEach(({x, y}, index) => {
      const d = Math.hypot(event.clientX - x, event.clientY - y);
      if (d < distance) {
        nearest = index;
        distance = d;
      }
    });
    return nearest;
  }

  canvas.onpointermove = event => {
    hovered = findStar(event);
    canvas.style.cursor = hovered < 0 ? 'default' : 'pointer';
    if (reduced.matches) paint();
  };
  canvas.onpointerleave = () => {
    hovered = -1;
    if (reduced.matches) paint();
  };
  canvas.onclick = event => {
    const day = findStar(event);
    if (day >= 0) openDay(day);
  };
  window.addEventListener('resize', layout);
  document.addEventListener('visibilitychange', paint);
  reduced.addEventListener('change', paint);
  document.fonts.ready.then(layout);
  return next => {
    page = next;
    start = performance.now();
    hovered = -1;
    layout();
  };
}
