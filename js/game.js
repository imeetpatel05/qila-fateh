/* =========================================================
   GAME — screens, players & photos, rounds, HUD, main loop.
   ========================================================= */
window.Q = window.Q || {};

(function () {
  'use strict';
  const $ = function (id) { return document.getElementById(id); };
  const A = Q.art;
  const canvas = $('game'), g = canvas.getContext('2d'), stageEl = $('stage');
  const W = 1280, H = 720;

  /* ---------------- storage ---------------- */
  function readJSON(k, fb) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } }
  function writeJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  const LS_SET = 'qf_settings_v1', LS_PLAYERS = 'qf_players_v1', LS_SCORES = 'qf_scores_v1';
  const settings = Object.assign({ sound: true, music: true, vibe: true, calm: false, welcomed: false, lastPlayer: null }, readJSON(LS_SET, {}));
  const DEBUG = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || /[?&]debug=1/.test(location.search);
  const LS_DAILY = 'qf_daily_v1';
  let pendingMode = 'normal';
  function saveSettings() { writeJSON(LS_SET, settings); }
  let players = readJSON(LS_PLAYERS, []);
  if (!Array.isArray(players)) players = [];
  function savePlayers() { return writeJSON(LS_PLAYERS, players); }
  Q.audio.setMuted(!settings.sound);
  $('logo').textContent = Q.GAME_NAME;
  document.title = Q.GAME_NAME + ' — Gali se Qile tak';

  /* ---------------- faces (dataURL → Image) ---------------- */
  const faceCache = new Map();
  function loadFace(url) {
    if (!url) return Promise.resolve(null);
    if (faceCache.has(url)) return Promise.resolve(faceCache.get(url));
    return new Promise(function (res) {
      const im = new Image();
      im.onload = function () { faceCache.set(url, im); res(im); };
      im.onerror = function () { res(null); };
      im.src = url;
    });
  }

  /* ---------------- layout ---------------- */
  let scale = 1, dprCap = 2;
  const fxc = $('fx'), fg = fxc.getContext('2d');
  const sysReduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let reduced = sysReduced;
  function fit() {
    const vw = window.innerWidth, vh = window.innerHeight;
    let w = vw, h = vw * 9 / 16;
    if (h > vh) { h = vh; w = vh * 16 / 9; }
    w = Math.floor(w); h = Math.floor(h);
    stageEl.style.width = w + 'px'; stageEl.style.height = h + 'px';
    stageEl.style.fontSize = (w / 1280 * 16) + 'px';
    const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    fxc.width = Math.round(w * Math.min(dpr, 1.5)); fxc.height = Math.round(h * Math.min(dpr, 1.5));
    scale = canvas.width / W;
  }
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', function () { setTimeout(fit, 250); });
  fit();

  let toastT = null;
  function toast(msg, ms) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, ms || 2600); }

  /* ---------------- screens ---------------- */
  let current = 'scr-title';
  function show(id) {
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('hidden', s.id !== id); });
    current = id;
    if (id === 'scr-title') { renderTitleBoard(); refreshDailyBtn(); }
    setTimeout(function () {
      const s = $(id); if (!s) return;
      const el = s.querySelector('[data-autofocus]') || s.querySelector('.btn-primary') || s.querySelector('.btn');
      if (el && !(id === 'scr-edit')) try { el.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }, 40);
  }
  function hideScreens() { document.querySelectorAll('.screen').forEach(function (s) { s.classList.add('hidden'); }); current = null; }
  document.querySelectorAll('[data-back]').forEach(function (b) { b.addEventListener('click', function () { Q.audio.play('click'); show('scr-' + b.getAttribute('data-back')); }); });

  /* ---------------- input ---------------- */
  const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    Space: 'action', KeyJ: 'action', KeyC: 'duck', ShiftLeft: 'duck', ShiftRight: 'duck',
    Digit1: 'k1', Digit2: 'k2', Digit3: 'k3', Digit4: 'k4', Numpad1: 'k1', Numpad2: 'k2', Numpad3: 'k3', Numpad4: 'k4' };
  const held = {}, pressed = {}, tHeld = {}, tPressed = {};
  let tap = null, aim = null;
  window.addEventListener('keydown', function (e) {
    Q.audio.unlock();
    if (e.target && e.target.tagName === 'INPUT' && e.target.type === 'text') return;
    const a = KEYMAP[e.code];
    if (a) { if (!e.repeat) { held[a] = true; pressed[a] = true; } if (phase === 'play' || phase === 'countdown') e.preventDefault(); }
    onMenuKey(e);
  });
  window.addEventListener('keyup', function (e) { const a = KEYMAP[e.code]; if (a) held[a] = false; });
  window.addEventListener('blur', function () { Object.keys(held).forEach(function (k) { held[k] = false; }); Object.keys(tHeld).forEach(function (k) { tHeld[k] = false; }); if (phase === 'play') pause(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && phase === 'play') pause(); });
  function toLogical(e) { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; }
  canvas.addEventListener('pointerdown', function (e) { Q.audio.unlock(); if (phase !== 'play') return; const p = toLogical(e); tap = p; aim = p; });
  canvas.addEventListener('pointermove', function (e) { if (phase !== 'play') return; if (e.pointerType === 'mouse' || e.buttons) aim = toLogical(e); });
  document.querySelectorAll('.tbtn').forEach(function (b) {
    const k = b.getAttribute('data-key');
    const down = function (e) { e.preventDefault(); e.stopPropagation(); tHeld[k] = true; tPressed[k] = true; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } };
    const up = function () { tHeld[k] = false; b.classList.remove('on'); };
    b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });
  function readInput() {
    const inp = {
      left: !!(held.left || tHeld.left), right: !!(held.right || tHeld.right), up: !!(held.up || tHeld.jump || tHeld.up || tHeld.walk), down: !!(held.down || tHeld.down),
      action: !!held.action, duck: !!(held.duck || tHeld.duck),
      pressed: { left: !!(pressed.left || tPressed.left), right: !!(pressed.right || tPressed.right), up: !!(pressed.up || tPressed.jump || tPressed.up || tPressed.walk), down: !!(pressed.down || tPressed.down),
        action: !!pressed.action, duck: !!(pressed.duck || tPressed.duck), k1: !!pressed.k1, k2: !!pressed.k2, k3: !!pressed.k3, k4: !!pressed.k4 },
      tap: tap, aim: aim
    };
    return inp;
  }
  function clearPressed() { Object.keys(pressed).forEach(function (k) { delete pressed[k]; }); Object.keys(tPressed).forEach(function (k) { delete tPressed[k]; }); tap = null; }
  function clearAllInput() { clearPressed(); Object.keys(held).forEach(function (k) { held[k] = false; }); Object.keys(tHeld).forEach(function (k) { tHeld[k] = false; }); aim = null; document.querySelectorAll('.tbtn.on').forEach(function (b) { b.classList.remove('on'); }); }
  const isTouch = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || ('ontouchstart' in window);

  /* ---------------- sound buttons ---------------- */
  function soundLabels() { const t = settings.sound ? '🔊 Sound: On' : '🔇 Sound: Off'; $('b-sound').textContent = t; $('p-sound').textContent = t; $('p-vibe').textContent = settings.vibe ? '📳 Vibration: On' : '📴 Vibration: Off'; $('p-vibe').classList.toggle('hidden', !isTouch || !navigator.vibrate); }
  function musicLabels() { const t = settings.music ? '🎵 Music: On' : '🎵 Music: Off'; $('b-music').textContent = t; $('p-music').textContent = t; }
  function toggleMusic() { settings.music = !settings.music; saveSettings(); Q.audio.unlock(); Q.audio.setMusic(settings.music); musicLabels(); Q.audio.play('click'); }
  $('b-music').addEventListener('click', toggleMusic); $('p-music').addEventListener('click', toggleMusic);
  function firstGesture() {
    Q.audio.unlock(); if (settings.music) Q.audio.setMusic(true);
    window.removeEventListener('pointerdown', firstGesture, true); window.removeEventListener('keydown', firstGesture, true);
  }
  window.addEventListener('pointerdown', firstGesture, true); window.addEventListener('keydown', firstGesture, true);
  function haptic(p) { if (!settings.vibe || !isTouch) return; try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* not allowed here */ } }
  $('p-vibe').addEventListener('click', function () { settings.vibe = !settings.vibe; saveSettings(); soundLabels(); haptic(30); });
  function toggleSound() { settings.sound = !settings.sound; saveSettings(); Q.audio.setMuted(!settings.sound); soundLabels(); if (settings.sound) Q.audio.play('click'); }
  $('b-sound').addEventListener('click', toggleSound); $('p-sound').addEventListener('click', toggleSound);
  soundLabels();

  /* ================= PLAYERS ================= */
  function drawPlayerIcon(cv, p) {
    const c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height);
    const ch = Q.CHARACTERS[p.char] || Q.CHARACTERS.pehelwan;
    loadFace(p.face).then(function (im) {
      c.clearRect(0, 0, cv.width, cv.height);
      A.drawFace(c, ch, im, cv.width / 2, cv.height / 2, cv.width * 0.42, 'happy', 0);
    });
  }
  function renderPlayers() {
    const grid = $('player-grid'); grid.innerHTML = '';
    players.forEach(function (p) {
      const d = document.createElement('div'); d.className = 'pcard';
      const cv = document.createElement('canvas'); cv.width = 120; cv.height = 120; d.appendChild(cv); drawPlayerIcon(cv, p);
      const b = document.createElement('b'); b.textContent = p.name; d.appendChild(b);
      const s = document.createElement('small'); s.textContent = (Q.CHARACTERS[p.char] || {}).name || ''; d.appendChild(s);
      if (p.best) { const bs = document.createElement('span'); bs.className = 'best'; bs.textContent = '🏅 Best: ' + Number(p.best).toLocaleString('en-IN'); d.appendChild(bs); }
      const acts = document.createElement('div'); acts.className = 'acts';
      const play = document.createElement('button'); play.className = 'btn btn-primary small'; play.textContent = '▶ Play';
      play.addEventListener('click', function () { Q.audio.play('confirm'); startRun(p); });
      const edit = document.createElement('button'); edit.className = 'btn small'; edit.textContent = '✎ Edit';
      edit.addEventListener('click', function () { Q.audio.play('click'); openEditor(p); });
      const del = document.createElement('button'); del.className = 'btn btn-ghost small'; del.textContent = '🗑'; del.title = 'Delete player'; del.setAttribute('aria-label', 'Delete ' + p.name);
      del.addEventListener('click', function () {
        if (del.dataset.confirm === '1') {
          players = players.filter(function (x) { return x.id !== p.id; }); savePlayers();
          if (settings.lastPlayer === p.id) { settings.lastPlayer = null; saveSettings(); }
          renderPlayers(); toast(p.name + ' deleted.');
        } else { del.dataset.confirm = '1'; del.textContent = 'Sure?'; setTimeout(function () { del.dataset.confirm = ''; del.textContent = '🗑'; }, 3000); }
      });
      acts.appendChild(play); acts.appendChild(edit); acts.appendChild(del); d.appendChild(acts);
      grid.appendChild(d);
    });
    if (players.length < 8) {
      const n = document.createElement('button'); n.className = 'pcard new'; n.type = 'button';
      n.innerHTML = '<span>＋</span>New player';
      n.addEventListener('click', function () { Q.audio.play('click'); openEditor(null); });
      grid.appendChild(n);
    }
  }
  $('b-players').addEventListener('click', function () { Q.audio.play('click'); renderPlayers(); show('scr-players'); });
  function choosePlayer(mode) {
    pendingMode = mode;
    $('pl-title').textContent = mode === 'daily' ? '📅 Daily Challenge — who is playing?' : "Who's playing?";
    if (!players.length) { openEditor(null); return; }
    renderPlayers(); show('scr-players');
  }
  $('b-play').addEventListener('click', function () { Q.audio.play('confirm'); choosePlayer('normal'); });
  $('b-daily').addEventListener('click', function () { Q.audio.play('confirm'); choosePlayer('daily'); });
  $('b-players').addEventListener('click', function () { pendingMode = 'normal'; $('pl-title').textContent = "Who's playing?"; }, true);
  function dailyLog() { const d = readJSON(LS_DAILY, {}); return d && typeof d === 'object' ? d : {}; }
  function dailyPlayed(p) { const d = dailyLog()[Q.todayIST()]; return d && d[p.name.toLowerCase()] !== undefined ? d[p.name.toLowerCase()] : null; }
  function markDaily(p, score) { const all = dailyLog(), day = Q.todayIST(); const keep = {}; keep[day] = all[day] || {}; if (keep[day][p.name.toLowerCase()] === undefined) keep[day][p.name.toLowerCase()] = score; writeJSON(LS_DAILY, keep); }
  function refreshDailyBtn() {
    const lp = players.find(function (p) { return p.id === settings.lastPlayer; });
    const done = lp ? dailyPlayed(lp) : null;
    const d = Q.todayIST().split('-');
    $('b-daily').classList.toggle('done', done !== null);
    $('daily-sub').textContent = done !== null ? '✓ ' + lp.name + ' played today: ' + Number(done).toLocaleString('en-IN') + ' · replay = practice' : 'Same layout for everyone · ' + d[2] + '-' + d[1] + '-' + d[0];
  }

  /* ---------------- editor ---------------- */
  const ed = { editing: null, char: 'pehelwan', face: null, faceImg: null, cards: [] };
  const charRow = $('char-row');
  Q.CHAR_ORDER.forEach(function (id) {
    const ch = Q.CHARACTERS[id];
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ccard';
    b.setAttribute('aria-label', ch.name + ': ' + ch.tag);
    const cv = document.createElement('canvas'); cv.width = 130; cv.height = 150; b.appendChild(cv);
    const n = document.createElement('div'); n.className = 'n'; n.textContent = ch.name; b.appendChild(n);
    const st = document.createElement('div'); st.className = 'stats';
    [['Speed', ch.stats.speed], ['Jump', ch.stats.jump], ['Luck', ch.stats.luck], ['Aim', ch.stats.aim]].forEach(function (s) {
      const l = document.createElement('span'); l.textContent = s[0];
      const i = document.createElement('i'); const f = document.createElement('b'); f.style.width = (s[1] * 20) + '%'; i.appendChild(f);
      st.appendChild(l); st.appendChild(i);
    });
    b.appendChild(st);
    b.addEventListener('click', function () { ed.char = id; Q.audio.play('click'); refreshEditor(); });
    charRow.appendChild(b);
    ed.cards.push({ el: b, cv: cv, id: id });
  });

  Q.faceEditor.init($('face-edit'), $('face-zoom'), function (url) {
    ed.face = url;
    loadFace(url).then(function (im) { if (ed.face === url) { ed.faceImg = im; refreshEditor(); } });
  });

  function refreshEditor() {
    const ch = Q.CHARACTERS[ed.char];
    $('ed-charname').textContent = ch.name; $('ed-tag').textContent = ch.tag; $('ed-best').textContent = Q.CHAR_BEST[ch.id] || '';
    ed.cards.forEach(function (c) {
      c.el.classList.toggle('active', c.id === ed.char);
      const x = c.cv.getContext('2d'); x.clearRect(0, 0, c.cv.width, c.cv.height);
      A.drawCharacter(x, { ch: Q.CHARACTERS[c.id], face: ed.faceImg, x: 65, y: 146, s: 0.62, pose: 'idle', t: 0, shadow: false });
    });
    drawPreview();
  }
  let previewT = 0;
  function drawPreview() {
    const cv = $('ed-preview'), x = cv.getContext('2d');
    x.clearRect(0, 0, cv.width, cv.height);
    A.drawCharacter(x, { ch: Q.CHARACTERS[ed.char], face: ed.faceImg, x: 180, y: 420, s: 1.6, pose: 'idle', t: previewT });
  }

  function openEditor(p) {
    ed.editing = p;
    $('ed-title').textContent = p ? 'Edit ' + p.name : 'New player';
    $('ed-name').value = p ? p.name : '';
    $('ed-pin').value = p && p.pin ? p.pin : '';
    $('pin-need').textContent = Q.net.online ? '(4 digits, needed online)' : '(optional offline)';
    $('ed-err').textContent = '';
    ed.char = p ? p.char : Q.CHAR_ORDER[players.length % Q.CHAR_ORDER.length];
    ed.face = p ? p.face : null; ed.faceImg = null;
    $('face-cam').value = ''; $('face-file').value = '';
    Q.faceEditor.loadDataURL(ed.face, function () {
      loadFace(ed.face).then(function (im) { ed.faceImg = im; refreshEditor(); });
    });
    refreshEditor();
    show('scr-edit');
    setTimeout(function () { if (!p) $('ed-name').focus(); }, 60);
  }

  function onFile(input) {
    const f = input.files && input.files[0];
    $('ed-err').textContent = '⏳ Loading photo…';
    Q.faceEditor.loadFile(f, function (err) {
      $('ed-err').textContent = err || '';
      if (!err) toast('Drag the photo to fit your face in the circle. Use the slider to zoom.', 3500);
      input.value = '';
    });
  }
  $('face-cam').addEventListener('change', function () { onFile($('face-cam')); });
  $('face-file').addEventListener('change', function () { onFile($('face-file')); });
  $('face-rot').addEventListener('click', function () { if (!Q.faceEditor.hasPhoto()) { $('ed-err').textContent = 'Add a photo first.'; return; } Q.faceEditor.rotate(); });
  $('face-del').addEventListener('click', function () { Q.faceEditor.clear(); ed.face = null; ed.faceImg = null; refreshEditor(); });

  const NAME_RE = /^[\p{L}\p{M}\p{N} _.\-]+$/u;
  let saving = false;
  function saveEditor() {
    const err = function (m, el) { $('ed-err').textContent = m; if (el) $(el).focus(); return Promise.resolve(null); };
    if (saving) return Promise.resolve(null);
    const name = $('ed-name').value.replace(/\s+/g, ' ').trim();
    const pin = $('ed-pin').value.trim();
    if (name.length < 1) return err('Please type a name.', 'ed-name');
    if (!NAME_RE.test(name)) return err('Name: letters, numbers, spaces, _ . - only.', 'ed-name');
    if (players.some(function (x) { return x !== ed.editing && x.name.toLowerCase() === name.toLowerCase(); })) return err('Another player on this phone already has that name.', 'ed-name');
    if (pin && !/^\d{4}$/.test(pin)) return err('PIN must be exactly 4 numbers.', 'ed-pin');
    if (!pin && Q.net.online) return err('Choose a 4-digit PIN so nobody else can use your name online.', 'ed-pin');
    const commit = function () {
      const face = Q.faceEditor.hasPhoto() ? Q.faceEditor.exportFace() : null;
      let p = ed.editing;
      if (p) { p.name = name; p.char = ed.char; p.face = face; p.pin = pin || null; }
      else { p = { id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: name, char: ed.char, face: face, pin: pin || null }; players.push(p); }
      if (!savePlayers()) toast('Phone storage is full — this player is saved only until you close the game.', 4000);
      return p;
    };
    if (!Q.net.online || !pin) return Promise.resolve(commit());
    saving = true; $('ed-err').textContent = ''; setEdBusy(true);
    return Q.net.checkName(name, pin).then(function (r) {
      saving = false; setEdBusy(false);
      const st = r && r.status;
      if (st === 'taken') return err('“' + name + '” is already used online with another PIN. Pick another name, or type the right PIN.', 'ed-name');
      if (st === 'locked') return err('Too many wrong PINs for this name. Wait 15 minutes or pick another name.', 'ed-pin');
      if (st === 'badpin' || st === 'bad') return err('Please check the name and PIN.', 'ed-pin');
      return commit();
    }, function () {
      saving = false; setEdBusy(false);
      toast('Could not check the name online right now — saved on this phone.', 3500);
      return commit();
    });
  }
  function setEdBusy(on) { ['ed-save', 'ed-play'].forEach(function (id) { $(id).disabled = on; }); $('ed-play').textContent = on ? 'Checking name…' : 'Save & Play ▶'; }
  $('ed-save').addEventListener('click', function () { saveEditor().then(function (p) { if (!p) return; Q.audio.play('confirm'); toast('Saved ' + p.name + '!'); renderPlayers(); show('scr-players'); }); });
  $('ed-play').addEventListener('click', function () { saveEditor().then(function (p) { if (!p) return; Q.audio.play('confirm'); startRun(p); }); });
  $('ed-pin').addEventListener('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, 4); });
  $('ed-pin').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('ed-play').click(); } });
  $('ed-cancel').addEventListener('click', function () { Q.audio.play('click'); if (players.length) { renderPlayers(); show('scr-players'); } else show('scr-title'); });
  $('ed-name').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('ed-play').click(); } });

  /* ================= RUN ================= */
  let phase = 'menu';           // menu | intro | countdown | play | ending | result | final | paused
  let run = null, stage = null, countT = 0, endInfo = null, shakeAmt = 0, frame = 0;
  let pausedFrom = null;

  function pickLine(key) {
    const parts = key.split('.');
    let v = Q.COMMENT;
    parts.forEach(function (p) { v = v ? v[p] : null; });
    if (!Array.isArray(v) || !v.length) return '';
    return v[Math.floor(Math.random() * v.length)].replace(/\{N\}/g, run ? run.name : 'Player');
  }
  function say(key) {
    const line = key.indexOf(' ') >= 0 ? key : pickLine(key);
    if (!line) return;
    const el = $('ticker-text'); el.textContent = line;
    $('ticker').classList.remove('hidden');
  }

  function startRun(p) {
    settings.lastPlayer = p.id; saveSettings();
    loadFace(p.face).then(function (im) {
      run = { profile: p, ch: Q.CHARACTERS[p.char] || Q.CHARACTERS.pehelwan, face: im, name: p.name, idx: 0, chances: Q.CHANCES, score: 0, results: [], start: Date.now(), tries: 0,
        mode: pendingMode === 'daily' ? 'daily' : 'normal', day: Q.todayIST(), attempts: {} };
      if (run.mode === 'daily' && dailyPlayed(p) !== null) toast('Practice run — only your first Daily Challenge run counts today.', 4000);
      const fc = $('hud-face'), x = fc.getContext('2d'); x.clearRect(0, 0, fc.width, fc.height);
      A.drawFace(x, run.ch, run.face, 48, 48, 42, 'happy', 0);
      $('hud-name').textContent = run.name;
      openIntro();
    });
  }

  function openIntro() {
    const id = Q.STAGE_ORDER[run.idx], S = Q.STAGES[id];
    phase = 'intro';
    run.attempts[id] = (run.attempts[id] || 0) + 1;
    Q.setSeed(run.mode === 'daily' ? 'qf|' + run.day + '|' + id + '|' + run.attempts[id] : null);
    stage = Q.STAGE_IMPL[id](run, stageApi());
    if (!DEBUG) { delete stage._s; delete stage._p; delete stage._m; delete stage._g; delete stage._rows; delete stage._reals; }
    A.clearFx();
    run.tries++;
    $('in-round').textContent = (run.mode === 'daily' ? '📅 Daily · ' : '') + 'Round ' + (run.idx + 1) + ' of ' + Q.STAGE_ORDER.length;
    $('in-tip').textContent = Q.TIPS[id] ? '💡 ' + Q.TIPS[id] : '';
    $('in-chances').textContent = 'Chances: ' + '❤️'.repeat(run.chances) + '🖤'.repeat(Q.CHANCES - run.chances);
    $('in-icon').textContent = S.icon; $('in-name').textContent = S.name; $('in-sub').textContent = S.sub;
    const ul = $('in-howto'); ul.innerHTML = '';
    S.howto.forEach(function (h) { const li = document.createElement('li'); li.textContent = h; ul.appendChild(li); });
    $('in-points').textContent = 'Points: ' + S.points;
    const tr = $('in-track'); tr.innerHTML = '';
    Q.STAGE_ORDER.forEach(function (sid, i) { const d = document.createElement('i'); d.textContent = Q.STAGES[sid].icon; d.title = Q.STAGES[sid].name; if (i < run.idx) d.className = 'done'; else if (i === run.idx) d.className = 'now'; tr.appendChild(d); });
    setHud(true);
    say(run.idx === 0 && run.tries === 1 ? 'intro' : id + '.start');
    show('scr-intro');
  }
  $('in-go').addEventListener('click', function () { Q.audio.play('confirm'); startCountdown(); });
  $('in-quit').addEventListener('click', function () { Q.audio.play('click'); quitRun(); });

  function startCountdown() {
    hideScreens();
    phase = 'countdown'; countT = 0;
    Q.audio.musicLevel(0.055);
    conf.length = 0;
    clearAllInput();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    document.body.classList.add('playing');
    say(Q.STAGE_ORDER[run.idx] + '.start');
  }

  let curApi = null;
  const HEAVY = { splash: 40, smash: 45, bonk: 35, crack: 30, mud: 30, rip: 25 };
  function stageApi() {
    return curApi = {
      say: say,
      sfx: function (n) { Q.audio.play(n); if (HEAVY[n]) haptic(HEAVY[n]); },
      shake: function (n) { shakeAmt = Math.max(shakeAmt, n); },
      finish: function (ok, pts, reason) {
        if (phase !== 'play') return;
        phase = 'ending';
        endInfo = { ok: ok, pts: Math.max(0, Math.round(pts || 0)), reason: reason, wait: ok ? 80 : 70 };
        Q.audio.play(ok ? 'win' : 'fail');
        if (ok) Q.audio.play('cheer');
        haptic(ok ? [20, 40, 30] : [70, 50, 90]);
      }
    };
  }

  function setHud(on) {
    $('hud').classList.toggle('hidden', !on);
    $('btn-pause').classList.toggle('hidden', !on);
    $('hud-hint').classList.toggle('hidden', !on);
    $('ticker').classList.toggle('hidden', !on);
    const tb = $('touch');
    if (!on || !isTouch || !stage) { tb.classList.add('hidden'); return; }
    const need = stage.touch || [];
    tb.classList.toggle('hidden', need.length === 0);
    tb.classList.toggle('sides', stage.touchLayout === 'sides');
    document.querySelectorAll('.tbtn').forEach(function (b) { b.classList.toggle('hidden', need.indexOf(b.getAttribute('data-key')) < 0); });
  }
  let hudCache = {};
  function setText(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; $(id).textContent = v; } }
  function updateHud() {
    if (!run || !stage) return;
    setText('hud-chances', '❤️'.repeat(run.chances) + '🖤'.repeat(Q.CHANCES - run.chances));
    setText('hud-score', run.score.toLocaleString('en-IN'));
    setText('hud-stage', (run.mode === 'daily' ? '📅 ' : '') + 'Round ' + (run.idx + 1) + ' / ' + Q.STAGE_ORDER.length + ' · ' + Q.STAGES[Q.STAGE_ORDER[run.idx]].name);
    const tl = stage.timeLeft();
    setText('hud-timer', String(Math.ceil(tl)));
    const low = tl > 0 && tl <= 5 && phase === 'play';
    if (hudCache.low !== low) { hudCache.low = low; $('hud-timer').classList.toggle('low', low); }
    setText('hud-hint', stage.hint || '');
    const dots = $('hud-dots');
    const key = run.idx + '|' + run.results.length;
    if (hudCache.dots !== key) {
      hudCache.dots = key; dots.innerHTML = '';
      Q.STAGE_ORDER.forEach(function (id, i) { const d = document.createElement('i'); d.textContent = Q.STAGES[id].icon; if (i < run.idx) d.className = 'done'; else if (i === run.idx) d.className = 'now'; dots.appendChild(d); });
    }
  }

  function endStage() {
    const id = Q.STAGE_ORDER[run.idx], S = Q.STAGES[id];
    phase = 'result';
    Q.audio.musicLevel(0.11);
    setHud(false); document.body.classList.remove('playing');
    clearAllInput();
    if (endInfo.ok) {
      run.score += endInfo.pts;
      const stars = Q.starsFor(id, endInfo.pts);
      run.results.push({ id: id, ok: true, pts: endInfo.pts, stars: stars });
      showStars(stars);
      run.idx++;
      if (run.idx >= Q.STAGE_ORDER.length) { finalScreen(true); return; }
      $('rr-title').textContent = S.icon + ' ' + S.name + ' — CLEAR!';
      countUp($('rr-points'), endInfo.pts, 700, function (v) { return '+' + v.toLocaleString('en-IN') + ' points'; });
      panelFx('scr-roundres', 'win'); confetti(70);
      $('rr-quote').textContent = '🎙️ ' + ($('ticker-text').textContent || '');
      $('rr-info').textContent = 'Total: ' + run.score.toLocaleString('en-IN') + ' · Next: ' + Q.STAGES[Q.STAGE_ORDER[run.idx]].name;
      $('rr-go').textContent = 'Next round → (Enter)';
    } else {
      run.chances--;
      if (run.chances <= 0) { run.results.push({ id: id, ok: false, pts: 0 }); finalScreen(false); return; }
      $('rr-title').textContent = endInfo.reason === 'timeup' ? '⏰ TIME UP!' : '💥 OUT!';
      $('rr-points').textContent = 'Chances left: ' + '❤️'.repeat(run.chances) + '🖤'.repeat(Q.CHANCES - run.chances);
      $('rr-quote').textContent = '🎙️ ' + ($('ticker-text').textContent || '');
      $('rr-info').textContent = run.chances === 1 ? pickLine('lastChance') : 'Try ' + S.name + ' again!';
      $('rr-go').textContent = 'Try again (Enter)';
      $('rr-stars').classList.add('hidden');
      panelFx('scr-roundres', 'shake');
    }
    show('scr-roundres');
  }
  $('rr-go').addEventListener('click', function () { Q.audio.play('confirm'); openIntro(); });

  /* ---------------- final ---------------- */
  let lastFinal = null;
  function finalScreen(champion) {
    phase = 'final';
    const secs = Math.round((Date.now() - run.start) / 1000);
    const cleared = run.results.filter(function (r) { return r.ok; }).length;
    $('fin-title').textContent = champion ? '🏰 QILA FATEH!' : 'GAME OVER';
    $('fin-quote').textContent = '🎙️ ' + pickLine(champion ? 'fort.win' : 'gameover');
    countUp($('fin-score'), run.score, 1100);
    panelFx('scr-final', champion ? 'win' : '');
    if (champion) { confetti(160); setTimeout(function () { confetti(120); }, 900); }
    const fr = $('fin-rounds'); fr.innerHTML = '';
    Q.STAGE_ORDER.forEach(function (id) {
      const r = run.results.find(function (x) { return x.id === id && x.ok; });
      const s = document.createElement('span'); s.className = r ? 'ok' : 'no';
      s.textContent = Q.STAGES[id].icon + ' ' + Q.STAGES[id].name + (r ? ' +' + r.pts : '');
      if (r) { const st = document.createElement('i'); st.textContent = '★'.repeat(r.stars || 1); st.title = (r.stars || 1) + ' of 3 stars'; s.appendChild(st); }
      fr.appendChild(s);
    });
    const rank = run.score <= 0 ? null : saveScore({ name: run.name, char: run.ch.id, score: run.score, rounds: cleared, total: Q.STAGE_ORDER.length, champion: champion, date: dateStr(), thumb: thumbOf(run.face), secs: secs });
    $('fin-rank').textContent = (rank ? 'Rank #' + rank + ' on this device · ' : '') + cleared + ' of ' + Q.STAGE_ORDER.length + ' rounds · ' + secs + ' s';
    const cv = $('fin-pic'), x = cv.getContext('2d');
    x.clearRect(0, 0, cv.width, cv.height);
    A.drawCharacter(x, { ch: run.ch, face: run.face, x: 180, y: 410, s: 1.55, pose: champion ? 'win' : 'sad', t: 20, muddy: !champion });
    // personal best + badges
    const prof = players.find(function (x) { return x.id === run.profile.id; });
    const prevBest = prof ? Number(prof.best || 0) : 0;
    const newBest = run.score > 0 && run.score > prevBest;
    if (prof && newBest) { prof.best = run.score; savePlayers(); }
    const starTotal = run.results.reduce(function (a, r) { return a + (r.ok ? (r.stars || 1) : 0); }, 0);
    const badges = [];
    if (newBest && prevBest > 0) badges.push('🔥 New personal best! (was ' + prevBest.toLocaleString('en-IN') + ')');
    else if (newBest) badges.push('🔥 First score saved');
    if (champion) badges.push('🏰 Qila Fateh');
    if (champion && run.chances === Q.CHANCES) badges.push('💯 Flawless — no chance lost');
    if (champion && starTotal === Q.STAGE_ORDER.length * 3) badges.push('🌟 Star master');
    if (champion && secs <= 360) badges.push('⚡ Speedster (under 6 min)');
    if (starTotal) badges.push('⭐ ' + starTotal + ' / ' + Q.STAGE_ORDER.length * 3 + ' stars');
    const fb = $('fin-badges'); fb.innerHTML = '';
    badges.forEach(function (t) { const sp = document.createElement('span'); sp.textContent = t; fb.appendChild(sp); });
    fb.classList.toggle('hidden', !badges.length);
    lastFinal = { champion: champion, cleared: cleared, score: run.score, stars: starTotal };
    Q.setSeed(null);
    if (run.mode === 'daily' && run.score > 0) markDaily(run.profile, run.score);
    submitOnline(secs);
    if (champion) { Q.audio.play('fanfare'); }
    show('scr-final');
  }
  function dateStr() { const d = new Date(); return String(d.getDate()).padStart(2, '0') + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + d.getFullYear(); }
  function thumbOf(im) {
    if (!im) return null;
    try { const c = document.createElement('canvas'); c.width = c.height = 64; c.getContext('2d').drawImage(im, 0, 0, 64, 64); return c.toDataURL('image/jpeg', 0.7); } catch (e) { return null; }
  }
  function loadScores() { const s = readJSON(LS_SCORES, []); return Array.isArray(s) ? s : []; }
  function saveScore(entry) {
    let list = loadScores();
    list.push(entry);
    list.sort(function (a, b) { return b.score - a.score; });
    list = list.slice(0, 20);
    if (!writeJSON(LS_SCORES, list)) { list.forEach(function (e) { e.thumb = null; }); writeJSON(LS_SCORES, list); }
    const i = list.indexOf(entry);
    return i >= 0 ? i + 1 : null;
  }
  $('fin-again').addEventListener('click', function () { Q.audio.play('confirm'); startRun(run.profile); });
  $('fin-next').addEventListener('click', function () { Q.audio.play('click'); goMenu(); renderPlayers(); show('scr-players'); });
  $('fin-menu').addEventListener('click', function () { Q.audio.play('click'); goMenu(); show('scr-title'); });
  $('fin-card').addEventListener('click', function () { Q.audio.play('click'); makeCard(); });

  function goMenu() { Q.setSeed(null); Q.audio.musicLevel(0.11); phase = 'menu'; stage = null; setHud(false); document.body.classList.remove('playing'); A.clearFx(); }
  function quitRun() {
    if (!run) { goMenu(); show('scr-title'); return; }
    if (run.score > 0 || run.results.length) { finalScreen(false); return; }
    goMenu(); show('scr-title');
  }

  /* ---------------- photo card ---------------- */
  function makeCard() {
    if (!run || !lastFinal) return;
    const c = document.createElement('canvas'); c.width = 900; c.height = 1200;
    const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 0, 1200);
    gr.addColorStop(0, '#3a1660'); gr.addColorStop(0.55, '#c2185b'); gr.addColorStop(1, '#ff9e40');
    x.fillStyle = gr; x.fillRect(0, 0, 900, 1200);
    x.fillStyle = 'rgba(255,255,255,0.08)'; for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(450, 640); x.arc(450, 640, 900, i * Math.PI / 6, i * Math.PI / 6 + Math.PI / 12); x.fill(); }
    x.textAlign = 'center';
    x.font = '120px "Bangers", Impact, sans-serif'; x.lineWidth = 14; x.strokeStyle = '#2a0045'; x.fillStyle = '#ffc21a';
    x.strokeText(Q.GAME_NAME.toUpperCase(), 450, 150); x.fillText(Q.GAME_NAME.toUpperCase(), 450, 150);
    x.font = 'bold 34px Poppins, Arial'; x.fillStyle = '#fff'; x.fillText(lastFinal.champion ? '🏰 Champion of the Qila' : 'Brave attempt!', 450, 210);
    A.drawCharacter(x, { ch: run.ch, face: run.face, x: 450, y: 900, s: 3.1, pose: lastFinal.champion ? 'win' : 'idle', t: 20 });
    x.fillStyle = 'rgba(0,0,0,0.45)'; A.rr(x, 90, 940, 720, 200, 30); x.fill();
    x.font = '76px "Bangers", Impact, sans-serif'; x.fillStyle = '#ffc21a'; x.fillText(run.name, 450, 1020);
    x.font = 'bold 36px Poppins, Arial'; x.fillStyle = '#fff';
    x.fillText(lastFinal.score.toLocaleString('en-IN') + ' points · ' + lastFinal.cleared + ' / ' + Q.STAGE_ORDER.length + ' rounds', 450, 1080);
    x.font = '26px Poppins, Arial'; x.fillStyle = '#e1bee7'; x.fillText(run.ch.name + ' · ' + dateStr(), 450, 1122);
    let url = '';
    try { url = c.toDataURL('image/png'); } catch (e) { toast('Could not make the card on this browser.'); return; }
    $('card-img').src = url;
    lastCardURL = url;
    $('card-share').classList.toggle('hidden', !(navigator.share && navigator.canShare));
    const dl = $('card-dl'); dl.href = url; dl.download = 'Qila-Fateh-' + run.name.replace(/[^\p{L}\p{N}_-]+/gu, '_') + '.png';
    show('scr-card');
  }
  let lastCardURL = '';
  $('card-share').addEventListener('click', function () {
    Q.audio.play('click');
    fetch(lastCardURL).then(function (r) { return r.blob(); }).then(function (b) {
      const f = new File([b], 'Qila-Fateh.png', { type: 'image/png' });
      if (!navigator.canShare({ files: [f] })) throw new Error('no file share');
      return navigator.share({ files: [f], title: 'Qila Fateh', text: run.name + ' scored ' + lastFinal.score.toLocaleString('en-IN') + ' in Qila Fateh!' });
    }).catch(function (e) { if (!e || e.name !== 'AbortError') toast('Sharing is not allowed here. Use Download or long-press the picture.'); });
  });
  $('card-close').addEventListener('click', function () { Q.audio.play('click'); show('scr-final'); });

  /* ---------------- stars ---------------- */
  const starTimers = [];
  function showStars(n) {
    const box = $('rr-stars'); box.classList.remove('hidden');
    starTimers.forEach(clearTimeout); starTimers.length = 0;
    box.setAttribute('aria-label', n + ' of 3 stars');
    Array.prototype.forEach.call(box.children, function (sp, i) {
      sp.className = '';
      starTimers.push(setTimeout(function () { sp.className = 'show' + (i < n ? ' on' : ''); if (i < n) Q.audio.play('sparkle'); }, 250 + i * 260));
    });
  }

  /* ---------------- effects helpers ---------------- */
  function countUp(el, to, ms, fmt) {
    fmt = fmt || function (v) { return v.toLocaleString('en-IN'); };
    const id = (el._cu = (el._cu || 0) + 1);
    if (reduced || to <= 0) { el.textContent = fmt(to); return; }
    const t0 = performance.now();
    (function step(now) {
      if (el._cu !== id) return;
      const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(Math.round(to * e));
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  function panelFx(scr, cls) {
    const p = document.querySelector('#' + scr + ' .panel'); if (!p) return;
    p.classList.remove('win', 'shake'); void p.offsetWidth; if (cls) p.classList.add(cls);
  }
  const conf = []; let confOn = false;
  const CONF_COLS = ['#ffc21a', '#ff2e7e', '#1de9b6', '#40c4ff', '#ffffff', '#ff8a65', '#b388ff'];
  function confetti(n) {
    if (reduced) return;
    for (let i = 0; i < n && conf.length < 400; i++) {
      conf.push({ x: Math.random() * W, y: -20 - Math.random() * 260, vx: (Math.random() - 0.5) * 5, vy: 1.5 + Math.random() * 3, r: Math.random() * 6.3, vr: (Math.random() - 0.5) * 0.3,
        w: 8 + Math.random() * 9, h: 5 + Math.random() * 6, c: CONF_COLS[(Math.random() * CONF_COLS.length) | 0], t: Math.random() * 100, life: 260 + Math.random() * 140 });
    }
    if (!confOn) { confOn = true; requestAnimationFrame(confStep); }
  }
  function confStep() {
    const sc = fxc.width / W;
    fg.setTransform(1, 0, 0, 1, 0, 0); fg.clearRect(0, 0, fxc.width, fxc.height);
    fg.setTransform(sc, 0, 0, sc, 0, 0);
    for (let i = conf.length - 1; i >= 0; i--) {
      const p = conf[i];
      p.t++; p.vy = Math.min(p.vy + 0.05, 4.2); p.vx *= 0.99; p.x += p.vx + Math.sin(p.t * 0.07) * 0.8; p.y += p.vy; p.r += p.vr; p.life--;
      if (p.life <= 0 || p.y > H + 30) { conf.splice(i, 1); continue; }
      fg.save(); fg.translate(p.x, p.y); fg.rotate(p.r); fg.scale(1, Math.cos(p.t * 0.12));
      fg.globalAlpha = Math.min(1, p.life / 40); fg.fillStyle = p.c; fg.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); fg.restore();
    }
    if (conf.length) requestAnimationFrame(confStep);
    else { confOn = false; fg.setTransform(1, 0, 0, 1, 0, 0); fg.clearRect(0, 0, fxc.width, fxc.height); }
  }
  const charFaceURL = {};
  function charFace(id) {
    if (charFaceURL[id]) return charFaceURL[id];
    const ch = Q.CHARACTERS[id]; if (!ch) return '';
    try { const c = document.createElement('canvas'); c.width = c.height = 64; A.drawFace(c.getContext('2d'), ch, null, 32, 32, 28, 'happy', 0); charFaceURL[id] = c.toDataURL(); } catch (e) { charFaceURL[id] = ''; }
    return charFaceURL[id];
  }
  function fmtTime(s) { s = Math.max(0, Math.round(Number(s) || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function fmtDate(d) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || '')); return m ? m[3] + '-' + m[2] + '-' + m[1] : String(d || ''); }
  function myNames() { const o = {}; players.forEach(function (p) { o[p.name.toLowerCase()] = true; }); return o; }
  function plural(n, w) { n = Number(n) || 0; return n + ' ' + w + (n === 1 ? '' : 's'); }
  function agoText(t) { if (!t) return ''; const s = Math.round((Date.now() - t) / 1000); return s < 5 ? 'just now' : s < 60 ? s + ' s ago' : Math.round(s / 60) + ' min ago'; }

  /* ---------------- online: submit + title board ---------------- */
  function submitOnline(secs) {
    const fo = $('fin-online'); fo.classList.remove('warn');
    if (run.score <= 0) { fo.classList.add('hidden'); return; }
    fo.classList.remove('hidden');
    if (!Q.net.online) { fo.classList.add('warn'); fo.textContent = '📱 Offline mode: score saved on this device only.'; return; }
    if (!run.profile.pin) { fo.classList.add('warn'); fo.textContent = '🔒 Add a 4-digit PIN to this player (Players → ✎ Edit) to join the online leaderboard.'; return; }
    fo.textContent = '☁️ Saving to the online leaderboard…';
    const myRun = run;
    const rounds = run.results.filter(function (r) { return r.ok; }).map(function (r) { return { id: r.id, pts: r.pts }; });
    Q.net.submit({ name: run.name, pin: run.profile.pin, char: run.ch.id, score: run.score, secs: secs, rounds: rounds, mode: run.mode, day: run.day }).then(function (r) {
      if (run !== myRun) return;
      const b = (r && r.board) || {};
      if (run.mode === 'daily') {
        fo.textContent = r.dailyCounted ? '📅 Daily rank #' + r.rankDaily + ' of ' + plural(b.playersDaily || 0, 'player') + ' · 🌍 #' + r.rankAll + ' all-time'
          : '📅 Practice run saved — your first Daily run is the one that counts.';
        if (r.dailyCounted && r.rankDaily === 1) confetti(80);
        refreshDailyBtn();
        return;
      }
      fo.textContent = '🌍 Online rank #' + r.rankAll + ' of ' + plural(b.players || 0, 'player') + ' · #' + r.rankToday + ' today';
      if (r.rankAll === 1) confetti(80);
    }, function (e) {
      if (run !== myRun) return;
      fo.classList.add('warn');
      const msg = String(e && e.message || '');
      fo.textContent = /rejected/i.test(msg) ? '⚠️ Not accepted online: ' + msg.replace(/^.*rejected:\s*/i, '') : '📴 Leaderboard not reachable. Saved here — it will upload automatically later.';
    });
  }
  let tbTab = 'all';
  function renderTitleBoard() {
    const box = $('tboard'), chip = $('net-chip');
    chip.textContent = Q.net.online ? '🌍 Online leaderboard' : '📱 Offline: device scores only';
    chip.classList.toggle('on', Q.net.online);
    if (!Q.net.online) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    const draw = function (b, err) {
      const ol = $('tb-list'); ol.innerHTML = '';
      const list = b ? (tbTab === 'today' ? b.today : tbTab === 'daily' ? (b.daily || []) : b.all) : [];
      if (!list || !list.length) {
        const li = document.createElement('li'); li.className = 'tb-empty';
        li.textContent = err && !b ? 'Leaderboard not reachable right now.' : !b ? 'Loading…' : tbTab === 'today' ? 'No one has played today. Be the first!' : tbTab === 'daily' ? "No one has done today's Daily Challenge yet!" : 'No scores yet. Be the first!';
        ol.appendChild(li); return;
      }
      const me = myNames();
      list.slice(0, 5).forEach(function (e, i) {
        const li = document.createElement('li'); if (me[String(e.name).toLowerCase()]) li.className = 'me';
        const rk = document.createElement('span'); rk.className = 'rk'; rk.textContent = ['🥇', '🥈', '🥉'][i] || String(i + 1);
        const im = document.createElement('img'); im.alt = ''; im.src = charFace(e.char);
        const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = e.name + (e.champion ? ' 🏰' : '');
        const sc = document.createElement('span'); sc.className = 'sc'; sc.textContent = Number(e.score).toLocaleString('en-IN');
        li.appendChild(rk); li.appendChild(im); li.appendChild(nm); li.appendChild(sc); ol.appendChild(li);
      });
    };
    document.querySelectorAll('[data-tb]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tb') === tbTab); });
    draw(Q.net.cached(), false);
    Q.net.leaderboard(false).then(function (b) { if (current === 'scr-title') draw(b, false); }, function () { if (current === 'scr-title') draw(Q.net.cached(), true); });
  }
  document.querySelectorAll('[data-tb]').forEach(function (b) { b.addEventListener('click', function () { tbTab = b.getAttribute('data-tb'); Q.audio.play('click'); renderTitleBoard(); }); });
  $('tb-more').addEventListener('click', function () { Q.audio.play('click'); sbTab = tbTab; renderScores(); show('scr-scores'); });
  Q.net.onBoard(function () { if (current === 'scr-title') renderTitleBoard(); else if (current === 'scr-scores' && sbTab !== 'device') renderScores(); });

  /* ---------------- scoreboard ---------------- */
  let sbTab = Q.net.online ? 'all' : 'device', sbReq = 0;
  function sbRow(body, cells, cls) {
    const tr = document.createElement('tr'); if (cls) tr.className = cls;
    cells.forEach(function (c) { const td = document.createElement('td'); if (c.cls) td.className = c.cls; if (c.node) td.appendChild(c.node); else td.textContent = c.text; tr.appendChild(td); });
    body.appendChild(tr);
  }
  function sbMessage(body, text) { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = 7; td.className = 'empty'; td.textContent = text; tr.appendChild(td); body.appendChild(tr); }
  function whoCell(name, img) {
    const who = document.createElement('div'); who.className = 'who';
    const im = document.createElement('img'); im.alt = ''; im.src = img; who.appendChild(im);
    const nm = document.createElement('span'); nm.textContent = name; who.appendChild(nm);
    return who;
  }
  function drawRows(list, online) {
    const body = $('sb-body'); body.innerHTML = '';
    const me = myNames(), total = Q.STAGE_ORDER.length;
    list.forEach(function (e, i) {
      const cls = (me[String(e.name).toLowerCase()] ? 'me ' : '') + (i === 0 ? 'top1' : '');
      sbRow(body, [
        { text: String(i + 1) + (i === 0 ? ' 🥇' : i === 1 ? ' 🥈' : i === 2 ? ' 🥉' : '') },
        { node: whoCell(e.name, (!online && e.thumb) || charFace(e.char)) },
        { text: (Q.CHARACTERS[e.char] || {}).name || e.char },
        { text: Number(e.score || 0).toLocaleString('en-IN'), cls: 'num' },
        { text: e.champion ? '🏰 ' + total + '/' + total : (e.rounds || 0) + '/' + (e.total || total) },
        { text: e.secs ? fmtTime(e.secs) : '—', cls: 'r' },
        { text: online ? fmtDate(e.date) : (e.date || '') }
      ], cls.trim());
    });
  }
  function renderScores(force) {
    const body = $('sb-body'), info = $('sb-info'), req = ++sbReq;
    if (!Q.net.online && sbTab !== 'device') sbTab = 'device';
    document.querySelectorAll('[data-sb]').forEach(function (b) {
      const t = b.getAttribute('data-sb'); b.classList.toggle('on', t === sbTab);
      b.disabled = t !== 'device' && !Q.net.online;
      b.title = b.disabled ? 'Online leaderboard works when the game is opened from its Google link' : '';
    });
    $('sb-clear').classList.toggle('hidden', sbTab !== 'device');
    $('sb-refresh').classList.toggle('hidden', sbTab === 'device');
    if (sbTab === 'device') {
      const list = loadScores();
      info.textContent = Q.net.online ? 'Best runs played on this device.' : 'Best runs on this device. (Online leaderboard works when the game is opened from its Google link.)';
      body.innerHTML = '';
      if (!list.length) sbMessage(body, 'No scores yet. Be the first to storm the Qila!'); else drawRows(list, false);
      return;
    }
    const paint = function (b, err) {
      if (req !== sbReq) return;
      body.innerHTML = '';
      if (!b) { info.textContent = err ? 'Could not load the online leaderboard. Check the internet and tap Refresh.' : 'Loading…'; if (!err) for (let i = 0; i < 5; i++) { const tr = document.createElement('tr'); tr.className = 'skel'; for (let j = 0; j < 7; j++) { const td = document.createElement('td'); td.appendChild(document.createElement('span')); tr.appendChild(td); } body.appendChild(tr); } return; }
      const list = sbTab === 'today' ? b.today : sbTab === 'daily' ? (b.daily || []) : b.all;
      info.textContent = (sbTab === 'today' ? plural(b.playersToday, 'player') + ' · ' + plural(b.runsToday, 'run') + ' today'
        : sbTab === 'daily' ? "Today's Daily Challenge (" + fmtDate(b.day) + ') · ' + plural(b.playersDaily || 0, 'player') + ' · first run counts'
        : 'Best score per player · ' + plural(b.players, 'player') + ' · ' + plural(b.runs, 'run')) +
        ' · updated ' + agoText(Q.net.cachedAt()) + (err ? ' · ⚠️ offline, showing last copy' : '') + (Q.net.pending() ? ' · ' + Q.net.pending() + ' score(s) waiting to upload' : '');
      if (!list.length) sbMessage(body, sbTab === 'today' ? 'No one has played today yet. Go first!' : sbTab === 'daily' ? "No one has done today's Daily Challenge yet. Go first!" : 'No scores yet. Be the first to storm the Qila!');
      else drawRows(list, true);
    };
    paint(Q.net.cached(), false);
    Q.net.leaderboard(!!force).then(function (b) { paint(b, false); }, function () { paint(Q.net.cached(), true); });
  }
  document.querySelectorAll('[data-sb]').forEach(function (b) { b.addEventListener('click', function () { if (b.disabled) return; sbTab = b.getAttribute('data-sb'); Q.audio.play('click'); renderScores(); }); });
  $('sb-refresh').addEventListener('click', function () { Q.audio.play('click'); Q.net.flush(); renderScores(true); });
  $('b-scores').addEventListener('click', function () { Q.audio.play('click'); renderScores(); show('scr-scores'); });
  $('sb-clear').addEventListener('click', function () {
    const b = $('sb-clear');
    if (b.dataset.confirm === '1') { writeJSON(LS_SCORES, []); renderScores(); b.dataset.confirm = ''; b.textContent = 'Clear device scores'; toast('Device scores cleared. Online scores are not affected.'); }
    else { b.dataset.confirm = '1'; b.textContent = 'Tap again to clear'; setTimeout(function () { b.dataset.confirm = ''; b.textContent = 'Clear device scores'; }, 3000); }
  });

  /* ---------------- full screen (phones) ---------------- */
  if (isTouch && document.fullscreenEnabled) {
    $('b-full').classList.remove('hidden');
    $('b-full').addEventListener('click', function () {
      Q.audio.play('click');
      const el = document.documentElement;
      const p = document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen();
      Promise.resolve(p).then(function () { try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () {}); } catch (e) { /* ignore */ } setTimeout(fit, 300); })
        .catch(function () { toast('Full screen is not allowed here.'); });
    });
  }

  /* ---------------- how to ---------------- */
  (function () {
    const ol = $('howto-rounds');
    Q.STAGE_ORDER.forEach(function (id) { const S = Q.STAGES[id]; const li = document.createElement('li'); li.textContent = S.icon + ' ' + S.name + ' — ' + S.sub + '. ' + S.howto[0]; ol.appendChild(li); });
  })();
  $('b-howto').addEventListener('click', function () { Q.audio.play('click'); show('scr-howto'); });

  /* ---------------- pause ---------------- */
  function pause() {
    if (phase !== 'play' && phase !== 'countdown') return;
    pausedFrom = phase; phase = 'paused';
    clearAllInput(); soundLabels(); show('scr-pause');
  }
  function resume() { if (phase !== 'paused') return; phase = pausedFrom || 'play'; hideScreens(); clearAllInput(); last = performance.now(); acc = 0; }
  $('btn-pause').addEventListener('click', pause);
  $('p-resume').addEventListener('click', resume);
  $('p-quit').addEventListener('click', function () { Q.audio.play('click'); hideScreens(); setHud(false); document.body.classList.remove('playing'); quitRun(); });

  function onMenuKey(e) {
    if (e.code === 'Escape') {
      if (phase === 'play' || phase === 'countdown') { e.preventDefault(); pause(); return; }
      if (phase === 'paused') { e.preventDefault(); resume(); return; }
      const s = current && $(current); const back = s && s.querySelector('[data-back]');
      if (back) back.click();
      return;
    }
    if (e.code === 'Enter' && !(e.target && e.target.tagName === 'INPUT')) {
      if (current === 'scr-intro') { e.preventDefault(); $('in-go').click(); }
      else if (current === 'scr-roundres') { e.preventDefault(); $('rr-go').click(); }
    }
  }

  /* ================= DRAW: menu background ================= */
  const menuFaces = {};
  function drawMenu() {
    // sky + fort + line of characters
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#ff8a65'); gr.addColorStop(1, '#ffe0b2');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 4; i++) { const x = ((i * 380 + frame * 0.3) % 1700) - 200, y = 90 + (i % 2) * 50; [[x, y, 70, 24], [x + 45, y - 14, 46, 26], [x - 45, y + 4, 40, 18]].forEach(function (e) { g.beginPath(); g.ellipse(e[0], e[1], e[2], e[3], 0, 0, Math.PI * 2); g.fill(); }); }
    // fort
    const fy = Q.net.online ? 290 : 210;
    g.fillStyle = '#d7a86e'; g.fillRect(640, fy, 600, 540 - fy);
    g.fillStyle = '#c99858'; for (let x = 640; x < 1240; x += 50) g.fillRect(x, fy - 25, 30, 34);
    g.fillStyle = '#6d4c41'; g.beginPath(); g.moveTo(880, 540); g.lineTo(880, 470); g.quadraticCurveTo(940, 410, 1000, 470); g.lineTo(1000, 540); g.fill();
    const fx0 = Q.net.online ? 757 : 937;
    g.fillStyle = '#5d4037'; g.fillRect(fx0, fy - 120, 6, 100);
    g.fillStyle = '#ff6f00'; g.beginPath(); g.moveTo(fx0 + 6, fy - 118); for (let i = 0; i <= 6; i++) g.lineTo(fx0 + 6 + i * 10, fy - 118 + Math.sin(frame * 0.15 + i) * 4); for (let i = 6; i >= 0; i--) g.lineTo(fx0 + 6 + i * 10, fy - 82 + Math.sin(frame * 0.15 + i) * 4); g.fill();
    // ground
    g.fillStyle = '#8bc34a'; g.fillRect(0, 540, W, 180);
    g.fillStyle = '#7cb342'; g.fillRect(0, 540, W, 12);
    // characters (use last player's face if any)
    const lp = players.find(function (p) { return p.id === settings.lastPlayer; });
    if (lp && lp.face && !menuFaces[lp.face]) { menuFaces[lp.face] = 'loading'; loadFace(lp.face).then(function (im) { menuFaces[lp.face] = im || null; }); }
    const lpFace = lp && lp.face && menuFaces[lp.face] && menuFaces[lp.face] !== 'loading' ? menuFaces[lp.face] : null;
    Q.CHAR_ORDER.forEach(function (id, i) {
      const x = 640 + i * 125, y = 660 + (i % 2) * 20;
      const useFace = lp && lp.char === id ? lpFace : null;
      A.drawCharacter(g, { ch: Q.CHARACTERS[id], face: useFace, x: x, y: y, s: 0.78, pose: (Math.floor(frame / 90) + i) % 5 === 0 ? 'win' : 'idle', t: frame + i * 20 });
    });
  }

  /* ================= MAIN LOOP ================= */
  const STEP = 1000 / 60;
  let last = performance.now(), acc = 0;
  function tick() {
    frame++;
    if (phase === 'countdown') {
      countT++;
      if (countT === 1 || countT === 41 || countT === 81) Q.audio.play('count');
      if (countT === 121) { Q.audio.play('go'); haptic(25); phase = 'play'; clearPressed(); }
      A.updateFx();
    } else if (phase === 'play' || phase === 'ending') {
      const inp = readInput();
      stage.update(inp);
      clearPressed();
      A.updateFx();
      if (phase === 'ending' && endInfo && --endInfo.wait <= 0) endStage();
    } else if (phase === 'menu') {
      clearPressed();
    } else {
      clearPressed();
      A.updateFx();
    }
    if (shakeAmt > 0) { shakeAmt *= 0.85; if (shakeAmt < 0.4) shakeAmt = 0; }
    if (current === 'scr-edit') { previewT++; if (previewT % 2 === 0) drawPreview(); }
  }
  function render() {
    A.beginFrame();
    g.setTransform(scale, 0, 0, scale, 0, 0);
    if (stage && (phase === 'play' || phase === 'ending' || phase === 'countdown' || phase === 'paused' || phase === 'intro' || phase === 'result')) {
      g.save();
      if (shakeAmt > 0 && !settings.calm) { const st = performance.now() * 0.06; g.translate(Math.sin(st * 1.7) * shakeAmt * 0.5, Math.cos(st * 2.3) * shakeAmt * 0.5); }
      stage.draw(g);
      A.drawFx(g);
      g.restore();
      if (phase === 'countdown') drawCountdown();
      updateHud();
    } else {
      drawMenu();
    }
  }
  function drawCountdown() {
    const n = countT < 40 ? '3' : countT < 80 ? '2' : countT < 120 ? '1' : 'GO!';
    const k = (countT % 40) / 40;
    g.save();
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, W, H);
    g.translate(640, 360); g.scale(1.6 - k * 0.5, 1.6 - k * 0.5);
    g.font = '160px "Bangers", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 16; g.strokeStyle = '#2a0045'; g.strokeText(n, 0, 0);
    g.fillStyle = n === 'GO!' ? '#69f0ae' : '#ffc21a'; g.fillText(n, 0, 0);
    g.restore();
  }
  let perfSum = 0, perfN = 0;
  function perfTrack(ms) {
    if (phase !== 'play') return;
    perfSum += ms; perfN++;
    if (perfN >= 120) {
      const avg = perfSum / perfN; perfSum = 0; perfN = 0;
      if (avg > 9 && dprCap > 1) { dprCap = Math.max(1, dprCap - 0.5); fit(); }   // slow phone: draw fewer pixels
    }
  }
  function loop(now) {
    requestAnimationFrame(loop);
    let dt = now - last; last = now; if (dt > 250) dt = 250;
    try {
      acc += dt; let n = 0;
      while (acc >= STEP && n < 5) { if (phase !== 'paused') tick(); acc -= STEP; n++; }
      if (n >= 5) acc = 0;
      const r0 = performance.now();
      render();
      perfTrack(performance.now() - r0);
    } catch (err) {
      console.error('[Qila Fateh] error:', err);
      if (!loop.failed) {
        loop.failed = true; toast('Something went wrong — back to the menu.', 4000);
        try { goMenu(); show('scr-title'); } catch (e) { /* ignore */ }
        setTimeout(function () { loop.failed = false; }, 2000);
      }
    }
  }

  if (DEBUG) Q.debug = { finish: function (ok, pts) { if (curApi) curApi.finish(ok, pts || 500, ok ? '' : 'fail'); }, get run() { return run; }, get stage() { return stage; }, get phase() { return phase; }, startRun: startRun, players: function () { return players; } };

  /* ---------------- welcome + settings ---------------- */
  $('wel-go').addEventListener('click', function () { Q.audio.play('confirm'); settings.welcomed = true; saveSettings(); show('scr-title'); });
  function renderSettings() {
    const set = function (id, on) { $(id).classList.toggle('on', !!on); $(id).setAttribute('aria-pressed', on ? 'true' : 'false'); };
    set('s-sound', settings.sound); set('s-music', settings.music); set('s-vibe', settings.vibe); set('s-calm', settings.calm);
    $('s-vibe').classList.toggle('hidden', !isTouch || !navigator.vibrate);
    $('s-info').textContent = 'Qila Fateh v5 · ' + (Q.net.online ? 'Online leaderboard connected' : 'Offline: scores stay on this phone') + ' · ' + players.length + ' player(s) on this phone';
  }
  $('b-settings').addEventListener('click', function () { Q.audio.play('click'); renderSettings(); show('scr-settings'); });
  $('s-sound').addEventListener('click', function () { toggleSound(); renderSettings(); });
  $('s-music').addEventListener('click', function () { toggleMusic(); renderSettings(); });
  $('s-vibe').addEventListener('click', function () { settings.vibe = !settings.vibe; saveSettings(); soundLabels(); haptic(30); renderSettings(); Q.audio.play('click'); });
  $('s-calm').addEventListener('click', function () { settings.calm = !settings.calm; reduced = sysReduced || settings.calm; saveSettings(); renderSettings(); Q.audio.play('click'); });
  $('s-welcome').addEventListener('click', function () { Q.audio.play('click'); show('scr-welcome'); });
  function confirmBtn(id, label, action) {
    const b = $(id);
    b.addEventListener('click', function () {
      if (b.dataset.confirm === '1') { b.dataset.confirm = ''; b.textContent = label; action(); renderSettings(); }
      else { b.dataset.confirm = '1'; b.textContent = 'Tap again to confirm'; setTimeout(function () { b.dataset.confirm = ''; b.textContent = label; }, 3000); }
    });
  }
  confirmBtn('s-clear', '🧹 Clear device scores', function () { writeJSON(LS_SCORES, []); toast('Device scores cleared. Online scores are not affected.'); });
  confirmBtn('s-wipe', '🗑 Delete all players & photos', function () { players = []; savePlayers(); settings.lastPlayer = null; saveSettings(); faceCache.clear(); toast('All players and photos deleted from this phone.'); });
  reduced = sysReduced || settings.calm;

  musicLabels();
  show(settings.welcomed ? 'scr-title' : 'scr-welcome');
  requestAnimationFrame(loop);
  (function hideLoader() {
    const L = document.getElementById('loader'); if (!L) return;
    let done = false;
    const go = function () { if (done) return; done = true; L.classList.add('done'); setTimeout(function () { if (L.parentNode) L.parentNode.removeChild(L); }, 600); };
    try { if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { setTimeout(go, 350); }); else setTimeout(go, 500); } catch (e) { setTimeout(go, 500); }
    setTimeout(go, 3000);   // never wait longer than 3 s
  })();
})();
