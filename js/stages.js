/* =========================================================
   STAGES — the 5 obstacle rounds.
   Each stage: create(run, api) → { update(inp), draw(g), timeLeft(), touch }
   api: say(key), sfx(name), finish(ok, points, reason), shake(n)
   Screen is 1280 × 720 logical pixels.
   ========================================================= */
window.Q = window.Q || {};

Q.STAGE_IMPL = (function () {
  const PI = Math.PI, A = Q.art;
  const rnd = function (a, b) { return a + Q.rand() * (b - a); };
  const irnd = function (a, b) { return Math.floor(rnd(a, b + 1)); };

  /* ---------- shared scenery ---------- */
  function sky(g, top, bottom) {
    const gr = g.createLinearGradient(0, 0, 0, 720);
    gr.addColorStop(0, top); gr.addColorStop(1, bottom);
    g.fillStyle = gr; g.fillRect(0, 0, 1280, 720);
  }
  function clouds(g, t, y, alpha) {
    g.fillStyle = 'rgba(255,255,255,' + (alpha || 0.8) + ')';
    for (let i = 0; i < 5; i++) {
      const x = ((i * 310 + t * 0.25) % 1600) - 160;
      const yy = y + (i % 2) * 40;
      [[x, yy, 60, 22], [x + 40, yy - 12, 45, 26], [x - 40, yy + 4, 40, 18]].forEach(function (e) { g.beginPath(); g.ellipse(e[0], e[1], e[2], e[3], 0, 0, PI * 2); g.fill(); });
    }
  }
  function houses(g, baseY, seed, dark) {
    let s = seed;
    const r = function () { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    const cols = dark ? ['#4a2c6a', '#3d2459', '#55306f'] : ['#f48fb1', '#ffe082', '#80cbc4', '#ffab91', '#b39ddb', '#a5d6a7'];
    let x = -20;
    while (x < 1300) {
      const w = 110 + r() * 90, h = 120 + r() * 140;
      g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(x, baseY - h, w, h);
      g.fillStyle = dark ? 'rgba(255,230,150,0.5)' : 'rgba(55,71,79,0.55)';
      for (let wy = baseY - h + 18; wy < baseY - 30; wy += 42) for (let wx = x + 14; wx < x + w - 24; wx += 34) g.fillRect(wx, wy, 18, 22);
      g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x + w - 8, baseY - h, 8, h);
      x += w + 4;
    }
  }
  function flag(g, x, y, t, col) {
    g.fillStyle = '#5d4037'; g.fillRect(x - 3, y - 110, 6, 110);
    g.fillStyle = col || '#ff6f00';
    g.beginPath(); g.moveTo(x + 3, y - 110);
    for (let i = 0; i <= 6; i++) g.lineTo(x + 3 + i * 9, y - 110 + Math.sin(t * 0.2 + i) * 4 + 0);
    for (let i = 6; i >= 0; i--) g.lineTo(x + 3 + i * 9, y - 76 + Math.sin(t * 0.2 + i) * 4);
    g.closePath(); g.fill();
    g.fillStyle = '#fff'; g.font = 'bold 14px Arial'; g.textAlign = 'center'; g.fillText('FINISH', x + 30, y - 88);
  }

  /* simple side-view player body for running stages */
  function makeRunner(run, x, y) {
    return { x: x, y: y, vx: 0, vy: 0, onGround: true, facing: 1, pose: 'idle', t: 0, invuln: 0, stun: 0 };
  }

  /* =====================================================
     1) KACHCHE PATHAR — stepping stones, one fake per row
     ===================================================== */
  function stones(run, api) {
    const ROWS = 6, luck = run.ch.stats.luck;
    const rows = [];
    for (let r = 1; r <= ROWS; r++) rows.push({ fake: irnd(0, 2), phase: [rnd(0, 6), rnd(0, 6), rnd(0, 6)], sunk: -1 });
    const S = { t: 0, row: 0, lane: 1, state: 'wait', jt: 0, from: null, to: null, target: null, sinkT: 0, wobble: 0, done: false };
    const TIME = Q.STAGES.stones.time * 60;
    const yOf = function (r) { return r === 0 ? 655 : (r === 7 ? 150 : 600 - r * 62); };
    const scaleOf = function (r) { return r === 0 ? 1 : (r === 7 ? 0.5 : 1 - r * 0.07); };
    const xOf = function (r, lane) { return 640 + (lane - 1) * 250 * scaleOf(r); };
    const shimmerPeriod = 300 - luck * 42, ripplePeriod = 200 - luck * 18;

    function choose(lane) {
      if (S.state !== 'wait' || S.done) return;
      const target = S.row + 1;
      const l = target === 7 ? 1 : lane;
      S.from = { x: xOf(S.row, S.lane), y: yOf(S.row), s: scaleOf(S.row) };
      S.to = { x: target === 7 ? xOf(7, 1) + (lane - 1) * 60 : xOf(target, l), y: yOf(target), s: scaleOf(target) };
      S.target = { row: target, lane: l };
      S.state = 'jump'; S.jt = 0;
      api.sfx('jump');
    }
    function stoneHit(tx, ty) {
      const target = S.row + 1;
      if (target === 7) { if (ty < yOf(6) - 20) return 1; return -1; }
      for (let l = 0; l < 3; l++) {
        const sx = xOf(target, l), sy = yOf(target), s = scaleOf(target);
        if (Math.pow((tx - sx) / (75 * s), 2) + Math.pow((ty - sy) / (34 * s), 2) <= 1) return l;
      }
      return -1;
    }

    return {
      _rows: rows, 
      touch: [],
      hint: 'Pick a stone: ← ↑ → or tap it',
      timeLeft: function () { return Math.max(0, (TIME - S.t) / 60); },
      update: function (inp) {
        S.t++;
        if (S.done) return;
        if (S.t >= TIME && S.state === 'wait') { S.done = true; api.say('timeup'); api.finish(false, 0, 'timeup'); return; }
        if (S.state === 'wait') {
          if (inp.pressed.left) choose(0); else if (inp.pressed.up) choose(1); else if (inp.pressed.right) choose(2);
          else if (inp.tap) { const l = stoneHit(inp.tap.x, inp.tap.y); if (l >= 0) choose(l); }
        } else if (S.state === 'jump') {
          S.jt++;
          if (S.jt >= 26) {
            const tr = S.target;
            if (tr.row >= 1 && tr.row <= ROWS && rows[tr.row - 1].fake === tr.lane) {
              S.state = 'sink'; S.sinkT = 0; S.row = tr.row; S.lane = tr.lane; rows[tr.row - 1].sunk = tr.lane;
              api.sfx('crack');
            } else {
              S.row = tr.row; S.lane = tr.lane; S.state = 'wait'; S.wobble = 10;
              api.sfx('land');
              if (S.row === 7) {
                S.done = true; S.state = 'win';
                A.burst('confetti', S.to.x, S.to.y - 80, 40, { speed: 9 });
                api.say('stones.win');
                api.finish(true, 150 * ROWS + Math.round(this.timeLeft()) * 5);
              } else if (Q.rand() < 0.5) api.say('stones.good');
            }
          }
        } else if (S.state === 'sink') {
          S.sinkT++;
          if (S.sinkT === 14) { api.sfx('splash'); A.burst('drop', xOf(S.row, S.lane), yOf(S.row), 50, { speed: 10, size: 6 }); api.shake(8); api.say('stones.fail'); }
          if (S.sinkT === 70) { S.done = true; api.finish(false, 0, 'fail'); }
        }
        if (S.wobble > 0) S.wobble--;
      },
      draw: function (g) {
        const t = S.t;
        sky(g, '#7ec8f2', '#fff3e0'); clouds(g, t, 60, 0.85);
        houses(g, 200, 7, false);
        // far bank
        g.fillStyle = '#7cb342'; g.fillRect(0, 150, 1280, 70);
        g.fillStyle = '#558b2f'; g.fillRect(0, 205, 1280, 10);
        // water
        const wg = g.createLinearGradient(0, 210, 0, 640);
        wg.addColorStop(0, '#4f9a94'); wg.addColorStop(1, '#2e6b5e');
        g.fillStyle = wg; g.fillRect(0, 210, 1280, 440);
        g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 2;
        for (let i = 0; i < 18; i++) { const y = 230 + i * 24, off = (t * (0.6 + i * 0.04) + i * 70) % 160; g.beginPath(); for (let x = -off; x < 1300; x += 160) { g.moveTo(x, y); g.quadraticCurveTo(x + 20, y - 4, x + 40, y); } g.stroke(); }
        // floating rubbish for fun
        g.fillStyle = '#ffeb3b'; g.save(); g.translate(180 + Math.sin(t * 0.01) * 40, 520); g.rotate(Math.sin(t * 0.03) * 0.3); g.fillRect(-14, -6, 28, 12); g.restore();
        // near bank
        g.fillStyle = '#8d6e63'; g.fillRect(0, 640, 1280, 80);
        g.fillStyle = '#7cb342'; g.fillRect(0, 630, 1280, 16);
        // stones (far rows first)
        for (let r = ROWS; r >= 1; r--) {
          const row = rows[r - 1], s = scaleOf(r), y0 = yOf(r);
          for (let l = 0; l < 3; l++) {
            const x = xOf(r, l);
            const fake = row.fake === l;
            if (row.sunk === l) {
              const k = Math.min(1, S.sinkT / 20);
              g.globalAlpha = 1 - k; drawStone(g, x, y0 + k * 25 * s, s, true, t, 0); g.globalAlpha = 1;
              continue;
            }
            const amp = fake ? (1.0 + luck * 0.6) : 0.5;
            const wob = Math.sin(t * 0.25 + row.phase[l]) * amp + (S.row === r && S.lane === l && S.wobble ? Math.sin(S.wobble) * 3 : 0);
            const shimmer = fake && ((t + l * 37 + r * 53) % shimmerPeriod) < 24;
            if (fake) {                                                         // ripple rings in the water
              const rk = ((t + r * 29) % ripplePeriod) / 50;
              if (rk < 1) { g.strokeStyle = 'rgba(255,255,255,' + (0.55 * (1 - rk)) + ')'; g.lineWidth = 2.5 * s; g.beginPath(); g.ellipse(x, y0 + 14 * s, (78 + rk * 40) * s, (24 + rk * 12) * s, 0, 0, PI * 2); g.stroke(); }
            }
            drawStone(g, x, y0 + wob, s, shimmer, t, fake && luck >= 4 ? 1 : 0);
          }
        }
        // next-row choice markers
        if (S.state === 'wait' && !S.done && S.row < 7) {
          const tr = S.row + 1;
          g.font = 'bold ' + Math.round(26 * scaleOf(Math.min(tr, 6))) + 'px Poppins, Arial'; g.textAlign = 'center';
          if (tr <= 6) ['←', '↑', '→'].forEach(function (k, l) { g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillText(k, xOf(tr, l), yOf(tr) - 34 * scaleOf(tr)); });
          else { g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillText('Jump to the bank! (any key / tap)', 640, 140); }
        }
        // player
        let px, py, ps, pose = 'idle';
        if (S.state === 'jump') {
          const k = S.jt / 26;
          px = S.from.x + (S.to.x - S.from.x) * k; ps = S.from.s + (S.to.s - S.from.s) * k;
          py = S.from.y + (S.to.y - S.from.y) * k - Math.sin(k * PI) * 90 * ps; pose = 'jump';
        } else {
          px = xOf(S.row === 7 ? 7 : S.row, S.row === 7 ? 1 : S.lane) + (S.row === 7 && S.to ? S.to.x - xOf(7, 1) : 0);
          py = yOf(S.row) - (S.row > 0 && S.row < 7 ? 8 * scaleOf(S.row) : 0); ps = scaleOf(S.row);
          pose = S.state === 'win' ? 'win' : 'idle';
        }
        if (S.state === 'sink') {
          const k = Math.min(1, S.sinkT / 30);
          pose = 'fall';
          g.save();
          g.beginPath(); g.rect(0, 0, 1280, py + 6 * ps); g.clip();
          A.drawCharacter(g, { ch: run.ch, face: run.face, x: px, y: py + k * 140 * ps, s: ps * 0.75, pose: pose, t: t, shadow: false, wet: true });
          g.restore();
        } else {
          A.drawCharacter(g, { ch: run.ch, face: run.face, x: px, y: py, s: ps * 0.75, pose: pose, t: t, shadow: S.state !== 'jump' });
        }
      }
    };
  }
  function drawStone(g, x, y, s, shimmer, t, bubbles) {
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(x, y + 10 * s, 78 * s, 26 * s, 0, 0, PI * 2); g.fill();
    g.fillStyle = '#9e9e9e'; g.beginPath(); g.ellipse(x, y + 6 * s, 74 * s, 30 * s, 0, 0, PI * 2); g.fill();
    g.fillStyle = '#bdbdbd'; g.beginPath(); g.ellipse(x, y, 72 * s, 27 * s, 0, 0, PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(x - 20 * s, y - 8 * s, 26 * s, 8 * s, -0.1, 0, PI * 2); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.beginPath(); g.arc(x + 25 * s, y + 4 * s, 6 * s, 0, PI * 2); g.arc(x - 30 * s, y + 8 * s, 4 * s, 0, PI * 2); g.fill();
    if (shimmer) {
      g.strokeStyle = 'rgba(40,40,40,0.75)'; g.lineWidth = 2.2 * s;
      g.beginPath(); g.moveTo(x - 30 * s, y - 6 * s); g.lineTo(x - 8 * s, y + 3 * s); g.lineTo(x + 6 * s, y - 8 * s); g.lineTo(x + 30 * s, y + 6 * s); g.stroke();
    }
    if (bubbles) {
      g.fillStyle = 'rgba(255,255,255,0.6)';
      for (let i = 0; i < 3; i++) { const k = ((t * 0.8 + i * 20) % 60) / 60; g.beginPath(); g.arc(x + (i - 1) * 40 * s + 70 * s * 0.3, y + 28 * s - k * 18 * s, (3 - k * 2) * s + 1, 0, PI * 2); g.fill(); }
    }
  }

  /* =====================================================
     2) MATKA BARSAAT — dodge falling pots across a courtyard
     ===================================================== */
  function matka(run, api) {
    const GY = 612, GOAL = 1180, TIME = Q.STAGES.matka.time * 60;
    const P = makeRunner(run, 90, GY);
    const speed = Q.speedOf(run.ch);
    const S = { t: 0, pots: [], next: 70, done: false, endT: 0, hit: false, lastNear: -999 };
    return {
      touch: ['left', 'right'],
      hint: 'Move: ← → (A / D)',
      timeLeft: function () { return Math.max(0, (TIME - S.t) / 60); },
      update: function (inp) {
        S.t++; P.t++;
        if (S.done) { S.endT++; return; }
        if (S.hit) {
          P.stun++;
          if (P.stun === 70) { S.done = true; api.finish(false, 0, 'fail'); }
        } else {
          const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
          P.vx = dir * speed;
          if (dir) P.facing = dir;
          P.x = Math.max(40, Math.min(1240, P.x + P.vx));
          P.pose = dir ? 'run' : 'idle';
          if (P.x >= GOAL) {
            S.done = true; P.pose = 'win';
            A.burst('confetti', P.x, GY - 150, 40, { speed: 9 });
            api.say('matka.win');
            api.finish(true, 600 + Math.round(this.timeLeft()) * 20);
            return;
          }
          if (S.t >= TIME) { S.done = true; api.say('timeup'); api.finish(false, 0, 'timeup'); return; }
        }
        // spawn
        const prog = S.t / TIME;
        if (--S.next <= 0 && !S.hit) {
          let x;
          if (Q.rand() < 0.65) x = P.x + P.vx * 28 + rnd(-70, 90); else x = rnd(150, GOAL - 40);
          x = Math.max(60, Math.min(GOAL - 20, x));
          S.pots.push({ x: x, state: 'warn', t: 0, y: 150, vy: 0, rot: rnd(-0.2, 0.2) });
          S.next = Math.round(58 - prog * 30 + rnd(-6, 6));
        }
        // pots
        for (let i = S.pots.length - 1; i >= 0; i--) {
          const p = S.pots[i]; p.t++;
          if (p.state === 'warn') { if (p.t >= 42) { p.state = 'fall'; p.t = 0; } }
          else if (p.state === 'fall') {
            p.vy += 0.95; p.y += p.vy; p.rot += 0.08;
            const top = GY - 165, near = Math.abs(p.x - P.x);
            if (!S.hit && p.y + 26 >= top && p.y - 30 <= GY && near < 40) {
              S.hit = true; P.pose = 'stun'; P.stun = 0;
              api.sfx('smash'); api.sfx('bonk'); api.shake(12);
              A.burst('shard', p.x, top + 20, 24, { speed: 8 });
              api.say('matka.fail');
              S.pots.splice(i, 1); continue;
            }
            if (p.y >= GY - 20) {
              A.burst('shard', p.x, GY - 10, 16, { speed: 7 }); api.sfx('smash');
              if (!S.hit && near < 110 && S.t - S.lastNear > 90) { S.lastNear = S.t; api.say('matka.good'); }
              S.pots.splice(i, 1);
            }
          }
        }
      },
      draw: function (g) {
        const t = S.t;
        sky(g, '#ffcc80', '#ffe0b2');
        // building facade with 3 floors of balconies
        g.fillStyle = '#f8bbd0'; g.fillRect(0, 0, 1280, 470);
        g.fillStyle = 'rgba(0,0,0,0.06)'; for (let x = 0; x < 1280; x += 160) g.fillRect(x, 0, 4, 470);
        for (let fl = 0; fl < 2; fl++) {
          const by = 70 + fl * 190;
          for (let x = 40; x < 1260; x += 160) {
            g.fillStyle = '#5d4037'; g.fillRect(x, by + 10, 70, 110);
            g.fillStyle = fl === 1 ? '#fff59d' : '#90a4ae'; g.fillRect(x + 6, by + 16, 58, 60);
          }
          g.fillStyle = '#795548'; g.fillRect(0, by + 120, 1280, 10);
          g.strokeStyle = '#4e342e'; g.lineWidth = 3;
          for (let x = 0; x < 1280; x += 16) { g.beginPath(); g.moveTo(x, by + 90); g.lineTo(x, by + 120); g.stroke(); }
          g.fillStyle = '#4e342e'; g.fillRect(0, by + 86, 1280, 6);
        }
        // aunties above warning spots
        S.pots.forEach(function (p) {
          if (p.state !== 'warn') return;
          const ax = p.x, ay = 150;
          g.fillStyle = '#6d4c41'; g.beginPath(); g.arc(ax, ay - 70, 20, 0, PI * 2); g.fill();
          g.fillStyle = '#1b1b1b'; g.beginPath(); g.arc(ax, ay - 76, 21, PI, PI * 2); g.fill(); g.beginPath(); g.arc(ax + 16, ay - 86, 9, 0, PI * 2); g.fill();
          g.fillStyle = ['#e91e63', '#7b1fa2', '#00897b'][Math.floor(ax) % 3]; A.rr(g, ax - 24, ay - 50, 48, 30, 10); g.fill();
          A.matka(g, ax, ay - 14 - Math.sin(p.t * 0.4) * 4, 0.8, 0);
        });
        // ground
        g.fillStyle = '#d7ccc8'; g.fillRect(0, 470, 1280, 250);
        g.strokeStyle = 'rgba(0,0,0,0.08)'; g.lineWidth = 2;
        for (let x = 0; x < 1280; x += 80) { g.beginPath(); g.moveTo(x, 470); g.lineTo(x - 120, 720); g.stroke(); }
        for (let y = 520; y < 720; y += 50) { g.beginPath(); g.moveTo(0, y); g.lineTo(1280, y); g.stroke(); }
        // clothes line
        g.strokeStyle = '#424242'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 455); g.quadraticCurveTo(640, 480, 1280, 455); g.stroke();
        ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#8e24aa'].forEach(function (c, i) { g.fillStyle = c; g.fillRect(120 + i * 240, 462, 36, 44); });
        flag(g, GOAL + 30, GY, t);
        // shadows (warnings)
        S.pots.forEach(function (p) {
          const k = p.state === 'warn' ? p.t / 42 : 1;
          g.fillStyle = 'rgba(0,0,0,' + (0.15 + 0.35 * k) + ')';
          g.beginPath(); g.ellipse(p.x, GY + 4, 18 + 22 * k, 6 + 6 * k, 0, 0, PI * 2); g.fill();
          if (p.state === 'warn' && Math.floor(p.t / 6) % 2 === 0) { g.strokeStyle = 'rgba(255,61,0,0.8)'; g.lineWidth = 3; g.beginPath(); g.ellipse(p.x, GY + 4, 44, 13, 0, 0, PI * 2); g.stroke(); }
        });
        A.drawCharacter(g, { ch: run.ch, face: run.face, x: P.x, y: GY, s: 0.9, pose: P.pose, t: t, facing: P.facing });
        S.pots.forEach(function (p) { if (p.state === 'fall') A.matka(g, p.x, p.y, 1, p.rot); });
      }
    };
  }

  /* =====================================================
     3) TYRE PAHADI — climb a slope, jump rolling tyres
     ===================================================== */
  function tyres(run, api) {
    const TIME = Q.STAGES.tyres.time * 60, GOAL = 1150;
    const groundY = function (x) { return 662 - x * 0.27; };
    const P = makeRunner(run, 80, groundY(80));
    const speed = Q.speedOf(run.ch) * 0.82, jumpV = Q.jumpOf(run.ch);
    const S = { t: 0, tyres: [], next: 50, done: false, hits: 0, tumble: 0, cleared: 0 };
    return {
      touch: ['left', 'right', 'jump'],
      hint: 'Walk: ← →   Jump: ↑ / Space',
      timeLeft: function () { return Math.max(0, (TIME - S.t) / 60); },
      update: function (inp) {
        S.t++; P.t++;
        if (S.done) return;
        if (P.invuln > 0) P.invuln--;
        const prog = S.t / TIME;
        if (S.tumble > 0) {
          S.tumble--;
          P.x = Math.max(60, P.x - 6.5);
          P.y = groundY(P.x) - Math.abs(Math.sin(S.tumble * 0.35)) * 26;
          P.pose = 'fall';
          if (S.tumble === 0) { P.y = groundY(P.x); P.pose = 'idle'; }
        } else {
          const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
          P.vx = dir * speed; if (dir) P.facing = dir;
          P.x = Math.max(40, Math.min(1240, P.x + P.vx));
          if ((inp.pressed.up || inp.pressed.action) && P.onGround) { P.vy = -jumpV; P.onGround = false; api.sfx('jump'); }
          if (!P.onGround) {
            P.vy += 0.72; P.y += P.vy;
            if (P.y >= groundY(P.x)) { P.y = groundY(P.x); P.vy = 0; P.onGround = true; api.sfx('land'); }
            P.pose = 'jump';
          } else { P.y = groundY(P.x); P.pose = dir ? 'climb' : 'idle'; }
          if (P.x >= GOAL) {
            S.done = true; P.pose = 'win';
            A.burst('confetti', P.x, P.y - 150, 40, { speed: 9 });
            api.say('tyres.win');
            api.finish(true, Math.max(200, 700 + Math.round(this.timeLeft()) * 20 - S.hits * 50));
            return;
          }
        }
        if (S.t >= TIME) { S.done = true; api.say('tyres.fail'); api.finish(false, 0, 'timeup'); return; }
        // spawn tyres
        if (--S.next <= 0) {
          const r = rnd(28, 38);
          S.tyres.push({ x: 1330, r: r, vx: -rnd(4.6, 6.8) - prog * 2.2, y: groundY(1330) - r, vy: 0, rot: 0, bouncy: Q.rand() < 0.3, passed: false });
          S.next = Math.round(rnd(68, 118) - prog * 30);
        }
        for (let i = S.tyres.length - 1; i >= 0; i--) {
          const ty = S.tyres[i];
          ty.x += ty.vx; ty.rot += ty.vx / ty.r;
          const gy = groundY(ty.x) - ty.r;
          if (ty.bouncy) { ty.vy += 0.6; ty.y += ty.vy; if (ty.y >= gy) { ty.y = gy; ty.vy = -rnd(5, 8); } }
          else ty.y = gy;
          // collision with player (rectangle vs circle)
          if (P.invuln === 0 && S.tumble === 0) {
            const rx = Math.max(P.x - 18, Math.min(ty.x, P.x + 18)), ry = Math.max(P.y - 150, Math.min(ty.y, P.y));
            if (Math.hypot(ty.x - rx, ty.y - ry) < ty.r * 0.92) {
              S.hits++; S.tumble = 40; P.invuln = 90; P.onGround = true; P.vy = 0;
              api.sfx('bonk'); api.shake(10); api.say('tyres.hit');
              A.burst('dust', P.x, P.y, 16, { speed: 5 });
            }
          }
          if (!ty.passed && ty.x < P.x - 30 && S.tumble === 0) { ty.passed = true; S.cleared++; if (S.cleared % 4 === 0) api.say('tyres.good'); }
          if (ty.x < -80) S.tyres.splice(i, 1);
        }
      },
      draw: function (g) {
        const t = S.t;
        sky(g, '#81d4fa', '#e1f5fe'); clouds(g, t, 90, 0.9);
        // distant hills
        g.fillStyle = '#a5d6a7'; g.beginPath(); g.moveTo(0, 520); for (let x = 0; x <= 1280; x += 80) g.lineTo(x, 430 + Math.sin(x * 0.01) * 40); g.lineTo(1280, 720); g.lineTo(0, 720); g.fill();
        // slope
        g.fillStyle = '#7cb342'; g.beginPath(); g.moveTo(0, groundY(0)); g.lineTo(1280, groundY(1280)); g.lineTo(1280, 720); g.lineTo(0, 720); g.closePath(); g.fill();
        g.fillStyle = '#689f38'; g.beginPath(); g.moveTo(0, groundY(0) + 16); g.lineTo(1280, groundY(1280) + 16); g.lineTo(1280, 720); g.lineTo(0, 720); g.closePath(); g.fill();
        g.fillStyle = '#8d6e63'; for (let x = 60; x < 1280; x += 170) { g.beginPath(); g.ellipse(x, groundY(x) + 40, 14, 7, -0.27, 0, PI * 2); g.fill(); }
        // truck at the top dumping tyres
        const tx = 1210, tyy = groundY(1210);
        g.fillStyle = '#1565c0'; A.rr(g, tx - 20, tyy - 120, 110, 70, 8); g.fill();
        g.fillStyle = '#ffca28'; A.rr(g, tx - 70, tyy - 100, 60, 52, 6); g.fill();
        g.fillStyle = '#bbdefb'; g.fillRect(tx - 62, tyy - 94, 26, 20);
        g.fillStyle = '#ffffff'; g.font = 'bold 11px Arial'; g.textAlign = 'center'; g.fillText('HORN OK PLEASE', tx + 35, tyy - 80);
        A.tyre(g, tx - 50, tyy - 40, 16, t * 0.02); A.tyre(g, tx + 60, tyy - 40, 16, t * 0.02);
        flag(g, GOAL + 20, groundY(GOAL + 20), t, '#e53935');
        S.tyres.forEach(function (ty) { A.tyre(g, ty.x, ty.y, ty.r, ty.rot); });
        const blink = P.invuln > 0 && Math.floor(P.invuln / 5) % 2 === 0;
        A.drawCharacter(g, { ch: run.ch, face: run.face, x: P.x, y: P.y, s: 0.85, pose: P.pose, t: t, facing: P.facing, rot: S.tumble > 0 ? -S.tumble * 0.4 : (P.onGround ? -0.2 : 0), alpha: blink ? 0.5 : 1 });
        // progress bar to the top
        g.fillStyle = 'rgba(0,0,0,0.35)'; A.rr(g, 440, 690, 400, 12, 6); g.fill();
        g.fillStyle = '#ffd54f'; A.rr(g, 440, 690, 400 * Math.min(1, P.x / GOAL), 12, 6); g.fill();
      }
    };
  }

  /* =====================================================
     4) SAHI DARWAZA — 4 walls × 3 doors, one real
     ===================================================== */
  function doors(run, api) {
    const WALLS = 4, PER = 8 * 60, luck = run.ch.stats.luck;
    // Walls 1–2 have two real doors, walls 3–4 only one.
    const makeReal = function (wall) { const a = [0, 1, 2].sort(function () { return Q.rand() - 0.5; }); return wall < 2 ? a.slice(0, 2) : a.slice(0, 1); };
    const REALS = []; for (let w = 0; w < WALLS; w++) REALS.push(makeReal(w));   // whole layout decided at the start
    const S = { t: 0, wall: 0, wt: 0, real: REALS[0], state: 'choose', pick: -1, at: 0, done: false, pts: 0, slide: 0 };
    const flutterEvery = 150 - luck * 12;
    const doorX = function (i) { return 640 + (i - 1) * 320; };
    const DOOR_Y = 560, DW = 180, DH = 300;
    const sparkle = 210 - luck * 30;
    const colors = [['#e53935', '#ffcdd2'], ['#1e88e5', '#bbdefb'], ['#43a047', '#c8e6c9']];

    function pick(i) {
      if (S.state !== 'choose' || S.done) return;
      S.pick = i; S.state = 'run'; S.at = 0; api.sfx('click');
    }
    return {
      _reals: REALS, 
      touch: [],
      hint: 'Pick a door: ← ↑ → or tap it · paper doors flutter 🌬️',
      timeLeft: function () { return S.state === 'choose' ? Math.max(0, (PER - S.wt) / 60) : 0; },
      update: function (inp) {
        S.t++;
        if (S.done) return;
        if (S.state === 'choose') {
          S.wt++;
          if (inp.pressed.left) pick(0); else if (inp.pressed.up) pick(1); else if (inp.pressed.right) pick(2);
          else if (inp.tap) { for (let i = 0; i < 3; i++) { const x = doorX(i); if (inp.tap.x > x - DW / 2 && inp.tap.x < x + DW / 2 && inp.tap.y > DOOR_Y - DH && inp.tap.y < DOOR_Y) pick(i); } }
          if (S.state === 'choose' && S.wt >= PER) { pick(irnd(0, 2)); }
          if ((S.t % sparkle) === 0) api.sfx('sparkle');
        } else if (S.state === 'run') {
          S.at++;
          if (S.at === 24) {
            if (S.real.indexOf(S.pick) >= 0) { S.state = 'through'; S.at = 0; api.sfx('door'); S.pts += 200 + Math.round(Math.max(0, (PER - S.wt) / 60)) * 10; api.say('doors.good'); }
            else { S.state = 'fall'; S.at = 0; api.sfx('rip'); A.burst('paper', doorX(S.pick), DOOR_Y - 150, 30, { speed: 8, spread: PI * 2, g: 0.25 }); }
          }
        } else if (S.state === 'through') {
          S.at++;
          if (S.at === 40) {
            S.wall++;
            if (S.wall >= WALLS) { S.done = true; api.say('doors.win'); api.finish(true, S.pts); return; }
            S.state = 'slide'; S.at = 0;
          }
        } else if (S.state === 'slide') {
          S.at++;
          if (S.at >= 30) { S.state = 'choose'; S.wt = 0; S.real = REALS[S.wall]; S.pick = -1; }
        } else if (S.state === 'fall') {
          S.at++;
          if (S.at === 22) { api.sfx('mud'); api.shake(10); A.burst('mud', doorX(S.pick), 640, 40, { speed: 9 }); api.say('doors.fail'); }
          if (S.at === 80) { S.done = true; api.finish(false, 0, 'fail'); }
        }
      },
      draw: function (g) {
        const t = S.t;
        sky(g, '#b39ddb', '#ede7f6');
        const slideOff = S.state === 'slide' ? (1 - S.at / 30) * 1280 : 0;
        g.save(); g.translate(slideOff, 0);
        // brick wall
        g.fillStyle = '#c0644a'; g.fillRect(0, 160, 1280, 420);
        g.strokeStyle = 'rgba(80,30,20,0.35)'; g.lineWidth = 2;
        for (let y = 160; y < 580; y += 28) { g.beginPath(); g.moveTo(0, y); g.lineTo(1280, y); g.stroke(); for (let x = (y / 28) % 2 ? 0 : 40; x < 1280; x += 80) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 28); g.stroke(); } }
        g.fillStyle = '#5d4037'; g.fillRect(0, 150, 1280, 16);
        // sign
        g.fillStyle = '#fff8e1'; A.rr(g, 470, 172, 340, 46, 10); g.fill();
        g.fillStyle = '#4e342e'; g.font = 'bold 24px Poppins, Arial'; g.textAlign = 'center'; g.fillText('Deewar ' + Math.min(S.wall + 1, WALLS) + ' / ' + WALLS + (S.wall < 2 ? ' · 2 sahi' : ' · 1 sahi'), 640, 204);
        for (let i = 0; i < 3; i++) {
          const x = doorX(i), c = colors[i];
          const opened = S.state === 'through' && S.pick === i;
          const ripped = S.state === 'fall' && S.pick === i;
          // door frame
          g.fillStyle = '#3e2723'; g.fillRect(x - DW / 2 - 10, DOOR_Y - DH - 10, DW + 20, DH + 10);
          if (opened) {
            g.fillStyle = '#1b1b1b'; g.fillRect(x - DW / 2, DOOR_Y - DH, DW, DH);
            g.fillStyle = 'rgba(255,241,118,0.5)'; g.fillRect(x - DW / 2, DOOR_Y - DH, DW, DH);
            const k = Math.min(1, S.at / 12);
            g.fillStyle = c[0]; g.fillRect(x - DW / 2, DOOR_Y - DH, DW * (1 - k * 0.8), DH);
          } else if (ripped) {
            g.fillStyle = '#4e342e'; g.fillRect(x - DW / 2, DOOR_Y - DH, DW, DH);
            g.fillStyle = c[1];
            g.beginPath(); g.moveTo(x - DW / 2, DOOR_Y - DH); g.lineTo(x + DW / 2, DOOR_Y - DH); g.lineTo(x + DW / 2, DOOR_Y - DH + 60); g.lineTo(x + 20, DOOR_Y - DH + 30); g.lineTo(x - 30, DOOR_Y - DH + 80); g.lineTo(x - DW / 2, DOOR_Y - DH + 40); g.closePath(); g.fill();
          } else {
            const paper = S.real.indexOf(i) < 0 && S.state === 'choose';
            const fk = paper ? ((t + i * 41) % flutterEvery) / 34 : 2;          // 0..1 while a breeze passes
            if (paper && fk < 1) {
              // paper door bulges and its edge waves in the breeze
              const amp = Math.sin(fk * PI) * (7 + luck * 1.5);
              g.fillStyle = c[0]; g.beginPath(); g.moveTo(x - DW / 2, DOOR_Y - DH);
              for (let yy = 0; yy <= DH; yy += 20) g.lineTo(x + DW / 2 + Math.sin(yy * 0.05 + t * 0.5) * amp * 0.6, DOOR_Y - DH + yy);
              g.lineTo(x - DW / 2, DOOR_Y); g.closePath(); g.fill();
              g.fillStyle = 'rgba(255,255,255,' + (0.28 * Math.sin(fk * PI)) + ')';
              g.beginPath(); g.ellipse(x - DW / 2 + fk * DW, DOOR_Y - DH / 2, 22, DH * 0.42, 0, 0, PI * 2); g.fill();
            } else {
              g.fillStyle = c[0]; g.fillRect(x - DW / 2, DOOR_Y - DH, DW, DH);
            }
            g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 4; g.strokeRect(x - DW / 2 + 18, DOOR_Y - DH + 20, DW - 36, DH / 2 - 30); g.strokeRect(x - DW / 2 + 18, DOOR_Y - DH / 2 + 10, DW - 36, DH / 2 - 30);
            g.fillStyle = '#fff'; g.font = 'bold 40px "Bangers", Impact, sans-serif'; g.fillText(['←', '↑', '→'][i], x, DOOR_Y - DH / 2 + 14);
            // handle
            const hx = x + DW / 2 - 26, hy = DOOR_Y - DH / 2 + 20;
            g.fillStyle = '#ffd54f'; g.beginPath(); g.arc(hx, hy, 9, 0, PI * 2); g.fill();
            if (S.state === 'choose' && i === S.real[0] && (t % sparkle) < 16) {
              const k = (t % sparkle) / 16;
              g.fillStyle = 'rgba(255,255,255,' + (1 - k) + ')'; A.star(g, hx, hy, 8 + k * 18);
            }
            if (S.state === 'choose' && i === S.real[0] && luck >= 4 && (t % 400) > 300) { // a cat peeks under the real door
              g.fillStyle = '#ff9800'; g.beginPath(); g.arc(x - 30, DOOR_Y - 6, 14, PI, PI * 2); g.fill();
              g.beginPath(); g.moveTo(x - 42, DOOR_Y - 14); g.lineTo(x - 38, DOOR_Y - 26); g.lineTo(x - 32, DOOR_Y - 16); g.fill();
              g.beginPath(); g.moveTo(x - 28, DOOR_Y - 16); g.lineTo(x - 22, DOOR_Y - 26); g.lineTo(x - 18, DOOR_Y - 14); g.fill();
            }
          }
        }
        g.restore();
        // mud pit / floor
        g.fillStyle = '#8d6e63'; g.fillRect(0, 580, 1280, 140);
        g.fillStyle = '#795548'; for (let x = 0; x < 1280; x += 60) g.fillRect(x, 580, 30, 6);
        if (S.state === 'fall' && S.at > 18) { g.fillStyle = '#4e342e'; g.beginPath(); g.ellipse(doorX(S.pick), 650, 160, 40, 0, 0, PI * 2); g.fill(); }
        // timer ring for this wall
        if (S.state === 'choose') {
          const k = S.wt / PER;
          g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 10; g.beginPath(); g.arc(1210, 230, 30, 0, PI * 2); g.stroke();
          g.strokeStyle = k > 0.7 ? '#ff5252' : '#ffd54f'; g.beginPath(); g.arc(1210, 230, 30, -PI / 2, -PI / 2 + PI * 2 * (1 - k)); g.stroke();
          g.fillStyle = '#fff'; g.font = 'bold 22px Poppins, Arial'; g.textAlign = 'center'; g.fillText(String(Math.ceil((PER - S.wt) / 60)), 1210, 238);
        }
        // player
        let px = 640, py = 700, ps = 0.95, pose = 'idle', alpha = 1, rot = 0;
        if (S.state === 'run') { const k = S.at / 24; px = 640 + (doorX(S.pick) - 640) * k; py = 700 - 120 * k; ps = 0.95 - 0.25 * k; pose = 'run'; }
        else if (S.state === 'through') { px = doorX(S.pick); py = 580; ps = 0.7; pose = 'run'; alpha = Math.max(0, 1 - S.at / 30); }
        else if (S.state === 'fall') { px = doorX(S.pick); const k = Math.min(1, S.at / 22); py = 580 + k * 60; ps = 0.7; pose = 'fall'; rot = k * 1.4; }
        if (S.state !== 'slide') A.drawCharacter(g, { ch: run.ch, face: run.face, x: px, y: py, s: ps, pose: pose, t: t, alpha: alpha, rot: rot, muddy: S.state === 'fall' && S.at > 22 });
      }
    };
  }

  /* =====================================================
     5) QILA FATEH — final: water balloons at the fort
     ===================================================== */
  function fort(run, api) {
    const TIME = Q.STAGES.fort.time * 60, NEED = 12, aim = run.ch.stats.aim;
    const WINDOWS = [[300, 250], [640, 230], [980, 250], [420, 410], [860, 410], [640, 395]].map(function (p) { return { x: p[0], y: p[1], w: 120, h: 110, up: 0, state: 'hidden', t: 0, life: 0 }; });
    const S = { t: 0, ax: 640, ay: 330, balloons: [], hits: 0, hurt: 0, cool: 0, nextGuard: 40, nextShot: 200, incoming: null, duck: 0, duckCool: 0, wetT: 0, done: false, throwT: 0 };
    return {
      touch: ['duck'],
      hint: 'Aim: mouse / tap (or arrows) · Throw: click / tap / Space · Duck: C or Shift',
      timeLeft: function () { return Math.max(0, (TIME - S.t) / 60); },
      progress: function () { return S.hits + ' / ' + NEED + ' hits · ' + (3 - S.hurt) + ' 💧 left'; },
      update: function (inp) {
        S.t++;
        if (S.done) return;
        if (S.cool > 0) S.cool--; if (S.duck > 0) S.duck--; if (S.duckCool > 0) S.duckCool--; if (S.wetT > 0) S.wetT--; if (S.throwT > 0) S.throwT--;
        const prog = S.t / TIME;
        // aim
        if (inp.aim) { S.ax = inp.aim.x; S.ay = inp.aim.y; }
        S.ax += ((inp.right ? 1 : 0) - (inp.left ? 1 : 0)) * 9;
        S.ay += ((inp.down ? 1 : 0) - (inp.up ? 1 : 0)) * 9;
        S.ax = Math.max(120, Math.min(1160, S.ax)); S.ay = Math.max(140, Math.min(560, S.ay));
        // duck
        if (inp.pressed.duck && S.duckCool <= 0) { S.duck = 32; S.duckCool = 48; }
        // throw
        const wantThrow = inp.tap || inp.pressed.action;
        if (wantThrow && S.cool <= 0 && S.duck <= 0) {
          if (inp.tap) { S.ax = inp.tap.x; S.ay = inp.tap.y; }
          const wob = (6 - aim) * 4;
          const tx = S.ax + Math.sin(S.t * 0.07) * wob, ty = S.ay + Math.cos(S.t * 0.09) * wob * 0.7;
          S.balloons.push({ x0: 230, y0: 520, x1: tx, y1: ty, t: 0, dur: 24, col: ['#29b6f6', '#ec407a', '#66bb6a', '#ffca28'][S.t % 4] });
          S.cool = 16; S.throwT = 14; api.sfx('throw');
        }
        // guards
        if (--S.nextGuard <= 0) {
          const hidden = WINDOWS.filter(function (w) { return w.state === 'hidden'; });
          if (hidden.length) { const w = hidden[irnd(0, hidden.length - 1)]; w.state = 'up'; w.t = 0; w.life = Math.round(120 - prog * 45 + rnd(-10, 10)); }
          S.nextGuard = Math.round(rnd(30, 55) - prog * 12);
        }
        WINDOWS.forEach(function (w) {
          w.t++;
          if (w.state === 'up') { w.up = Math.min(1, w.up + 0.12); if (w.t > w.life) w.state = 'down'; }
          else if (w.state === 'down') { w.up = Math.max(0, w.up - 0.12); if (w.up === 0) w.state = 'hidden'; }
          else if (w.state === 'hit') { if (w.t > 36) { w.state = 'down'; } }
        });
        // balloons
        for (let i = S.balloons.length - 1; i >= 0; i--) {
          const b = S.balloons[i]; b.t++;
          if (b.t >= b.dur) {
            let hit = null;
            WINDOWS.forEach(function (w) {
              const pad = 8 + aim * 3;
              if (!hit && (w.state === 'up' || w.state === 'down') && w.up > 0.55 && b.x1 > w.x - w.w / 2 - pad && b.x1 < w.x + w.w / 2 + pad && b.y1 > w.y - w.h / 2 - pad && b.y1 < w.y + w.h / 2 + pad) hit = w;
            });
            A.burst('drop', b.x1, b.y1, 22, { speed: 7, spread: PI * 2, g: 0.3 });
            api.sfx('pop');
            if (hit) {
              hit.state = 'hit'; hit.t = 0; S.hits++;
              A.text('+1', b.x1, b.y1 - 20, '#69f0ae');
              if (Q.rand() < 0.45) api.say('fort.good');
              if (S.hits >= NEED) {
                S.done = true;
                A.burst('confetti', 640, 300, 90, { speed: 12, spread: PI * 2 });
                api.say('fort.win');
                api.finish(true, S.hits * 100 + Math.round(this.timeLeft()) * 20 + (S.hurt === 0 ? 300 : 0));
                return;
              }
            }
            S.balloons.splice(i, 1);
          }
        }
        // enemy throws
        if (!S.incoming && --S.nextShot <= 0) {
          const ups = WINDOWS.filter(function (w) { return w.state === 'up' && w.up > 0.9; });
          if (ups.length) { const w = ups[irnd(0, ups.length - 1)]; S.incoming = { x: w.x, y: w.y, t: 0, dur: 66 }; }
          S.nextShot = Math.round(rnd(150, 230) - prog * 60);
        }
        if (S.incoming) {
          S.incoming.t++;
          if (S.incoming.t >= S.incoming.dur) {
            if (S.duck > 0) { api.say('fort.duck'); A.text('Bach gaya!', 230, 420, '#40c4ff'); }
            else {
              S.hurt++; S.wetT = 50; api.sfx('splash'); api.shake(10); api.say('fort.hitme');
              A.burst('drop', 230, 480, 40, { speed: 9, spread: PI * 2 });
              if (S.hurt >= 3) { S.done = true; S.incoming = null; api.say('fort.fail'); api.finish(false, 0, 'fail'); return; }
            }
            S.incoming = null;
          }
        }
        if (S.t >= TIME) { S.done = true; api.say('timeup'); api.finish(false, 0, 'timeup'); }
      },
      draw: function (g) {
        const t = S.t;
        sky(g, '#ff8a65', '#ffe0b2'); clouds(g, t, 70, 0.7);
        // fort body
        g.fillStyle = '#d7a86e'; g.fillRect(140, 150, 1000, 470);
        g.fillStyle = '#c99858'; for (let x = 140; x < 1140; x += 60) g.fillRect(x, 120, 36, 40);
        g.fillStyle = 'rgba(0,0,0,0.08)'; for (let y = 170; y < 620; y += 34) g.fillRect(140, y, 1000, 3);
        [140, 1140].forEach(function (x) { g.fillStyle = '#c99858'; g.fillRect(x - 70, 90, 140, 530); g.fillStyle = '#b5803f'; for (let i = 0; i < 3; i++) g.fillRect(x - 70 + i * 50, 60, 36, 36); });
        // flag on top
        g.fillStyle = '#5d4037'; g.fillRect(637, 20, 6, 110);
        g.fillStyle = '#ff6f00'; g.beginPath(); g.moveTo(643, 22); for (let i = 0; i <= 6; i++) g.lineTo(643 + i * 12, 22 + Math.sin(t * 0.15 + i) * 5); for (let i = 6; i >= 0; i--) g.lineTo(643 + i * 12, 64 + Math.sin(t * 0.15 + i) * 5); g.fill();
        // gate
        g.fillStyle = '#6d4c41'; g.beginPath(); g.moveTo(560, 620); g.lineTo(560, 520); g.quadraticCurveTo(640, 450, 720, 520); g.lineTo(720, 620); g.fill();
        // windows + guards
        WINDOWS.forEach(function (w) {
          g.fillStyle = '#3e2723'; A.rr(g, w.x - w.w / 2 - 8, w.y - w.h / 2 - 8, w.w + 16, w.h + 16, 18); g.fill();
          g.fillStyle = '#1b1b1b'; A.rr(g, w.x - w.w / 2, w.y - w.h / 2, w.w, w.h, 14); g.fill();
          if (w.up > 0) {
            g.save(); g.beginPath(); g.rect(w.x - w.w / 2, w.y - w.h / 2, w.w, w.h); g.clip();
            const gy = w.y + w.h / 2 + 50 - w.up * 95;
            drawGuard(g, w.x, gy, w.state === 'hit', t);
            g.restore();
          }
        });
        // incoming balloon
        if (S.incoming) {
          const k = S.incoming.t / S.incoming.dur;
          const x = S.incoming.x + (230 - S.incoming.x) * k, y = S.incoming.y + (470 - S.incoming.y) * k - Math.sin(k * PI) * 120;
          A.balloon(g, x, y, 0.8 + k * 2.4, '#ef5350');
          if (S.incoming.t > 14 && S.duck <= 0) {
            g.save(); g.font = '56px "Bangers", Impact, sans-serif'; g.textAlign = 'center';
            g.lineWidth = 8; g.strokeStyle = '#1a0033'; g.fillStyle = Math.floor(t / 6) % 2 ? '#ff5252' : '#ffeb3b';
            g.strokeText('⚠ DUCK!', 640, 100); g.fillText('⚠ DUCK!', 640, 100); g.restore();
          }
        }
        // ground
        g.fillStyle = '#a1887f'; g.fillRect(0, 620, 1280, 100);
        // player
        const pose = S.duck > 0 ? 'duck' : (S.throwT > 0 ? 'throw' : 'idle');
        A.drawCharacter(g, { ch: run.ch, face: run.face, x: 200, y: 700, s: 1.05, pose: pose, t: t, k: S.throwT > 0 ? 1 - S.throwT / 14 : 0, holding: S.cool <= 0 && S.duck <= 0 ? 'balloon' : null, wet: S.wetT > 0 || S.hurt > 0 });
        // balloons in flight
        S.balloons.forEach(function (b) {
          const k = b.t / b.dur;
          const x = b.x0 + (b.x1 - b.x0) * k, y = b.y0 + (b.y1 - b.y0) * k - Math.sin(k * PI) * 140;
          A.balloon(g, x, y, 1.1 - k * 0.5, b.col);
        });
        // crosshair
        const wob = (6 - aim) * 4;
        const cx = S.ax + Math.sin(t * 0.07) * wob, cy = S.ay + Math.cos(t * 0.09) * wob * 0.7;
        g.strokeStyle = S.cool > 0 ? 'rgba(255,255,255,0.5)' : '#ffffff'; g.lineWidth = 3;
        g.beginPath(); g.arc(cx, cy, 22, 0, PI * 2); g.moveTo(cx - 34, cy); g.lineTo(cx - 12, cy); g.moveTo(cx + 12, cy); g.lineTo(cx + 34, cy); g.moveTo(cx, cy - 34); g.lineTo(cx, cy - 12); g.moveTo(cx, cy + 12); g.lineTo(cx, cy + 34); g.stroke();
        g.fillStyle = '#ff5252'; g.beginPath(); g.arc(cx, cy, 4, 0, PI * 2); g.fill();
        if (S.wetT > 0) { g.fillStyle = 'rgba(66,165,245,' + (S.wetT / 50 * 0.45) + ')'; g.fillRect(0, 0, 1280, 720); }
        // hits counter
        g.save(); g.font = '40px "Bangers", Impact, sans-serif'; g.textAlign = 'right'; g.lineWidth = 7; g.strokeStyle = '#1a0033'; g.fillStyle = '#ffd54f';
        const label = 'Sipahi geele: ' + S.hits + ' / ' + NEED;
        g.strokeText(label, 1250, 680); g.fillText(label, 1250, 680);
        g.font = '28px "Bangers", Impact, sans-serif'; g.fillStyle = '#90caf9';
        const lives = 'Bheege: ' + S.hurt + ' / 3';
        g.strokeText(lives, 1250, 712); g.fillText(lives, 1250, 712);
        g.restore();
      }
    };
  }
  function drawGuard(g, x, y, wet, t) {
    g.fillStyle = '#c62828'; A.rr(g, x - 34, y - 10, 68, 70, 16); g.fill();   // uniform
    g.fillStyle = '#ffca28'; g.fillRect(x - 34, y + 6, 68, 6);
    g.fillStyle = '#d7a273'; g.beginPath(); g.arc(x, y - 34, 26, 0, PI * 2); g.fill(); // head
    g.fillStyle = '#ff9800'; g.beginPath(); g.ellipse(x, y - 56, 30, 14, 0, PI, PI * 2); g.fill(); // turban
    g.fillStyle = '#e65100'; g.beginPath(); g.arc(x + 10, y - 66, 6, 0, PI * 2); g.fill();
    g.fillStyle = '#1b1b1b'; g.beginPath(); g.ellipse(x - 9, y - 22, 12, 4, 0.3, 0, PI * 2); g.ellipse(x + 9, y - 22, 12, 4, -0.3, 0, PI * 2); g.fill(); // moustache
    if (wet) {
      g.fillStyle = '#1b1b1b'; g.lineWidth = 3; g.strokeStyle = '#1b1b1b';
      [-1, 1].forEach(function (s) { g.beginPath(); g.moveTo(x + s * 10 - 5, y - 40); g.lineTo(x + s * 10 + 5, y - 32); g.moveTo(x + s * 10 + 5, y - 40); g.lineTo(x + s * 10 - 5, y - 32); g.stroke(); });
      g.fillStyle = 'rgba(66,165,245,0.6)'; g.beginPath(); g.arc(x, y - 30, 40, 0, PI * 2); g.fill();
    } else {
      g.fillStyle = '#1b1b1b'; g.beginPath(); g.arc(x - 9, y - 38, 3.5, 0, PI * 2); g.arc(x + 9, y - 38, 3.5, 0, PI * 2); g.fill();
      g.strokeStyle = '#1b1b1b'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 15, y - 46 + Math.sin(t * 0.2) * 1); g.lineTo(x - 4, y - 43); g.moveTo(x + 15, y - 46); g.lineTo(x + 4, y - 43); g.stroke();
    }
  }

  return { stones: stones, matka: matka, tyres: tyres, doors: doors, fort: fort };
})();
