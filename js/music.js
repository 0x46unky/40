// Orchester-Soundtrack der Demo, komplett mit WebAudio erzeugt (keine Audiodateien).
// Eigene Komposition: zarte Streicher → dissonanter Aufbau und Fanfare mit Rückungen → „Happy Birthday“ (gemeinfrei) als Marsch im Bläsersatz
// (ein Durchlauf in C) → Flötenoutro → kurzer geheimnisvoller Übergang → düsteres Ostinato beim Raumschiff → Explosion und Schlussakkord.
// 100 BPM im 3/4-Takt: ein Takt = 1,8 s. Music.T enthält die Zeitpunkte, an denen sich die Bilder ausrichten.
// Abgespielt wird normalerweise eine vorab daraus berechnete Datei (audio/demo.mp3, erzeugt mit tools/render-music.js):
// Live-Synthese mit Hunderten Oszillatoren überfordert Handys neben der 3D-Grafik (Aussetzer, Knacken).
// Lädt die Datei nicht, wird die Musik wie früher live erzeugt.
const Music = (() => {
  'use strict';
  const BPM = 100, B = 60 / BPM, BAR = 3 * B, MASTER = 0.5;
  const at = (bar, beat = 0) => bar * BAR + beat * B;
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  // Zeitplan (Sekunden ab Demo-Start)
  // Schüsse relativ zur Explosion (die letzte trifft kurz davor)
  const SHOTS = [-4.8, -4.2, -3.6, -3.0, -2.4, -1.8, -1.5, -1.2, -0.9, -0.6, -0.3].map(d => at(26) + d);
  const T = {
    INTRO: [1.2, 7.6],         // blaue Zeile
    HIT: at(5),                // Fanfare, Schriftzug AGING WARS fliegt ein (9,0 s)
    CRAWL: [at(7) - B, at(19)],// Lauftext: ab dem Auftakt des Marsches (12,0 s); läuft weiter bis zum Ende des Schwenks
    PAN: [at(19), at(21)],     // direkt danach: Kamera schwenkt nach unten, der Verstärker fliegt ein
    SHIP: at(21),              // Gitarren-Raumschiff (37,8 s)
    SHOTS, BOLT: 0.3,          // Schüsse (Abschuss), Flugzeit eines Schusses
    BOOM: at(26),              // Explosion (46,8 s)
    END: at(28) + 0.4,         // Ende (50,8 s)
  };

  let ac = null, built = null, master, wetIn, dest, noise, t0 = 0, events = [], idx = 0, timer = 0;
  // vorab berechnete Musik
  let file = null, loading = null, src = null, fileGain = null, playing = false;

  const newContext = () => new (window.AudioContext || window.webkitAudioContext)();
  /** Synthese-Kette im Kontext ctx (oder einem neuen) aufbauen */
  function build(ctx) {
    ac = ctx || ac || newContext(); built = ac;
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.25;
    master = ac.createGain(); master.gain.value = MASTER;
    // weicher Begrenzer gegen Knistern bei Spitzen
    const clip = ac.createWaveShaper(), curve = new Float32Array(2048);
    for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / (curve.length - 1)) * 4 - 2) / Math.tanh(2) * 0.95;
    clip.curve = curve; clip.oversample = '4x';
    master.connect(comp); comp.connect(clip); clip.connect(ac.destination);
    if (ac.createMediaStreamDestination) { dest = ac.createMediaStreamDestination(); clip.connect(dest); }

    // Konzertsaal: Faltungshall mit erzeugter Impulsantwort
    const len = Math.floor(ac.sampleRate * 2.8), ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    const verb = ac.createConvolver(); verb.buffer = ir;
    const wet = ac.createGain(); wet.gain.value = 0.32;
    wetIn = ac.createGain(); wetIn.connect(verb); verb.connect(wet); wet.connect(master);

    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  // ---------- Bausteine ----------
  const gn = v => { const g = ac.createGain(); g.gain.value = v; return g; };
  function out(node, dry, wet) {
    const a = gn(dry), b = gn(wet);
    node.connect(a); a.connect(master); node.connect(b); b.connect(wetIn);
  }
  function filt(type, f, q = 0.7) { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  function osc(type, m, t, end, det = 0) {
    const o = ac.createOscillator(); o.type = type; o.frequency.value = mtof(m); o.detune.value = det;
    o.start(t); o.stop(end); return o;
  }
  function noiseSrc(t, dur) {
    const s = ac.createBufferSource(); s.buffer = noise; s.loop = true;
    s.start(t, Math.random()); s.stop(t + dur + 0.05); return s;
  }
  function env(g, t, att, dur, rel, v) {
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + att);
    g.gain.setValueAtTime(v, t + Math.max(att, dur));
    g.gain.linearRampToValueAtTime(0, t + Math.max(att, dur) + rel);
  }

  // ---------- Instrumente ----------
  /** Streicher: je Ton drei verstimmte Sägezähne, Vibrato, weiche Hüllkurve. o: att, rel, cut, trem, swell */
  function strings(t, notes, dur, v = 1, o = {}) {
    const att = o.att ?? 0.35, rel = o.rel ?? 0.9, end = t + dur + rel + 0.1;
    const lp = filt('lowpass', o.cut ?? 2200);
    if (o.swell) { lp.frequency.setValueAtTime((o.cut ?? 2200) * 0.4, t); lp.frequency.linearRampToValueAtTime(o.cut ?? 2200, t + dur); }
    const g = ac.createGain();
    env(g, t, att, dur, rel, v);
    if (o.swell) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.25, t + 0.1); g.gain.linearRampToValueAtTime(v, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + rel); }
    let node = g;
    if (o.trem) {
      const tg = ac.createGain(); tg.gain.value = 0.6;
      const lfo = ac.createOscillator(); lfo.frequency.value = 11;
      const lg = gn(0.4); lfo.connect(lg); lg.connect(tg.gain); lfo.start(t); lfo.stop(end);
      g.connect(tg); node = tg;
    }
    const vib = ac.createOscillator(); vib.frequency.value = 5.2;
    const vg = gn(7); vib.connect(vg); vib.start(t); vib.stop(end);
    for (const n of notes) for (const det of [-9, 0, 9]) {
      const s = osc('sawtooth', n, t, end, det);
      vg.connect(s.detune);
      const og = gn(0.016); s.connect(og); og.connect(lp);
    }
    lp.connect(g);
    out(node, 0.75, 0.55);
  }
  /** kurzer Streicherakkord (Begleitung „hm-ta-ta“) */
  const stab = (t, notes, v = 0.6) => strings(t, notes, 0.18, v, { att: 0.02, rel: 0.25, cut: 2600 });

  /** Blechbläser: Sägezahn mit sich öffnendem Filter und leichtem Ansatz von unten.
   *  o.from: Glissando aus so vielen Halbtönen (über o.glide s), o.swell: anschwellen über die ganze Dauer */
  function brass(t, m, dur, v = 1, bright = 1, o = {}) {
    const end = t + dur + 0.25;
    const lp = filt('lowpass', 300, 1.4);
    const g = ac.createGain();
    if (o.swell) {
      lp.frequency.setValueAtTime(300, t); lp.frequency.linearRampToValueAtTime(2800 * bright, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.1 * v, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.08);
    } else {
      lp.frequency.setValueAtTime(350, t);
      lp.frequency.linearRampToValueAtTime(2600 * bright, t + 0.07);
      lp.frequency.linearRampToValueAtTime(1500 * bright, t + 0.35);
      env(g, t, 0.03, dur, 0.16, 0.1 * v);
    }
    const from = (o.from ?? -0.35) * 100, glide = o.glide ?? 0.06;
    for (const det of [-6, 6]) {
      const s = osc('sawtooth', m, t, end, det);
      s.detune.setValueAtTime(det + from, t); s.detune.linearRampToValueAtTime(det, t + glide);
      s.connect(lp);
    }
    const sq = osc('square', m - 12, t, end); const sg = gn(0.35); sq.connect(sg); sg.connect(lp);
    sq.detune.setValueAtTime(from, t); sq.detune.linearRampToValueAtTime(0, t + glide);
    lp.connect(g);
    out(g, 0.9, 0.35);
  }
  /** Gong: unharmonische Teiltöne mit langem Nachklang */
  function gong(t, v = 1) {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5 * v, t + 0.08); g.gain.exponentialRampToValueAtTime(0.001, t + 5);
    for (const [r, a] of [[1, 1], [1.47, 0.7], [2.09, 0.55], [2.56, 0.45], [3.18, 0.35], [4.21, 0.25]]) {
      const s = ac.createOscillator(); s.type = 'sine'; s.frequency.value = 62 * r;
      s.frequency.setValueAtTime(62 * r * 1.01, t); s.frequency.linearRampToValueAtTime(62 * r, t + 1.5);
      s.start(t); s.stop(t + 5.1);
      const sg = gn(0.12 * a); s.connect(sg); sg.connect(g);
    }
    const n = noiseSrc(t, 4), bp = filt('bandpass', 500, 1.5), ng = ac.createGain();
    ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(0.25, t + 0.5); ng.gain.exponentialRampToValueAtTime(0.001, t + 4);
    n.connect(bp); bp.connect(ng); ng.connect(g);
    out(g, 0.8, 0.7);
  }
  const brassChord = (t, notes, dur, v = 0.6, bright = 0.9) => notes.forEach(n => brass(t, n, dur, v, bright));

  /** Blechbläser-Stimme mit eigener Klangfarbe; kleine Ungenauigkeiten in Einsatz und Stimmung wie bei Musikern.
   *  c: peak/sus (Filter beim Anblasen/danach), att, det (Schwebung), vib (Vibrato in Cent), wet (Hall), sq (Unteroktave) */
  function wind(t, m, dur, v, c) {
    t += (Math.random() - 0.5) * 0.012;
    const end = t + dur + 0.3, cents = (Math.random() - 0.5) * 8;
    const lp = filt('lowpass', c.peak * 0.2, c.q ?? 1.2);
    lp.frequency.setValueAtTime(c.peak * 0.18, t);
    lp.frequency.linearRampToValueAtTime(c.peak, t + c.att + 0.04);
    lp.frequency.linearRampToValueAtTime(c.sus, t + c.att + 0.3);
    const g = ac.createGain();
    env(g, t, c.att, dur, 0.12, 0.1 * v);
    const vib = ac.createOscillator(); vib.frequency.value = 5.3;
    const vg = ac.createGain();
    vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(dur > 0.5 ? c.vib : 0, t + Math.min(dur, 0.6));
    vib.connect(vg); vib.start(t); vib.stop(end);
    for (const det of [-c.det, c.det]) {
      const o = osc('sawtooth', m, t, end, det + cents);
      o.detune.setValueAtTime(det + cents - 25, t); o.detune.linearRampToValueAtTime(det + cents, t + 0.05);
      vg.connect(o.detune); o.connect(lp);
    }
    if (c.sq) { const o = osc(c.sqType || 'square', m - 12, t, end, cents); const sg = gn(c.sq); o.connect(sg); sg.connect(lp); }
    lp.connect(g);
    out(g, 0.85, c.wet);
  }
  const trumpet = (t, m, d, v = 1) => wind(t, m, d, v, { peak: 3600, sus: 2300, att: 0.025, det: 4, vib: 9, wet: 0.3, sq: 0.15 });
  const horn = (t, m, d, v = 1) => wind(t, m, d, v, { peak: 1300, sus: 900, att: 0.06, det: 7, vib: 5, wet: 0.55, sq: 0.5, sqType: 'triangle', q: 0.8 });
  const trombone = (t, m, d, v = 1) => wind(t, m, d, v, { peak: 2000, sus: 1200, att: 0.04, det: 5, vib: 6, wet: 0.4, sq: 0.35 });
  const tuba = (t, m, d, v = 1) => wind(t, m, d, v, { peak: 600, sus: 380, att: 0.035, det: 3, vib: 0, wet: 0.25, sq: 0.8, q: 0.9 });

  /** Pauke */
  function timp(t, m, v = 1) {
    while (m > 50) m -= 12;
    while (m < 36) m += 12;
    const s = ac.createOscillator(); s.type = 'sine';
    s.frequency.setValueAtTime(mtof(m) * 1.04, t); s.frequency.exponentialRampToValueAtTime(mtof(m), t + 0.12);
    s.start(t); s.stop(t + 1.6);
    const g = ac.createGain(); g.gain.setValueAtTime(0.55 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
    s.connect(g);
    const n = noiseSrc(t, 0.1), lp = filt('lowpass', 400), ng = ac.createGain();
    ng.gain.setValueAtTime(0.3 * v, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    n.connect(lp); lp.connect(ng); ng.connect(g);
    out(g, 0.9, 0.4);
  }
  function timpRoll(t, m, dur, v0, v1) {
    for (let x = 0; x < dur; x += 0.065) timp(t + x, m, v0 + (v1 - v0) * (x / dur));
  }
  function snare(t, v = 1) {
    const n = noiseSrc(t, 0.2), bp = filt('bandpass', 2400, 0.8), g = ac.createGain();
    g.gain.setValueAtTime(0.22 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    n.connect(bp); bp.connect(g); out(g, 0.8, 0.3);
  }
  function snareRoll(t, dur, v0, v1) {
    for (let x = 0; x < dur; x += 0.05) snare(t + x, v0 + (v1 - v0) * (x / dur));
  }
  function crash(t, v = 1) {
    const n = noiseSrc(t, 3), hp = filt('highpass', 3200), g = ac.createGain();
    g.gain.setValueAtTime(0.16 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 2.8);
    n.connect(hp); hp.connect(g); out(g, 0.8, 0.6);
  }
  /** kurzes Becken (Marschbecken), klingt schneller ab als crash */
  function clash(t, v = 1) {
    const n = noiseSrc(t, 1), hp = filt('highpass', 4200), g = ac.createGain();
    g.gain.setValueAtTime(0.13 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
    n.connect(hp); hp.connect(g); out(g, 0.8, 0.45);
  }
  /** Schlag mit Vorschlag (Flam): leiser Vorschlag knapp davor */
  function flam(t, v = 1) { snare(t - 0.028, v * 0.35); snare(t, v); }
  /** kurzer Wirbel mit gleichbleibender Lautstärke (kein Crescendo), z. B. Fünfer- oder Siebener-Wirbel */
  function shortRoll(t, dur, v) {
    for (let x = 0; x < dur - 0.01; x += 0.038) snare(t + x, v * (0.9 + 0.1 * Math.sin(x * 97)));
  }
  /**
   * Einwurf der Marschtrommel am Phrasenende über Schlag 2–3 (t = Schlag 2), landet auf der nächsten Eins.
   * kind: 'small' – Sechzehntel auf 2, Akzent auf 3, kurzer Wirbel in die Eins
   *       'big'   – Flam auf 2 mit Sechzehnteln, Wirbel über die erste Hälfte von 3, Akzent auf 3+, Auftakt
   *       'end'   – Schlussfigur ohne Wirbel: Flam auf 2, Achtel, Flam auf 3
   */
  function drumFill(t, kind) {
    const t3 = t + B;
    if (kind === 'end') { flam(t, 0.8); snare(t + B / 2, 0.45); flam(t3, 0.9); return; }
    flam(t, kind === 'big' ? 0.95 : 0.8);
    snare(t + B / 4, 0.35); snare(t + B / 2, 0.5); snare(t + 3 * B / 4, 0.35);
    if (kind === 'big') {
      shortRoll(t3, B / 2, 0.36); snare(t3 + B / 2, 0.95); snare(t3 + 3 * B / 4, 0.55);
    } else {
      snare(t3, 0.75); shortRoll(t3 + B / 2, B / 2, 0.32);
    }
  }
  /** anschwellendes Becken vor einem Einsatz */
  function swell(t, dur, v = 1) {
    const n = noiseSrc(t, dur), hp = filt('highpass', 4000), g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12 * v, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.04);
    n.connect(hp); hp.connect(g); out(g, 0.7, 0.5);
  }
  /** Harfe */
  function harp(t, m, v = 1) {
    const s = osc('triangle', m, t, t + 1.6), g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12 * v, t + 0.005); g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
    s.connect(g); out(g, 0.5, 0.7);
  }
  /** Flöte */
  function flute(t, m, dur, v = 1) {
    const end = t + dur + 0.3;
    const s = osc('sine', m, t, end), s2 = osc('triangle', m, t, end);
    const vib = ac.createOscillator(); vib.frequency.value = 5; const vg = ac.createGain();
    vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(12, t + 0.3);
    vib.connect(vg); vg.connect(s.detune); vg.connect(s2.detune); vib.start(t); vib.stop(end);
    const g = ac.createGain(); env(g, t, 0.07, dur, 0.2, 0.07 * v);
    const g2 = gn(0.4); s2.connect(g2); g2.connect(g); s.connect(g);
    out(g, 0.7, 0.6);
  }
  function laser(t) {
    const s = ac.createOscillator(); s.type = 'sawtooth';
    s.frequency.setValueAtTime(2400, t); s.frequency.exponentialRampToValueAtTime(160, t + 0.2);
    s.start(t); s.stop(t + 0.25);
    const lp = filt('lowpass', 3500), g = ac.createGain();
    g.gain.setValueAtTime(0.07, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    s.connect(lp); lp.connect(g); out(g, 0.8, 0.3);
  }
  /** Triebwerk des Raumschiffs: tiefes Rauschen, das an- und abschwillt */
  function engine(t, dur) {
    const n = noiseSrc(t, dur), lp = filt('lowpass', 140, 3), g = ac.createGain();
    lp.frequency.setValueAtTime(90, t); lp.frequency.linearRampToValueAtTime(260, t + dur * 0.35); lp.frequency.linearRampToValueAtTime(120, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + dur * 0.3); g.gain.linearRampToValueAtTime(0.15, t + dur);
    n.connect(lp); lp.connect(g); out(g, 0.9, 0.3);
  }
  function boom(t) {
    const n = noiseSrc(t, 4), lp = filt('lowpass', 3000, 0.5), g = ac.createGain();
    lp.frequency.setValueAtTime(4000, t); lp.frequency.exponentialRampToValueAtTime(70, t + 3.2);
    g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 3.8);
    n.connect(lp); lp.connect(g); out(g, 1, 0.6);
    const s = ac.createOscillator(); s.type = 'sine';
    s.frequency.setValueAtTime(90, t); s.frequency.exponentialRampToValueAtTime(28, t + 1.8);
    s.start(t); s.stop(t + 2.4);
    const sg = ac.createGain(); sg.gain.setValueAtTime(0.9, t); sg.gain.exponentialRampToValueAtTime(0.001, t + 2.2);
    s.connect(sg); out(sg, 1, 0.2);
  }

  // ---------- Partitur ----------
  // „Happy Birthday“ in C: [Schlag ab Taktbeginn, MIDI-Ton, Dauer in Schlägen]; Auftakt bei Schlag −1.
  const HB = [
    [-1, 67, 0.75], [-0.25, 67, 0.25],
    [0, 69, 1], [1, 67, 1], [2, 72, 1], [3, 71, 2], [5, 67, 0.75], [5.75, 67, 0.25],
    [6, 69, 1], [7, 67, 1], [8, 74, 1], [9, 72, 2], [11, 67, 0.75], [11.75, 67, 0.25],
    [12, 79, 1], [13, 76, 1], [14, 72, 1], [15, 71, 1], [16, 69, 1], [17, 77, 0.75], [17.75, 77, 0.25],
    [18, 76, 1], [19, 72, 1], [20, 74, 1], [21, 72, 3],
  ];
  // Akkorde je Takt: [Schlag, Akkordtöne, Basston]
  const HB_CH = [
    [[0, [60, 64, 67], 48]], [[0, [59, 62, 67], 43]], [[0, [59, 62, 65, 67], 43]], [[0, [60, 64, 67], 48]],
    [[0, [60, 64, 67, 70], 48]], [[0, [60, 65, 69], 41]], [[0, [60, 64, 67], 43], [2, [59, 62, 65, 67], 43]],
    [[0, [60, 64, 67, 72], 48]],
  ];
  // Akkord an einer Stelle der Strophe (Schläge ab Strophenbeginn); der Auftakt davor steht auf G-Dur
  function chordAt(beat) {
    if (beat < 0) return [55, 59, 62, 67];
    const bar = Math.min(Math.floor(beat / 3), HB_CH.length - 1), inBar = beat - bar * 3;
    let cur = HB_CH[bar][0][1];
    for (const [b, n] of HB_CH[bar]) if (inBar >= b) cur = n;
    return cur;
  }
  // Satz unter der Melodie: jede Stimme nimmt den nächsttieferen Akkordton (mindestens eine kleine Terz Abstand)
  function voicing(m, chord) {
    const pcs = new Set(chord.map(x => x % 12));
    const below = from => { for (let x = from - 3; x > from - 15; x--) if (pcs.has(((x % 12) + 12) % 12)) return x; return from - 5; };
    const v2 = below(m), v3 = below(v2), v4 = below(v3);
    return [v2, v3, v4];
  }

  function score() {
    const E = [];
    const add = (t, f) => E.push([t, f]);

    // --- Takte 0–4: Sternenhimmel, zarte Streicher und Harfe ---
    add(at(0), t => strings(t, [45, 57, 60, 64, 71], 2 * BAR + 0.2, 1.5, { att: 2.4, cut: 1300 }));
    add(at(2), t => strings(t, [41, 57, 60, 64, 69], 2 * BAR + 0.2, 1.6, { att: 1.0, cut: 1500 }));
    // Takt 4: dissonanter Cluster schwillt an (G, Cis = Tritonus, As und Des als kleine Sekunden), Wirbel, Glissando hinauf
    add(at(4), t => {
      strings(t, [43, 49, 55, 56, 61, 62, 68], BAR, 1.5, { cut: 2600, swell: true, rel: 0.1 });
      for (const m of [43, 44, 49]) brass(t, m, BAR - 0.05, 0.9, 0.9, { swell: true, from: 0 });
      snareRoll(t + BAR * 0.4, BAR * 0.6, 0.05, 0.7);
    });
    add(at(5) - 0.32, t => { brass(t, 72, 0.3, 0.9, 1.2, { from: -19, glide: 0.28 }); brass(t, 60, 0.3, 0.7, 1, { from: -19, glide: 0.28 }); });
    const ARP = [[69, 72, 76, 83], [69, 72, 76, 81], [69, 72, 77, 81], [65, 69, 72, 76]];
    for (let bar = 1; bar < 4; bar++) for (let b = 0; b < 3; b++) {
      const notes = ARP[bar]; add(at(bar, b), t => harp(t, notes[(b + bar) % notes.length] + 12, 1));
    }
    add(at(4), t => timpRoll(t, 43, BAR - 0.05, 0.05, 0.55));
    add(at(4), t => swell(t, BAR));

    // --- Takte 5–6: Fanfare, Schriftzug AGING WARS fliegt ein ---
    // Einsatz: C-Dur mit reibender kleiner None (Des gegen C, Cis gegen C), die sich nach einer Triole auflöst
    add(at(5), t => {
      brassChord(t, [48, 55, 60, 64, 67], B * 1.2, 0.75, 1.1);
      brass(t, 73, B / 3, 1, 1.2); brass(t, 61, B / 3, 0.8, 1);
      strings(t, [36, 48, 60, 64, 67, 72, 76], 2 * BAR, 0.9, { att: 0.05, cut: 3200 });
      timp(t, 36, 1.3); crash(t, 1.3); gong(t, 1);
    });
    const FAN = [[0, 72, 1], [1, 67, 1 / 3], [1.333, 72, 1 / 3], [1.667, 76, 1 / 3], [2, 79, 1.5], [3.5, 77, 0.5], [4, 76, 1]];
    for (const [b, m, d] of FAN) add(at(5, b), t => {
      const o = m === 79 ? { from: -5, glide: 0.12 } : {};
      brass(t, m, d * B, 1.1, 1.1, o); brass(t, m - 12, d * B, 0.6, 1, o);
    });
    // tiefes Blech und Pauken stoßen die Triole mit
    [[1, 36], [1.333, 43], [1.667, 36]].forEach(([b, m]) => add(at(5, b), t => { brassChord(t, [m, m + 7], B / 3, 0.8, 0.8); timp(t, m, 0.8); }));
    // Rückungen: As-Dur unter dem langen G (große Septime), dann B-Dur (E darüber = Tritonus)
    add(at(5, 2), t => {
      brassChord(t, [56, 60, 63], 1.5 * B, 0.55); brass(t, 44, 1.5 * B, 0.8, 0.8);
      strings(t, [44, 56, 60, 63, 68], 1.5 * B, 0.8, { att: 0.04 }); timp(t, 44, 1); crash(t, 0.6);
    });
    add(at(6), t => {
      brassChord(t, [58, 62, 65], 2 * B, 0.55); brass(t, 46, 2 * B, 0.8, 0.8);
      strings(t, [46, 58, 62, 65, 70], 2 * B, 0.8, { att: 0.04 }); timp(t, 46, 1);
    });
    // G7 mit kleiner None als Spannung vor dem Marsch
    add(at(6, 2), t => {
      brassChord(t, [55, 59, 62, 65, 68], B * 0.95, 0.5, 1); brass(t, 43, B * 0.95, 0.8, 0.8);
      timpRoll(t, 43, B * 0.9, 0.3, 0.9);
    });

    // --- Takte 7–14: Marsch in C, ein Durchlauf, voll besetzt (mit Piccoloflöte) ---
    function verse(bar0, tr, full) {
      // Bläsersatz: 1. Trompete Melodie, 2. Trompete und Hörner die Akkordtöne darunter, Posaune eine Oktave tiefer;
      // voll: zusätzlich Hörner mit der Melodie in der Unteroktave, zweite Posaune und Piccoloflöte
      for (const [b, m, d] of HB) {
        const [v2, v3, v4] = voicing(m, chordAt(b)).map(x => x + tr), mel = m + tr;
        const dur = d * B * (d >= 2 ? 0.97 : 0.86), acc = ((b % 3) + 3) % 3 === 0 ? 1.1 : 1; // Betonung auf der Eins
        add(at(bar0, b), t => {
          trumpet(t, mel, dur, (full ? 1.15 : 1) * acc);
          trumpet(t, v2, dur, (full ? 0.7 : 0.6) * acc);
          horn(t, v3, dur, full ? 0.9 : 0.8);
          horn(t, v4, dur, full ? 0.8 : 0.7);
          trombone(t, v3 - 12, dur, full ? 0.7 : 0.55);
          if (full) { horn(t, mel - 12, dur, 0.7); trombone(t, v4 - 12, dur, 0.5); flute(t, mel + 12, dur * 0.95, 0.55); }
        });
      }
      // Begleitung: Tuba und Pauke auf der Eins, Nachschläge („hm-ta-ta“) von den Posaunen, Marschtrommel
      HB_CH.forEach((ch, i) => {
        const bass = ch[0][2] + tr;
        add(at(bar0 + i), t => { tuba(t, bass - 12, B * 0.85, full ? 1.1 : 1); timp(t, bass, full ? 0.9 : 0.75); snare(t, 0.85); });
        for (const beat of [1, 2]) {
          const notes = chordAt(i * 3 + beat).slice(0, 3).map(x => x + tr - 12);
          add(at(bar0 + i, beat), t => notes.forEach(n => trombone(t, n, B * 0.32, full ? 0.4 : 0.35)));
        }
        if (ch.length > 1) add(at(bar0 + i, ch[1][0]), t => tuba(t, ch[1][2] + tr - 12, B * 0.85, 0.9));
        // Kleine Trommel: in den Phrasentakten „ta-ta“ auf 2 und 3, am Ende jeder Phrase (jeder 2. Takt) ein
        // rhythmischer Einwurf (Sechzehntel, Akzente, kurze Wirbel), vor der hohen dritten Phrase der größte
        if (i % 2 === 0) add(at(bar0 + i, 1), t => { snare(t, 0.5); snare(t + B, 0.55); });
        else add(at(bar0 + i, 1), t => drumFill(t, i === HB_CH.length - 1 ? 'end' : i === 3 ? 'big' : 'small'));
        // Becken: auf jeder Eins ein kurzes Marschbecken, zu Beginn jeder Phrase ein voller Beckenschlag
        add(at(bar0 + i), t => i % 2 === 0 ? crash(t, i === 4 ? 1.6 : i === 0 ? 1.4 : 1.2) : clash(t, 0.9));
        add(at(bar0 + i, 2), t => clash(t, 0.5));
      });
    }
    verse(7, 0, true);
    add(at(15), t => crash(t, 0.8));   // Abschluss des Marsches auf den Einsatz des Flötenoutros

    // --- Takte 15–18: Flötenoutro in C, beide Phrasen bis zum Grundton („… to you“); der Lauftext läuft noch ---
    add(at(15), t => strings(t, [48, 55, 60, 64, 67], BAR, 0.9, { att: 0.5 }));
    add(at(16), t => strings(t, [43, 55, 59, 62, 67], BAR, 0.85, { att: 0.4 }));
    add(at(17), t => strings(t, [43, 53, 59, 62, 65], BAR, 0.85, { att: 0.4 }));
    add(at(18), t => strings(t, [36, 48, 55, 60, 64], BAR, 0.9, { att: 0.4, rel: 1.2 }));
    for (const [b, m, d] of HB.slice(0, 12)) add(at(15, b), t => flute(t, m + 12, (b === 9 ? 3.2 : d) * B * 0.95, 1.5));
    [60, 64, 67, 72, 76, 79].forEach((m, i) => add(at(18) + i * 0.11, t => harp(t, m, 0.9)));

    // --- Takte 19–20: direkt der Schwenk, geheimnisvoll ---
    add(at(19), t => strings(t, [38, 50, 53, 57], 2 * BAR, 1.6, { att: 0.5, trem: true, cut: 1500 }));
    const DARP = [74, 69, 65, 62, 65, 69];
    DARP.forEach((m, i) => add(at(19, i), t => harp(t, m, 1)));
    add(at(19), t => timp(t, 38, 0.5));
    add(at(20), t => swell(t, BAR, 0.8));

    // --- Takte 21–25: Raumschiff, düsteres Ostinato ---
    const OST = [[38, [50, 57, 62]], [38, [50, 57, 62, 65]], [34, [46, 53, 58, 62]], [33, [45, 52, 57, 61]]];
    OST.forEach(([root, ch], i) => {
      for (let k = 0; k < 6; k++) {
        const m = root + [0, 0, 0, 3, 2, 0][k] + 12;
        add(at(21 + i, k * 0.5), t => strings(t, [m, m + 12], B * 0.35, 0.8, { att: 0.01, rel: 0.12, cut: 1600 }));
      }
      add(at(21 + i), t => { brassChord(t, ch, BAR - 0.1, 0.5, 0.6); timp(t, root, 0.9); });
      add(at(21 + i, 2), t => { snare(t, 0.35); snare(t + B / 4, 0.3); snare(t + B / 2, 0.4); });
    });
    add(T.SHIP, t => engine(t, 9));
    // Takt 25: Spannung bis zur Explosion
    add(at(25), t => {
      brassChord(t, [57, 61, 64], BAR, 0.6, 0.8);
      strings(t, [45, 57, 61, 64, 69, 73], BAR, 0.7, { swell: true, rel: 0.1 });
      timpRoll(t, 45, BAR, 0.3, 1); snareRoll(t, BAR, 0.2, 0.8); swell(t, BAR, 1.2);
    });
    for (const s of SHOTS) add(s, t => laser(t));

    // --- Takt 26: Explosion und Schlussakkord D-Dur ---
    add(T.BOOM, t => {
      boom(t); crash(t, 1.4); timp(t, 38, 1.3);
      brassChord(t, [50, 57, 62, 66, 69, 74], 2 * BAR, 0.75, 1.1);
      brass(t, 78, 2 * BAR, 0.6, 1.2);
      strings(t, [38, 50, 62, 66, 69, 74, 78], 2 * BAR, 0.9, { att: 0.05, rel: 1.5, cut: 3400 });
    });
    add(T.BOOM + B, t => timp(t, 45, 0.7));
    add(T.BOOM + 2 * B, t => timp(t, 38, 0.9));

    return E.sort((a, b) => a[0] - b[0]);
  }

  function pump() {
    // Offline (Test: ganze Musik vorab berechnen) alles auf einmal planen, sonst 0,6 s voraus
    const horizon = ac.startRendering ? Infinity : ac.currentTime + 0.6;
    while (idx < events.length && t0 + events[idx][0] < horizon) {
      const [time, fn] = events[idx++];
      fn(Math.max(t0 + time, ac.currentTime));
    }
  }

  /** Datei laden und dekodieren (ohne Benutzeraktion möglich: dekodiert wird in einem Offline-Kontext) */
  function preload(url) {
    if (loading) return loading;
    const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    loading = fetch(url).then(r => { if (!r.ok) throw new Error('http_' + r.status); return r.arrayBuffer(); })
      .then(ab => new Promise((ok, err) => new Off(2, 1, 44100).decodeAudioData(ab, ok, err)))
      .then(b => { file = b; return true; })
      .catch(() => false);
    return loading;
  }

  return {
    T,
    DURATION: T.END,
    preload,
    /** true, sobald die Datei bereit ist; false nach Fehler oder Zeitüberschreitung (dann Live-Synthese) */
    ready(ms = 6000) {
      if (file) return Promise.resolve(true);
      if (!loading) return Promise.resolve(false);
      return Promise.race([loading, new Promise(r => setTimeout(() => r(false), ms))]);
    },
    isReady: () => !!file,
    /** Im Klick-Handler aufrufen: Audio freischalten, bevor auf das Laden gewartet wird (iPhone verlangt das) */
    unlock() {
      try {
        if (!ac) ac = newContext();
        if (ac.state === 'suspended') ac.resume();
        const b = ac.createBuffer(1, 1, ac.sampleRate), s = ac.createBufferSource();
        s.buffer = b; s.connect(ac.destination); s.start(0);
      } catch (_) { /* kein WebAudio */ }
    },
    /** Startet die Musik (nach einem Klick); gibt die AudioContext-Zeit von Demo-Sekunde 0 zurück. */
    start() {
      if (!ac) ac = newContext();
      if (ac.state === 'suspended') ac.resume();
      clearInterval(timer);
      playing = true;
      if (file) {
        fileGain = ac.createGain(); fileGain.connect(ac.destination);
        src = ac.createBufferSource(); src.buffer = file; src.connect(fileGain);
        t0 = ac.currentTime + 0.15;
        src.start(t0);
        return t0;
      }
      if (built !== ac) build(ac);
      master.gain.cancelScheduledValues(ac.currentTime);
      master.gain.setValueAtTime(MASTER, ac.currentTime);
      events = score(); idx = 0;
      t0 = ac.currentTime + 0.2;
      timer = setInterval(pump, 30); pump();
      return t0;
    },
    now() { return ac ? ac.currentTime : 0; },
    running() { return !!ac && ac.state === 'running'; },
    stop() {
      clearInterval(timer);
      // nur laufende Musik beenden: ein im Klick freigeschalteter Kontext bleibt für den Start erhalten
      if (!ac || !playing) return;
      playing = false;
      const n = ac.currentTime;
      for (const g of [fileGain, built === ac ? master : null]) if (g) {
        g.gain.cancelScheduledValues(n);
        g.gain.setValueAtTime(g.gain.value, n);
        g.gain.linearRampToValueAtTime(0, n + 0.25);
      }
      // neuer Kontext beim nächsten Start: geplante Töne verstummen sicher
      const old = ac; ac = null; built = null; src = null; fileGain = null;
      setTimeout(() => old.close(), 400);
    },
    /** Ganze Musik offline berechnen (für tools/render-music.js); liefert einen AudioBuffer */
    renderOffline(sr = 44100) {
      const off = new OfflineAudioContext(2, Math.ceil(sr * (T.END + 0.6)), sr);
      build(off);
      events = score(); idx = 0; t0 = 0; pump();
      return off.startRendering().finally(() => { ac = null; built = null; });
    },
  };
})();
