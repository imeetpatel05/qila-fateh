/* =========================================================
   FACE EDITOR — load a photo (file or phone camera), then drag,
   zoom and rotate it inside a circle. Exports a 256×256 JPEG.
   The photo never leaves the player's device.
   ========================================================= */
window.Q = window.Q || {};

Q.faceEditor = (function () {
  const SIZE = 300, R = 130, OUT = 256;
  let cv, g, zoomEl, onChange = null;
  let img = null, zoom = 1, offX = 0, offY = 0, rot = 0;
  const pointers = new Map();
  let pinchStart = null;

  function init(canvas, zoomInput, changeCb) {
    cv = canvas; g = cv.getContext('2d'); zoomEl = zoomInput; onChange = changeCb;
    cv.width = SIZE; cv.height = SIZE;
    cv.addEventListener('pointerdown', down);
    cv.addEventListener('pointermove', move);
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (e) { cv.addEventListener(e, up); });
    cv.addEventListener('wheel', function (e) { if (!img) return; e.preventDefault(); setZoom(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08)); }, { passive: false });
    zoomEl.addEventListener('input', function () { setZoom(parseFloat(zoomEl.value)); });
    render();
  }

  function toLocal(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * SIZE / r.width, y: (e.clientY - r.top) * SIZE / r.height }; }
  function down(e) { if (!img) return; cv.setPointerCapture && cv.setPointerCapture(e.pointerId); pointers.set(e.pointerId, toLocal(e)); if (pointers.size === 2) pinchStart = { d: pinchDist(), z: zoom }; }
  function move(e) {
    if (!img || !pointers.has(e.pointerId)) return;
    const p = toLocal(e), prev = pointers.get(e.pointerId);
    pointers.set(e.pointerId, p);
    if (pointers.size === 2 && pinchStart) { setZoom(pinchStart.z * pinchDist() / Math.max(1, pinchStart.d)); return; }
    offX += p.x - prev.x; offY += p.y - prev.y;
    clampOffset(); render(); changed();
  }
  function up(e) { pointers.delete(e.pointerId); if (pointers.size < 2) pinchStart = null; }
  function pinchDist() { const a = Array.from(pointers.values()); return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); }

  function baseScale() {
    if (!img) return 1;
    const w = rot % 180 === 0 ? img.width : img.height, h = rot % 180 === 0 ? img.height : img.width;
    return (R * 2) / Math.min(w, h);
  }
  function clampOffset() {
    if (!img) return;
    const s = baseScale() * zoom;
    const w = (rot % 180 === 0 ? img.width : img.height) * s, h = (rot % 180 === 0 ? img.height : img.width) * s;
    const mx = Math.max(0, w / 2 - R), my = Math.max(0, h / 2 - R);
    offX = Math.max(-mx, Math.min(mx, offX)); offY = Math.max(-my, Math.min(my, offY));
  }
  function setZoom(z) { zoom = Math.max(1, Math.min(4, z)); zoomEl.value = String(zoom); clampOffset(); render(); changed(); }

  function drawImageTo(ctx, size) {
    const k = size / (R * 2);
    ctx.save();
    ctx.translate(size / 2 + offX * k, size / 2 + offY * k);
    ctx.rotate(rot * Math.PI / 180);
    const s = baseScale() * zoom * k;
    ctx.drawImage(img, -img.width * s / 2, -img.height * s / 2, img.width * s, img.height * s);
    ctx.restore();
  }

  function render() {
    if (!g) return;
    g.clearRect(0, 0, SIZE, SIZE);
    g.fillStyle = '#2a1247'; g.fillRect(0, 0, SIZE, SIZE);
    if (!img) {
      g.fillStyle = '#c9b8e0'; g.font = '600 16px Poppins, Arial'; g.textAlign = 'center';
      g.fillText('No photo yet', SIZE / 2, SIZE / 2 - 6);
      g.font = '13px Poppins, Arial'; g.fillText('Upload or take a selfie below', SIZE / 2, SIZE / 2 + 16);
      g.strokeStyle = 'rgba(255,255,255,0.4)'; g.setLineDash([6, 6]); g.lineWidth = 2;
      g.beginPath(); g.arc(SIZE / 2, SIZE / 2, R, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
      return;
    }
    g.save();
    g.translate((SIZE - R * 2) / 2, (SIZE - R * 2) / 2);
    drawImageTo(g, R * 2);
    g.restore();
    // darken outside the circle
    g.save();
    g.fillStyle = 'rgba(10,0,25,0.62)';
    g.beginPath(); g.rect(0, 0, SIZE, SIZE); g.arc(SIZE / 2, SIZE / 2, R, 0, Math.PI * 2, true); g.fill('evenodd');
    g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(SIZE / 2, SIZE / 2, R, 0, Math.PI * 2); g.stroke();
    // guide: eyes line
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1; g.setLineDash([4, 6]);
    g.beginPath(); g.moveTo(SIZE / 2 - R * 0.7, SIZE / 2 - R * 0.12); g.lineTo(SIZE / 2 + R * 0.7, SIZE / 2 - R * 0.12); g.stroke();
    g.setLineDash([]);
    g.restore();
  }

  function exportFace() {
    if (!img) return null;
    const c = document.createElement('canvas'); c.width = OUT; c.height = OUT;
    const x = c.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, OUT, OUT);
    drawImageTo(x, OUT);
    try { return c.toDataURL('image/jpeg', 0.86); } catch (e) { return null; }
  }
  function changed() { if (onChange) onChange(exportFace()); }

  /* Load a File; calls done(errorMessage|null) */
  function loadFile(file, done) {
    if (!file) { done('No file selected.'); return; }
    if (file.type && !/^image\//.test(file.type)) { done('Please choose a photo (JPG or PNG).'); return; }
    if (file.size > 25 * 1024 * 1024) { done('That photo is too large (over 25 MB).'); return; }
    const reader = new FileReader();
    reader.onerror = function () { done('Could not read this photo. Try a JPG or PNG.'); };
    reader.onload = function () {
      const im = new Image();
      im.onload = function () {
        // shrink big photos for speed
        const max = 1024, sc = Math.min(1, max / Math.max(im.width, im.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.width * sc)); c.height = Math.max(1, Math.round(im.height * sc));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        img = c; zoom = 1.25; offX = 0; offY = 0; rot = 0;
        zoomEl.value = String(zoom);
        clampOffset(); render(); changed();
        done(null);
      };
      im.onerror = function () { done('This photo format is not supported here. Try a JPG or PNG.'); };
      im.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  /* Load an existing saved face (dataURL) so it can be edited again */
  function loadDataURL(url, done) {
    if (!url) { clear(); if (done) done(); return; }
    const im = new Image();
    im.onload = function () {
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
      c.getContext('2d').drawImage(im, 0, 0);
      img = c; zoom = 1; offX = 0; offY = 0; rot = 0; zoomEl.value = '1';
      render(); if (done) done();
    };
    im.onerror = function () { clear(); if (done) done(); };
    im.src = url;
  }

  function rotate() { if (!img) return; rot = (rot + 90) % 360; clampOffset(); render(); changed(); }
  function clear() { img = null; zoom = 1; offX = 0; offY = 0; rot = 0; if (zoomEl) zoomEl.value = '1'; render(); }
  function hasPhoto() { return !!img; }

  return { init: init, loadFile: loadFile, loadDataURL: loadDataURL, rotate: rotate, clear: clear, exportFace: exportFace, hasPhoto: hasPhoto };
})();
