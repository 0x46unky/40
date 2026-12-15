// Einladungs-Demo im Stil eines Weltraum-Film-Intros (Canvas 2D, 1280×720), Zeitplan siehe Music.T.
// Sternenhimmel → blaue Zeile → Fanfare und die 40 → Lauftext in Perspektive → Kamera schwenkt zum
// Verstärker → Gitarren-Raumschiff fliegt ein und schießt → Explosion.
// Schnittstelle:
//   Demo.start(canvas, data, onEnd)  data = { intro, episode, crawlTitle, crawl } (Platzhalter schon ersetzt)
//   Demo.stop()
//   Demo.still(canvas, data, t)      Standbild der Sekunde t (zum Testen: index.html?mock&still=30#k=test)
const Demo = (() => {
  'use strict';
  const W = 1280, H = 720, T = Music.T;
  const YELLOW = '#ffe14a', BLUE = '#4bd5ee';
  const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = k => { k = clamp(k); return k * k * (3 - 2 * k); };
  const fade = (t, a, b, f = 0.8) => clamp((t - a) / f) * clamp((b - t) / f);
  function rng(seed) {
    return () => {
      seed = (seed + 0x6D2B79F5) | 0;
      let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }

  let g = null; // Zeichenkontext des Ausgabe-Canvas

  // ---------- Sterne ----------
  // Feste 3D-Positionen; die Kamera fliegt langsam vorwärts und schwenkt am Ende nach unten.
  const R = rng(40);
  const STARS = Array.from({ length: 1100 }, () => {
    const z = 0.25 + R() * 0.75;
    return { x: (R() * 1.3 - 0.65) * W * z, y: (R() * 2.4 - 0.6) * H * z, z,
      b: 0.35 + R() * 0.65, tw: R() * 6.28, c: R() < 0.12 ? '#cfe3ff' : R() < 0.08 ? '#ffe9c4' : '#ffffff' };
  });
  const travel = t => 0.006 * t + 0.03 * ease(t / T.HIT);
  const panAt = t => ease((t - T.PAN[0]) / (T.PAN[1] - T.PAN[0])) * H * 1.05;
  function stars(t) {
    const D = travel(t), pan = panAt(t), on = clamp(t / 2.5);
    for (const s of STARS) {
      const z = 0.25 + ((((s.z - 0.25 - D) % 0.75) + 0.75) % 0.75);
      const px = W / 2 + s.x / z, py = H / 2 + s.y / z - pan;
      if (px < -4 || px > W + 4 || py < -4 || py > H + 4) continue;
      const a = on * s.b * clamp((1 - z) / 0.12 + 0.2) * (0.75 + 0.25 * Math.sin(t * 2.3 + s.tw));
      const r = z < 0.45 ? 2.5 : z < 0.7 ? 2 : 1.4;
      g.globalAlpha = a; g.fillStyle = s.c;
      g.fillRect(px - r / 2, py - r / 2, r, r);
    }
    g.globalAlpha = 1;
  }

  // ---------- Blaue Zeile ----------
  function wrap(text, font, maxW) {
    g.font = font;
    const lines = [];
    for (const para of String(text).split('\n')) {
      let line = '';
      for (const w of para.split(/\s+/).filter(Boolean)) {
        const test = line ? line + ' ' + w : w;
        if (line && g.measureText(test).width > maxW) { lines.push(line); line = w; } else line = test;
      }
      lines.push(line);
    }
    return lines;
  }
  function intro(t, d) {
    const a = fade(t, T.INTRO[0], T.INTRO[1], 1);
    if (a <= 0 || !d.intro) return;
    const font = `400 40px ${FONT}`;
    const lines = wrap(d.intro, font, W * 0.62);
    g.globalAlpha = a; g.fillStyle = BLUE; g.font = font; g.textBaseline = 'middle'; g.textAlign = 'left';
    lines.forEach((l, i) => g.fillText(l, W * 0.18, H / 2 + (i - (lines.length - 1) / 2) * 54));
    g.globalAlpha = 1;
  }

  // ---------- Die 40 ----------
  // Umriss in Gelb, innen schwarz; erscheint mit der Fanfare riesig und schrumpft in die Tiefe.
  const LOGO = new Path2D(
    'M52 0 H90 V86 H104 V112 H90 V140 H56 V112 H0 V84 Z M56 38 L26 86 H56 Z ' +
    'M162 0 H174 A44 44 0 0 1 218 44 V96 A44 44 0 0 1 174 140 H162 A44 44 0 0 1 118 96 V44 A44 44 0 0 1 162 0 Z ' +
    'M162 34 A10 10 0 0 0 152 44 V96 A10 10 0 0 0 162 106 H174 A10 10 0 0 0 184 96 V44 A10 10 0 0 0 174 34 Z');
  function logo(t) {
    const e = t - T.HIT;
    if (e < 0 || e > 9) return;
    const sc = 1.05 * Math.exp(-e * 0.38) * (W / 218);
    g.save();
    g.globalAlpha = clamp(1 - (e - 6.5) / 2);
    g.translate(W / 2, H / 2); g.scale(sc, sc); g.translate(-109, -70);
    g.fillStyle = '#000'; g.fill(LOGO, 'evenodd');
    g.strokeStyle = YELLOW; g.lineWidth = 3.4; g.lineJoin = 'miter'; g.stroke(LOGO);
    g.restore();
  }

  // ---------- Lauftext ----------
  // Der Text wird einmal auf eine Textur gezeichnet und dann Zeile für Zeile in Perspektive auf den Schirm gelegt.
  // FAR: Größe der letzten Zeile am Ende (1 = ganz vorn); Tempo begrenzt, damit man mitlesen kann
  const TW = 1000, Y0 = 50, WB = 1240, K = (H - Y0) * TW / WB, FAR = 0.45, SPEED = [40, 70];
  let tex = null, texKey = '';
  function buildCrawl(d) {
    const key = [d.episode, d.crawlTitle, d.crawl].join('|');
    if (tex && key === texKey) return;
    texKey = key;
    const c = document.createElement('canvas'), x = c.getContext('2d');
    const BODY = `600 56px ${FONT}`, TITLE = `800 70px ${FONT}`, LH = 74;
    const measure = (font, s) => { x.font = font; return x.measureText(s).width; };
    const wrapW = (font, text, maxW) => {
      const out = [];
      for (const para of String(text).split(/\n\s*\n/)) {
        const words = para.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
        let line = [];
        for (const w of words) {
          if (line.length && measure(font, [...line, w].join(' ')) > maxW) { out.push({ words: line, last: false }); line = [w]; }
          else line.push(w);
        }
        if (line.length) out.push({ words: line, last: true });
        out.push(null); // Absatzende
      }
      return out;
    };
    const blocks = [];
    let y = 0;
    if (d.episode) { blocks.push({ font: `500 46px ${FONT}`, text: d.episode.toUpperCase(), y: y + 30 }); y += 80; }
    if (d.crawlTitle) {
      for (const l of wrapW(TITLE, d.crawlTitle.toUpperCase(), TW)) {
        if (l) { blocks.push({ font: TITLE, text: l.words.join(' '), y: y + 36 }); y += 80; }
      }
      y += 50;
    }
    for (const l of wrapW(BODY, d.crawl || '', TW)) {
      if (!l) { y += 34; continue; }
      blocks.push({ font: BODY, words: l.words, last: l.last, y: y + 37 });
      y += LH;
    }
    c.width = TW; c.height = Math.ceil(y + 20);
    x.fillStyle = YELLOW; x.textBaseline = 'middle';
    for (const b of blocks) {
      x.font = b.font;
      if (b.text) { x.textAlign = 'center'; x.fillText(b.text, TW / 2, b.y); continue; }
      x.textAlign = 'left';
      // Blocksatz wie im Film, letzte Zeile eines Absatzes linksbündig
      const widths = b.words.map(w => x.measureText(w).width), sum = widths.reduce((s, v) => s + v, 0);
      const gap = b.last || b.words.length < 2 ? x.measureText(' ').width : (TW - sum) / (b.words.length - 1);
      let px = 0;
      b.words.forEach((w, i) => { x.fillText(w, px, b.y); px += widths[i] + gap; });
    }
    tex = c;
  }
  function crawl(t) {
    if (!tex || t < T.CRAWL[0] || t > T.CRAWL[1] + 1) return;
    const speed = clamp((tex.height + K * (1 / FAR - 1)) / (T.CRAWL[1] - T.CRAWL[0]), SPEED[0], SPEED[1]);
    const scroll = (t - T.CRAWL[0]) * speed - 10;
    const out = clamp((T.CRAWL[1] - t) / 1.8);
    for (let sy = Y0 + 4; sy < H; sy += 2) {
      const s = (sy - Y0) / (H - Y0);
      const v = scroll - K * (1 / s - 1);
      if (v < 0 || v >= tex.height) continue;
      const dv = Math.max(1, (K / (s * s * (H - Y0))) * 2);
      const w = WB * s;
      g.globalAlpha = clamp((s - 0.05) / 0.2) * out;
      g.drawImage(tex, 0, v, TW, Math.min(dv, tex.height - v), W / 2 - w / 2, sy, w, 2);
    }
    g.globalAlpha = 1;
  }

  // ---------- Verstärker ----------
  const AMP = { x: W * 0.68, y: H * 0.62, s: 0.9 };
  const ampPos = t => ({ x: AMP.x + Math.sin(t * 0.5) * 6, y: AMP.y + (H * 1.05 - panAt(t)) + Math.sin(t * 0.8) * 5, s: AMP.s });
  function amp(t) {
    if (t < T.PAN[0] || t >= T.BOOM) return;
    const p = ampPos(t);
    if (p.y > H + 260) return;
    g.save();
    g.translate(p.x, p.y); g.rotate(Math.sin(t * 0.4) * 0.03); g.scale(p.s, p.s);
    // Leuchten
    const halo = g.createRadialGradient(0, 0, 60, 0, 0, 330);
    halo.addColorStop(0, 'rgba(75,213,238,.16)'); halo.addColorStop(1, 'rgba(75,213,238,0)');
    g.fillStyle = halo; g.fillRect(-340, -340, 680, 680);
    // Oberseite und rechte Seite
    g.fillStyle = '#2b2730';
    g.beginPath(); g.moveTo(-130, -150); g.lineTo(130, -150); g.lineTo(172, -178); g.lineTo(-88, -178); g.closePath(); g.fill();
    g.fillStyle = '#121016';
    g.beginPath(); g.moveTo(130, -150); g.lineTo(172, -178); g.lineTo(172, 122); g.lineTo(130, 150); g.closePath(); g.fill();
    g.fillStyle = '#0c0b0e'; g.fillRect(-20, -172, 80, 10); // Griff
    // Front
    g.fillStyle = '#1d1b21'; g.fillRect(-130, -150, 260, 300);
    g.strokeStyle = '#3d3846'; g.lineWidth = 3; g.strokeRect(-130, -150, 260, 300);
    // Bedienfeld mit Reglern
    const panel = g.createLinearGradient(0, -140, 0, -100);
    panel.addColorStop(0, '#e6c770'); panel.addColorStop(1, '#a8833a');
    g.fillStyle = panel; g.fillRect(-120, -140, 240, 40);
    for (let i = 0; i < 8; i++) {
      const kx = -96 + i * 26;
      g.fillStyle = '#111'; g.beginPath(); g.arc(kx, -120, 8, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#efe6d8'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(kx, -120); g.lineTo(kx + Math.cos(-0.6 + i * 0.25) * 7, -120 + Math.sin(-0.6 + i * 0.25) * 7); g.stroke();
    }
    g.fillStyle = Math.sin(t * 5) > -0.3 ? '#ff4040' : '#5a1010';
    g.beginPath(); g.arc(108, -120, 5, 0, Math.PI * 2); g.fill();
    // Bespannung
    g.fillStyle = '#2e2620'; g.fillRect(-118, -92, 236, 232);
    g.save(); g.beginPath(); g.rect(-118, -92, 236, 232); g.clip();
    g.strokeStyle = 'rgba(90,75,60,.45)'; g.lineWidth = 1;
    for (let i = -240; i < 240; i += 7) { g.beginPath(); g.moveTo(i, -92); g.lineTo(i + 232, 140); g.moveTo(i + 232, -92); g.lineTo(i, 140); g.stroke(); }
    g.restore();
    g.strokeStyle = '#5a4e44'; g.lineWidth = 2; g.strokeRect(-118, -92, 236, 232);
    g.fillStyle = '#efe6d8'; g.font = `italic 800 46px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('40', 0, -55);
    g.fillStyle = '#8d8a94';
    for (const [cx, cy] of [[-130, -150], [130, -150], [-130, 150], [130, 150]]) g.fillRect(cx - 9, cy - 9, 18, 18);
    g.strokeStyle = 'rgba(120,200,255,.5)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(-130, 150); g.lineTo(-130, -150); g.lineTo(-88, -178); g.stroke();
    g.restore();
  }

  // ---------- Gitarren-Raumschiff ----------
  // Lokale Koordinaten: Kopfplatte (Bug) zeigt nach +x, Korpus mit Triebwerk hinten.
  const BODY = new Path2D(
    'M-205 0 C-215 -55 -160 -72 -130 -52 C-112 -40 -96 -48 -82 -60 C-66 -74 -40 -72 -38 -56 ' +
    'C-36 -42 -54 -30 -54 -14 L-54 14 C-54 28 -42 36 -46 48 C-50 62 -74 64 -88 54 ' +
    'C-100 46 -112 44 -130 54 C-160 72 -215 55 -205 0 Z');
  const GUARD = new Path2D(
    'M-178 -6 C-176 -38 -150 -44 -128 -34 C-110 -26 -96 -34 -84 -44 C-72 -54 -58 -50 -60 -38 L-60 30 ' +
    'C-62 42 -78 46 -90 40 C-104 34 -120 36 -134 44 C-156 54 -180 30 -178 -6 Z');
  const HEAD = new Path2D('M152 -10 L168 -13 C182 -22 204 -24 214 -16 C220 -10 214 -2 206 0 L190 6 C178 12 166 12 152 10 Z');
  function guitar(x, y, ang, s, t, boost = 0) {
    g.save();
    g.translate(x, y); g.rotate(ang); g.scale(s, s);
    // Triebwerksstrahl
    const fl = 1 + Math.sin(t * 40) * 0.08 + boost;
    const jet = g.createRadialGradient(-215, 0, 4, -215, 0, 90 * fl);
    jet.addColorStop(0, 'rgba(255,255,255,.95)'); jet.addColorStop(0.25, 'rgba(110,200,255,.75)'); jet.addColorStop(1, 'rgba(46,120,255,0)');
    g.fillStyle = jet; g.beginPath(); g.ellipse(-230, 0, 95 * fl, 48, 0, 0, Math.PI * 2); g.fill();
    // Korpus (Sunburst)
    const sb = g.createRadialGradient(-125, 0, 8, -125, 0, 95);
    sb.addColorStop(0, '#f4b942'); sb.addColorStop(0.45, '#e86a3a'); sb.addColorStop(0.8, '#9a1f3c'); sb.addColorStop(1, '#3a0d1e');
    g.fillStyle = sb; g.fill(BODY);
    g.strokeStyle = '#efe6d8'; g.lineWidth = 2.2; g.stroke(BODY);
    g.fillStyle = 'rgba(239,230,216,.92)'; g.fill(GUARD);
    g.strokeStyle = 'rgba(60,40,40,.5)'; g.lineWidth = 1; g.stroke(GUARD);
    // Hals mit Griffbrett, Bünden und Punkten
    g.fillStyle = '#d29a5c'; g.fillRect(-60, -9, 214, 18);
    g.fillStyle = '#4a2a18'; g.fillRect(-60, -7.5, 214, 15);
    g.strokeStyle = '#c9c6cf'; g.lineWidth = 1.2;
    for (let i = 0, fx = 152; i < 21; i++) { fx -= (212 / 21) * (1.35 - i * 0.03); g.beginPath(); g.moveTo(fx, -7.5); g.lineTo(fx, 7.5); g.stroke(); }
    g.fillStyle = '#efe6d8';
    for (const fx of [120, 96, 74, 55, 30, 0]) { g.beginPath(); g.arc(fx, 0, 1.8, 0, Math.PI * 2); g.fill(); }
    // Kopfplatte mit Mechaniken
    g.fillStyle = '#d29a5c'; g.fill(HEAD); g.strokeStyle = '#7a5530'; g.lineWidth = 1; g.stroke(HEAD);
    g.fillStyle = '#c9c6cf';
    for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(166 + i * 8, -17 - i * 0.6, 2.6, 0, Math.PI * 2); g.fill(); }
    // Tonabnehmer, Steg, Regler
    for (const px of [-150, -118, -86]) {
      g.fillStyle = '#16141a'; g.fillRect(px - 5, -17, 10, 34);
      g.fillStyle = '#9a96a3'; for (let k = 0; k < 6; k++) g.fillRect(px - 1.5, -14 + k * 5.4, 3, 2);
    }
    g.fillStyle = '#c9c6cf'; g.fillRect(-186, -19, 12, 38);
    for (const [kx, ky] of [[-168, 30], [-150, 38], [-132, 42]]) { g.beginPath(); g.arc(kx, ky, 5, 0, Math.PI * 2); g.fill(); }
    // Saiten
    g.strokeStyle = 'rgba(230,230,240,.7)'; g.lineWidth = 0.6;
    for (let k = 0; k < 6; k++) { const yy = -6 + k * 2.4; g.beginPath(); g.moveTo(-180, yy); g.lineTo(152, yy); g.stroke(); }
    // Laserkanonen an den Hörnern und am Bug
    g.fillStyle = '#ff5a5a';
    g.globalAlpha = 0.6 + 0.4 * Math.sin(t * 9);
    for (const [cx, cy] of GUNS) { g.beginPath(); g.arc(cx, cy, 3.5, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }
  const GUNS = [[214, -16], [-44, -64], [-48, 56]];
  // Flugbahn: von oben über die Kamera hinweg in die Tiefe, dann auf den Verstärker ausrichten.
  function shipAt(t) {
    const e = t - T.SHIP;
    if (t < T.BOOM + 0.5) {
      const k = ease(e / 5.2);
      const x = lerp(W * 0.22, W * 0.3, k), y = lerp(-H * 0.6, H * 0.36, k) + Math.sin(t * 1.3) * 4 * k;
      const s = lerp(3.4, 0.62, Math.pow(k, 0.7));
      const target = ampPos(t);
      const travelAng = Math.atan2(H * 0.96, W * 0.08);
      const aimAng = Math.atan2(target.y - y, target.x - x);
      return { x, y, s, ang: lerp(travelAng, aimAng, ease((e - 2.6) / 2.4)) };
    }
    // nach der Explosion: abdrehen und davonfliegen
    const k = ease((t - T.BOOM - 0.5) / 3.2);
    const p = shipAt(T.BOOM + 0.499);
    return { x: lerp(p.x, W * 1.05, k), y: lerp(p.y, H * 0.08, k), s: lerp(p.s, 0.22, k), ang: lerp(p.ang, -0.5, ease(k * 1.6)) };
  }
  const local = (p, lx, ly) => ({
    x: p.x + (lx * Math.cos(p.ang) - ly * Math.sin(p.ang)) * p.s,
    y: p.y + (lx * Math.sin(p.ang) + ly * Math.cos(p.ang)) * p.s,
  });
  function ship(t) {
    if (t < T.SHIP) return;
    const p = shipAt(t);
    guitar(p.x, p.y, p.ang, p.s, t, t > T.BOOM + 0.5 ? 0.5 : 0);
  }
  // Schüsse vom Bug und von den Hörnern; Ziele leicht gestreut, der letzte trifft die Mitte
  function lasers(t) {
    const H2 = rng(7);
    T.SHOTS.forEach((s, i) => {
      const last = i === T.SHOTS.length - 1;
      const dx = last ? 0 : (H2() - 0.5) * 120, dy = last ? 0 : (H2() - 0.5) * 140;
      const e = t - s;
      if (e < 0 || e > T.BOLT + 0.25) return;
      const a = local(shipAt(s), GUNS[i % 3][0], GUNS[i % 3][1]);
      const tgt = ampPos(s + T.BOLT), b = { x: tgt.x + dx, y: tgt.y + dy };
      g.save(); g.globalCompositeOperation = 'lighter';
      if (e <= T.BOLT) {
        const k = e / T.BOLT, k0 = Math.max(0, k - 0.22);
        const x0 = lerp(a.x, b.x, k0), y0 = lerp(a.y, b.y, k0), x1 = lerp(a.x, b.x, k), y1 = lerp(a.y, b.y, k);
        g.lineCap = 'round';
        g.strokeStyle = 'rgba(255,40,40,.55)'; g.lineWidth = 9; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
        g.strokeStyle = '#ffd0d0'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      } else if (t < T.BOOM) {
        const k = (e - T.BOLT) / 0.25, r = 10 + k * 40;
        const gr = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, r);
        gr.addColorStop(0, `rgba(255,240,200,${1 - k})`); gr.addColorStop(0.4, `rgba(255,120,60,${0.8 * (1 - k)})`); gr.addColorStop(1, 'rgba(255,60,40,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(b.x, b.y, r, 0, Math.PI * 2); g.fill();
      }
      g.restore();
    });
  }

  // ---------- Explosion ----------
  const DR = rng(1987);
  const DEBRIS = Array.from({ length: 70 }, () => ({
    a: DR() * Math.PI * 2, v: 120 + DR() * 520, r: DR() * 6, vr: (DR() - 0.5) * 14,
    w: 6 + DR() * 22, h: 4 + DR() * 12, knob: DR() < 0.2, gold: DR() < 0.25,
  }));
  const SPARKS = Array.from({ length: 160 }, () => ({ a: DR() * Math.PI * 2, v: 200 + DR() * 900, life: 0.6 + DR() * 1.6 }));
  function explosion(t) {
    const e = t - T.BOOM;
    if (e < 0) return;
    const c = ampPos(T.BOOM);
    g.save(); g.globalCompositeOperation = 'lighter';
    if (e < 2.6) { // Feuerball
      const r = 40 + Math.pow(e, 0.6) * 340, a = clamp(1 - e / 2.6);
      const fb = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, r);
      fb.addColorStop(0, `rgba(255,255,240,${a})`); fb.addColorStop(0.25, `rgba(255,225,120,${a})`);
      fb.addColorStop(0.55, `rgba(240,120,60,${0.8 * a})`); fb.addColorStop(1, 'rgba(232,87,126,0)');
      g.fillStyle = fb; g.beginPath(); g.arc(c.x, c.y, r, 0, Math.PI * 2); g.fill();
    }
    if (e < 3) { // Druckwelle als flacher Ring
      const rx = 30 + e * 620, a = clamp(1 - e / 3);
      g.save(); g.translate(c.x, c.y); g.rotate(-0.12);
      for (const [lw, al] of [[18, 0.25], [6, 0.8]]) {
        g.strokeStyle = `rgba(170,220,255,${al * a})`; g.lineWidth = lw * (1 - e / 3.2);
        g.beginPath(); g.ellipse(0, 0, rx, rx * 0.16, 0, 0, Math.PI * 2); g.stroke();
      }
      g.restore();
    }
    for (const s of SPARKS) { // Funken
      if (e > s.life) continue;
      const d = s.v * (1 - Math.exp(-e * 1.8)) / 1.8;
      g.fillStyle = `rgba(255,${(180 + (s.v % 60)) | 0},120,${1 - e / s.life})`;
      g.fillRect(c.x + Math.cos(s.a) * d, c.y + Math.sin(s.a) * d * 0.8, 3, 3);
    }
    g.restore();
    for (const p of DEBRIS) { // Trümmer des Verstärkers
      const d = p.v * e * (1 - e * 0.04);
      const x = c.x + Math.cos(p.a) * d, y = c.y + Math.sin(p.a) * d * 0.85;
      if (x < -50 || x > W + 50 || y < -50 || y > H + 50) continue;
      g.save(); g.translate(x, y); g.rotate(p.r + p.vr * e);
      g.globalAlpha = clamp(1 - e / 4);
      if (p.knob) { g.fillStyle = '#111'; g.beginPath(); g.arc(0, 0, p.h * 0.6, 0, Math.PI * 2); g.fill(); }
      else {
        g.fillStyle = p.gold ? '#c9a24a' : '#24212a'; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        g.strokeStyle = `rgba(255,150,70,${clamp(1 - e / 1.5)})`; g.lineWidth = 2; g.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }
      g.restore();
    }
  }

  // ---------- Bild ----------
  function frame(t, d) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    const e = t - T.BOOM;
    if (e > 0 && e < 1.4) { const k = 16 * (1 - e / 1.4); g.translate((Math.sin(t * 91) * k) | 0, (Math.cos(t * 77) * k) | 0); }
    stars(t);
    amp(t);
    intro(t, d);
    crawl(t);
    logo(t);
    ship(t);
    lasers(t);
    explosion(t);
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (e > 0 && e < 0.7) { g.fillStyle = `rgba(255,255,255,${0.85 * (1 - e / 0.7)})`; g.fillRect(0, 0, W, H); }
    const end = clamp((t - (T.END - 1.6)) / 1.4);
    if (end > 0) { g.fillStyle = `rgba(0,0,0,${end})`; g.fillRect(0, 0, W, H); }
  }

  function prepare(canvas, data) {
    canvas.width = W; canvas.height = H;
    g = canvas.getContext('2d');
    buildCrawl(data);
  }

  let raf = 0;
  function start(canvas, data, onEnd) {
    stop();
    prepare(canvas, data);
    // Uhr der Musik, damit Bild und Ton zusammenbleiben; ohne Ton die Systemuhr
    // (blockiert der Browser den Ton, läuft die Demo stumm mit der Systemuhr weiter)
    const p0 = performance.now();
    let t0 = null;
    try { t0 = Music.start(); } catch (_) { /* kein WebAudio */ }
    const clock = () => t0 !== null && Music.running() ? Music.now() - t0 : (performance.now() - p0) / 1000 - 0.2;
    const step = () => {
      const t = Math.max(0, clock());
      if (t >= T.END) { raf = 0; Music.stop(); onEnd && onEnd(); return; }
      frame(t, data);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    Music.stop();
  }
  function still(canvas, data, t) { prepare(canvas, data); frame(t, data); }

  return { start, stop, still, LENGTH: T.END };
})();
