// 用同一套低分辨率画布绘制舞台角色、合影和纪念票。
window.concertArt = (() => {
  const ink = '#210f2b';
  const cream = '#fff4ce';
  const gold = '#ffbf43';
  const red = '#e23744';
  const bulbs = ['#ff6375', '#ffce58', '#4df4ab', '#ff994e', '#8ceafd'];
  let pen;

  function rect(x, y, w, h, color) {
    pen.fillStyle = color;
    pen.fillRect(x, y, w, h);
  }

  function line(x, y, endX, endY, color, size = 1) {
    const steps = Math.max(Math.abs(endX - x), Math.abs(endY - y), 1);
    for (let i = 0; i <= steps; i++) {
      rect(Math.round(x + (endX - x) * i / steps), Math.round(y + (endY - y) * i / steps), size, size, color);
    }
  }

  function block(x, y, w, h, color, corner = 2) {
    const cut = Math.min(corner, Math.floor(w / 2), Math.floor(h / 2));
    rect(x, y + cut, w, h - 2 * cut, color);
    for (let i = 0; i < cut; i++) {
      rect(x + cut - i, y + i, w - 2 * (cut - i), 1, color);
      rect(x + cut - i, y + h - 1 - i, w - 2 * (cut - i), 1, color);
    }
  }

  function badge(x, y, w, h, fill, highlight, corner = 4) {
    block(x, y, w, h, ink, corner);
    block(x + 2, y + 2, w - 4, h - 4, fill, corner - 1);
    if (highlight) block(x + 3, y + 2, w - 7, h - 7, highlight, corner - 1);
  }

  function star(x, y, color) {
    rect(x, y - 3, 1, 7, color);
    rect(x - 3, y, 7, 1, color);
    rect(x - 1, y - 1, 3, 3, color);
    rect(x, y, 1, 1, cream);
  }

  function gift(x, y, color = red, ribbon = gold) {
    block(x + 2, y + 8, 20, 15, ink, 1);
    rect(x + 4, y + 9, 16, 12, color);
    rect(x + 4, y + 10, 16, 4, '#51163f88');
    rect(x + 17, y + 13, 3, 8, '#51163f55');
    block(x, y + 6, 24, 7, ink, 1);
    rect(x + 2, y + 8, 20, 3, color);
    rect(x + 2, y + 8, 18, 1, '#fff8d277');
    rect(x + 10, y + 7, 4, 14, ribbon);
    rect(x + 10, y + 8, 1, 13, cream);
    for (const dx of [4, 12]) {
      block(x + dx, y, 8, 7, ink);
      block(x + dx + 1, y + 1, 6, 5, ribbon, 1);
      rect(x + dx + 3, y + 3, 2, 2, '#ba4926');
    }
    block(x + 9, y + 4, 6, 4, ribbon, 1);
    rect(x + 10, y + 4, 3, 1, cream);
  }

  function face(x, y, blink, happy) {
    for (const dx of [-8, 6]) {
      if (blink || happy) {
        rect(x + dx - 1, y, 5, 2, ink);
        if (happy) rect(x + dx, y - 1, 3, 1, ink);
      } else {
        block(x + dx, y - 2, 4, 6, ink, 1);
        rect(x + dx + 1, y - 2, 2, 2, '#fff');
      }
      rect(x + dx + (dx < 0 ? -4 : 2), y + 4, 5, 2, '#fc8375');
    }
    rect(x - 1, y + 5, 4, 1, ink);
    if (happy) {
      rect(x - 2, y + 4, 6, 3, ink);
      rect(x - 1, y + 6, 4, 2, '#e45b64');
    }
  }

  function hat(x, y) {
    block(x + 2, y + 1, 28, 17, ink, 6);
    block(x + 4, y + 3, 24, 15, '#b31e41', 5);
    block(x + 8, y + 1, 18, 13, ink, 3);
    block(x + 7, y + 3, 18, 12, '#fc454b', 3);
    rect(x + 13, y + 4, 7, 2, '#ff9d6e');
    block(x, y + 12, 34, 10, ink, 3);
    block(x + 2, y + 14, 30, 6, '#ffddbf');
    block(x + 3, y + 14, 26, 4, cream, 1);
    badge(x + 24, y + 3, 11, 11, '#efc0ae', cream, 3);
  }

  function boots() {
    for (const x of [26, 41]) {
      badge(x, 63, 14, 11, '#7a3344', '#ad5251', 3);
      rect(x + 3, 70, 8, 2, gold);
    }
  }

  function cucumber(bob, blink, playing) {
    boots();
    pen.save();
    pen.translate(0, bob);
    badge(22, 14, 36, 54, '#157b58', '#62c751', 9);
    block(26, 23, 25, 35, '#b0e958', 6);
    rect(28, 27, 3, 6, '#e3fa90');
    for (const [x,y] of [[50,29],[27,37],[46,61],[30,61],[53,45],[43,28]]) rect(x, y, 2, 2, '#399f4b');
    hat(22, 5);
    for (const x of [17, 53]) {
      badge(x, 30, 10, 16, '#5d3454', '#a86664', 3);
      rect(x + 3, 33, 3, 10, gold);
      rect(x + 3, 33, 3, 3, cream);
    }
    face(38, 36, blink, false);
    badge(20, 47, 39, 11, '#a21b32', red, 3);
    for (const x of [25,36,47]) rect(x, 49, 4, 5, '#ffdf9b');
    badge(21, 54, 10, 13, '#ac192e', red, 2);
    rect(23, 61, 6, 2, cream);
    // 竹笛和红穗，手指随拍子抬起。
    const lift = playing ? 0 : 3;
    line(33, 40, 69, 39 + lift, ink, 5);
    line(34, 41, 70, 40 + lift, '#e49030', 3);
    line(34, 41, 71, 40 + lift, '#ffed99');
    for (let x = 41; x < 72; x += 5) rect(x, 42 + Math.round((lift - 1) * (x - 33) / 36), 2, 2, '#874225');
    line(68, 43 + lift, 68 + bob, 49 + lift, red, 2);
    block(67 + bob, 48 + lift, 4, 5, red, 1);
    rect(67 + bob, 49 + lift, 4, 1, gold);
    badge(31, 43 + lift, 10, 10, '#46a848', '#d5f474', 3);
    badge(50, 43 + lift - bob, 10, 10, '#46a848', '#d5f474', 3);
    pen.restore();
  }

  function cat(bob, blink, playing) {
    boots();
    line(22, 61, 14, 54, ink, 7);
    line(14, 54, 13, 45, ink, 7);
    line(23, 62, 15, 55, '#ffab4d', 4);
    line(15, 55, 14, 46, cream, 4);
    badge(24, 39, 32, 24, '#287473', '#4ec3a5', 5);
    pen.save();
    pen.translate(0, bob);
    for (const x of [22,45]) {
      block(x, 15, 13, 17, ink, 3);
      block(x + 2, 17, 9, 13, '#ffad55', 2);
      rect(x + 4, 20, 5, 6, '#eb7771');
    }
    badge(20, 22, 40, 28, '#f58b3e', '#ffbc60', 6);
    block(24, 34, 32, 14, cream, 4);
    for (const x of [33,39,45]) rect(x, 24, 3, x === 39 ? 6 : 4, '#cd5b32');
    face(39, 34, blink, playing && bob > 0);
    for (const x of [16,55]) {
      badge(x, 30, 9, 15, '#3f559f', '#60beea', 2);
      rect(x + 3, 33, 2, 7, cream);
    }
    block(31, 44, 18, 7, '#ba2b3f');
    rect(39, 46, 3, 3, gold);
    rect(42, 15, 10, 4, '#208458');
    block(39, 13, 6, 6, red);
    pen.restore();
    for (const x of [21,56]) rect(x, 60, 4, 15, ink);
    badge(13, 50, 54, 14, '#44264c', '#8e6091', 2);
    for (let key = 0; key < 12; key++) {
      const x = 17 + key * 4;
      rect(x, 53, 3, 6, cream);
      if (key % 7 !== 2 && key % 7 !== 6) rect(x + 2, 53, 2, 3, ink);
    }
    for (const x of [26,45]) badge(x, 46 + (x === 26 ? bob : -bob), 10, 9, '#ef8d4b', cream, 3);
    rect(55, 61, 4, 1, '#54f5c5');
  }

  function frog(bob, blink, playing) {
    pen.save();
    pen.translate(0, bob);
    badge(22, 24, 36, 24, '#239578', '#64e69c', 6);
    for (const x of [23,43]) {
      badge(x, 16, 14, 16, '#67e699', cream, 4);
      block(x + 5, 21, 5, blink ? 2 : 7, ink, 1);
      if (!blink) rect(x + 6, 21, 2, 2, '#fff');
      rect(x + 2, 34, 5, 2, '#f47b79');
    }
    rect(35, 34, 10, 2, ink);
    if (playing) {
      rect(36, 36, 8, 4, ink);
      rect(38, 37, 4, 3, '#fb7772');
    }
    block(24, 41, 32, 9, '#c23040');
    rect(34, 42, 4, 6, gold);
    rect(48, 42, 4, 6, gold);
    pen.restore();
    for (const side of [-1,1]) {
      const x = 39 + side * 24;
      line(x, 43, x, 71, '#9b8bad', 2);
      line(x - 4, 72, x, 67, ink, 2);
      line(x + 4, 72, x, 67, ink, 2);
      const hit = playing ? bob * side : 0;
      block(x - 10, 40 + hit, 22, 6, ink, 2);
      block(x - 9, 40 + hit, 20, 4, gold, 2);
      rect(x - 3, 39 + hit, 7, 2, cream);
      const hand = 37 + side * 12;
      line(hand, 45 + hit, hand + side * 8, 31 + hit * 4, ink, 4);
      line(hand + 1, 46 + hit, hand + side * 8 + 1, 32 + hit * 4, '#ffcf87', 2);
      badge(hand - 3, 43 + hit, 11, 9, '#35c988', '#b2ffa4', 3);
      badge(x - 7, 51, 16, 13, '#aa2947', '#ff5046', 2);
      rect(x - 5, 53, 12, 2, cream);
    }
    badge(24, 46, 32, 29, '#9d204b', red, 8);
    badge(28, 49, 24, 23, '#d6a6b0', cream, 6);
    star(40, 60, red);
  }

  function deer(bob, blink, playing) {
    boots();
    badge(24, 40, 31, 27, '#9b2138', '#ed4244');
    pen.save();
    pen.translate(0, bob);
    for (const side of [-1,1]) {
      const x = 38 + side * 11;
      line(x, 23, x + side * 4, 10, ink, 6);
      line(x, 18, x + side * 10, 14, ink, 6);
      line(x + 1, 24, x + side * 4 + 1, 11, '#efac61', 3);
      line(x + 1, 19, x + side * 10 + 1, 15, '#efac61', 3);
      badge(33 + side * 18, 24, 14, 12, '#bd603e', '#ffb986', 4);
    }
    badge(21, 21, 38, 28, '#a85241', '#de8753', 7);
    for (const x of [29,34,43,48]) rect(x, 26, 2, 2, '#ffcf83');
    block(28, 35, 22, 12, '#ffdc9e', 4);
    face(38, 33, blink, playing && bob > 0);
    block(36, 35, 7, 5, '#ee223c', 2);
    rect(37, 36, 3, 1, cream);
    pen.restore();
    badge(17, 52, 24, 17, '#166363', '#16c0a7', 5);
    badge(29, 49, 16, 16, '#166363', '#16c0a7', 4);
    line(32, 58, 60, 36 + bob, ink, 7);
    line(33, 59, 61, 37 + bob, '#c76f50', 4);
    line(34, 60, 62, 38 + bob, '#fee1ad', 1);
    badge(58, 32 + bob, 12, 11, '#d8824b', '#ffce70', 3);
    rect(27, 57, 4, 8, cream);
    badge(47, 44 + bob, 9, 10, '#ba704e', '#ffcc83', 3);
    badge(22, 51 - bob, 10, 10, '#ba704e', '#ffcc83', 3);
  }

  const performers = { keys: cat, drums: frog, flute: cucumber, bass: deer };
  function musician(canvas, id, bob, blink, playing) {
    pen = canvas.getContext('2d');
    pen.clearRect(0, 0, 80, 80);
    block(13, 70, 54, 7, '#210d31a6', 3);
    performers[id](bob, blink, playing);
  }

  function photo(canvas) {
    pen = canvas.getContext('2d');
    pen.clearRect(0, 0, 320, 80);
    for (const draw of Object.values(performers)) {
      draw(1, false, true);
      pen.translate(80, 0);
    }
    pen.resetTransform();
  }

  function present(canvas) {
    pen = canvas.getContext('2d');
    gift(0, 0);
  }

  function glow(x, y, radius, color) {
    const light = pen.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, color);
    light.addColorStop(1, color.slice(0, 7) + '00');
    rect(x - radius, y - radius, radius * 2, radius * 2, light);
  }

  function lamp(x, y, color) {
    glow(x, y, 10, color + '90');
    block(x - 2, y - 2, 5, 5, color, 1);
    rect(x - 1, y - 1, 2, 2, cream);
  }

  function garland(width, height) {
    const count = Math.max(3, Math.floor(width / 104));
    const segment = width / count;
    const sag = Math.min(18, Math.floor(height * .048));
    const bottom = x => Math.round(1 + sag * Math.abs(Math.sin(x * Math.PI / segment)));
    for (let x = 0; x < width; x++) {
      const y = bottom(x);
      rect(x, y, 1, 2, '#150b24');
      if (x % 5 === 0) {
        line(x - 2, y - 2, x + 3, y + 1, '#1d7154', 2);
        rect(x, y + 1, 2, 2, '#134137');
      }
      if (x % 14 === 7) {
        rect(x, y + 1, 1, 4, ink);
        lamp(x, y + 6, bulbs[Math.floor(x / 14) % bulbs.length]);
      }
    }
  }

  function curtain(width, floor) {
    const full = Math.round(width * .165);
    const tie = Math.round(floor * .62);
    for (let y = 0; y < floor; y++) {
      const stretch = y < tie ? 1 - Math.pow(y / tie, 2) : (y - tie) / floor;
      const edge = Math.round(full * (.31 + .82 * stretch));
      rect(0, y, edge + 4, 1, '#270e31');
      rect(0, y, edge, 1, '#780e30');
      for (const k of [.06, .38, .7]) {
        const left = Math.round(edge * k);
        rect(left, y, Math.ceil(edge * .2), 1, '#ae1d38');
        rect(left, y, Math.ceil(edge * .08), 1, '#db3541');
        rect(left - 2, y, 2, 1, '#5a0f2f');
      }
      rect(edge, y, 2, 1, '#ffb440');
    }
    const knot = Math.round(full * .31);
    rect(0, tie - 3, knot + 4, 6, '#bf5b2e');
    rect(0, tie - 2, knot + 4, 2, '#ffdb6f');
    line(knot, tie, knot + 5, tie + 14, '#ffc44b', 2);
    block(knot + 3, tie + 14, 6, 7, gold);
  }

  function tree() {
    const layer = document.createElement('canvas');
    layer.width = 64;
    layer.height = 90;
    const stage = pen;
    pen = layer.getContext('2d');
    pen.translate(32, 90);
    rect(-4, -21, 9, 21, '#733f40');
    for (let tier = 0; tier < 4; tier++) {
      const top = -28 - tier * 13;
      const half = 23 - tier * 4;
      for (let y = 0; y < 22; y++) {
        const side = Math.floor(half * (y + 5) / 27);
        const shade = y > 17 ? '#0b3d40' : y > 12 ? '#0b6452' : '#08815a';
        rect(-side, top + y, side * 2 + 1, 1, shade);
        rect(-side, top + y, 2, 1, '#31b872');
      }
      for (let x = -half + 4; x <= half - 4; x++) {
        const y = top + 14 - Math.floor(7 * x * x / (half * half));
        rect(x, y, 1, 1, '#ffb74b');
        if (x % 9 === 0) lamp(x, y + 2, bulbs[(tier + Math.abs(x / 9)) % bulbs.length]);
      }
    }
    glow(0, -70, 18, '#ffba48aa');
    rect(-1, -77, 3, 15, gold);
    rect(-7, -71, 15, 3, gold);
    block(-4, -74, 9, 9, gold, 3);
    star(0, -70, cream);
    pen = stage;
    return layer;
  }

  function drawBackdrop(canvas, spots, controls) {
    pen = canvas.getContext('2d');
    const {width, height} = canvas;
    const front = Math.round((controls + spots.at(-1).feet) / 2 + 2);
    const horizon = Math.min(spots[0].feet - 12, front - 27);
    const sky = pen.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#140c30');
    sky.addColorStop(.62, '#33204e');
    sky.addColorStop(1, '#87375c');
    rect(0, 0, width, height, sky);
    // 固定位置，重绘时灯和观众不会随机跳动。
    let seed = 885;
    function random(n) {
      seed = (seed * 16807) % 2147483647;
      return Math.floor(seed / 2147483647 * n);
    }
    for (let i = 0; i < width * horizon / 540; i++) {
      const x = random(width), y = random(horizon);
      if (i % 12 === 0) star(x, y, '#f6bc63');
      else rect(x, y, 1, 1, i % 2 ? '#d98881' : '#906394');
    }
    const floor = pen.createLinearGradient(0, horizon, 0, front);
    floor.addColorStop(0, '#7d394a');
    floor.addColorStop(.6, '#ca6356');
    floor.addColorStop(1, '#812c47');
    rect(0, horizon, width, front - horizon, floor);
    for (let x = -40; x < width + 40; x += 29) {
      line(x, horizon, x + Math.round((x - width / 2) * .17), front, '#762e444d');
    }
    for (let y = horizon + 3; y < front; y += 10) {
      rect(0, y, width, 1, '#692a4455');
      for (let i = 0; i < width / 15; i++) rect(random(width), y + random(6), random(18), 1, '#f3956538');
    }
    for (const spot of spots) {
      const beam = pen.createLinearGradient(0, 0, 0, spot.feet);
      beam.addColorStop(0, spot.color + '08');
      beam.addColorStop(.5, spot.color + '15');
      beam.addColorStop(1, spot.color + '32');
      const origin = Math.round(width * .5 + (spot.x - width * .5) * 1.6);
      pen.fillStyle = beam;
      pen.beginPath();
      pen.moveTo(origin, 0);
      pen.lineTo(spot.x - spot.size * .51, spot.feet);
      pen.lineTo(spot.x + spot.size * .51, spot.feet);
      pen.fill();
    }
    const narrow = width < 340;
    const pine = tree();
    const scale = Math.min(1.6, width / 350, horizon / 100);
    const halfTree = Math.round(32 * scale);
    const treeHeight = Math.round(90 * scale);
    pen.imageSmoothingEnabled = false;
    for (const mirror of [false, true]) {
      pen.save();
      if (mirror) {
        pen.translate(width, 0);
        pen.scale(-1, 1);
      }
      curtain(width, horizon);
      const x = Math.floor(width * (narrow ? .045 : .092));
      const base = horizon + 8;
      pen.drawImage(pine, x - halfTree, base - treeHeight, halfTree * 2, treeHeight);
      gift(x - 17, base - 16, mirror ? '#9459ce' : red);
      gift(x + 3, base - 9, mirror ? red : '#47ac86');
      pen.restore();
    }
    garland(width, height);
    rect(0, front, width, height - front, '#1b0c28');
    rect(0, front, width, 2, '#f3a55f');
    rect(0, front + 2, width, 6, '#59243e');
    for (let x = 4; x < width; x += 13) {
      block(x, front + 3, 6, 4, '#ff913d', 1);
      rect(x + 1, front + 4, 4, 2, '#ffed89');
      glow(x + 3, front + 5, 7, '#ffc04566');
    }
    // 观众席给中央的演出按钮留出空间。
    for (let row = 0; row < 3; row++) {
      for (let x = -5; x < width; x += 16 + random(6)) {
        const y = front + 10 + row * 15 + random(9);
        const color = ['#492149', '#321538', '#1c0d2c'][row];
        if ((x < width * .23 || x > width * .77) && random(3)) {
          const tint = bulbs[random(bulbs.length)];
          const tilt = random(13) - 6;
          line(x, y + 5, x + tilt, y - 7, tint, 3);
          line(x + 1, y + 3, x + tilt + 1, y - 6, '#fff9cd');
          glow(x + tilt, y - 4, 9, tint + '55');
        }
        block(x, y, 18, 18, color, 5);
        block(x - 4, y + 15, 26, height - y + 5, color, 5);
      }
    }
  }

  return { musician, photo, present, drawBackdrop };
})();
