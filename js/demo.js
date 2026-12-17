// Einladungs-Demo im Stil eines Weltraum-Film-Intros (Canvas 2D, 1280×720), Zeitplan siehe Music.T.
// Sternenhimmel → blaue Zeile → Fanfare und Schriftzug AGING WARS → Lauftext in Perspektive → Kamera schwenkt zum
// Verstärker fliegt ein → Telecaster-Raumschiff fliegt ein und schießt → Explosion.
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

  // ---------- Schriftzug AGING WARS ----------
  // Im Stil klassischer Weltraum-Filmlogos: breite, runde Blockbuchstaben dicht an dicht, gelber Umriss, innen schwarz,
  // lang auslaufender Balken vorn in der ersten und hinten in der zweiten Zeile. Jeder Buchstabe ist eine Mittellinie;
  // gezeichnet wird sie zweimal (breit in Gelb, schmaler in Schwarz), so verschmelzen die Umrisse benachbarter
  // Buchstaben. Oben und unten wird gerade abgeschnitten. Einmal auf ein eigenes Canvas gezeichnet, dann nur skaliert.
  const LH = 100, LS = 26, LO = 5, LLEAD = 22, LEXT = 56;   // Höhe, Strichstärke, Umriss, Zeilenabstand, Auslauf
  const LROUND = 44;                                        // Rundung, mit der der Auslauf ins A übergeht
  const LGAP = LO;                                          // Abstand der schwarzen Flächen = eine Umrissbreite
  const C = LS / 2, TOP = C, BOT = LH - C, MID = LH / 2;
  // Buchstaben als Mittellinien; (P, x, w) zeichnet in den Pfad P ab x mit Breite w
  const GLYPHS = {
    A: { w: 104, d: (P, x, w) => { P.moveTo(x + C, LH + LS); P.lineTo(x + w / 2, -LS * 0.6); P.lineTo(x + w - C, LH + LS); } },
    G: { w: 96, d: (P, x, w) => {
      const r = 34;
      P.moveTo(x + w - C, TOP); P.arcTo(x + C, TOP, x + C, BOT, r); P.arcTo(x + C, BOT, x + w - C, BOT, r);
      P.arcTo(x + w - C, BOT, x + w - C, MID, r * 0.6); P.lineTo(x + w - C, MID + 4); P.lineTo(x + w * 0.52, MID + 4); } },
    I: { w: LS, d: (P, x) => { P.moveTo(x + C, TOP); P.lineTo(x + C, BOT); } },
    N: { w: 96, d: (P, x, w) => { P.moveTo(x + C, LH + LS); P.lineTo(x + C, TOP); P.lineTo(x + w - C, BOT); P.lineTo(x + w - C, -LS); } },
    W: { w: 150, d: (P, x, w) => {
      P.moveTo(x + C * 0.6, -LS); P.lineTo(x + w * 0.27, LH + LS); P.lineTo(x + w / 2, TOP + 6);
      P.lineTo(x + w * 0.73, LH + LS); P.lineTo(x + w - C * 0.6, -LS); } },
    R: { w: 100, d: (P, x, w) => {
      const r = 26, yb = MID + 12;
      P.moveTo(x + C, LH + LS); P.lineTo(x + C, TOP); P.arcTo(x + w - C, TOP, x + w - C, yb, r);
      P.arcTo(x + w - C, yb, x + C, yb, r); P.lineTo(x + C, yb);
      P.moveTo(x + w * 0.5, yb + 8); P.lineTo(x + w - C * 0.6, LH + LS); } },
    S: { w: 100, d: (P, x, w, ext = 0) => {
      const r = (MID - TOP) / 2;
      P.moveTo(x + w - C, TOP); P.lineTo(x + C + r, TOP);
      P.arc(x + C + r, TOP + r, r, -Math.PI / 2, Math.PI / 2, true);
      P.lineTo(x + w - C - r, MID);
      P.arc(x + w - C - r, MID + r, r, -Math.PI / 2, Math.PI / 2, false);
      P.lineTo(x + C - ext, BOT); } },
  };
  // Zeile 1: Auslauf links (Balken unten, an das A angesetzt); Zeile 2: Auslauf rechts (Balken oben, ins S übergehend)
  const LOGO_LINES = [{ word: 'AGING', lead: LEXT }, { word: 'WARS', tail: LEXT }];
  const lineW = l => [...l.word].reduce((n, c) => n + GLYPHS[c].w, 0) + LGAP * (l.word.length - 1) + (l.lead || 0) + (l.tail || 0);
  const LOGO_W = Math.max(...LOGO_LINES.map(lineW)), LOGO_H = LOGO_LINES.length * LH + (LOGO_LINES.length - 1) * LLEAD;
  let logoImg = null;
  function buildLogo() {
    const PAD = LO + 2, SC = 4;   // hohe Auflösung, damit es auch bildfüllend scharf bleibt
    const cv = document.createElement('canvas');
    cv.width = Math.ceil((LOGO_W + 2 * PAD) * SC); cv.height = Math.ceil((LOGO_H + 2 * PAD) * SC);
    const c = cv.getContext('2d');
    c.scale(SC, SC); c.translate(PAD, PAD);
    const paths = LOGO_LINES.map((l, row) => {
      const P = new Path2D(), y0 = row * (LH + LLEAD);
      // Buchstaben strecken, damit beide Zeilen gleich breit sind
      const fixed = LGAP * (l.word.length - 1) + (l.lead || 0) + (l.tail || 0);
      const k = (LOGO_W - fixed) / (lineW(l) - fixed);
      const P0 = new Path2D();
      let x = l.lead || 0;
      [...l.word].forEach((ch, i) => {
        const gl = GLYPHS[ch], w = gl.w * k, last = i === l.word.length - 1;
        const Q = new Path2D();
        gl.d(Q, x, w);
        P0.addPath(Q, new DOMMatrix([1, 0, 0, 1, 0, y0]));
        if (i === 0 && l.lead) {
          // Auslauf unten, rund in das linke Bein des A übergehend: ein zweiter Strich mit Bogen füllt die Innenecke
          // zwischen Balken und Bein aus (Hohlkehle), Balken und Bein selbst bleiben wie sie sind
          const E = new Path2D(), foot = [x + C, LH + LS], apex = [x + w / 2, -LS * 0.6];
          const xi = foot[0] + (foot[1] - BOT) / (foot[1] - apex[1]) * (apex[0] - foot[0]);
          E.moveTo(C, BOT); E.lineTo(x + C, BOT);
          E.moveTo(C, BOT); E.arcTo(xi, BOT, apex[0], apex[1], LROUND); E.lineTo(apex[0], apex[1]);
          P0.addPath(E, new DOMMatrix([1, 0, 0, 1, 0, y0]));
        }
        if (last && l.tail) { const E = new Path2D(); E.moveTo(x + w - C, TOP); E.lineTo(LOGO_W - C, TOP); P0.addPath(E, new DOMMatrix([1, 0, 0, 1, 0, y0])); }
        x += w + LGAP;
      });
      P.addPath(P0);
      return { P, y0 };
    });
    c.lineJoin = 'miter'; c.miterLimit = 20; c.lineCap = 'square';
    for (const [color, width, out] of [[YELLOW, LS + 2 * LO, LO], ['#000', LS, 0]]) {
      for (const { P, y0 } of paths) {
        c.save();
        c.beginPath(); c.rect(-PAD - LEXT, y0 - out, LOGO_W + 2 * PAD + 2 * LEXT, LH + 2 * out); c.clip();
        c.strokeStyle = color; c.lineWidth = width; c.stroke(P);
        c.restore();
      }
    }
    return { cv, PAD };
  }
  function logo(t) {
    const e = t - T.HIT;
    if (e < 0 || e > 9) return;
    if (!logoImg) logoImg = buildLogo();
    const sc = 1.05 * Math.exp(-e * 0.38) * (W / LOGO_W);
    const { cv, PAD } = logoImg, w = (LOGO_W + 2 * PAD) * sc, h = (LOGO_H + 2 * PAD) * sc;
    g.save();
    g.globalAlpha = clamp(1 - (e - 6.5) / 2);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(cv, W / 2 - w / 2, H / 2 - h / 2, w, h);
    g.restore();
  }

  // ---------- Lauftext ----------
  // Der Text wird einmal auf eine Textur gezeichnet und dann Zeile für Zeile in Perspektive auf den Schirm gelegt.
  // Der Text läuft bis in den Kameraschwenk hinein und wird vom Schwenk nach oben aus dem Bild geschoben.
  // Tempo passt sich der Textlänge an: Mittel aus zwei Vorgaben (mindestens 40 px/s):
  //  schnell – der ganze Text ist bis zum Schwenk durchgelaufen, letzte Zeile auf Größe FAR (v26),
  //  langsam – die letzte Zeile steht am Ende des Schwenks noch auf Größe LAST im unteren Bilddrittel (v27).
  const TW = 1000, Y0 = 50, WB = 1240, K = (H - Y0) * TW / WB, FAR = 0.45, LAST = 0.75, SPEED = [40, Infinity];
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
    if (!tex || t < T.CRAWL[0] || t > T.PAN[1]) return;
    const fast = (tex.height + K * (1 / FAR - 1)) / (T.CRAWL[1] - T.CRAWL[0]);
    const slow = (tex.height + K * (1 / LAST - 1)) / (T.PAN[1] - T.CRAWL[0]);
    const speed = clamp((fast + slow) / 2, SPEED[0], SPEED[1]);
    const scroll = (t - T.CRAWL[0]) * speed - 10;
    const pan = panAt(t);
    for (let sy = Y0 + 4; sy < H; sy += 2) {
      if (sy - pan < -2) continue;
      const s = (sy - Y0) / (H - Y0);
      const v = scroll - K * (1 / s - 1);
      if (v < 0 || v >= tex.height) continue;
      const dv = Math.max(1, (K / (s * s * (H - Y0))) * 2);
      const w = WB * s;
      g.globalAlpha = clamp((s - 0.05) / 0.2);
      g.drawImage(tex, 0, v, TW, Math.min(dv, tex.height - v), W / 2 - w / 2, sy - pan, w, 2);
    }
    g.globalAlpha = 1;
  }

  // ---------- Retro-3D: flach schattierte Polygone mit Leuchtkanten ----------
  // Kamera im Ursprung, Blick nach +z, y nach oben. Modelle bestehen aus Flächen { pts, col, edge, bias, emit, lines, after }.
  const F3 = 900;
  const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
  const LIGHT = nrm([-0.45, 0.6, -0.65]), RIM = nrm([0.75, 0.2, 0.6]);
  const rgb = c => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
  const mixc = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  function mMul(A, B) {
    const r = new Array(12);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) r[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j];
      r[9 + i] = A[i * 3] * B[9] + A[i * 3 + 1] * B[10] + A[i * 3 + 2] * B[11] + A[9 + i];
    }
    return r;
  }
  const mT = (x, y, z) => [1, 0, 0, 0, 1, 0, 0, 0, 1, x, y, z];
  const mRX = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c, 0, 0, 0]; };
  const mRY = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c, 0, 0, 0]; };
  const mRZ = a => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1, 0, 0, 0]; };
  const mAp = (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z + m[9], m[3] * x + m[4] * y + m[5] * z + m[10], m[6] * x + m[7] * y + m[8] * z + m[11]];
  const proj = c => [W / 2 + F3 * c[0] / c[2], H / 2 - F3 * c[1] / c[2]];
  // Bildschirmpunkt und Maßstab (Pixel je Modelleinheit) → Position im Raum
  const place = (x, y, s) => { const z = F3 / s; return mT((x - W / 2) * z / F3, -(y - H / 2) * z / F3, z); };

  // Modellbau
  const area = o => { let a = 0; for (let i = 0; i < o.length; i++) { const p = o[i], q = o[(i + 1) % o.length]; a += p[0] * q[1] - q[0] * p[1]; } return a; };
  const ccw = o => area(o) > 0 ? o : o.slice().reverse();
  const ring = (n, rx, ry = rx, cx = 0, cy = 0, rot = 0) =>
    Array.from({ length: n }, (_, i) => { const a = rot + (i / n) * Math.PI * 2; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
  /** Prisma: Umriss (x, y) zwischen z0 und z1. o.z0 / o.z1: Eigenschaften der Deckflächen; map: Achsen tauschen */
  function prism(m, outline, z0, z1, col, o = {}, map = p => p) {
    const ol = ccw(outline), n = ol.length;
    const base = { col, edge: o.edge, bias: o.bias };
    m.push({ ...base, ...o.z1, pts: ol.map(([x, y]) => map([x, y, z1])) });
    m.push({ ...base, ...o.z0, pts: ol.slice().reverse().map(([x, y]) => map([x, y, z0])) });
    for (let i = 0; i < n; i++) {
      const a = ol[i], b = ol[(i + 1) % n];
      m.push({ ...base, col: o.side || col, pts: [map([a[0], a[1], z0]), map([b[0], b[1], z0]), map([b[0], b[1], z1]), map([a[0], a[1], z1])] });
    }
  }
  const box = (m, x0, x1, y0, y1, z0, z1, col, o) => prism(m, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, col, o);
  /** einzelne Fläche bei z, sichtbar von -z (dir −1) oder +z (dir +1) */
  function cap(m, outline, z, dir, col, o = {}) {
    const ol = ccw(outline);
    m.push({ col, ...o, pts: (dir > 0 ? ol : ol.slice().reverse()).map(([x, y]) => [x, y, z]) });
  }
  /** Fläche so wenden, dass ihre Normale von einem Mittelpunkt weg zeigt */
  function orient(pts, c) {
    let nx = 0, ny = 0, nz = 0, mx = 0, my = 0, mz = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]);
      mx += a[0]; my += a[1]; mz += a[2];
    }
    const k = pts.length;
    return nx * (mx / k - c[0]) + ny * (my / k - c[1]) + nz * (mz / k - c[2]) < 0 ? pts.slice().reverse() : pts;
  }
  // Zylinder entlang x (Achsen zyklisch getauscht: Umriss in y/z, Länge in x)
  const cylX = (m, n, r, cy, cz, x0, x1, col, o) => prism(m, ring(n, r, r, cy, cz, Math.PI / n), x0, x1, col, o, ([u, v, w]) => [w, u, v]);

  /** Zeichnet ein Modell mit Matrix M; gibt die Abbildung Modellpunkt → Bildschirm zurück */
  function render(m, M, o = {}) {
    const items = [];
    for (const f of m) {
      const cs = f.pts.map(p => mAp(M, p[0], p[1], p[2]));
      let nx = 0, ny = 0, nz = 0, cx = 0, cy = 0, cz = 0, near = false;
      for (let i = 0; i < cs.length; i++) {
        const a = cs[i], b = cs[(i + 1) % cs.length];
        if (a[2] < 8) near = true;
        nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]);
        cx += a[0]; cy += a[1]; cz += a[2];
      }
      if (near || nx * cx + ny * cy + nz * cz >= 0) continue; // hinter der Kamera oder abgewandt
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      let col = f.col;
      if (!f.emit) {
        // min: Mindesthelligkeit für glänzende, helle Lackflächen
        const k = Math.max(f.min || 0, 0.45 + 0.65 * Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]));
        const r = Math.max(0, nx * RIM[0] + ny * RIM[1] + nz * RIM[2]) * 0.3 * (o.rim ?? 1);
        col = [f.col[0] * k + 70 * r, f.col[1] * k + 190 * r, f.col[2] * k + 255 * r];
      }
      items.push({ d: cz / cs.length + (f.bias || 0), sp: cs.map(proj), col, f });
    }
    items.sort((a, b) => b.d - a.d);
    const P = p => proj(mAp(M, p[0], p[1], p[2]));
    g.lineJoin = 'round';
    for (const it of items) {
      const s = it.sp;
      g.beginPath(); g.moveTo(s[0][0], s[0][1]);
      for (let i = 1; i < s.length; i++) g.lineTo(s[i][0], s[i][1]);
      g.closePath();
      g.fillStyle = rgb(it.col); g.fill();
      if (it.f.edge !== false) {
        g.strokeStyle = rgb(mixc(it.col, o.edgeCol || [255, 230, 200], o.edgeK ?? 0.45));
        g.lineWidth = o.lw || 1.2; g.stroke();
      }
      if (it.f.lines) for (const [a, b, css, w] of it.f.lines) {
        const A = P(a), B = P(b);
        g.strokeStyle = css; g.lineWidth = w; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.stroke();
      }
      if (it.f.after) it.f.after(P);
    }
    return P;
  }
  /** Text auf einer Modellfläche (affine Näherung der Perspektive) */
  function decal(P, o, text, font, col) {
    const a = P(o), b = P([o[0] + 1, o[1], o[2]]), c = P([o[0], o[1] - 1, o[2]]);
    g.save();
    g.setTransform(b[0] - a[0], b[1] - a[1], c[0] - a[0], c[1] - a[1], a[0], a[1]);
    g.font = font; g.fillStyle = col; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(text, 0, 0);
    g.restore();
  }

  // ---------- Verstärker (3D) ----------
  const TOLEX = [38, 34, 46], GOLD = [222, 184, 92], CHROME = [196, 196, 208], BLACK = [22, 20, 26];
  // Ebenen über bias: Aufgesetztes (negativ) wird nach, Rückseitiges (positiv) vor dem Gehäuse gezeichnet
  const AMP_MODEL = (() => {
    const m = [];
    box(m, -130, 130, -150, 150, -70, 70, TOLEX);
    // Bespannung mit Webmuster, Lautsprecher aus Ringen, Schriftzug
    const weave = [];
    for (let y = -132; y < 86; y += 12) weave.push([[-116, y, -70.8], [116, y, -70.8], 'rgba(140,120,100,.28)', 1]);
    cap(m, [[-118, -140], [118, -140], [118, 88], [-118, 88]], -70.6, -1, [64, 54, 48], { bias: -1000, lines: weave,
      after: P => decal(P, [-96, 66, -71], '40', `italic 800 34px ${FONT}`, '#efe6d8') });
    cap(m, ring(16, 82, 82, 0, -30), -71.2, -1, [30, 27, 34], { bias: -2000 });
    cap(m, ring(16, 56, 56, 0, -30), -71.8, -1, [52, 46, 56], { bias: -3000 });
    cap(m, ring(12, 20, 20, 0, -30), -72.4, -1, [130, 124, 138], { bias: -4000 });
    // Bedienfeld mit Reglern und Kontrolllampe
    box(m, -122, 122, 96, 142, -78, -70, GOLD, { bias: -1000 });
    for (let i = 0; i < 8; i++) {
      const x = -98 + i * 25;
      box(m, x - 7, x + 7, 112, 126, -88, -78, BLACK, { bias: -2000,
        z0: { lines: [[[x, 119, -88.2], [x + 4, 124, -88.2], '#efe6d8', 1.5]] } });
    }
    box(m, 102, 112, 114, 124, -84, -78, [255, 60, 60], { bias: -2000, z0: { emit: true, lamp: true } });
    // Metallecken und Griff
    for (const x of [-130, 130]) for (const y of [-150, 150]) for (const z of [-70, 70]) box(m, x - 9, x + 9, y - 9, y + 9, z - 9, z + 9, CHROME, { bias: z < 0 ? -1500 : 0 });
    box(m, -46, 46, 150, 162, -14, 14, BLACK, { bias: -1000 });
    return m;
  })();
  const AMP = { x: W * 0.68, y: H * 0.62, s: 0.9 };
  // Einflug: aus der Tiefe oben rechts geradlinig heran, ohne zu drehen; bremst ab und bleibt an seinem Platz
  const AMP_IN = [T.PAN[0] + 0.8, T.PAN[1] + 0.6];
  function ampPos(t) {
    const k = clamp((t - AMP_IN[0]) / (AMP_IN[1] - AMP_IN[0]));
    const q = 1 - Math.pow(1 - k, 3);   // schnell herein, sanft abbremsen
    const hover = { x: Math.sin(t * 0.5) * 6, y: Math.sin(t * 0.8) * 5 };
    return { x: lerp(W * 0.93, AMP.x, q) + hover.x * q, y: lerp(H * 0.12, AMP.y, q) + hover.y * q,
      s: AMP.s * lerp(0.03, 1, Math.pow(q, 1.6)), k };
  }
  function amp(t) {
    if (t < AMP_IN[0] || t >= T.BOOM) return;
    const p = ampPos(t), hs = p.s / AMP.s;
    // Leuchten hinter dem Verstärker (wächst beim Einflug mit)
    const halo = g.createRadialGradient(p.x, p.y, 60 * hs, p.x, p.y, 330 * hs);
    halo.addColorStop(0, 'rgba(75,213,238,.16)'); halo.addColorStop(1, 'rgba(75,213,238,0)');
    g.fillStyle = halo; g.fillRect(p.x - 340 * hs, p.y - 340 * hs, 680 * hs, 680 * hs);
    // Kontrolllampe blinkt
    for (const f of AMP_MODEL) if (f.lamp) f.col = Math.sin(t * 5) > -0.3 ? [255, 70, 70] : [90, 16, 16];
    const M = mMul(place(p.x, p.y, p.s), mMul(mRX(0.22), mRY(0.5 + Math.sin(t * 0.45) * 0.22)));
    render(AMP_MODEL, M, { edgeCol: [110, 220, 255], edgeK: 0.35 });
  }

  // ---------- Gitarren-Raumschiff (3D): Telecaster in Butterscotch Blonde ----------
  // Modellkoordinaten: Bug (Kopfplatte) nach +x, Decke mit Schlagbrett zeigt nach −z.
  // Korpus nach dem Foto einer Telecaster vermessen (Bild 333 × 1000 px, Korpus ≈ 427 px hoch ≈ 405 mm):
  // PX rechnet Bildpunkte (x nach rechts, y nach unten, Hals oben, Bassseite links, Saitenmitte x = 165, Korpusende
  // y = 999) in mm um (Länge ab Korpusende, quer mit Bassseite > 0); TM dann in Modelleinheiten (Korpus ab x = −210).
  const PXK = 0.948, PX = ([x, y]) => [(999 - y) * PXK, (165 - x) * PXK];
  const TMK = 0.42, TM = ([x, y]) => [-210 + x * TMK, y * TMK];
  const P2M = pts => pts.map(p => TM(PX(p)));
  const SHIP_BODY = P2M([[165, 999], [200, 992], [259, 986], [276, 980], [296, 968], [309, 956], [317, 944], [324, 932],
    [329, 920], [332, 908], [332, 878], [330, 866], [327, 854], [324, 842], [319, 830], [315, 818], [310, 806], [304, 794],
    [298, 782], [293, 770], [287, 758], [284, 746], [282, 734], [283, 722], [286, 710], [291, 698], [296, 686], [300, 674],
    [304, 662], [307, 650], [308, 632], [307, 620], [304, 608], [297, 596], [288, 589], [278, 588], [268, 594], [262, 604],
    [258, 614], [254, 626], [248, 638], [240, 648], [226, 655], [212, 655], [202, 650], [195, 638], [192, 600], [137, 600],
    [125, 598], [113, 596], [101, 590], [86, 580], [76, 578], [62, 582], [50, 587], [40, 591], [33, 596], [29, 602], [24, 614],
    [22, 632], [22, 650], [25, 662], [29, 674], [34, 686], [39, 698], [44, 710], [48, 722], [48, 740], [44, 758], [37, 770],
    [33, 782], [27, 794], [21, 806], [16, 818], [12, 830], [7, 842], [4, 854], [1, 866], [0, 878], [0, 902], [2, 914],
    [5, 926], [10, 938], [18, 950], [28, 962], [43, 974], [55, 980], [75, 986], [120, 993]]);
  // einlagiges schwarzes Schlagbrett (ebenfalls aus dem Foto): Bassseite bis zur Stegplatte, unten gerade,
  // Diskantseite um das Horn herum und den Cutaway entlang zum Hals
  const SHIP_GUARD = P2M([[137, 620], [129, 620], [113, 632], [103, 650], [95, 668], [89, 686], [85, 704], [82, 722],
    [81, 740], [81, 764], [84, 776], [86, 786], [285, 786], [283, 776], [278, 764], [273, 746], [272, 734], [274, 716],
    [281, 698], [289, 680], [295, 662], [298, 644], [298, 626], [295, 614], [290, 605], [282, 600], [274, 603], [268, 612],
    [264, 624], [258, 636], [250, 646], [238, 653], [222, 657], [206, 652], [197, 640], [192, 628]]);
  // Hals und Kopfplatte ebenfalls aus dem Foto, gleicher Maßstab wie der Korpus (Halsmitte dort x = 163.5)
  const H2M = ([x, y]) => TM(PX([x + 1.5, y]));
  // Hals: Breite am Sattel (y = 186) 43 px, am Korpus 54 px; Bünde und Punkte an den gemessenen Stellen
  const NECK_L = [[143, 186], [142, 190], [141, 300], [140, 400], [138, 500], [137, 560], [137, 690]];
  const NECK_R = [[184, 186], [185, 190], [187, 300], [188, 400], [190, 500], [191, 560], [191, 690]];
  const edgeAt = (E, y) => { for (let i = 1; i < E.length; i++) if (y <= E[i][1]) { const [x0, y0] = E[i - 1], [x1, y1] = E[i]; return x0 + (x1 - x0) * (y - y0) / (y1 - y0); } return E[E.length - 1][0]; };
  const FRETS = [228, 263, 296, 327, 356, 384, 410, 434, 457, 479, 499, 519, 537, 554, 570, 586, 601, 614, 627, 639, 651];
  const DOTS = [[280, 163], [341, 163], [397, 163], [445, 163], [509, 153], [509, 174], [562, 163], [593, 163], [620, 163], [645, 163]];
  const HEAD_TIP = H2M([187, 0]);
  const SHIP_HEAD = [[143, 185], [140, 180], [137, 175], [131, 170], [127, 165], [127, 150], [130, 145], [131, 140],
    [133, 135], [135, 130], [136, 125], [138, 120], [141, 110], [144, 100], [146, 90], [148, 85], [150, 80], [152, 70],
    [155, 60], [159, 50], [162, 40], [165, 30], [167, 20], [171, 10], [174, 5], [182, 0], [193, 0], [201, 5], [206, 10],
    [209, 15], [210, 20], [210, 30], [207, 35], [203, 40], [199, 50], [199, 60], [202, 70], [206, 80], [207, 90],
    [207, 95], [206, 100], [205, 110], [203, 115], [201, 120], [199, 125], [197, 130], [194, 135], [192, 140],
    [189, 150], [186, 160], [185, 170], [184, 185]].map(H2M);
  // Mechaniken: sechs auf der Bassseite (Höhe im Foto, Holzkante dort)
  const TUNERS = [[18, 168], [40, 162], [65, 154], [90, 146], [112, 141], [136, 133]];
  const GUN3 = [[HEAD_TIP[0] + 33, HEAD_TIP[1], -3], [-126, 116, 3], [-126, -116, 3]]; // Bugkanone, Flügelkanonen
  const BUTTER = [255, 206, 108], BUTTER_SIDE = [222, 158, 70], MAPLE = [255, 226, 168], BOARD = [255, 236, 186],
    GUARD = [26, 24, 28], GUNMETAL = [88, 94, 116], WING = [40, 36, 44];
  const SHIP_MODEL = (() => {
    const m = [];
    // Korpus: Esche in Butterscotch, Schlagbrett schwarz
    prism(m, SHIP_BODY, -14, 14, BUTTER, { side: BUTTER_SIDE, z0: { min: 0.9 } });
    cap(m, SHIP_GUARD, -14.6, -1, GUARD, { bias: -1000 });
    // Teile an den Positionen aus dem Foto (Bildpunkte)
    const RP = (x0, x1, y0, y1) => P2M([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
    // Halstonabnehmer mit Chromkappe
    prism(m, RP(132, 198, 676, 692), -18, -14.6, CHROME, { bias: -3000 });
    // Stegplatte aus Chrom mit schrägem Stegtonabnehmer und drei Reitern
    prism(m, RP(120, 210, 777, 882), -16, -14.2, CHROME, { bias: -2000 });
    prism(m, P2M([[130, 784], [200, 797], [198, 811], [128, 798]]), -19, -16, BLACK, { bias: -3000 });
    for (const x of [138, 165, 192]) prism(m, RP(x - 11, x + 11, 845, 873), -19, -16, CHROME, { bias: -3000 });
    // lange, schmale Reglerplatte aus Chrom parallel zu den Saiten, oben der Schalter, darunter zwei Knöpfe
    prism(m, RP(243, 275, 773, 932), -16, -14.2, CHROME, { bias: -2000 });
    for (const y of [850, 909]) prism(m, ring(8, 13, 13, 259, y).map(p => TM(PX(p))), -23, -16, [216, 216, 226], { bias: -3000 });
    prism(m, RP(255, 263, 794, 806), -22, -16, BLACK, { bias: -3000 });
    // Ahornhals mit hellem Ahorngriffbrett nach Foto: verjüngt zum Sattel, 21 Bünde, schwarze Punkte, Sattel aus Knochen,
    // dezent leuchtende Saiten vom Steg zum Sattel
    const neckOut = (inset, y0, y1) => [...NECK_L.filter(([, y]) => y > y0 && y < y1).map(([x, y]) => [x + inset, y]),
      [edgeAt(NECK_L, y1) + inset, y1], ...[[edgeAt(NECK_R, y1) - inset, y1]],
      ...NECK_R.filter(([, y]) => y > y0 && y < y1).reverse().map(([x, y]) => [x - inset, y]),
      [edgeAt(NECK_R, y0) - inset, y0], [edgeAt(NECK_L, y0) + inset, y0]].map(H2M);
    prism(m, neckOut(0, 186, 690), -9, 5, MAPLE, { bias: -500, z0: { min: 0.85 } });
    const lines = [];
    for (const y of FRETS) lines.push([[...H2M([edgeAt(NECK_L, y) + 1, y]), -12.2], [...H2M([edgeAt(NECK_R, y) - 1, y]), -12.2], '#8f8a86', 1]);
    for (const [y, x] of DOTS) lines.push([[...H2M([x, y - 2]), -12.3], [...H2M([x, y + 2]), -12.3], '#1a1410', 2.6]);
    for (let k = 0; k < 6; k++) {
      const a = H2M([138 + k * 10.8, 859]), b = H2M([150 + k * 5.8, 187]);
      lines.push([[a[0], a[1], -20], [b[0], b[1], -12.6], 'rgba(225,240,255,.55)', 0.6]);
    }
    prism(m, neckOut(0.5, 188, 660), -12, -9, BOARD, { bias: -4000, z0: { lines, min: 0.95 } });
    prism(m, neckOut(0, 185, 188), -13, -9, [250, 246, 232], { bias: -4000 });
    // Kopfplatte (sechs Mechaniken auf einer Seite) und Bugkanone
    prism(m, SHIP_HEAD, -8, 4, MAPLE, { bias: -500, z0: { min: 0.85 } });
    for (const [ty, edge] of TUNERS) {
      // Wellen auf der Kopfplatte, Flügel der Mechaniken ragen seitlich heraus
      const [px, py] = H2M([edge + 11, ty]);
      prism(m, ring(6, 2.2, 2.2, px, py), -14, -8, CHROME, { bias: -3000 });
      const [bx0, by0] = H2M([edge - 24, ty + 5]), [bx1, by1] = H2M([edge - 2, ty - 5]);
      box(m, Math.min(bx0, bx1), Math.max(bx0, bx1), Math.min(by0, by1), Math.max(by0, by1), -5, 1, [210, 210, 220], { bias: -600 });
    }
    const [tx, ty] = HEAD_TIP;
    box(m, tx - 2, tx + 28, ty - 3, ty + 3, -6, 0, GUNMETAL, { bias: -600 });
    box(m, tx + 28, tx + 33, ty - 2, ty + 2, -5, -1, [255, 80, 80], { z1: { emit: true }, z0: { emit: true }, bias: -600 });
    // gepfeilte Flügel mit Laserkanonen (schwarz wie das Schlagbrett, Kanten golden)
    for (const sgn of [1, -1]) {
      prism(m, [[-165, 62 * sgn], [-112, 62 * sgn], [-190, 118 * sgn], [-208, 112 * sgn]], 0, 6, WING, { bias: 400 });
      box(m, -205, -130, sgn * 113 - 3, sgn * 113 + 3, 0, 6, GUNMETAL, { bias: 300 });
      box(m, -130, -125, sgn * 113 - 2, sgn * 113 + 2, 1, 5, [255, 80, 80], { bias: 300, z0: { emit: true } });
    }
    // Triebwerksgondeln (achteckig), Düsen leuchten
    for (const sgn of [1, -1]) cylX(m, 8, 13, 34 * sgn, 18, -248, -150, GUNMETAL, { bias: 600, z0: { col: [150, 230, 255], emit: true } });
    // Cockpitkuppel (facettiert) auf dem Schlagbrett
    const [CX, CY] = TM(PX([110, 700]));
    const base = ring(6, 17, 12, CX, CY), top = ring(6, 7, 5, CX, CY);
    for (let i = 0; i < 6; i++) {
      const a = base[i], b = base[(i + 1) % 6], c = top[(i + 1) % 6], d = top[i];
      m.push({ col: [70, 190, 230], bias: -3000, pts: orient([[a[0], a[1], -15], [d[0], d[1], -25], [c[0], c[1], -25], [b[0], b[1], -15]], [CX, CY, -10]) });
    }
    cap(m, top, -25, -1, [150, 230, 255], { bias: -3500 });
    return m;
  })();
  // Wo im Bild die Triebwerke und Kanonen sind
  const JETS = [[-252, 34, 18], [-252, -34, 18]];

  // Flugbahn: von oben über die Kamera hinweg in die Tiefe, dann auf den Verstärker ausrichten.
  // x, y, s: Bildschirmposition und Maßstab; ang: Richtung im Bild; yaw: Neigung in die Tiefe; roll: Rollen um die Längsachse
  const FROM = 1.7;                // Länge des Anflugs (1 = bisherige Strecke)
  function shipAt(t) {
    const e = t - T.SHIP;
    if (t < T.BOOM + 0.5) {
      // von außerhalb (oben links, hinter der Kamera) herein: sanft anfahren, lang auslaufen (kein Ruck am Anfang)
      const u = clamp(e / 5.2), sm = u * u * (3 - 2 * u);
      const k = 1 - Math.pow(1 - sm, 1.6);
      // Start weit genug draußen auf derselben Bahn, damit der Hals vom Rand her ins Bild gleitet statt aufzutauchen
      const x = lerp(W * (0.27 - 0.62 * FROM), W * 0.27, k), y = lerp(H * (0.38 - 1.08 * FROM), H * 0.38, k) + Math.sin(t * 1.3) * 4 * k;
      const s = lerp(4.2, 0.85, k);
      const target = ampPos(t);
      const travelAng = Math.atan2(H * 1.08, W * 0.62);
      const aimAng = Math.atan2(target.y - y, target.x - x);
      return { x, y, s, ang: lerp(travelAng, aimAng, ease((e - 2.6) / 2.4)),
        yaw: lerp(-0.8, -0.12, k), roll: 1.1 * (1 - ease(e / 4.2)) + 0.22 * Math.sin(t * 1.1) };
    }
    // nach der Explosion: abdrehen, in die Kurve legen und davonfliegen
    const k = ease((t - T.BOOM - 0.5) / 3.2);
    const p = shipAt(T.BOOM + 0.499);
    return { x: lerp(p.x, W * 1.05, k), y: lerp(p.y, H * 0.08, k), s: lerp(p.s, 0.22, k), ang: lerp(p.ang, -0.5, ease(k * 1.6)),
      yaw: lerp(p.yaw, -1.0, k), roll: lerp(p.roll, -0.9, ease(k * 1.4)) };
  }
  // Drehpunkt im Korpus (Modell um 120 Einheiten verschoben), damit der Korpus beim Überflug im Bild ist
  const shipMatrix = p => mMul(place(p.x, p.y, p.s), mMul(mRZ(-p.ang), mMul(mRY(p.yaw), mMul(mRX(p.roll), mT(120, 0, 0)))));
  const shipPoint = (p, q) => proj(mAp(shipMatrix(p), q[0], q[1], q[2]));
  function ship(t) {
    if (t < T.SHIP) return;
    const p = shipAt(t), M = shipMatrix(p);
    render(SHIP_MODEL, M, { edgeCol: [255, 225, 190], edgeK: 0.4, lw: Math.max(0.8, Math.min(1.6, p.s * 1.2)) });
    // Triebwerksstrahl
    const fl = 1 + Math.sin(t * 40) * 0.08 + (t > T.BOOM + 0.5 ? 0.5 : 0);
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const j of JETS) {
      const c = mAp(M, j[0], j[1], j[2]);
      if (c[2] < 8) continue;
      const [x, y] = proj(c), r = (F3 / c[2]) * 34 * fl;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.3, 'rgba(110,200,255,.7)'); gr.addColorStop(1, 'rgba(46,120,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }
  // Schüsse aus Bug- und Flügelkanonen; Ziele leicht gestreut, der letzte trifft die Mitte
  function lasers(t) {
    const H2 = rng(7);
    T.SHOTS.forEach((s, i) => {
      const last = i === T.SHOTS.length - 1;
      const dx = last ? 0 : (H2() - 0.5) * 120, dy = last ? 0 : (H2() - 0.5) * 140;
      const e = t - s;
      if (e < 0 || e > T.BOLT + 0.25) return;
      const [ax, ay] = shipPoint(shipAt(s), GUN3[i % 3]), a = { x: ax, y: ay };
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
    crawl(t);              // Lauftext hinter dem Verstärker, der im Schwenk einfliegt
    amp(t);
    intro(t, d);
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
