// Berechnet den Soundtrack aus js/music.js vorab und speichert ihn als audio/demo.mp3.
// Nach jeder Änderung an der Musik ausführen:  node tools/render-music.js
// Braucht Node, Playwright mit Chromium (require('playwright')) und ffmpeg mit libmp3lame.
// Danach in js/app.js die Versionsnummer in AUDIO ('audio/demo.mp3?v=…') erhöhen.
'use strict';
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const wav = path.join(root, 'audio', 'demo.wav'), mp3 = path.join(root, 'audio', 'demo.mp3');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setContent('<body></body>');
  await page.addScriptTag({ content: fs.readFileSync(path.join(root, 'js', 'music.js'), 'utf8') });
  const t = Date.now();
  // Ergebnis als 16-Bit-WAV (Base64) zurückgeben
  const b64 = await page.evaluate(async () => {
    const buf = await Music.renderOffline(44100);
    const ch = [buf.getChannelData(0), buf.getChannelData(1)], n = buf.length, sr = buf.sampleRate;
    const dv = new DataView(new ArrayBuffer(44 + n * 4));
    const w = (o, s) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); dv.setUint32(16, 16, true);
    dv.setUint16(20, 1, true); dv.setUint16(22, 2, true); dv.setUint32(24, sr, true); dv.setUint32(28, sr * 4, true);
    dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, n * 4, true);
    for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) dv.setInt16(44 + i * 4 + c * 2, Math.max(-1, Math.min(1, ch[c][i])) * 32767, true);
    const bytes = new Uint8Array(dv.buffer); let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  });
  await browser.close();
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  fs.writeFileSync(wav, Buffer.from(b64, 'base64'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-af', 'volume=-1.5dB', '-codec:a', 'libmp3lame', '-b:a', '128k', mp3]);
  fs.unlinkSync(wav);
  console.log(`audio/demo.mp3: ${(fs.statSync(mp3).size / 1024).toFixed(0)} KB, berechnet in ${((Date.now() - t) / 1000).toFixed(0)} s`);
})();
