// Demo – vorerst ein kurzer Platzhalter (Sternenflug, Drahtgitter-„40“, Texte), ohne Musik.
// Wird später durch die eigentliche Retro-Demo ersetzt; die Schnittstelle bleibt:
//   Demo.start(canvas, data, onEnd)  data = { name, host, when, plural }
//   Demo.stop()
//   Demo.still(canvas, data, t)      Standbild der Sekunde t (zum Testen: index.html?mock&still=8#k=test)
const Demo = (() => {
  'use strict';
  const W = 640, H = 360, LENGTH = 16;
  const buf = document.createElement('canvas');
  buf.width = W; buf.height = H;
  const g = buf.getContext('2d');
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const ease = k => { k = clamp(k); return k * k * (3 - 2 * k); };
  const fade = (t, a, b, f = 0.5) => clamp((t - a) / f) * clamp((b - t) / f);

  // ---------- Sterne ----------
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const STARS = Array.from({ length: 260 }, () => ({ x: rnd() * 2 - 1, y: rnd() * 2 - 1, z: rnd() }));
  function stars(t) {
    const speed = 0.15 + ease(t / 3) * 0.6;
    for (const s of STARS) {
      const z = 1 - ((s.z + t * speed * 0.35) % 1);
      const px = W / 2 + (s.x / z) * W * 0.3, py = H / 2 + (s.y / z) * H * 0.4;
      if (px < 0 || px >= W || py < 0 || py >= H) continue;
      const b = clamp(1.2 - z);
      g.fillStyle = `rgba(241,236,250,${b.toFixed(2)})`;
      const r = b > 0.7 ? 2 : 1;
      g.fillRect(px | 0, py | 0, r, r);
    }
  }

  // ---------- Drahtgitter-„40“ ----------
  const LOOPS = [
    [[0, 0], [1, 0], [1, 2], [2, 2], [2, 0], [3, 0], [3, 5], [2, 5], [2, 3], [0, 3]],
    [[4, 0], [7, 0], [7, 5], [4, 5]],
    [[5, 1], [6, 1], [6, 4], [5, 4]],
  ];
  const EDGES = [];
  for (const loop of LOOPS) {
    loop.forEach((p, i) => {
      const q = loop[(i + 1) % loop.length];
      const a = [p[0] - 3.5, p[1] - 2.5], b = [q[0] - 3.5, q[1] - 2.5];
      EDGES.push([[a[0], a[1], -0.5], [b[0], b[1], -0.5]], [[a[0], a[1], 0.5], [b[0], b[1], 0.5]],
        [[a[0], a[1], -0.5], [a[0], a[1], 0.5]]);
    });
  }
  function forty(t) {
    const k = ease((t - 6) / 2.5);
    if (k <= 0) return;
    const ry = Math.sin((t - 6) * 0.9) * 0.75 + (1 - k) * 6.283, rx = Math.sin(t * 0.7) * 0.25;
    const dist = 9 + (1 - k) * 60, scale = H * 0.9;
    const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
    const proj = ([x, y, z]) => {
      const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
      const y1 = y * cx - z1 * sx, z2 = y * sx + z1 * cx + dist;
      return [W / 2 + (x1 / z2) * scale, H * 0.42 + (y1 / z2) * scale];
    };
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const [col, w, a] of [['#2ec4b6', 5, 0.18], ['#7bd389', 2, 0.9]]) {
      g.strokeStyle = col; g.lineWidth = w; g.globalAlpha = a * k;
      g.beginPath();
      for (const [p, q] of EDGES) {
        const A = proj(p), B = proj(q);
        g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]);
      }
      g.stroke();
    }
    g.restore();
  }

  // ---------- Text ----------
  function text(str, y, size, col, alpha, wave = 0, t = 0) {
    if (alpha <= 0 || !str) return;
    g.save();
    g.globalAlpha = alpha;
    g.font = `900 ${size}px ui-monospace, Consolas, monospace`;
    g.textBaseline = 'middle';
    const chars = [...str], cw = g.measureText('M').width;
    let x = W / 2 - (chars.length * cw) / 2;
    chars.forEach((c, i) => {
      const dy = wave ? Math.sin(t * 4 + i * 0.5) * wave : 0;
      g.fillStyle = '#150d26'; g.fillText(c, x + 2, y + dy + 2);
      g.fillStyle = col; g.fillText(c, x, y + dy);
      x += cw;
    });
    g.restore();
  }

  function frame(t, d) {
    g.fillStyle = '#150d26';
    g.fillRect(0, 0, W, H);
    // dezenter Horizont
    const grd = g.createLinearGradient(0, H * 0.55, 0, H);
    grd.addColorStop(0, 'rgba(167,123,243,0)'); grd.addColorStop(1, 'rgba(167,123,243,.16)');
    g.fillStyle = grd; g.fillRect(0, H * 0.55, W, H * 0.45);
    stars(t);
    text(`HALLO ${d.name}!`, H / 2, 30, '#2ec4b6', fade(t, 0.5, 3.8), 4, t);
    text(`${d.host || 'JEMAND'} WIRD …`, H / 2, 30, '#f1ecfa', fade(t, 3.8, 6.6), 0, t);
    forty(t);
    text(d.plural ? 'IHR SEID EINGELADEN!' : 'DU BIST EINGELADEN!', H * 0.84, 24, '#7bd389', fade(t, 10, LENGTH - 0.4), 3, t);
    text(d.when || '', H * 0.93, 14, '#a99bc4', fade(t, 11, LENGTH - 0.4));
    const out = clamp((t - (LENGTH - 0.8)) / 0.8);
    if (out > 0) { g.fillStyle = `rgba(21,13,38,${out})`; g.fillRect(0, 0, W, H); }
  }

  function blit(canvas) {
    const c = canvas.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.drawImage(buf, 0, 0, canvas.width, canvas.height);
  }

  let raf = 0;
  function start(canvas, data, onEnd) {
    stop();
    const d = { ...data, name: (data.name || '').toUpperCase(), host: (data.host || '').toUpperCase(), when: (data.when || '').toUpperCase() };
    const t0 = performance.now();
    const step = now => {
      const t = (now - t0) / 1000;
      if (t >= LENGTH) { raf = 0; onEnd && onEnd(); return; }
      frame(t, d); blit(canvas);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  function still(canvas, data, t) {
    frame(t, { ...data, name: (data.name || '').toUpperCase(), host: (data.host || '').toUpperCase(), when: (data.when || '').toUpperCase() });
    blit(canvas);
  }

  return { start, stop, still, LENGTH };
})();
