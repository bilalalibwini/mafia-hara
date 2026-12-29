'use strict';
// مؤثرات صوتية مولّدة بالكود: بدون ملفات ولا حقوق لحدا
const sfx = (() => {
  let ctx, out, noiseBuf;
  let on = disk.get('sfx') !== false;
  const now = () => ctx.currentTime;

  function wake() {
    if (!on) return false;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      out = ctx.createGain();
      out.connect(comp).connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    out.gain.value = voice.on ? 0.25 : 0.6; // أوطى وقت المكالمة
    return ctx.state === 'running';
  }

  function env(at, peak, len, attack = 0.005) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    g.connect(out);
    return g;
  }
  function tone(f, at, len, peak = 0.2, type = 'sine', to = f, attack) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, at + len);
    o.connect(env(at, peak, len, attack));
    o.start(at);
    o.stop(at + len + 0.05);
  }
  function noise(at, len, peak, type, f, to = f, q = 1, attack) {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.loop = true;
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.Q.value = q;
    b.frequency.setValueAtTime(f, at);
    if (to !== f) b.frequency.exponentialRampToValueAtTime(to, at + len);
    s.connect(b).connect(env(at, peak, len, attack));
    s.start(at, Math.random());
    s.stop(at + len + 0.05);
  }
  // نقرة وتر قريبة من العود (Karplus-Strong)
  function pluck(f, at, peak = 0.5, len = 1.6) {
    const sr = ctx.sampleRate;
    const n = Math.round(sr / f);
    const buf = ctx.createBuffer(1, Math.floor(sr * len), sr);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) { last = 0.5 * last + 0.5 * (Math.random() * 2 - 1); d[i] = last; }
    for (let i = n; i < d.length; i++) d[i] = 0.4975 * (d[i - n] + d[i - n + 1 > i - 1 ? i - n : i - n + 1]);
    const s = ctx.createBufferSource();
    s.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = peak * 2;
    s.connect(g).connect(out);
    s.start(at);
  }
  const D = 146.83;
  const st = (k) => D * 2 ** (k / 12);
  const riff = (notes, t, gap, peak) => notes.forEach(([k, b]) => pluck(st(k), t + b * gap, peak));
  const doum = (t, p = 0.7) => { tone(120, t, 0.32, p, 'sine', 52); noise(t, 0.05, p * 0.3, 'lowpass', 500); };
  const tak = (t, p = 0.3) => noise(t, 0.07, p, 'bandpass', 2600, 1800, 2);
  const slam = (t) => { noise(t, 0.12, 0.9, 'lowpass', 1800, 300); tone(150, t, 0.22, 0.7, 'triangle', 60); noise(t + 0.09, 0.08, 0.5, 'lowpass', 1400, 300); };

  const S_ = {
    tap() { const t = now(); noise(t, 0.04, 0.25, 'bandpass', 1500, 900, 3); tone(520, t, 0.05, 0.08, 'triangle', 300); },
    ok() { const t = now(); tak(t, 0.35); doum(t + 0.02, 0.35); },
    vote() { tak(now(), 0.4); },
    chat() { const t = now(); tone(700, t, 0.09, 0.09, 'sine', 980); },
    flip() { noise(now(), 0.22, 0.22, 'bandpass', 500, 2400, 1.2, 0.08); },
    tick() { const t = now(); noise(t, 0.025, 0.3, 'highpass', 3000); tone(1250, t, 0.03, 0.08, 'square'); },
    join() { const t = now(); pluck(st(7), t, 0.25, 0.8); pluck(st(12), t + 0.09, 0.25, 0.8); },
    reveal() { const t = now(); riff([[0, 0], [1, 1], [4, 2], [5, 3], [4, 5]], t, 0.17, 0.4); },
    night() {
      const t = now();
      noise(t, 4, 0.10, 'bandpass', 260, 420, 1.5, 1.4);
      tone(73, t, 3, 0.25, 'sine', 70, 0.4);
      riff([[5, 0], [4, 1], [1, 2], [0, 3.500]], t + 0.3, 0.34, 0.38);
      for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) tone(4300, t + 1.2 + k * 0.62 + i * 0.045, 0.03, 0.035, 'sine'); // صراصير
      slam(t + 0.05);
    },
    dawn() {
      const t = now();
      for (let i = 0; i < 7; i++) { const a = t + i * 0.21 + Math.random() * 0.1; const f = 2100 + Math.random() * 1100; tone(f, a, 0.1, 0.07, 'sine', f * 1.35); tone(f * 1.2, a + 0.09, 0.08, 0.05, 'sine', f * 0.9); }
      riff([[0, 0], [4, 1], [7, 2], [12, 3]], t + 0.2, 0.2, 0.32);
    },
    death() { const t = now(); slam(t + 0.35); tone(98, t + 0.4, 2.4, 0.3, 'sawtooth', 49, 0.05); riff([[1, 0], [0, 1]], t + 0.9, 0.5, 0.5); },
    day() { const t = now(); doum(t, 0.5); tak(t + 0.2); tak(t + 0.4); doum(t + 0.6, 0.5); tak(t + 0.8); },
    ballot() { const t = now(); [0, 0.5, 1].forEach((x) => { doum(t + x, 0.6); tak(t + x + 0.25, 0.25); }); riff([[0, 0], [1, 2]], t, 0.5, 0.35); },
    verdict() { const t = now(); for (let i = 0; i < 16; i++) tak(t + i * 0.055, 0.08 + i * 0.015); slam(t + 0.95); },
    spared() { const t = now(); riff([[4, 0], [5, 1], [0, 2]], t, 0.22, 0.35); },
    town() { const t = now(); riff([[0, 0], [4, 1], [7, 2], [12, 3], [11, 4], [12, 5], [16, 6]], t, 0.17, 0.42); [0, 0.34, 0.68, 1.02].forEach((x, i) => (i % 2 ? tak(t + x, 0.4) : doum(t + x, 0.6))); for (let i = 0; i < 9; i++) tak(t + 1.3 + Math.random() * 0.9, 0.18); },
    mafia() { const t = now(); riff([[-12, 0], [-11, 1.5], [-8, 2.5], [-11, 3.5], [-12, 5]], t, 0.28, 0.65); tone(55, t, 3, 0.35, 'sawtooth', 52, 0.3); doum(t, 0.8); doum(t + 1.4, 0.8); },
  };
  const play = (n) => { if (S_[n] && wake()) try { S_[n](); } catch { /* صوت ناقص مش مشكلة */ } };

  // المعلّق: مقاطع جاهزة بتنلعب ورا بعض، وأي مرحلة جديدة بتقطع اللي قبلها
  const clips = new Map();
  let turn = 0;
  let nowPlaying = null;
  const load = (n) => {
    if (!clips.has(n)) clips.set(n, fetch(`/voice/${n}.mp3?v=2`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))).then((b) => ctx.decodeAudioData(b)).catch(() => { clips.delete(n); return null; }));
    return clips.get(n);
  };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  function hush() { turn++; try { nowPlaying?.stop(); } catch { /* خلص */ } nowPlaying = null; }
  async function talk(names, delay = 0) {
    hush();
    if (!wake() && !ctx) return;
    const me = turn;
    names.forEach(load);
    await wait(delay);
    for (const n of names) {
      const buf = await load(n);
      if (me !== turn || !on) return;
      if (!buf) continue;
      const s = ctx.createBufferSource();
      const g = ctx.createGain();
      g.gain.value = 1.5;
      s.buffer = buf;
      s.connect(g).connect(out);
      s.start();
      nowPlaying = s;
      await wait(buf.duration * 1000 + 350);
      if (me !== turn) return;
    }
  }

  return {
    play, wake, talk, hush,
    get on() { return on; },
    toggle() { on = !on; disk.set('sfx', on); if (on) { wake(); setTimeout(() => play('join'), 60); } else if (ctx) { hush(); out.gain.value = 0; } },
    phase(s) {
      const n = { reveal: 'reveal', night: 'night', day: 'day', talk: s.turn?.i === 1 ? 'day' : 'join', defend: 'spared', vote: 'ballot', pull: 'verdict' }[s.phase]
        || (s.phase === 'dawn' ? (s.report.deaths.length ? 'death' : 'dawn') : s.phase === 'verdict' ? (s.report.pulled || (s.report.out) ? 'verdict' : 'spared') : s.phase === 'ended' ? s.winner : null);
      if (n) play(n);
    },
  };
})();
document.addEventListener('pointerdown', () => sfx.wake(), { capture: true });
paintSound();
