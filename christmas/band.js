/* 没绷住乐队 · 黄瓜酱的圣诞专场 —— 原生 Web Audio 互动合奏引擎
   window.createBand()  -> { play, setTracks, pause, beat, note }
   全部声音在浏览器里实时原创合成，不加载任何外部资源。 */
(function () {
  'use strict';

  window.createBand = function createBand() {
    /* ---------- 基本参数 ---------- */
    const BPM = 104, SPB = 60 / BPM, STEP = SPB / 4;   // 一拍 / 一个十六分音符
    const LOOP = 128;                                   // 8 小节 × 16
    const LOOKAHEAD = 0.12, TICKMS = 25;
    const frequency = midi => 440 * 2 ** ((midi - 69) / 12);

    let ctx, master, send, noiseBuf, lfo, timer;
    const bus = {};
    const live = new Set();
    let playing = false, held = 0, t0 = 0, step = 0;
    let tracks = new Set();

    /* ---------- 乐谱：D 多利亚，温暖放克圣诞 ---------- */
    // 每小节一个和弦（MIDI，已做省音与声部连接）
    const CHORDS = [
      [50, 57, 60, 64], [55, 59, 65, 69], [48, 55, 59, 64], [57, 61, 67, 70],
      [50, 57, 60, 64], [46, 53, 57, 62], [50, 53, 58, 62], [57, 61, 64, 70]
    ];
    const ROOTS = [38, 43, 36, 45, 38, 46, 43, 45];
    // 贝斯：[十六分位置, 相对根音的半音, 时值(步)]
    const BASS = [
      [[0, 0, 3], [3, 0, 1], [6, 7, 1], [8, 0, 2], [11, 12, 1], [12, 0, 1], [14, 7, 2]],
      [[0, 0, 3], [4, 12, 1], [6, 0, 1], [9, 7, 2], [12, 0, 1], [13, 10, 1], [14, 12, 2]]
    ];
    const KICK = [
      [0, 7, 10], [0, 7, 10, 14], [0, 3, 7, 10], [0, 7, 10, 14],
      [0, 7, 10], [0, 7, 10, 14], [0, 3, 7, 10], [0, 6, 10, 13]
    ];
    // 竹笛主旋律：[步, MIDI, 步数] —— 留白呼吸，动机呼应
    const MELODY = [
      [2, 74, 2], [4, 77, 2], [6, 81, 4], [10, 79, 2], [12, 77, 2], [14, 76, 2],
      [18, 74, 2], [20, 76, 2], [22, 79, 4], [26, 77, 2], [28, 76, 4],
      [32, 76, 2], [34, 79, 2], [36, 81, 4], [40, 79, 2], [42, 76, 2], [44, 74, 4],
      [50, 73, 2], [52, 76, 2], [54, 79, 2], [56, 76, 2], [58, 73, 2], [60, 69, 4],
      [64, 74, 2], [66, 77, 2], [68, 81, 4], [72, 79, 2], [74, 77, 2], [76, 76, 2], [78, 74, 2],
      [80, 77, 2], [82, 74, 2], [84, 72, 4], [88, 74, 2], [90, 77, 2], [92, 79, 4],
      [98, 70, 2], [100, 74, 2], [102, 77, 4], [106, 79, 2], [108, 77, 2], [110, 74, 2],
      [112, 76, 2], [114, 79, 2], [116, 81, 4], [120, 76, 2], [122, 79, 2], [124, 73, 4]
    ];
    const notes = new Map(MELODY.map(([position, pitch, length]) => [position, { pitch, length }]));
    const SCALE = [74, 76, 77, 79, 81, 83, 84];   // 即兴键：D 多利亚七声

    /* ---------- 图与工具 ---------- */
    function build() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) throw new Error('当前浏览器不支持 Web Audio');
      ctx = new AC();

      master = ctx.createGain();
      master.gain.value = 0.0001;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 22;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.2;
      // 合奏和即兴叠加时，给压缩器的瞬态和自动增益留出余量。
      const output = ctx.createGain();
      output.gain.value = 0.55;
      master.connect(comp);
      comp.connect(output);
      output.connect(ctx.destination);

      // 短延迟反馈，让舞台有一点回声。
      send = gainNode(0.5);
      const delay = ctx.createDelay(0.5);
      delay.delayTime.value = 0.13;
      const lowpass = filter('lowpass', 2400);
      send.connect(delay).connect(lowpass).connect(master);
      lowpass.connect(gainNode(0.24)).connect(delay);

      for (const id of ['keys', 'drums', 'flute', 'bass']) {
        bus[id] = gainNode(1);
        bus[id].connect(master);
      }
      noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.8), ctx.sampleRate);
      const samples = noiseBuf.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      lfo = ctx.createOscillator();
      lfo.frequency.value = 5.1;
      lfo.start();
    }

    function register(source, done) {
      live.add(source);
      source.onended = () => {
        live.delete(source);
        source.disconnect();
        if (done) done();
      };
      return source;
    }
    function gainNode(level = 1) {
      const node = ctx.createGain();
      node.gain.value = level;
      return node;
    }
    function filter(type, hz, resonance = 1) {
      const node = ctx.createBiquadFilter();
      node.type = type;
      node.frequency.value = hz;
      node.Q.value = resonance;
      return node;
    }
    function tone(type, hz, start, end, done) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(hz, start);
      osc.start(start);
      osc.stop(end);
      return register(osc, done);
    }
    function noise(start, duration) {
      const source = ctx.createBufferSource();
      source.buffer = noiseBuf;
      source.start(start);
      source.stop(start + duration);
      return register(source);
    }

    /* ---------- 四个乐手的音色 ---------- */
    function kick(t, v) {
      const o = tone('sine', 160, t, t + 0.3);
      o.frequency.exponentialRampToValueAtTime(46, t + 0.13);
      const g = gainNode();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.27);
      o.connect(g).connect(bus.drums);
    }
    function snare(t, v) {
      const s = noise(t, 0.2), hp = filter('highpass', 1500), g = gainNode();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.15);
      s.connect(hp).connect(g);
      g.connect(bus.drums);
      const o = tone('triangle', 188, t, t + 0.1), og = gainNode();
      og.gain.setValueAtTime(v * 0.45, t);
      og.gain.exponentialRampToValueAtTime(0.0008, t + 0.09);
      o.connect(og).connect(bus.drums);
    }
    function hat(t, v, open) {
      const s = noise(t, 0.3), hp = filter('highpass', 7800), g = gainNode();
      const d = open ? 0.2 : 0.045;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0008, t + d);
      s.connect(hp).connect(g);
      g.connect(bus.drums);
    }
    function jingle(t, v) {                     // 铜铃
      const s = noise(t, 0.14), bp = filter('bandpass', 5200, 2.4), g = gainNode();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.1);
      s.connect(bp).connect(g);
      g.connect(bus.drums);
    }
    function bassNote(t, m, dur, v) {
      const f = frequency(m);
      const o = tone('sawtooth', f, t, t + dur + 0.12);
      const lp = filter('lowpass', Math.max(320, f * 7), 1.6);
      lp.frequency.setValueAtTime(Math.max(360, f * 8), t);
      lp.frequency.exponentialRampToValueAtTime(Math.max(170, f * 2.2), t + Math.min(dur, 0.22));
      const g = gainNode();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.008);
      g.gain.setValueAtTime(v, t + dur * 0.7);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.08);
      o.connect(lp).connect(g);
      g.connect(bus.bass);
    }
    function ep(t, m, dur, v) {                 // 猫咪电钢琴（2 算子 FM）
      const f = frequency(m);
      const c = tone('sine', f, t, t + dur + 0.22);
      const mod = tone('sine', f * 2.005, t, t + dur + 0.22);
      const mg = gainNode();
      mg.gain.setValueAtTime(f * 1.5, t);
      mg.gain.exponentialRampToValueAtTime(f * 0.05, t + 0.34);
      mod.connect(mg).connect(c.frequency);
      const g = gainNode();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.15);
      c.connect(g).connect(bus.keys);
      g.connect(gainNode(0.22)).connect(send);
    }
    function ping(t, m, v) {                    // 键上的铃音
      const f = frequency(m);
      const o = tone('sine', f, t, t + 0.6);
      const o2 = tone('sine', f * 2.76, t, t + 0.35);
      const g = gainNode();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.5);
      o.connect(g);
      const g2 = gainNode();
      g2.gain.setValueAtTime(v * 0.3, t);
      g2.gain.exponentialRampToValueAtTime(0.0008, t + 0.24);
      o2.connect(g2).connect(g);
      g.connect(bus.keys);
      g.connect(gainNode(0.35)).connect(send);
    }
    function flute(t, m, dur, v, dest = bus.flute) {        // 黄瓜酱的竹笛
      const f = frequency(m), end = t + dur + 0.14;
      const g = gainNode();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.045);
      g.gain.setValueAtTime(v, t + dur * 0.82);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.1);
      g.connect(dest);
      g.connect(gainNode(0.3)).connect(send);

      const vib = gainNode();
      vib.gain.value = f * 0.006;
      const car = tone('sine', f, t, end, function () {
        lfo.disconnect(vib);
        vib.disconnect();
      });
      lfo.connect(vib).connect(car.frequency);
      car.connect(g);

      const h2 = tone('sine', f * 2.002, t, end);
      const hg = gainNode(0.13);
      h2.connect(hg).connect(g);
      const h3 = tone('triangle', f * 3.01, t, end);
      const hg3 = gainNode(0.045);
      h3.connect(hg3).connect(g);

      const n = noise(t, 0.14), bp = filter('bandpass', Math.min(6000, f * 4), 1.2), ng = gainNode();
      ng.gain.setValueAtTime(0, t);
      ng.gain.linearRampToValueAtTime(v * 0.5, t + 0.02);
      ng.gain.exponentialRampToValueAtTime(0.0008, t + 0.12);
      n.connect(bp).connect(ng);
      ng.connect(dest);
    }

    /* ---------- 逐十六分音符排程 ---------- */
    function schedule(position, time) {
      const bar = Math.floor(position / 16);
      const slot = position % 16;
      const upbeat = slot % 4 === 2;
      if (tracks.has('drums')) {
        if (KICK[bar].includes(slot)) kick(time, slot === 0 ? 0.95 : 0.68);
        if (slot === 4 || slot === 12) snare(time, 0.5);
        if (slot === 15 && bar % 2) snare(time, 0.15);
        if (slot % 2 === 0) {
          hat(time, upbeat ? 0.16 : 0.1, slot === 14 && bar % 4 === 3);
          jingle(time, upbeat ? 0.06 : 0.035);
        }
      }

      if (tracks.has('bass')) {
        for (const [start, interval, length] of BASS[bar % 2]) {
          if (slot === start) bassNote(time, ROOTS[bar] + interval, length * STEP * 0.9, 0.62);
        }
      }
      if (tracks.has('keys')) {
        if (upbeat) {
          for (const pitch of CHORDS[bar]) ep(time, pitch, 0.22, 0.095);
        }
        if (bar % 4 === 3 && slot >= 12) {
          ping(time, [81, 83, 84, 86][slot - 12], 0.085);
        } else if (slot === 3 && bar % 2) {
          ping(time, CHORDS[bar][3] + 12, 0.065);
        }
      }
      const melody = notes.get(position);
      if (tracks.has('flute') && melody) {
        flute(time, melody.pitch, melody.length * STEP * 0.92, 0.2);
      }
    }

    function tick() {
      const now = ctx.currentTime;
      // 设备短暂休眠后跳过错过的音符，避免积压的声部一起响起。
      step = Math.max(step, Math.floor((now - t0) / STEP));
      while (t0 + step * STEP < now + LOOKAHEAD) {
        schedule(step % LOOP, t0 + step * STEP);
        step++;
      }
    }

    function applyGains() {
      const now = ctx.currentTime;
      for (const [id, channel] of Object.entries(bus)) {
        const gain = channel.gain;
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(gain.value, now);
        gain.linearRampToValueAtTime(tracks.has(id) ? 1 : 0, now + 0.06);
      }
    }

    function setTracks(ids) {
      tracks = new Set(ids);
      if (playing) applyGains();
    }

    async function play(ids) {
      if (!ctx) build();
      setTracks(ids);
      if (ctx.state !== 'running') await ctx.resume();
      if (playing) return;
      const now = ctx.currentTime;
      step = Math.round(held * 4);
      t0 = now + LOOKAHEAD - step * STEP;
      playing = true;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(0.72, now + 0.08);
      applyGains();
      timer = setInterval(tick, TICKMS);
      tick();
    }

    function pause() {
      if (!playing) return;
      held = beat();
      playing = false;
      clearInterval(timer);
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(0, now + 0.05);
      for (const source of live) source.stop(now + 0.08);
    }

    function beat() {
      return playing ? Math.max(0, (ctx.currentTime - t0) / SPB) : held;
    }

    function note(index) {
      if (!playing || !SCALE[index]) return;
      flute(ctx.currentTime + 0.02, SCALE[index], SPB * 0.5, 0.17, master);
    }

    return { play, setTracks, pause, beat, note };
  };
})();
