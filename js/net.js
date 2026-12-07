/* =========================================================
   QILA FATEH — online leaderboard (Google Sheet via Apps Script).
   Works when the game is served by the Apps Script web app
   (google.script.run exists). Otherwise the game runs offline
   with the device scoreboard only.
   Scores that fail to send are queued and retried later.
   ========================================================= */
(function () {
  'use strict';
  const LS_Q = 'qf_queue_v1', LS_DEV = 'qf_device_v1';
  function readJSON(k, fb) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } }
  function writeJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function rid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }

  let device = null;
  try { device = localStorage.getItem(LS_DEV); if (!device) { device = 'd' + rid(); localStorage.setItem(LS_DEV, device); } } catch (e) { device = 'd' + rid(); }

  const gsr = (typeof google !== 'undefined' && google.script && google.script.run) ? google.script.run : null;
  const API = (!gsr && Q.CONFIG && /^https:\/\/script\.google(usercontent)?\.com\//.test(String(Q.CONFIG.API_URL || '').trim())) ? String(Q.CONFIG.API_URL).trim() : '';
  const live = !!(gsr || API);
  const listeners = [];
  let board = null, boardAt = 0, loading = null, lastError = '';

  function callApi(fn, arg, ms) {
    // Plain-text POST: no CORS preflight; Apps Script answers with JSON.
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const t = setTimeout(function () { if (ctl) ctl.abort(); }, ms || 15000);
    return fetch(API, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: fn, data: arg }), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { clearTimeout(t); if (!j || j.ok !== true) throw new Error((j && j.error) || 'bad reply'); return j.result; },
        function (e) { clearTimeout(t); throw e instanceof Error ? e : new Error(String(e)); });
  }
  function call(fn, arg, ms) {
    if (!gsr && API) return callApi(fn, arg, ms);
    return new Promise(function (res, rej) {
      if (!gsr) { rej(new Error('offline')); return; }
      let done = false;
      const t = setTimeout(function () { if (!done) { done = true; rej(new Error('timeout')); } }, ms || 15000);
      try {
        gsr.withSuccessHandler(function (r) { if (done) return; done = true; clearTimeout(t); res(r); })
          .withFailureHandler(function (e) { if (done) return; done = true; clearTimeout(t); rej(e instanceof Error ? e : new Error(String(e && e.message || e))); })[fn](arg);
      } catch (e) { done = true; clearTimeout(t); rej(e); }
    });
  }

  function setBoard(b) { if (b && b.all) { board = b; boardAt = Date.now(); listeners.forEach(function (f) { try { f(board); } catch (e) { /* ignore */ } }); } }

  function leaderboard(force) {
    if (!live) return Promise.reject(new Error('offline'));
    if (!force && board && Date.now() - boardAt < 20000) return Promise.resolve(board);
    if (loading) return loading;
    loading = call('getLeaderboard', null, 15000).then(function (b) { loading = null; lastError = ''; setBoard(b); return b; },
      function (e) { loading = null; lastError = e.message; throw e; });
    return loading;
  }

  function queue() { const q = readJSON(LS_Q, []); return Array.isArray(q) ? q : []; }
  function submit(entry) {
    const payload = Object.assign({ device: device, runId: rid() }, entry);
    if (!live) return Promise.reject(new Error('offline'));
    return call('submitScore', payload, 20000).then(function (r) {
      if (r && r.board) setBoard(r.board);
      flush();
      return r;
    }, function (e) {
      // keep it for later unless the server says the score itself is invalid
      if (!/rejected/i.test(e.message)) { const q = queue(); q.push(payload); writeJSON(LS_Q, q.slice(-20)); }
      throw e;
    });
  }
  let flushing = false;
  function flush() {
    if (!live || flushing) return;
    const q = queue(); if (!q.length) return;
    flushing = true;
    const item = q[0];
    call('submitScore', item, 20000).then(function (r) {
      writeJSON(LS_Q, queue().filter(function (x) { return x.runId !== item.runId; }));
      if (r && r.board) setBoard(r.board);
      flushing = false; flush();
    }, function (e) {
      if (/rejected/i.test(e.message)) writeJSON(LS_Q, queue().filter(function (x) { return x.runId !== item.runId; }));
      flushing = false;
    });
  }

  window.Q = window.Q || {};
  Q.net = {
    online: live,
    mode: gsr ? 'apps-script' : API ? 'api' : 'offline',
    device: device,
    leaderboard: leaderboard,
    checkName: function (name, pin) { return call('checkName', { name: name, pin: pin }, 12000); },
    submit: submit,
    flush: flush,
    pending: function () { return queue().length; },
    cached: function () { return board; },
    cachedAt: function () { return boardAt; },
    lastError: function () { return lastError; },
    onBoard: function (f) { listeners.push(f); }
  };
  if (live) setTimeout(flush, 3000);
})();
