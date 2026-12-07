/* =========================================================
   STAGES 2 — rounds added for the 10-round game:
   Rangoli Yaad (memory), Bamboo Pul (balance), Laddoo Lapko
   (catch), Ghoomta Danda (jump/duck), Bhool Bhulaiya (maze).
   Same interface as stages.js.
   ========================================================= */
window.Q = window.Q || {};

(function () {
  const PI = Math.PI, A = Q.art;
  const rnd = function (a, b) { return a + Q.rand() * (b - a); };
  const irnd = function (a, b) { return Math.floor(rnd(a, b + 1)); };
  function sky(g, top, bottom) { const gr = g.createLinearGradient(0, 0, 0, 720); gr.addColorStop(0, top); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, 1280, 720); }
  function bigText(g, txt, x, y, size, col) {
    g.save(); g.font = size + 'px "Bangers", Impact, sans-serif'; g.textAlign = 'center'; g.lineWidth = Math.max(5, size / 8); g.strokeStyle = '#1a0033';
    g.strokeText(txt, x, y); g.fillStyle = col || '#ffd54f'; g.fillText(txt, x, y); g.restore();
  }

  /* =====================================================
     RANGOLI YAAD — remember and repeat a colour pattern
     ===================================================== */
  function rangoli(run, api) {
    const LEVELS = [4, 5, 6], IDLE = 8 * 60;
    const TILES = [
      { x: 640, y: 215, col: '#e53935', light: '#ff8a80', key: '1', name: 'Laal' },
      { x: 850, y: 400, col: '#fdd835', light: '#fff59d', key: '2', name: 'Peela' },
      { x: 640, y: 585, col: '#43a047', light: '#b9f6ca', key: '3', name: 'Hara' },
      { x: 430, y: 400, col: '#1e88e5', light: '#82b1ff', key: '4', name: 'Neela' }
    ];
    const R = 92;
    const S = { t: 0, level: 0, seq: [], pos: 0, state: 'pause', st: 0, lit: -1, litT: 0, done: false, idle: 0, total: 0 };
    const SEQS = LEVELS.map(function (n) { const q = []; for (let i = 0; i < n; i++) q.push(irnd(0, 3)); return q; });   // decided at the start
    function newSeq() { S.seq = SEQS[S.level].slice(); S.state = 'show'; S.st = 0; S.pos = 0; }
    function light(i) { S.lit = i; S.litT = 22; api.sfx('n' + (i + 1)); }
    function press(i) {
      if (S.state !== 'input' || S.done) return;
      light(i); S.idle = 0;
      if (i !== S.seq[S.pos]) {
        S.state = 'fail'; S.st = 0; api.sfx('fail'); api.say('rangoli.fail'); api.shake(8);
        A.burst('star', TILES[i].x, TILES[i].y, 16, { speed: 6, spread: PI * 2, g: 0.1 });
        return;
      }
      S.pos++; S.total++;
      if (S.pos >= S.seq.length) {
        S.level++;
        A.burst('confetti', 640, 400, 30, { speed: 8, spread: PI * 2 });
        if (S.level >= LEVELS.length) { S.done = true; S.state = 'win'; api.say('rangoli.win'); api.finish(true, S.total * 70); return; }
        api.say('rangoli.good');
        S.state = 'pause'; S.st = 0;
      }
    }
    return {
      _s: S,
      touch: [],
      hint: 'Watch, then repeat: tap the colours or press 1 2 3 4',
      timeLeft: function () { return S.state === 'input' ? Math.max(0, (IDLE - S.idle) / 60) : IDLE / 60; },
      update: function (inp) {
        S.t++; S.st++;
        if (S.litT > 0) { S.litT--; if (S.litT === 0) S.lit = -1; }
        if (S.done) return;
        if (S.state === 'pause') { if (S.st >= 60) newSeq(); return; }
        if (S.state === 'show') {
          const k = Math.floor(S.st / 40), within = S.st % 40;
          if (k >= S.seq.length) { S.state = 'input'; S.idle = 0; S.pos = 0; return; }
          if (within === 1) light(S.seq[k]);
          return;
        }
        if (S.state === 'input') {
          S.idle++;
          for (let i = 0; i < 4; i++) if (inp.pressed['k' + (i + 1)]) { press(i); return; }
          if (inp.tap) { for (let i = 0; i < 4; i++) if (Math.hypot(inp.tap.x - TILES[i].x, inp.tap.y - TILES[i].y) < R + 10) { press(i); return; } }
          if (S.idle >= IDLE) { S.state = 'fail'; S.st = 0; api.say('timeup'); }
          return;
        }
        if (S.state === 'fail' && S.st === 50) { S.done = true; api.finish(false, 0, S.idle >= IDLE ? 'timeup' : 'fail'); }
      },
      draw: function (g) {
        const t = S.t;
        sky(g, '#4a148c', '#880e4f');
        g.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < 24; i++) { g.beginPath(); g.moveTo(640, 400); g.arc(640, 400, 900, i * PI / 12, i * PI / 12 + PI / 24); g.fill(); }
        // floor
        g.fillStyle = '#6d4c41'; g.beginPath(); g.ellipse(640, 400, 340, 300, 0, 0, PI * 2); g.fill();
        g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.setLineDash([10, 10]); g.beginPath(); g.ellipse(640, 400, 320, 285, 0, 0, PI * 2); g.stroke(); g.setLineDash([]);
        // centre flower
        for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ff9800' : '#fff176'; g.beginPath(); g.ellipse(640 + Math.cos(i * PI / 4) * 40, 400 + Math.sin(i * PI / 4) * 40, 30, 14, i * PI / 4, 0, PI * 2); g.fill(); }
        g.fillStyle = '#d81b60'; g.beginPath(); g.arc(640, 400, 26, 0, PI * 2); g.fill();
        TILES.forEach(function (tl, i) {
          const on = S.lit === i;
          g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(tl.x + 6, tl.y + 8, R, 0, PI * 2); g.fill();
          g.fillStyle = on ? tl.light : tl.col; g.beginPath(); g.arc(tl.x, tl.y, R * (on ? 1.06 : 1), 0, PI * 2); g.fill();
          for (let p = 0; p < 8; p++) { g.fillStyle = on ? '#ffffff' : 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(tl.x + Math.cos(p * PI / 4) * R * 0.55, tl.y + Math.sin(p * PI / 4) * R * 0.55, 16, 7, p * PI / 4, 0, PI * 2); g.fill(); }
          g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.arc(tl.x, tl.y, 26, 0, PI * 2); g.fill();
          g.font = 'bold 30px Poppins, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(tl.key, tl.x, tl.y + 1);
          g.textBaseline = 'alphabetic';
          if (on) { g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.arc(tl.x, tl.y, R + 10, 0, PI * 2); g.stroke(); }
        });
        // status
        const st = S.state === 'show' ? 'DEKHO… 👀' : S.state === 'input' ? 'AB AAPKI BAARI! (' + S.pos + ' / ' + S.seq.length + ')' : S.state === 'pause' ? 'Pattern ' + (S.level + 1) + ' of ' + LEVELS.length : '';
        if (st) { g.save(); g.font = '38px "Bangers", Impact, sans-serif'; g.textAlign = 'right'; g.lineWidth = 6; g.strokeStyle = '#1a0033'; g.strokeText(st, 1250, 590); g.fillStyle = S.state === 'input' ? '#69f0ae' : '#ffd54f'; g.fillText(st, 1250, 590); g.restore(); }
        A.drawCharacter(g, { ch: run.ch, face: run.face, x: 150, y: 680, s: 1.0, pose: S.state === 'fail' ? 'sad' : (S.state === 'win' ? 'win' : 'idle'), t: t });
        // pattern dots
        for (let i = 0; i < LEVELS.length; i++) { g.fillStyle = i < S.level ? '#69f0ae' : (i === S.level ? '#ffd54f' : 'rgba(255,255,255,0.3)'); g.beginPath(); g.arc(1100 + i * 40, 640, 13, 0, PI * 2); g.fill(); }
      }
    };
  }

  /* =====================================================
     BAMBOO PUL — walk forward, keep the balance needle centred
     ===================================================== */
  function bridge(run, api) {
    const TIME = Q.STAGES.bridge.time * 60, START = 110, GOAL = 1160, BY = 520;
    const speed = Q.speedOf(run.ch) * 0.42, steady = 1.15 - run.ch.stats.luck * 0.06;
    const S = { t: 0, x: START, b: 0, bv: 0, done: false, fall: 0, gust: 0, gustDir: 1, nextGust: 200, walking: false, goodT: 0 };
    return {
      _s: S,
      touch: ['left', 'right', 'walk'],
      hint: 'Walk: hold ↑ / W · Balance: ← →',
      timeLeft: function () { return Math.max(0, (TIME - S.t) / 60); },
      update: function (inp) {
        S.t++;
        if (S.done) { if (S.fall > 0) S.fall++; return; }
        S.walking = inp.up;
        if (S.walking) S.x += speed;
        // balance physics: unstable, noisy, more when walking, plus gusts
        S.bv += (Q.rand() - 0.5) * 0.0045 * steady * (S.walking ? 1.5 : 1) + S.b * 0.0018;
        if (--S.nextGust <= 0) { S.gust = 70; S.gustDir = Q.rand() < 0.5 ? -1 : 1; S.nextGust = irnd(220, 360); api.sfx('throw'); }
        if (S.gust > 0) { S.gust--; S.bv += S.gustDir * 0.0011 * steady; }
        if (inp.left) S.bv -= 0.0042; if (inp.right) S.bv += 0.0042;
        S.bv *= 0.94; S.b += S.bv;
        if (Math.abs(S.b) < 0.25) { if (++S.goodT === 360) { api.say('bridge.good'); S.goodT = 0; } }
        if (Math.abs(S.b) >= 1) {
          S.done = true; S.fall = 1; api.sfx('splash'); api.shake(10); api.say('bridge.fail');
          A.burst('drop', S.x, 640, 50, { speed: 10 });
          api.finish(false, 0, 'fail'); return;
        }
        if (S.x >= GOAL) { S.done = true; A.burst('confetti', S.x, BY - 150, 40, { speed: 9 }); api.say('bridge.win'); api.finish(true, 700 + Math.round(this.timeLeft()) * 20); return; }
        if (S.t >= TIME) { S.done = true; api.say('timeup'); api.finish(false, 0, 'timeup'); }
      },
      draw: function (g) {
        const t = S.t;
        sky(g, '#80deea', '#e0f7fa');
        // hills + river
        g.fillStyle = '#81c784'; g.beginPath(); g.moveTo(0, 420); for (let x = 0; x <= 1280; x += 64) g.lineTo(x, 380 + Math.sin(x * 0.012) * 30); g.lineTo(1280, 720); g.lineTo(0, 720); g.fill();
        g.fillStyle = '#0277bd'; g.fillRect(0, 560, 1280, 160);
        g.strokeStyle = 'rgba(255,255,255,0.3)'; g.lineWidth = 2;
        for (let i = 0; i < 8; i++) { const y = 580 + i * 18, off = (t * (1 + i * 0.2)) % 120; g.beginPath(); for (let x = -off; x < 1300; x += 120) { g.moveTo(x, y); g.lineTo(x + 40, y); } g.stroke(); }
        // banks
        g.fillStyle = '#6d4c41'; g.fillRect(0, BY, 110, 200); g.fillRect(1170, BY, 110, 200);
        g.fillStyle = '#8bc34a'; g.fillRect(0, BY - 8, 110, 12); g.fillRect(1170, BY - 8, 110, 12);
        // bamboo bridge (sags and shakes)
        const shake = S.b * 6;
        g.strokeStyle = '#c0a060'; g.lineWidth = 10;
        g.beginPath(); g.moveTo(100, BY); g.quadraticCurveTo(640, BY + 28 + shake, 1180, BY); g.stroke();
        g.strokeStyle = '#8d6e63'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(100, BY - 90); g.quadraticCurveTo(640, BY - 70 + shake, 1180, BY - 90); g.stroke();
        for (let x = 130; x < 1170; x += 60) { const sag = 28 * (1 - Math.pow((x - 640) / 540, 2)); g.beginPath(); g.moveTo(x, BY + sag + shake * 0.5); g.lineTo(x, BY - 88 + sag * 0.7 + shake * 0.5); g.stroke(); }
        [100, 1180].forEach(function (x) { g.fillStyle = '#795548'; g.fillRect(x - 6, BY - 110, 12, 120); });
        // gust indicator
        if (S.gust > 0) bigText(g, S.gustDir > 0 ? 'HAWA → 💨' : '💨 ← HAWA', 640, 330, 44, '#e1f5fe');
        // player
        const sag = 28 * (1 - Math.pow((Math.min(1180, S.x) - 640) / 540, 2));
        const py = BY + sag + (S.fall > 0 ? S.fall * S.fall * 0.25 : 0);
        A.drawCharacter(g, { ch: run.ch, face: run.face, x: S.x, y: py - 4, s: 0.82, pose: S.fall > 0 ? 'fall' : (S.walking ? 'run' : 'idle'), t: t, rot: S.b * 0.6, shadow: false, wet: S.fall > 20 });
        // balance gauge
        const gx = 640, gy = 290, gr = 80;
        g.lineWidth = 16; g.strokeStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(gx, gy, gr, PI * 1.15, PI * 1.85); g.stroke();
        g.strokeStyle = '#ff5252'; g.beginPath(); g.arc(gx, gy, gr, PI * 1.15, PI * 1.27); g.stroke(); g.beginPath(); g.arc(gx, gy, gr, PI * 1.73, PI * 1.85); g.stroke();
        g.strokeStyle = '#69f0ae'; g.beginPath(); g.arc(gx, gy, gr, PI * 1.42, PI * 1.58); g.stroke();
        const ang = PI * 1.5 + S.b * PI * 0.35;
        g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx + Math.cos(ang) * (gr + 6), gy + Math.sin(ang) * (gr + 6)); g.stroke();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(gx, gy, 8, 0, PI * 2); g.fill();
        // progress
        g.fillStyle = 'rgba(0,0,0,0.35)'; A.rr(g, 440, 700, 400, 10, 5); g.fill();
        g.fillStyle = '#ffd54f'; A.rr(g, 440, 700, 400 * Math.min(1, (S.x - START) / (GOAL - START)), 10, 5); g.fill();
      }
    };
  }

  /* =====================================================
     LADDOO LAPKO — catch laddoos on a thali, avoid mirchis
     ===================================================== */
  function laddoo(run, api) {
    const TIME = Q.STAGES.laddoo.time * 60, NEED = 20, GY = 690;
    const speed = Q.speedOf(run.ch) * 1.15;
    const S = { t: 0, x: 640, items: [], next: 30, got: 0, mirchi: 0, done: false, facing: 1, moving: false, burn: 0 };
    return {
      _s: S,
      touch: ['left', 'right'],
      hint: 'Move: ← → · Catch 🟠 · Avoid 🌶️',
      timeLeft: function () { return Math.max(0, (TIME - S.t) / 60); },
      progress: function () { return S.got + ' / ' + NEED; },
      update: function (inp) {
        S.t++;
        if (S.burn > 0) S.burn--;
        if (S.done) return;
        const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
        S.moving = !!dir; if (dir) S.facing = dir;
        S.x = Math.max(60, Math.min(1220, S.x + dir * speed));
        const prog = S.t / TIME;
        if (--S.next <= 0) {
          const isM = Q.rand() < 0.22 + prog * 0.12;
          S.items.push({ x: rnd(80, 1200), y: -30, vy: rnd(3.2, 4.6) + prog * 2.6, type: isM ? 'mirchi' : 'laddoo', rot: rnd(0, 6), vr: rnd(-0.1, 0.1) });
          S.next = Math.round(rnd(20, 34) - prog * 8);
        }
        const thY = GY - 205;
        for (let i = S.items.length - 1; i >= 0; i--) {
          const it = S.items[i]; it.y += it.vy; it.rot += it.vr;
          if (it.y > thY - 14 && it.y < thY + 16 && Math.abs(it.x - S.x) < 62) {
            if (it.type === 'laddoo') {
              S.got++; api.sfx('pop'); A.text('+1', S.x, thY - 30, '#ffd54f');
              if (S.got % 6 === 0) api.say('laddoo.good');
              if (S.got >= NEED) { S.done = true; A.burst('confetti', S.x, thY, 40, { speed: 9 }); api.say('laddoo.win'); api.finish(true, S.got * 40 + Math.round(this.timeLeft()) * 20); return; }
            } else {
              S.mirchi++; S.burn = 50; api.sfx('bonk'); api.shake(8); A.burst('star', S.x, thY, 12, { speed: 5 });
              if (S.mirchi >= 3) { S.done = true; api.say('laddoo.fail'); api.finish(false, 0, 'fail'); return; }
              api.say('laddoo.mirchi');
            }
            S.items.splice(i, 1); continue;
          }
          if (it.y > 760) S.items.splice(i, 1);
        }
        if (S.t >= TIME) { S.done = true; api.say('timeup'); api.finish(false, 0, 'timeup'); }
      },
      draw: function (g) {
        const t = S.t;
        sky(g, '#ffe0b2', '#ffcc80');
        // sweet shop
        g.fillStyle = '#c62828'; g.fillRect(0, 0, 1280, 70);
        g.fillStyle = '#fff'; for (let x = 0; x < 1280; x += 80) { g.beginPath(); g.arc(x + 40, 70, 40, 0, PI); g.fill(); }
        g.fillStyle = '#8d6e63'; g.fillRect(0, GY, 1280, 30);
        g.fillStyle = 'rgba(0,0,0,0.06)'; for (let x = 0; x < 1280; x += 120) g.fillRect(x, 70, 60, 620);
        S.items.forEach(function (it) {
          g.save(); g.translate(it.x, it.y); g.rotate(it.rot);
          if (it.type === 'laddoo') {
            g.fillStyle = '#ff9800'; g.beginPath(); g.arc(0, 0, 18, 0, PI * 2); g.fill();
            g.fillStyle = '#ffb74d'; for (let k = 0; k < 7; k++) { g.beginPath(); g.arc(Math.cos(k) * 10, Math.sin(k * 1.7) * 10, 3.5, 0, PI * 2); g.fill(); }
          } else {
            g.fillStyle = '#2e7d32'; g.beginPath(); g.ellipse(0, 0, 8, 26, 0.2, 0, PI * 2); g.fill();
            g.fillStyle = '#1b5e20'; g.fillRect(-3, -32, 6, 10);
          }
          g.restore();
        });
        A.drawCharacter(g, { ch: run.ch, face: run.face, x: S.x, y: GY, s: 0.95, pose: S.burn > 0 ? 'stun' : (S.moving ? 'run' : 'idle'), t: t, facing: S.facing });
        // thali on the head
        const thY = GY - 205;
        g.fillStyle = '#b0bec5'; g.beginPath(); g.ellipse(S.x, thY + 8, 66, 14, 0, 0, PI * 2); g.fill();
        g.fillStyle = '#eceff1'; g.beginPath(); g.ellipse(S.x, thY + 4, 60, 11, 0, 0, PI * 2); g.fill();
        for (let k = 0; k < Math.min(S.got, 12); k++) { g.fillStyle = '#ff9800'; g.beginPath(); g.arc(S.x - 40 + (k % 6) * 16, thY - 4 - Math.floor(k / 6) * 12, 8, 0, PI * 2); g.fill(); }
        if (S.burn > 0) { g.fillStyle = 'rgba(255,61,0,' + (S.burn / 50 * 0.25) + ')'; g.fillRect(0, 0, 1280, 720); }
        bigText(g, 'Laddoo: ' + S.got + ' / ' + NEED + '   Mirchi: ' + S.mirchi + ' / 3', 1020, 165, 34, '#ffffff');
      }
    };
  }

  /* =====================================================
     GHOOMTA DANDA — jump the low pole, duck the high pole
     ===================================================== */
  function danda(run, api) {
    const TIME = Q.STAGES.danda.time * 60, GY = 620, PX = 520;
    const jumpV = Q.jumpOf(run.ch);
    const S = { t: 0, y: 0, vy: 0, poles: [], next: 70, dodges: 0, done: false, hitT: 0 };
    return {
      _s: S,
      touch: ['jump', 'duck'],
      hint: 'LOW pole: jump (↑ / Space) · HIGH pole: duck (hold C / Shift)',
      timeLeft: function () { return Math.max(0, (TIME - S.t) / 60); },
      update: function (inp) {
        S.t++;
        if (S.done) { if (S.hitT > 0) S.hitT++; return; }
        S.ducking = inp.duck && S.y === 0;
        if ((inp.pressed.up || inp.pressed.action) && S.y === 0 && !S.ducking) { S.vy = jumpV * 0.95; api.sfx('jump'); }
        if (S.y > 0 || S.vy > 0) { S.y += S.vy; S.vy -= 0.8; if (S.y <= 0) { S.y = 0; S.vy = 0; api.sfx('land'); } }
        const prog = S.t / TIME;
        if (--S.next <= 0) {
          S.poles.push({ x: 1400, high: Q.rand() < 0.45, v: 9 + prog * 6, passed: false });
          S.next = Math.round(rnd(62, 88) - prog * 26);
        }
        for (let i = S.poles.length - 1; i >= 0; i--) {
          const p = S.poles[i]; p.x -= p.v;
          if (!p.passed && p.x < PX + 18 && p.x > PX - 18) {
            const hit = p.high ? !S.ducking : S.y < 40;
            if (hit) {
              S.done = true; S.hitT = 1; api.sfx('bonk'); api.shake(12); api.say('danda.fail');
              A.burst('star', PX, GY - (p.high ? 170 : 30), 16, { speed: 6, spread: PI * 2 });
              api.finish(false, 0, 'fail'); return;
            }
          }
          if (!p.passed && p.x < PX - 30) { p.passed = true; S.dodges++; if (S.dodges % 5 === 0) api.say('danda.good'); }
          if (p.x < -200) S.poles.splice(i, 1);
        }
        if (S.t >= TIME) { S.done = true; A.burst('confetti', PX, GY - 150, 40, { speed: 9 }); api.say('danda.win'); api.finish(true, S.dodges * 50 + 300); }
      },
      draw: function (g) {
        const t = S.t;
        sky(g, '#ffb74d', '#fff3e0');
        // akhada (sand pit) with crowd fence
        g.fillStyle = '#8d6e63'; g.fillRect(0, 330, 1280, 30);
        for (let x = 20; x < 1280; x += 70) { g.fillStyle = ['#e53935', '#1e88e5', '#43a047', '#8e24aa', '#fb8c00'][(x / 70) % 5 | 0]; g.beginPath(); g.arc(x, 300 + Math.sin(t * 0.1 + x) * 3, 18, 0, PI * 2); g.fill(); A.rr(g, x - 16, 316, 32, 30, 8); g.fill(); }
        g.fillStyle = '#e6c38a'; g.fillRect(0, 360, 1280, 360);
        g.fillStyle = 'rgba(0,0,0,0.06)'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc((i * 137) % 1280, 400 + (i * 71) % 300, 3, 0, PI * 2); g.fill(); }
        // central post
        g.fillStyle = '#5d4037'; g.fillRect(1180, 200, 30, GY - 200);
        g.fillStyle = '#ff9800'; g.beginPath(); g.arc(1195, 200, 26, 0, PI * 2); g.fill();
        // poles
        S.poles.forEach(function (p) {
          const y = p.high ? GY - 170 : GY - 28;
          g.fillStyle = 'rgba(0,0,0,0.2)'; g.beginPath(); g.ellipse(p.x, GY + 4, 30, 8, 0, 0, PI * 2); g.fill();
          g.strokeStyle = p.high ? '#1565c0' : '#c62828'; g.lineWidth = 20; g.lineCap = 'round';
          g.beginPath(); g.moveTo(p.x, y); g.lineTo(p.x + 260, y - 6); g.stroke();
          g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 5; g.beginPath(); g.moveTo(p.x + 10, y - 4); g.lineTo(p.x + 250, y - 10); g.stroke();
          if (p.x > PX + 30 && p.x < PX + 600) { g.font = '30px "Bangers", Impact, sans-serif'; g.textAlign = 'center'; g.fillStyle = p.high ? '#1565c0' : '#c62828'; g.fillText(p.high ? 'JHUKO! ↓' : 'KOODO! ↑', p.x + 130, y - 22); }
        });
        A.drawCharacter(g, { ch: run.ch, face: run.face, x: PX, y: GY - S.y, s: 0.95, pose: S.hitT > 0 ? 'fall' : (S.ducking ? 'duck' : (S.y > 0 ? 'jump' : 'idle')), t: t, rot: S.hitT > 0 ? Math.min(1.4, S.hitT * 0.08) : 0 });
        bigText(g, 'Bache: ' + S.dodges, 1150, 165, 40, '#ffffff');
      }
    };
  }

  /* =====================================================
     BHOOL BHULAIYA — top-down maze with patrolling guards
     ===================================================== */
  const MAZES = [
    ['###############', '#.....#.......#', '#.###.#.#####.#', '#.#...#.#...#.#', '#.#.###.#.#.#.#', '#...#...#.#...#', '###.#.###.###.#', '#.....#.......#', '###############'],
    ['###############', '#...#.....#...#', '#.#.#.###.#.#.#', '#.#...#.....#.#', '#.#####.#####.#', '#.....#.#.....#', '#.###.#.#.###.#', '#...#...#...#.#', '###############'],
    ['###############', '#.......#.....#', '#.#####.#.###.#', '#.#...#...#...#', '#.#.#.#####.#.#', '#...#.....#.#.#', '#####.###.#.#.#', '#.........#...#', '###############']
  ];
  Q.MAZES = MAZES;
  function maze(run, api) {
    const TIME = Q.STAGES.maze.time * 60;
    const M = MAZES[irnd(0, MAZES.length - 1)];
    const COLS = M[0].length, ROWS = M.length, CELL = 70, OX = (1280 - COLS * CELL) / 2, OY = 75;
    const open = function (c, r) { return r >= 0 && r < ROWS && c >= 0 && c < COLS && M[r][c] === '.'; };
    const EXIT = { c: COLS - 2, r: ROWS - 2 };
    const moveFrames = Math.max(6, 13 - run.ch.stats.speed);
    const P = { c: 1, r: 1, fc: 1, fr: 1, tc: 1, tr: 1, k: 1, facing: 1 };
    // guard patrol runs: straight open corridors of length ≥ 3 away from the start and exit
    const runs = [];
    for (let r = 1; r < ROWS - 1; r++) { let c = 1; while (c < COLS - 1) { if (open(c, r)) { let e = c; while (open(e + 1, r)) e++; if (e - c >= 2) runs.push({ h: true, a: c, b: e, fix: r }); c = e + 1; } else c++; } }
    for (let c = 1; c < COLS - 1; c++) { let r = 1; while (r < ROWS - 1) { if (open(c, r)) { let e = r; while (open(c, e + 1)) e++; if (e - r >= 2) runs.push({ h: false, a: r, b: e, fix: c }); r = e + 1; } else r++; } }
    const near = function (run2, c, r) { return run2.h ? (Math.abs(run2.fix - r) <= 1 && c >= run2.a - 1 && c <= run2.b + 1) : (Math.abs(run2.fix - c) <= 1 && r >= run2.a - 1 && r <= run2.b + 1); };
    const cand = runs.filter(function (x) { return !near(x, 1, 1) && !near(x, 2, 1) && !(x.h ? (x.fix === EXIT.r && x.b >= EXIT.c - 1) : (x.fix === EXIT.c && x.b >= EXIT.r - 1)); });
    cand.sort(function () { return Q.rand() - 0.5; });
    const guards = cand.slice(0, 3).map(function (x) { return { run: x, p: x.a + Q.rand() * (x.b - x.a), dir: Q.rand() < 0.5 ? 1 : -1, v: rnd(0.03, 0.042) }; });
    const S = { t: 0, done: false, caught: 0, won: false };
    function guardPos(gd) { return gd.run.h ? { c: gd.p, r: gd.run.fix } : { c: gd.run.fix, r: gd.p }; }
    return {
      _s: S, _p: P, _m: M, _g: guards,
      touch: ['left', 'right', 'up', 'down'], touchLayout: 'sides',
      hint: 'Move: arrows / WASD · Reach the green EXIT · Avoid Tauji',
      timeLeft: function () { return Math.max(0, (TIME - S.t) / 60); },
      update: function (inp) {
        S.t++;
        if (S.done) { if (S.caught) S.caught++; return; }
        // player grid movement
        if (P.k >= 1) {
          let dc = 0, dr = 0;
          if (inp.left) dc = -1; else if (inp.right) dc = 1; else if (inp.up) dr = -1; else if (inp.down) dr = 1;
          if ((dc || dr) && open(P.c + dc, P.r + dr)) { P.fc = P.c; P.fr = P.r; P.tc = P.c + dc; P.tr = P.r + dr; P.k = 0; if (dc) P.facing = dc; }
        }
        if (P.k < 1) { P.k = Math.min(1, P.k + 1 / moveFrames); if (P.k >= 1) { P.c = P.tc; P.r = P.tr; } }
        const pc = P.fc + (P.tc - P.fc) * (P.k < 1 ? P.k : 1), pr = P.fr + (P.tr - P.fr) * (P.k < 1 ? P.k : 1);
        // guards
        for (let i = 0; i < guards.length; i++) {
          const gd = guards[i];
          gd.p += gd.dir * gd.v;
          if (gd.p >= gd.run.b) { gd.p = gd.run.b; gd.dir = -1; } else if (gd.p <= gd.run.a) { gd.p = gd.run.a; gd.dir = 1; }
          const gp = guardPos(gd);
          if (Math.hypot(gp.c - pc, gp.r - pr) < 0.62) {
            S.done = true; S.caught = 1; api.sfx('bonk'); api.shake(10); api.say('maze.fail');
            api.finish(false, 0, 'fail'); return;
          }
        }
        if (P.c === EXIT.c && P.r === EXIT.r && P.k >= 1) {
          S.done = true; S.won = true; A.burst('confetti', OX + (EXIT.c + 0.5) * CELL, OY + (EXIT.r + 0.5) * CELL, 40, { speed: 9, spread: PI * 2 });
          api.say('maze.win'); api.finish(true, 800 + Math.round(this.timeLeft()) * 15); return;
        }
        if (S.t >= TIME) { S.done = true; api.say('timeup'); api.finish(false, 0, 'timeup'); }
      },
      draw: function (g) {
        const t = S.t;
        g.fillStyle = '#33691e'; g.fillRect(0, 0, 1280, 720);
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
          const x = OX + c * CELL, y = OY + r * CELL;
          if (M[r][c] === '#') {
            g.fillStyle = '#2e7d32'; A.rr(g, x + 2, y + 2, CELL - 4, CELL - 4, 14); g.fill();
            g.fillStyle = '#43a047'; g.beginPath(); g.arc(x + CELL * 0.35, y + CELL * 0.35, 14, 0, PI * 2); g.arc(x + CELL * 0.65, y + CELL * 0.6, 12, 0, PI * 2); g.fill();
          } else {
            g.fillStyle = '#e6c38a'; g.fillRect(x, y, CELL, CELL);
          }
        }
        // exit
        const ex = OX + EXIT.c * CELL, ey = OY + EXIT.r * CELL;
        g.fillStyle = 'rgba(105,240,174,' + (0.55 + Math.sin(t * 0.12) * 0.25) + ')'; g.fillRect(ex, ey, CELL, CELL);
        g.fillStyle = '#1b5e20'; g.font = 'bold 18px Poppins, Arial'; g.textAlign = 'center'; g.fillText('EXIT', ex + CELL / 2, ey + CELL / 2 + 6);
        // guards (Tauji with lathi)
        guards.forEach(function (gd) {
          const gp = guardPos(gd), x = OX + (gp.c + 0.5) * CELL, y = OY + (gp.r + 0.5) * CELL;
          g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(x, y + 22, 24, 7, 0, 0, PI * 2); g.fill();
          g.fillStyle = '#fff8e1'; g.beginPath(); g.arc(x, y + 6, 20, 0, PI * 2); g.fill();
          A.drawFace(g, Q.CHARACTERS.tauji, null, x, y - 12, 20, 'focus', t);
          g.strokeStyle = '#6d4c41'; g.lineWidth = 5; g.beginPath(); g.moveTo(x + 18, y - 20 + Math.sin(t * 0.3) * 6); g.lineTo(x + 30, y + 24); g.stroke();
        });
        // player (top-down: head + body)
        const pc = P.fc + (P.tc - P.fc) * (P.k < 1 ? P.k : 1), pr = P.fr + (P.tr - P.fr) * (P.k < 1 ? P.k : 1);
        const px = OX + (pc + 0.5) * CELL, py = OY + (pr + 0.5) * CELL;
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(px, py + 24, 24, 7, 0, 0, PI * 2); g.fill();
        g.fillStyle = run.ch.colors.shirt; g.beginPath(); g.arc(px, py + 8, 18, 0, PI * 2); g.fill();
        A.drawFace(g, run.ch, run.face, px, py - 10, 22, S.caught ? 'shock' : 'happy', t);
        if (S.caught) bigText(g, 'PAKDE GAYE!', 640, 380, 80, '#ff5252');
      }
    };
  }

  Object.assign(Q.STAGE_IMPL, { rangoli: rangoli, bridge: bridge, laddoo: laddoo, danda: danda, maze: maze });
})();
