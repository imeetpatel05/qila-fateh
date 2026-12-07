/* =========================================================
   ART — cartoon bodies with a big head that shows the player's
   photo (or a drawn face), plus particles and floating text.
   Character origin = feet centre, facing right, 1 unit = 1 px.
   ========================================================= */
window.Q = window.Q || {};

Q.art = (function () {
  const PI = Math.PI;

  function rr(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const c = function (v) { return Math.max(0, Math.min(255, v + amt)); };
    return 'rgb(' + c(n >> 16) + ',' + c((n >> 8) & 255) + ',' + c(n & 255) + ')';
  }
  const OUT = 'rgba(40,12,30,0.38)';
  function lerp(a, b, k) { return a + (b - a) * k; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  /* Two-part limb (thigh+shin or upper arm+forearm). a1/a2: angles from straight down, + = forward. */
  function seg2(g, x, y, a1, l1, a2, l2, w, col) {
    const kx = x + Math.sin(a1) * l1, ky = y + Math.cos(a1) * l1;
    const ex = kx + Math.sin(a2) * l2, ey = ky + Math.cos(a2) * l2;
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = OUT; g.lineWidth = w + 3;
    g.beginPath(); g.moveTo(x, y); g.lineTo(kx, ky); g.lineTo(ex, ey); g.stroke();
    g.strokeStyle = col; g.lineWidth = w;
    g.beginPath(); g.moveTo(x, y); g.lineTo(kx, ky); g.lineTo(ex, ey); g.stroke();
    return { x: ex, y: ey };
  }
  function footDepth(a, knee, L) { return Math.cos(a) * L * 0.52 + Math.cos(a - knee) * L * 0.5; }
  function ball(g, x, y, r, col) { g.fillStyle = OUT; g.beginPath(); g.arc(x, y, r + 1.5, 0, PI * 2); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fill(); }
  function shoe(g, x, y, col) {
    g.fillStyle = OUT; rr(g, x - 10.5, y - 5.5, 27, 13, 6); g.fill();
    g.fillStyle = col; rr(g, x - 9, y - 4, 24, 10, 5); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(x - 8, y + 3, 22, 2);
  }

  function dims(ch) {
    const b = ch.build;
    return {
      leg: b === 'small' ? 44 : (b === 'big' ? 50 : 54),
      torsoH: b === 'small' ? 44 : (b === 'big' ? 54 : 52),
      torsoW: b === 'small' ? 40 : (b === 'big' ? 64 : 46),
      arm: b === 'small' ? 40 : 46,
      headR: 40
    };
  }

  /* Pose targets from a name and time. Angles in radians; knee/elbow = bend amount. */
  const NUMK = ['legA', 'legB', 'kneeA', 'kneeB', 'armA', 'armB', 'elbA', 'elbB', 'bob', 'tilt', 'lean', 'breathe'];
  function pose(name, t, k) {
    const p = { legA: 0.08, legB: -0.08, kneeA: 0.06, kneeB: 0.06, armA: 0.18, armB: -0.15, elbA: 0.25, elbB: 0.2, bob: 0, tilt: 0, lean: 0, breathe: 1, mood: 'normal', ground: true, ph: 0 };
    if (name === 'idle') { const b = Math.sin(t * 0.08); p.bob = b * 1.2; p.armA = 0.16 + b * 0.04; p.armB = -0.13 - b * 0.04; p.tilt = Math.sin(t * 0.03) * 0.05; p.breathe = 1 + b * 0.02; }
    else if (name === 'run') {
      const ph = t * 0.38, sn = Math.sin(ph), c = Math.cos(ph);
      p.ph = ph;
      p.legA = sn * 0.72; p.kneeA = 0.12 + 1.05 * Math.max(0, c);
      p.legB = -sn * 0.72; p.kneeB = 0.12 + 1.05 * Math.max(0, -c);
      p.armA = -sn * 0.85; p.elbA = 1.15 + sn * 0.15; p.armB = sn * 0.85; p.elbB = 1.15 - sn * 0.15;
      p.bob = -Math.abs(c) * 1.5; p.lean = 0.12; p.tilt = sn * 0.04; p.mood = 'focus';
    }
    else if (name === 'jump') { p.legA = 0.95; p.kneeA = 1.5; p.legB = 0.25; p.kneeB = 1.05; p.armA = 2.6; p.elbA = 0.35; p.armB = 2.25; p.elbB = 0.5; p.mood = 'happy'; p.ground = false; }
    else if (name === 'fall') { const f = Math.sin(t * 0.5); p.legA = 0.9 + f * 0.3; p.kneeA = 0.6; p.legB = -0.8 - f * 0.3; p.kneeB = 0.9; p.armA = 2.7 + f * 0.4; p.elbA = 0.4; p.armB = -2.5 - f * 0.4; p.elbB = 0.4; p.mood = 'shock'; p.ground = false; }
    else if (name === 'stun') { p.tilt = Math.sin(t * 0.15) * 0.2; p.lean = Math.sin(t * 0.15) * 0.07; p.mood = 'dizzy'; p.armA = 0.6; p.armB = -0.6; p.elbA = 0.6; p.elbB = 0.6; p.kneeA = 0.25; p.kneeB = 0.2; p.bob = Math.sin(t * 0.1) * 1.5; }
    else if (name === 'win') {
      const w = Math.sin(t * 0.3), air = Math.abs(Math.sin(t * 0.15));
      p.armA = 2.7 + w * 0.25; p.elbA = 0.3 + w * 0.2; p.armB = 2.5 - w * 0.25; p.elbB = 0.3 - w * 0.2;
      p.bob = -air * 10; p.legA = 0.1 + air * 0.3; p.kneeA = 0.1 + air * 0.5; p.kneeB = 0.1 + air * 0.4; p.mood = 'happy';
    }
    else if (name === 'sad') { p.armA = 0.04; p.armB = -0.04; p.elbA = 0.1; p.elbB = 0.1; p.tilt = 0.25; p.lean = 0.1; p.mood = 'sad'; p.kneeA = 0.15; p.kneeB = 0.15; p.breathe = 0.97; }
    else if (name === 'duck') { p.legA = 1.25; p.kneeA = 2.3; p.legB = 0.7; p.kneeB = 2.0; p.armA = 2.9; p.elbA = 1.2; p.armB = 2.7; p.elbB = 1.3; p.lean = 0.15; p.mood = 'shock'; }
    else if (name === 'throw') { const kk = k || 0; p.armA = -1.6 + kk * 3.8; p.elbA = kk < 0.5 ? 1.4 - kk * 2 : 0.4; p.armB = -0.4 + kk * 0.6; p.elbB = 0.8; p.legA = 0.35; p.kneeA = 0.2; p.legB = -0.35; p.kneeB = 0.25; p.lean = -0.08 + kk * 0.2; p.mood = 'focus'; }
    else if (name === 'climb') { const sn = Math.sin(t * 0.3), c = Math.cos(t * 0.3); p.legA = 0.35 + sn * 0.5; p.kneeA = 0.5 + 0.6 * Math.max(0, c); p.legB = 0.35 - sn * 0.5; p.kneeB = 0.5 + 0.6 * Math.max(0, -c); p.armA = 0.7 - sn * 0.6; p.elbA = 0.9; p.armB = 0.7 + sn * 0.6; p.elbB = 0.9; p.lean = 0.2; p.bob = -Math.abs(c) * 2; p.mood = 'focus'; }
    return p;
  }

  /* Per-character memory so poses blend smoothly, the body leans with speed,
     clothes sway, and landings squash. Matched each frame by canvas + character + nearest position. */
  let pass = 0;
  const memo = new WeakMap();
  function beginFrame() { pass++; }
  function instFor(g, o) {
    let list = memo.get(g); if (!list) { list = []; memo.set(g, list); }
    for (let i = list.length - 1; i >= 0; i--) if (pass - list[i].pass > 8) list.splice(i, 1);
    const s = o.s || 1; let best = null, bd = 1e9;
    for (let i = 0; i < list.length; i++) { const e = list[i]; if (e.id !== o.ch.id) continue; const d = Math.abs(e.x - o.x) + Math.abs(e.y - o.y); if (d < bd) { bd = d; best = e; } }
    if (best && bd < 170 * s) return best;
    const e = { id: o.ch.id, x: o.x, y: o.y, pass: pass, fresh: true, P: null, from: null, w: 1, name: null, vx: 0, sq: 0, st: 0, sway: 0, swayV: 0, hipH: null, puffs: [], lastSn: 0 };
    list.push(e);
    return e;
  }

  /* Face inside a circle. face = Image/canvas (square crop) or null for the drawn face. */
  function drawFace(g, ch, face, cx, cy, r, mood, t) {
    g.save();
    g.beginPath(); g.arc(cx, cy, r, 0, PI * 2); g.closePath();
    g.save(); g.clip();
    if (face) {
      g.drawImage(face, cx - r, cy - r, r * 2, r * 2);
      if (mood === 'shock' || mood === 'dizzy') { g.fillStyle = 'rgba(120,160,255,0.18)'; g.fillRect(cx - r, cy - r, r * 2, r * 2); }
      if (mood === 'happy') { g.fillStyle = 'rgba(255,220,120,0.12)'; g.fillRect(cx - r, cy - r, r * 2, r * 2); }
    } else {
      drawCartoonFace(g, ch, cx, cy, r, mood, t || 0);
    }
    g.restore();
    g.lineWidth = Math.max(2, r * 0.09); g.strokeStyle = '#ffffff';
    g.beginPath(); g.arc(cx, cy, r, 0, PI * 2); g.stroke();
    g.lineWidth = Math.max(1, r * 0.035); g.strokeStyle = 'rgba(0,0,0,0.55)';
    g.beginPath(); g.arc(cx, cy, r + r * 0.06, 0, PI * 2); g.stroke();
    g.restore();
  }

  function drawCartoonFace(g, ch, cx, cy, r, mood, t) {
    const c = ch.colors, id = ch.id;
    g.fillStyle = c.skin; g.fillRect(cx - r, cy - r, r * 2, r * 2);
    g.fillStyle = 'rgba(0,0,0,0.07)'; g.beginPath(); g.arc(cx + r * 0.3, cy + r * 0.2, r, 0, PI * 2); g.fill();
    // hair
    g.fillStyle = c.hair;
    if (id === 'tauji') { g.beginPath(); g.arc(cx, cy - r * 0.2, r * 1.02, PI * 1.05, PI * 1.95); g.fill(); }
    else if (id === 'dolly') { g.beginPath(); g.arc(cx, cy - r * 0.15, r * 1.05, PI * 0.95, PI * 2.05); g.fill(); g.fillRect(cx - r, cy - r * 0.2, r * 0.25, r * 1.2); g.fillRect(cx + r * 0.75, cy - r * 0.2, r * 0.25, r * 1.2); }
    else if (id === 'chhotu') { g.beginPath(); g.moveTo(cx - r, cy - r * 0.25); for (let i = 0; i <= 8; i++) { const a = PI + i * PI / 8; g.lineTo(cx + Math.cos(a) * r * (i % 2 ? 1.12 : 0.92), cy - r * 0.2 + Math.sin(a) * r * (i % 2 ? 1.12 : 0.92)); } g.closePath(); g.fill(); }
    else { g.beginPath(); g.arc(cx, cy - r * 0.25, r * 1.0, PI * 1.08, PI * 1.92); g.fill(); }
    // eyes
    const ey = cy - r * 0.08, ex = r * 0.34;
    if (mood === 'dizzy' || mood === 'shock') {
      g.strokeStyle = '#111'; g.lineWidth = r * 0.07;
      [-1, 1].forEach(function (s) {
        const x = cx + s * ex;
        if (mood === 'dizzy') { g.beginPath(); g.arc(x, ey, r * 0.1, 0, PI * 1.6); g.stroke(); }
        else { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, ey, r * 0.16, 0, PI * 2); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(x, ey, r * 0.06, 0, PI * 2); g.fill(); }
      });
    } else {
      const blink = (t + id.length * 13) % 170 < 5;
      [-1, 1].forEach(function (s) {
        const x = cx + s * ex;
        g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, ey, r * 0.13, blink ? r * 0.02 : r * 0.15, 0, 0, PI * 2); g.fill();
        if (!blink) {
          const lx = Math.sin(t * 0.013 + id.length) * r * 0.025;
          g.fillStyle = '#2b1b12'; g.beginPath(); g.arc(x + r * 0.03 + lx, ey + r * 0.02, r * 0.075, 0, PI * 2); g.fill();
          g.fillStyle = '#fff'; g.beginPath(); g.arc(x + r * 0.06 + lx, ey - r * 0.02, r * 0.025, 0, PI * 2); g.fill();
        }
      });
      g.strokeStyle = c.hair === '#eeeeee' ? '#bdbdbd' : c.hair; g.lineWidth = r * 0.07; g.lineCap = 'round';
      const brow = mood === 'focus' ? 0.12 : (mood === 'sad' ? -0.12 : 0);
      [-1, 1].forEach(function (s) { g.beginPath(); g.moveTo(cx + s * ex - r * 0.14, ey - r * 0.27 - s * brow * r * 0); g.lineTo(cx + s * ex + r * 0.14, ey - r * 0.27 + (s < 0 ? brow : -brow) * r); g.stroke(); });
    }
    // cheeks
    if (mood !== 'sad') { g.fillStyle = 'rgba(255,90,90,0.16)'; [-1, 1].forEach(function (s2) { g.beginPath(); g.ellipse(cx + s2 * r * 0.5, cy + r * 0.25, r * 0.14, r * 0.09, 0, 0, PI * 2); g.fill(); }); }
    // nose
    g.fillStyle = shade(c.skin, -25); g.beginPath(); g.ellipse(cx, cy + r * 0.12, r * 0.08, r * 0.11, 0, 0, PI * 2); g.fill();
    // moustache
    if (id === 'pehelwan' || id === 'tauji') {
      g.fillStyle = id === 'tauji' ? '#f5f5f5' : '#1b1b1b';
      g.beginPath(); g.ellipse(cx - r * 0.2, cy + r * 0.3, r * 0.25, r * 0.08, 0.25, 0, PI * 2); g.ellipse(cx + r * 0.2, cy + r * 0.3, r * 0.25, r * 0.08, -0.25, 0, PI * 2); g.fill();
    }
    // mouth
    g.fillStyle = '#6d1f1f'; g.strokeStyle = '#4a1010'; g.lineWidth = r * 0.06;
    const my = cy + r * 0.48;
    if (mood === 'happy') { g.beginPath(); g.arc(cx, my - r * 0.1, r * 0.25, 0.1 * PI, 0.9 * PI); g.fill(); }
    else if (mood === 'shock') { g.beginPath(); g.ellipse(cx, my, r * 0.12, r * 0.16, 0, 0, PI * 2); g.fill(); }
    else if (mood === 'sad') { g.beginPath(); g.arc(cx, my + r * 0.12, r * 0.18, 1.15 * PI, 1.85 * PI); g.stroke(); }
    else { g.beginPath(); g.arc(cx, my - r * 0.12, r * 0.2, 0.2 * PI, 0.8 * PI); g.stroke(); }
    if (id === 'dolly') { g.fillStyle = '#d50000'; g.beginPath(); g.arc(cx, cy - r * 0.32, r * 0.06, 0, PI * 2); g.fill(); }
  }

  function drawHeadwear(g, ch, cx, cy, r, sway) {
    const id = ch.id, c = ch.colors; sway = sway || 0;
    if (id === 'tauji') { // turban (pagdi) with a tail that swings
      g.save(); g.translate(cx + r * 0.72, cy - r * 0.9); g.rotate(0.6 + sway * 1.6);
      g.fillStyle = shade(c.accent, -20); g.beginPath(); g.ellipse(0, r * 0.18, r * 0.2, r * 0.38, 0, 0, PI * 2); g.fill();
      g.restore();
      g.fillStyle = c.accent;
      g.beginPath(); g.ellipse(cx, cy - r * 0.78, r * 1.05, r * 0.42, 0, PI, PI * 2); g.fill();
      g.fillStyle = shade(c.accent, -30);
      for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(cx, cy - r * 0.8 - i * r * 0.12, r * (1.0 - i * 0.15), r * 0.12, -0.05, PI, PI * 2); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.ellipse(cx - r * 0.35, cy - r * 1.02, r * 0.28, r * 0.07, -0.2, 0, PI * 2); g.fill();
    } else if (id === 'rinku') { // cap
      g.fillStyle = c.accent; g.beginPath(); g.arc(cx, cy - r * 0.62, r * 0.78, PI, PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.22)'; g.beginPath(); g.ellipse(cx - r * 0.3, cy - r * 1.05, r * 0.25, r * 0.08, -0.3, 0, PI * 2); g.fill();
      g.fillStyle = shade(c.accent, -40); rr(g, cx - r * 0.1, cy - r * 0.68, r * 1.05, r * 0.16, r * 0.08); g.fill();
      g.fillStyle = c.shirt; g.beginPath(); g.arc(cx, cy - r * 0.95, r * 0.18, 0, PI * 2); g.fill();
    }
  }

  /* o: { ch, face, x, y, s, pose, t, facing, k, rot, alpha, shadow, wet, muddy, holding } */
  function drawCharacter(g, o) {
    const ch = o.ch, c = ch.colors, D = dims(ch), id = ch.id;
    const name = o.pose || 'idle', t = o.t || 0;
    const T = pose(name, t, o.k);
    const s = o.s || 1, facing = o.facing || 1;
    const e = instFor(g, o);

    // ---- motion memory: blend between poses, speed, springs
    if (!e.fresh && e.pass !== pass) {
      const vx = (o.x - e.x) / s;
      if (Math.abs(vx) < 40) e.vx = lerp(e.vx, clamp(vx, -10, 10), 0.3);   // bigger jumps = teleport, ignore
      else e.vx *= 0.5;
    }
    if (e.name !== name) {
      if (e.P && !e.fresh) { e.from = e.P; e.w = 0; }
      if ((e.name === 'jump' || e.name === 'fall') && T.ground) e.sq = 1;
      if (name === 'jump' && e.name && e.name !== 'fall') e.st = 1;
      e.name = name;
    }
    let P = T;
    if (e.from && e.w < 1) {
      e.w = Math.min(1, e.w + 0.14);
      const k = e.w * e.w * (3 - 2 * e.w);
      P = Object.assign({}, T);
      NUMK.forEach(function (key) { P[key] = lerp(e.from[key], T[key], k); });
    }
    e.P = P;
    const swayT = clamp(-e.vx * 0.05, -0.45, 0.45) + (name === 'run' ? Math.sin(t * 0.38) * 0.06 : 0) + (name === 'win' ? Math.sin(t * 0.3) * 0.1 : 0);
    e.swayV += (swayT - e.sway) * 0.12; e.swayV *= 0.84; e.sway += e.swayV;
    e.sq *= 0.8; e.st *= 0.82;
    const sx = 1 + 0.14 * e.sq - 0.07 * e.st, sy = 1 - 0.13 * e.sq + 0.1 * e.st;
    const L = D.leg;
    const hipTarget = P.ground ? Math.max(footDepth(P.legA, P.kneeA, L), footDepth(P.legB, P.kneeB, L)) + 6 : L + 6;
    e.hipH = e.hipH === null || e.fresh ? hipTarget : lerp(e.hipH, hipTarget, 0.35);
    const lean = clamp(P.lean + clamp(e.vx * 0.012, -0.12, 0.12) * facing, -0.4, 0.4);

    // dust puffs where the feet hit the ground while running
    if (name === 'run' && o.shadow !== false) {
      const sn = Math.sin(T.ph);
      if (e.lastSn !== 0 && (sn > 0) !== (e.lastSn > 0) && Math.abs(e.vx) > 0.6 && e.puffs.length < 8) e.puffs.push({ x: o.x - facing * 8 * s, y: o.y, r: 5 * s, life: 1 });
      e.lastSn = sn;
    }
    if (e.puffs.length) {
      g.save();
      for (let i = e.puffs.length - 1; i >= 0; i--) {
        const pf = e.puffs[i];
        if (e.pass !== pass) { pf.life -= 0.06; pf.r += 0.6 * s; }
        if (pf.life <= 0) { e.puffs.splice(i, 1); continue; }
        g.globalAlpha = (o.alpha !== undefined ? o.alpha : 1) * pf.life * 0.45;
        g.fillStyle = '#e8ddd5'; g.beginPath(); g.arc(pf.x, pf.y - pf.r * 0.5, pf.r, 0, PI * 2); g.arc(pf.x - facing * pf.r * 0.9, pf.y - pf.r * 0.3, pf.r * 0.7, 0, PI * 2); g.fill();
      }
      g.restore();
    }
    e.x = o.x; e.y = o.y; e.pass = pass; e.fresh = false;

    g.save();
    if (o.alpha !== undefined) g.globalAlpha = o.alpha;
    g.translate(o.x, o.y);
    g.scale(s, s);
    if (o.shadow !== false) {
      const lift = clamp((hipTarget - e.hipH) * 0.02, -0.2, 0.2);
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.beginPath(); g.ellipse(0, 2, 34 * sx * (1 - lift), 8.5, 0, 0, PI * 2); g.fill();
    }
    if (o.rot) g.rotate(o.rot);
    g.scale(sx, sy);
    g.translate(0, -e.hipH + P.bob);        // origin = hip centre from here on

    const torsoTop = -D.torsoH, shY = torsoTop + 10;
    const extra = (id === 'dolly' || id === 'tauji') ? 22 : 0;
    const legCol = id === 'chhotu' ? c.skin : c.pants;
    const armCol = id === 'pehelwan' ? c.skin : c.shirt;
    const sway = e.sway;

    g.save();
    g.scale(facing, 1);
    // --- leaned upper body, part 1 (things behind the body)
    g.save(); g.rotate(lean); g.scale(1, P.breathe);
    if (id === 'chhotu') { g.save(); g.translate(-D.torsoW / 2 - 6, torsoTop + 6); g.rotate(-sway * 0.5); g.fillStyle = OUT; rr(g, -11.5, -1.5, 23, 37, 7); g.fill(); g.fillStyle = '#1565c0'; rr(g, -10, 0, 20, 34, 6); g.fill(); g.fillStyle = '#0d47a1'; g.fillRect(-8, 8, 16, 4); g.restore(); }
    if (id === 'rinku') { g.save(); g.translate(-D.torsoW / 2 - 10, torsoTop - 4 + Math.abs(Math.sin(t * 0.19)) * (name === 'run' ? 2 : 0)); g.rotate(-sway * 0.35); g.fillStyle = OUT; rr(g, -17.5, -1.5, 35, 43, 5); g.fill(); g.fillStyle = '#ff8f00'; rr(g, -16, 0, 32, 40, 4); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 9px Arial'; g.textAlign = 'center'; g.fillText('FOOD', 0, 24); g.restore(); }
    if (id === 'dolly') { // dupatta flowing behind
      g.strokeStyle = shade(c.shirt2, -15); g.lineWidth = 9; g.lineCap = 'round';
      g.beginPath(); g.moveTo(D.torsoW / 2 - 8, torsoTop + 4); g.quadraticCurveTo(-D.torsoW / 2 - 6 + sway * 30, torsoTop + 20, -D.torsoW / 2 - 12 + sway * 60, torsoTop + 56 - Math.abs(sway) * 18); g.stroke();
    }
    const handB = seg2(g, -D.torsoW / 2 + 8, shY, P.armB, D.arm * 0.5, P.armB + P.elbB, D.arm * 0.5, 11, shade(armCol, -30));
    ball(g, handB.x, handB.y, 7, shade(c.skin, -20));
    if (id === 'tauji') { g.strokeStyle = OUT; g.lineWidth = 7; g.beginPath(); g.moveTo(handB.x, handB.y - 10); g.lineTo(handB.x + 4, handB.y + 46); g.stroke(); g.strokeStyle = '#6d4c41'; g.lineWidth = 5; g.beginPath(); g.moveTo(handB.x, handB.y - 10); g.lineTo(handB.x + 4, handB.y + 46); g.stroke(); }
    g.restore();
    // --- legs (not leaned)
    const footB = seg2(g, -8, 0, P.legB, L * 0.52, P.legB - P.kneeB, L * 0.5, 14, shade(legCol, -25));
    shoe(g, footB.x, footB.y, shade(c.shoes, -15));
    const footA = seg2(g, 8, 0, P.legA, L * 0.52, P.legA - P.kneeA, L * 0.5, 14, legCol);
    shoe(g, footA.x, footA.y, c.shoes);
    // --- leaned upper body, part 2
    g.save(); g.rotate(lean); g.scale(1, P.breathe);
    if (id === 'chhotu') { g.fillStyle = c.pants; rr(g, -D.torsoW / 2 + 2, -6, D.torsoW - 4, 22, 6); g.fill(); }
    if (id === 'pehelwan') { g.fillStyle = c.pants; rr(g, -D.torsoW / 2, -8, D.torsoW, 26, 8); g.fill(); g.fillStyle = c.accent; g.fillRect(-D.torsoW / 2, -8, D.torsoW, 6); }
    // torso with soft light from top-left and an outline
    const grd = g.createLinearGradient(-D.torsoW / 2, torsoTop, D.torsoW / 2, extra);
    grd.addColorStop(0, shade(c.shirt, 22)); grd.addColorStop(1, shade(c.shirt, -22));
    rr(g, -D.torsoW / 2, torsoTop, D.torsoW, D.torsoH + extra, 14);
    g.fillStyle = grd; g.fill(); g.lineWidth = 2.5; g.strokeStyle = OUT; g.stroke();
    if (extra) { // kurta hem sways a little
      g.fillStyle = shade(c.shirt, -28); g.beginPath();
      g.moveTo(-D.torsoW / 2 + 4, extra - 4); g.quadraticCurveTo(sway * 20, extra + 4, D.torsoW / 2 - 4, extra - 4); g.lineTo(D.torsoW / 2 - 4, extra - 1); g.quadraticCurveTo(sway * 20, extra + 7, -D.torsoW / 2 + 4, extra - 1); g.closePath(); g.fill();
    }
    if (id === 'pehelwan') {
      g.fillStyle = c.skin; g.beginPath(); g.ellipse(0, torsoTop + 4, D.torsoW * 0.3, 10, 0, 0, PI); g.fill();
      g.strokeStyle = c.shirt2; g.lineWidth = 2; g.beginPath(); g.moveTo(-12, torsoTop + 20); g.lineTo(12, torsoTop + 20); g.stroke();
    } else if (id === 'chhotu') {
      g.fillStyle = c.shirt2; g.beginPath(); g.moveTo(-4, torsoTop + 4); g.lineTo(4, torsoTop + 4); g.lineTo(7 + sway * 6, torsoTop + 30); g.lineTo(sway * 8, torsoTop + 36); g.lineTo(-7 + sway * 6, torsoTop + 30); g.closePath(); g.fill();
      g.fillStyle = '#ffffff'; g.fillRect(-D.torsoW / 2 + 4, torsoTop + 12, 10, 3);
    } else if (id === 'dolly') {
      g.fillStyle = c.shirt2; g.beginPath(); g.moveTo(-D.torsoW / 2, torsoTop + 6); g.quadraticCurveTo(0, torsoTop + 26, D.torsoW / 2, torsoTop + 6); g.lineTo(D.torsoW / 2, torsoTop + 14); g.quadraticCurveTo(0, torsoTop + 34, -D.torsoW / 2, torsoTop + 14); g.closePath(); g.fill();
      g.fillStyle = shade(c.shirt, -30); for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(-12 + i * 8, torsoTop + D.torsoH + 14, 2, 0, PI * 2); g.fill(); }
    } else if (id === 'tauji') {
      g.fillStyle = c.shirt2; g.beginPath(); g.moveTo(-D.torsoW / 2, torsoTop + 2); g.lineTo(D.torsoW / 2, torsoTop + 2); g.lineTo(D.torsoW / 2 + 4, torsoTop + 30); g.lineTo(-D.torsoW / 2 - 4 - sway * 10, torsoTop + 22 + Math.abs(sway) * 6); g.closePath(); g.fill();
      g.fillStyle = '#bcaaa4'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(4, torsoTop + 32 + i * 9, 2, 0, PI * 2); g.fill(); }
    } else if (id === 'rinku') {
      g.fillStyle = c.shirt2; g.fillRect(-2, torsoTop + 4, 4, D.torsoH - 6);
      g.fillStyle = c.accent; g.fillRect(-D.torsoW / 2, torsoTop + 24, D.torsoW, 5);
    }
    // front arm
    const handA = seg2(g, D.torsoW / 2 - 8, shY, P.armA, D.arm * 0.5, P.armA + P.elbA, D.arm * 0.5, id === 'pehelwan' ? 14 : 12, armCol);
    ball(g, handA.x, handA.y, 8, c.skin);
    if (o.holding === 'balloon') { g.fillStyle = '#29b6f6'; g.beginPath(); g.ellipse(handA.x + 6, handA.y - 6, 10, 12, 0.3, 0, PI * 2); g.fill(); g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.arc(handA.x + 3, handA.y - 10, 3, 0, PI * 2); g.fill(); }
    // neck
    g.fillStyle = shade(c.skin, -15); g.fillRect(-7, torsoTop - 8, 14, 12);
    g.restore();
    g.restore();

    // head: follows the leaned neck, never mirrored so the photo stays readable
    const hy = (torsoTop - D.headR + 6) * P.breathe;
    const hx = facing * (-hy * Math.sin(lean)), hyy = hy * Math.cos(lean);
    g.save();
    g.translate(hx, hyy);
    g.rotate((P.tilt + lean * 0.4) * facing);
    drawFace(g, ch, o.face, 0, 0, D.headR, P.mood, t);
    drawHeadwear(g, ch, 0, 0, D.headR, sway * facing);
    if (name === 'stun') {
      for (let i = 0; i < 3; i++) { const a = t * 0.15 + i * 2.1; g.fillStyle = '#ffeb3b'; star(g, Math.cos(a) * 46, -D.headR - 8 + Math.sin(a) * 10, 8); }
    }
    if (o.wet) { g.fillStyle = 'rgba(66,165,245,0.8)'; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(-24 + i * 22, -D.headR * 0.2 + (t * 2 + i * 13) % 40, 3, 6, 0, 0, PI * 2); g.fill(); } }
    if (o.muddy) { g.fillStyle = 'rgba(93,64,55,0.85)'; [[-20, -10, 12], [14, 8, 14], [-6, 22, 10], [22, -22, 9]].forEach(function (m) { g.beginPath(); g.arc(m[0], m[1], m[2], 0, PI * 2); g.fill(); }); }
    g.restore();
    g.restore();
  }

  function star(g, x, y, r) {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, rad = i % 2 ? r * 0.45 : r; if (i === 0) g.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); else g.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
    g.closePath(); g.fill();
  }

  /* ---------- particles & floating text ---------- */
  const parts = [], texts = [];
  const PCOL = { drop: ['#64b5f6', '#90caf9', '#e3f2fd'], mud: ['#5d4037', '#6d4c41', '#4e342e'], shard: ['#bf6a3d', '#a1522a', '#d9895b'], dust: ['#d7ccc8', '#bcaaa4'],
    confetti: ['#ff4081', '#ffd54f', '#69f0ae', '#40c4ff', '#ff6e40', '#e040fb'], paper: ['#fff8e1', '#ffe0b2', '#ffcc80'], star: ['#ffeb3b', '#fff59d'] };
  function burst(type, x, y, n, o) {
    o = o || {};
    const cols = PCOL[type] || ['#fff'];
    for (let i = 0; i < n; i++) {
      const a = (o.dir !== undefined ? o.dir : -PI / 2) + (Math.random() - 0.5) * (o.spread || PI * 1.2);
      const sp = (o.speed || 6) * (0.4 + Math.random() * 0.8);
      parts.push({ type: type, x: x + (Math.random() - 0.5) * (o.w || 10), y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: o.g !== undefined ? o.g : 0.35,
        life: (o.life || 45) * (0.6 + Math.random() * 0.6), t: 0, size: (o.size || 6) * (0.5 + Math.random()), color: cols[Math.floor(Math.random() * cols.length)], rot: Math.random() * PI, vr: (Math.random() - 0.5) * 0.4 });
    }
    if (parts.length > 600) parts.splice(0, parts.length - 600);
  }
  function text(str, x, y, color, big) { texts.push({ str: str, x: x, y: y, color: color || '#fff', t: 0, life: 70, big: !!big }); }
  function updateFx() {
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t++; p.vy += p.g; p.x += p.vx; p.y += p.vy; p.rot += p.vr; if (p.t > p.life) parts.splice(i, 1); }
    for (let i = texts.length - 1; i >= 0; i--) { const t = texts[i]; t.t++; if (t.t > t.life) texts.splice(i, 1); }
  }
  function drawFx(g) {
    parts.forEach(function (p) {
      const a = 1 - p.t / p.life;
      g.globalAlpha = Math.max(0, a);
      g.fillStyle = p.color;
      if (p.type === 'confetti' || p.type === 'shard' || p.type === 'paper') { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); g.restore(); }
      else if (p.type === 'star') star(g, p.x, p.y, p.size);
      else { g.beginPath(); g.arc(p.x, p.y, p.size, 0, PI * 2); g.fill(); }
    });
    g.globalAlpha = 1;
    texts.forEach(function (t) {
      const k = t.t / t.life;
      g.save(); g.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
      g.font = (t.big ? 64 : 36) + 'px "Bangers", Impact, sans-serif'; g.textAlign = 'center';
      g.lineWidth = t.big ? 10 : 7; g.strokeStyle = '#1a0033'; g.strokeText(t.str, t.x, t.y - k * 40);
      g.fillStyle = t.color; g.fillText(t.str, t.x, t.y - k * 40);
      g.restore();
    });
  }
  function clearFx() { parts.length = 0; texts.length = 0; }

  /* ---------- common props ---------- */
  function matka(g, x, y, s, rot) {
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(s || 1, s || 1);
    g.fillStyle = '#b8582e'; g.beginPath(); g.ellipse(0, 6, 26, 24, 0, 0, PI * 2); g.fill();
    g.fillStyle = '#9c4523'; rr(g, -13, -26, 26, 14, 4); g.fill();
    g.fillStyle = '#c96a3d'; rr(g, -16, -30, 32, 7, 3); g.fill();
    g.strokeStyle = '#fff3e0'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-22, 2); g.quadraticCurveTo(0, 12, 22, 2); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.ellipse(-9, -2, 6, 12, 0.3, 0, PI * 2); g.fill();
    g.restore();
  }
  function tyre(g, x, y, r, rot) {
    g.save(); g.translate(x, y); g.rotate(rot);
    g.fillStyle = '#1b1b1b'; g.beginPath(); g.arc(0, 0, r, 0, PI * 2); g.fill();
    g.fillStyle = '#9e9e9e'; g.beginPath(); g.arc(0, 0, r * 0.45, 0, PI * 2); g.fill();
    g.fillStyle = '#616161'; g.beginPath(); g.arc(0, 0, r * 0.18, 0, PI * 2); g.fill();
    g.strokeStyle = '#333'; g.lineWidth = 3;
    for (let i = 0; i < 10; i++) { const a = i * PI / 5; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62); g.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95); g.stroke(); }
    g.restore();
  }
  function balloon(g, x, y, s, col) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = col || '#29b6f6'; g.beginPath(); g.ellipse(0, 0, 14, 16, 0, 0, PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(-5, -6, 4, 5, 0.4, 0, PI * 2); g.fill();
    g.fillStyle = col || '#29b6f6'; g.beginPath(); g.moveTo(-3, 15); g.lineTo(3, 15); g.lineTo(0, 20); g.closePath(); g.fill();
    g.restore();
  }

  return { beginFrame: beginFrame, rr: rr, shade: shade, star: star, drawCharacter: drawCharacter, drawFace: drawFace, dims: dims,
    burst: burst, text: text, updateFx: updateFx, drawFx: drawFx, clearFx: clearFx, matka: matka, tyre: tyre, balloon: balloon };
})();
