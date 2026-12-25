(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const members = Array.from(document.querySelectorAll('.musician'));
  const byTrack = new Map(members.map(button => [button.dataset.track, button]));
  const cue = $('#cue');
  const play = $('#play');
  const gift = $('#gift');
  const solo = $('#solo');
  const keyboard = $('#keyboard');
  const ticket = $('#keepsake');
  const art = window.concertArt;
  const show = window.christmasShow;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const band = window.createBand();
  const tracks = new Set();
  const entryOrder = ['drums', 'bass', 'keys', 'flute'];
  const initialCue = cue.textContent;
  const recordKey = 'huanggua-christmas-2026';
  let unlocked = false;
  let playing = false;
  let nextEntry = null;
  let celebration = -Infinity;
  let soloNote = -Infinity;
  let audioFailed = false;
  let talkTimer;
  try { unlocked = localStorage.getItem(recordKey) === 'open'; } catch {}

  art.present($('#gift canvas'));
  art.photo($('.stub canvas'));
  for (const line of show.letter) {
    const paragraph = document.createElement('p');
    paragraph.textContent = line;
    $('#letter').appendChild(paragraph);
  }

  function refresh() {
    for (const member of members) {
      member.setAttribute('aria-pressed', String(tracks.has(member.dataset.track)));
    }
    if (tracks.size === members.length && !unlocked) {
      unlocked = true;
      celebration = performance.now();
      try { localStorage.setItem(recordKey, 'open'); } catch {}
    }
    const paused = !playing && tracks.size > 0;
    play.querySelector('i').className = playing ? 'pause' : 'play';
    play.querySelector('span').textContent = playing ? '暂停演出' : paused ? '继续演出' : '开始演出';
    gift.classList.toggle('unlocked', unlocked);
    gift.querySelector('span').textContent = unlocked ? '拆开礼物' : '礼物 ' + tracks.size + '/4';
    if (audioFailed) cue.textContent = '声音暂时无法播放，仍可点亮乐手拆礼物';
    else if (!keyboard.hidden) cue.textContent = '点按下方琴键，或用 A S D F G H J 吹奏';
    else if (paused) cue.textContent = '中场休息，等你回来！';
    else if (nextEntry !== null) cue.textContent = '乐手正陆续登场，点一下就能切换声部';
    else if (tracks.size === members.length) cue.textContent = show.finale;
    else if (unlocked) cue.textContent = '黄瓜酱，你的圣诞礼物到了！';
    else cue.textContent = initialCue;
  }

  function speak(id) {
    clearTimeout(talkTimer);
    for (const bubble of document.querySelectorAll('.talk')) bubble.hidden = true;
    const bubble = byTrack.get(id).querySelector('.talk');
    const lines = show.lines[id];
    const current = Number(bubble.dataset.line || 0);
    bubble.textContent = lines[current];
    bubble.dataset.line = (current + 1) % lines.length;
    bubble.hidden = false;
    talkTimer = setTimeout(() => { bubble.hidden = true; }, 1750);
  }

  // 打开即兴键盘时让出主旋律，其他乐手继续伴奏。
  function audible() {
    return Array.from(tracks).filter(id => keyboard.hidden || id !== 'flute');
  }

  async function start() {
    playing = true;
    audioFailed = false;
    refresh();
    try {
      await band.play(audible());
      if (!playing) band.pause();
    } catch {
      playing = false;
      nextEntry = null;
      audioFailed = true;
      refresh();
    }
  }

  function pause() {
    playing = false;
    band.pause();
    refresh();
  }

  function updateTracks() {
    if (!tracks.size) return pause();
    if (!playing) return start();
    band.setTracks(audible());
    refresh();
  }

  function joinNext() {
    const id = entryOrder.find(part => !tracks.has(part));
    if (!id) return;
    tracks.add(id);
    speak(id);
    // 每隔一小节出场，在 Web Audio 排下一拍之前接入声部。
    nextEntry = tracks.size === members.length ? null : Math.round(band.beat()) + 4 - .35;
    updateTracks();
  }

  for (const member of members) {
    const id = member.dataset.track;
    member.addEventListener('click', () => {
      nextEntry = null;
      if (tracks.has(id)) {
        tracks.delete(id);
        member.querySelector('.talk').hidden = true;
      } else {
        tracks.add(id);
        speak(id);
      }
      updateTracks();
    });
  }
  play.addEventListener('click', () => {
    if (playing) pause();
    else if (tracks.size) start();
    else joinNext();
  });
  gift.addEventListener('click', () => {
    if (unlocked) ticket.showModal();
    else joinNext();
  });
  $('#close').addEventListener('click', () => ticket.close());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  window.addEventListener('pagehide', pause);

  solo.addEventListener('click', () => {
    keyboard.hidden = !keyboard.hidden;
    $('.actions').hidden = !keyboard.hidden;
    solo.setAttribute('aria-expanded', String(!keyboard.hidden));
    solo.lastChild.textContent = keyboard.hidden ? '吹两句' : '回舞台';
    if (keyboard.hidden && !tracks.size) pause();
    if (playing) band.setTracks(audible());
    refresh();
    layout();
  });
  const keys = Array.from(keyboard.children);
  async function perform(index) {
    const key = keys[index];
    key.classList.add('down');
    setTimeout(() => key.classList.remove('down'), 155);
    soloNote = performance.now();
    if (!playing) await start();
    if (playing) band.note(index);
  }
  keys.forEach((key, index) => {
    key.addEventListener('pointerdown', event => {
      if (event.button === 0) perform(index);
    });
    key.addEventListener('click', event => {
      if (event.detail === 0) perform(index);
    });
  });
  window.addEventListener('keydown', event => {
    if (keyboard.hidden || ticket.open || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === 'Escape') solo.click();
    const index = 'asdfghj'.indexOf(event.key.toLowerCase());
    if (index >= 0) perform(index);
  });

  const main = $('main');
  const backdrop = $('#scenery');
  const lights = $('#lights');
  const ctx = lights.getContext('2d');
  let spots = [];
  function layout() {
    const area = main.getBoundingClientRect();
    const scale = Math.max(1.5, Math.min(4, area.width / 480, area.height / 260));
    backdrop.width = lights.width = Math.round(area.width / scale);
    backdrop.height = lights.height = Math.round(area.height / scale);
    spots = members.map(member => {
      const canvas = member.querySelector('canvas');
      const bounds = member.getBoundingClientRect();
      return {
        id: member.dataset.track,
        canvas,
        x: Math.round((bounds.left + bounds.width / 2 - area.left) / scale),
        feet: Math.round((bounds.top - area.top + canvas.clientHeight * .91) / scale),
        size: Math.round(bounds.width / scale),
        color: getComputedStyle(member).getPropertyValue('--tint').trim()
      };
    });
    const controls = $('.controls').getBoundingClientRect();
    art.drawBackdrop(backdrop, spots, Math.round((controls.top - area.top) / scale));
  }
  new ResizeObserver(layout).observe(main);
  new ResizeObserver(layout).observe($('.musicians'));
  document.fonts.ready.then(layout);
  window.addEventListener('resize', layout);

  function light(spot, phase) {
    const { x, feet, size, color } = spot;
    const gradient = ctx.createRadialGradient(x, feet - size * .4, 0, x, feet - size * .4, size * .68);
    gradient.addColorStop(0, color + 'b0');
    gradient.addColorStop(1, color + '00');
    ctx.fillStyle = gradient;
    ctx.fillRect(x - size, feet - size * 1.1, 2 * size, size * 1.4);
    ctx.fillStyle = color;
    for (let i = 0; i < 2; i++) {
      const t = ((phase + i * 2) % 4) / 4;
      const left = Math.round(x + (i ? 1 : -1) * size * (.3 + .1 * t));
      const top = Math.round(feet - size * (.43 + t * .37));
      ctx.fillRect(left, top, 4, 3);
      ctx.fillRect(left + 3, top - 6, 1, 6);
      ctx.fillRect(left + 4, top - 6, 3, 2);
    }
  }

  const streamers = Array.from({length: 82}, (_, i) => ({
    x: Math.random(), rise: .3 + .7 * Math.random(), color: ['#fff694', '#f55263', '#76f4b3', '#ffbf42'][i % 4]
  }));
  let last = -Infinity;
  function animate(now) {
    requestAnimationFrame(animate);
    if (now - last < (playing ? 40 : 110)) return;
    last = now;
    const beat = band.beat();
    if (playing && nextEntry !== null && beat >= nextEntry) joinNext();
    ctx.clearRect(0, 0, lights.width, lights.height);
    spots.forEach((spot, i) => {
      const fluteSolo = spot.id === 'flute' && !keyboard.hidden;
      const active = playing && (fluteSolo ? now - soloNote < 450 : tracks.has(spot.id));
      const phase = reduced.matches ? 0 : active ? beat + i * .1 : now / 2200 + i * .4;
      const bob = Math.round(Math.sin(phase * 2 * Math.PI) * (active ? 2 : 1));
      const blink = !reduced.matches && (now + i * 930) % 3440 < 170;
      if (active) light(spot, phase);
      art.musician(spot.canvas, spot.id, bob, blink, active);
    });
    const elapsed = (now - celebration) / 2100;
    if (!reduced.matches && elapsed < 1) {
      for (const piece of streamers) {
        const x = .5 + (piece.x - .5) * elapsed * 2;
        const y = .78 - piece.rise * 3.1 * elapsed + 3.9 * elapsed * elapsed;
        ctx.fillStyle = piece.color;
        ctx.fillRect(Math.round(x * lights.width), Math.round(y * lights.height), 2, 4);
      }
    }
  }
  refresh();
  layout();
  requestAnimationFrame(animate);

  // 将合影、寄语和票根排成一张独立图片，供手机长按保存。
  function makeTicket() {
    const image = document.createElement('canvas');
    image.width = 1080;
    image.height = 1440;
    const paper = image.getContext('2d');
    paper.scale(3, 3);
    paper.imageSmoothingEnabled = false;
    const scene = document.createElement('canvas');
    scene.width = 360;
    scene.height = 220;
    const lineup = spots.map((spot, i) => ({ x: 60 + 80 * i, feet: 173, size: 80, color: spot.color }));
    art.drawBackdrop(scene, lineup, 200);
    paper.fillStyle = '#270f2c';
    paper.fillRect(0, 0, 360, 480);
    paper.drawImage(scene, 0, 0);
    paper.drawImage($('.stub canvas'), 20, 98);
    paper.textAlign = 'center';
    paper.fillStyle = '#ffcf58';
    paper.font = '16px Concert, sans-serif';
    paper.fillText('没绷住乐队', 180, 50);
    paper.font = '30px Concert, sans-serif';
    paper.fillStyle = '#a42436';
    paper.fillText('黄瓜酱的圣诞专场', 180, 88);
    paper.fillStyle = '#fff4cc';
    paper.fillText('黄瓜酱的圣诞专场', 180, 85);
    paper.fillRect(9, 200, 342, 270);
    paper.fillStyle = '#ae253e';
    paper.font = '22px Concert, sans-serif';
    paper.fillText($('#greeting').textContent, 180, 234);
    paper.fillStyle = '#351b33';
    paper.font = '13px "PingFang SC", "Microsoft YaHei", sans-serif';
    paper.textAlign = 'left';
    let y = 261;
    for (const text of show.letter) {
      let row = '';
      for (const char of text) {
        if (paper.measureText(row + char).width > 285 && !'，。？！'.includes(char)) {
          paper.fillText(row, 32, y);
          row = '';
          y += 20;
        }
        row += char;
      }
      paper.fillText(row, 32, y);
      y += 28;
    }
    paper.fillStyle = '#ac3344';
    for (let x = 10; x < 344; x += 10) paper.fillRect(x, 407, 6, 1);
    paper.fillStyle = '#270f2c';
    for (const x of [9, 351]) {
      paper.beginPath();
      paper.arc(x, 407, 9, 0, 2 * Math.PI);
      paper.fill();
    }
    paper.font = '17px Concert, sans-serif';
    paper.fillText('竹笛手  黄瓜酱', 31, 444);
    paper.textAlign = 'right';
    paper.fillStyle = '#a42741';
    paper.fillText($('time').textContent, 328, 444);
    return image.toDataURL('image/png');
  }

  const save = $('#save');
  save.addEventListener('click', async () => {
    await document.fonts.ready;
    const file = document.createElement('a');
    file.download = '黄瓜酱的圣诞专场.png';
    file.href = makeTicket();
    file.click();
    if (matchMedia('(pointer: coarse)').matches) {
      const preview = $('#preview');
      preview.src = file.href;
      preview.hidden = false;
      $('article').hidden = true;
      $('#save-status').textContent = '也可以长按图片保存';
      ticket.scrollTop = 0;
    }
  });
  ticket.addEventListener('close', () => {
    $('#preview').hidden = true;
    $('article').hidden = false;
    $('#save-status').textContent = '';
  });
})();
