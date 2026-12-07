/* =========================================================
   AUDIO — sound effects made in code (no files).
   ========================================================= */
window.Q = window.Q || {};

Q.audio = (function () {
  let ctx = null, master = null, muted = false;

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination); }
    catch (e) { ctx = null; }
  }
  function unlock() { init(); if (ctx && ctx.state === 'suspended') ctx.resume().catch(function () {}); }
  function setMuted(m) { muted = !!m; if (master) master.gain.value = muted ? 0 : 0.5; }

  function tone(f, d, type, v, to, delay) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
    g.gain.setValueAtTime(v || 0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.02);
  }
  function noise(d, v, freq, type, delay) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(ctx.sampleRate * d));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq || 1200;
    const g = ctx.createGain(); g.gain.value = v || 0.3;
    src.connect(f); f.connect(g); g.connect(master); src.start(t);
  }

  const sfx = {
    click: function () { tone(660, 0.06, 'square', 0.08); },
    confirm: function () { tone(523, 0.07, 'square', 0.09); tone(1046, 0.1, 'square', 0.09, null, 0.07); },
    jump: function () { tone(330, 0.14, 'sine', 0.15, 700); },
    land: function () { noise(0.06, 0.15, 500); },
    splash: function () { noise(0.5, 0.45, 1800); tone(220, 0.3, 'sine', 0.15, 80); },
    mud: function () { noise(0.4, 0.4, 500); tone(110, 0.35, 'sine', 0.2, 50); },
    crack: function () { noise(0.12, 0.35, 3000, 'highpass'); tone(180, 0.15, 'square', 0.08, 90); },
    smash: function () { noise(0.3, 0.45, 2500, 'bandpass'); tone(400, 0.2, 'triangle', 0.1, 120); },
    bonk: function () { tone(160, 0.25, 'sine', 0.35, 60); noise(0.1, 0.25, 800); },
    door: function () { tone(220, 0.3, 'sawtooth', 0.06, 330); },
    rip: function () { noise(0.25, 0.35, 4000, 'highpass'); },
    throw: function () { noise(0.15, 0.15, 2500, 'bandpass'); },
    pop: function () { noise(0.12, 0.35, 3500, 'highpass'); tone(900, 0.08, 'sine', 0.12, 300); },
    sparkle: function () { tone(1760, 0.08, 'sine', 0.05); tone(2349, 0.1, 'sine', 0.04, null, 0.06); },
    n1: function () { tone(523, 0.3, 'triangle', 0.2); },
    n2: function () { tone(659, 0.3, 'triangle', 0.2); },
    n3: function () { tone(784, 0.3, 'triangle', 0.2); },
    n4: function () { tone(1046, 0.3, 'triangle', 0.2); },
    tick: function () { tone(1200, 0.03, 'square', 0.05); },
    go: function () { tone(523, 0.12, 'square', 0.12); tone(784, 0.25, 'square', 0.12, null, 0.12); },
    count: function () { tone(440, 0.12, 'square', 0.1); },
    fail: function () { tone(392, 0.25, 'triangle', 0.15); tone(370, 0.25, 'triangle', 0.15, null, 0.25); tone(349, 0.25, 'triangle', 0.15, null, 0.5); tone(330, 0.6, 'triangle', 0.15, 300, 0.75); },
    win: function () { [523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.2, 'square', 0.1, null, i * 0.12); }); },
    cheer: function () { for (let i = 0; i < 14; i++) noise(0.05, 0.12, 2000 + Math.random() * 2500, 'bandpass', i * 0.07); },
    fanfare: function () { [523, 659, 784, 1046, 784, 1046, 1318].forEach(function (f, i) { tone(f, 0.22, 'square', 0.1, null, i * 0.14); }); }
  };
  function play(n) { try { if (sfx[n]) sfx[n](); } catch (e) { /* never break the game */ } }

  /* ---- background music: a small looping desi-pop groove made in code ---- */
  const BPM = 112, S16 = 60 / BPM / 4;
  const N = function (semi) { return 293.66 * Math.pow(2, semi / 12); };          // D4 = 0
  // 32 sixteenth-steps of melody (semitones from D, null = rest)
  const MEL = [7, null, 9, null, 12, null, 9, 7, 5, null, 7, null, 4, null, 2, null,
               7, null, 9, null, 12, 14, 12, 9, 7, null, 9, 7, 5, 4, 2, null];
  const BASS = [-12, -12, -5, -5, -7, -7, -10, -10];                                  // one per beat pair
  let mOn = false, mGain = null, mTimer = null, mStep = 0, mNext = 0, mVol = 0.11;
  function mTone(f, t, d, type, v) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(mGain); o.start(t); o.stop(t + d + 0.02);
  }
  let hitBuf = null;
  function mHit(t, v, freq) {
    if (!hitBuf) { const len = Math.floor(ctx.sampleRate * 0.08); hitBuf = ctx.createBuffer(1, len, ctx.sampleRate); const d = hitBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    const s = ctx.createBufferSource(); s.buffer = hitBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
    const g = ctx.createGain(); g.gain.value = v;
    s.connect(f); f.connect(g); g.connect(mGain); s.start(t);
  }
  function schedule() {
    if (!ctx || !mOn) return;
    if (mNext < ctx.currentTime - 0.1) mNext = ctx.currentTime + 0.05;          // tab was asleep: don't burst
    while (mNext < ctx.currentTime + 0.3) {
      const t = mNext, st = mStep % 32;
      const m = MEL[st]; if (m !== null) mTone(N(m), t, S16 * 1.8, 'triangle', 0.5);
      if (st % 4 === 0) { const b = BASS[(st / 4) | 0]; mTone(N(b), t, S16 * 3.5, 'sine', 0.9); }
      if (st % 8 === 0) mTone(70, t, 0.18, 'sine', 1.0);                        // dhol "dha"
      if (st % 8 === 4 || st % 8 === 6) mHit(t, 0.7, 900);                         // "na"
      if (st % 2 === 1) mHit(t, 0.25, 5000);                                      // shaker
      mNext += S16; mStep++;
    }
  }
  function setMusic(on) {
    mOn = !!on;
    init(); if (!ctx) return;
    if (mOn) {
      if (!mGain) { mGain = ctx.createGain(); mGain.gain.value = mVol; mGain.connect(master); }
      if (!mTimer) { mNext = ctx.currentTime + 0.1; mTimer = setInterval(function () { try { schedule(); } catch (e) { /* ignore */ } }, 60); }
    } else if (mTimer) { clearInterval(mTimer); mTimer = null; }
  }
  function musicLevel(x) { mVol = x; if (mGain && ctx) mGain.gain.setTargetAtTime(x, ctx.currentTime, 0.25); }
  return { unlock: unlock, play: play, setMuted: setMuted, isMuted: function () { return muted; }, setMusic: setMusic, musicLevel: musicLevel, musicOn: function () { return mOn; } };
})();
