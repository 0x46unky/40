// Ablauf: Schlüssel aus dem Link lesen → Einladung laden → beim ersten Mal Demo, sonst direkt die Antwort.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const KEY_STORE = 'b40.key';
  const seenStore = key => 'b40.seen.' + key;
  const TZ = 'Europe/Berlin';

  let key = null, invite = null, status = null;

  // ---------- Anzeige ----------
  // Handy: Seite hochkant, Video quer im Vollbild (siehe CSS „Handy“)
  const PHONE = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
  document.documentElement.classList.toggle('phone', PHONE);
  // Ausrichtung vom Bildschirm, nicht vom Fenster: die Handytastatur macht das Fenster sonst „quer“
  function orient() {
    const t = screen.orientation && screen.orientation.type;
    const land = t ? t.startsWith('landscape') : Math.abs(window.orientation || 0) === 90;
    document.documentElement.classList.toggle('landscape', land);
  }
  orient();
  screen.orientation?.addEventListener?.('change', orient);
  window.addEventListener('orientationchange', orient);
  const SECTIONS = ['msg', 'start', 'stage', 'rsvp'];
  function show(id) {
    for (const s of SECTIONS) $(s).hidden = s !== id;
    document.documentElement.classList.toggle('playing', id === 'stage');
    $('btn-infos').hidden = !invite || id === 'msg' || id === 'stage';
  }
  function message(text, retry = false) {
    $('msg-text').textContent = text;
    $('msg-retry').hidden = !retry;
    show('msg');
  }

  // ---------- Datum ----------
  const fmt = (iso, opts) => iso ? new Intl.DateTimeFormat('de-DE', { timeZone: TZ, ...opts }).format(new Date(iso)) : '';
  const dateLong = iso => fmt(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const time = iso => fmt(iso, { hour: '2-digit', minute: '2-digit' });
  // rsvp_until ist ein reines Datum (JJJJ-MM-TT): mittags nehmen, damit die Zeitzone den Tag nicht verschiebt
  const dayOnly = d => d ? fmt(d + 'T12:00:00Z', { day: 'numeric', month: 'long' }) : '';

  function whenLine(ev) {
    const parts = [];
    if (ev.starts_at) parts.push(dateLong(ev.starts_at), time(ev.starts_at) + ' Uhr');
    if (ev.place) parts.push(ev.place);
    return parts.join(' · ');
  }

  // ---------- Laden ----------
  function readKey() {
    const m = location.hash.match(/[#&]k=([A-Za-z0-9_-]{4,64})/);
    if (m) { localStorage.setItem(KEY_STORE, m[1]); return { key: m[1], stored: false }; }
    const s = localStorage.getItem(KEY_STORE);
    return s ? { key: s, stored: true } : null;
  }

  async function load() {
    const k = readKey();
    if (!k) {
      message('Diese Einladung ist persönlich. Bitte öffne den Link aus deiner Nachricht.');
      return;
    }
    key = k.key;
    invite = null;
    if ($('infos').open) $('infos').close();
    message('Einladung wird geladen …');
    try {
      invite = await Api.invite(key);
    } catch (e) {
      if (e.message === 'invalid_key') {
        if (k.stored) localStorage.removeItem(KEY_STORE);
        message('Dieser Link ist leider nicht (mehr) gültig. Frag bitte beim Gastgeber nach.');
      } else {
        message('Keine Verbindung zum Server.', true);
      }
      return;
    }
    // Der Link soll in der Adresszeile bleiben (Lesezeichen); nur Testparameter bleiben auch erhalten.
    fillRsvp();
    fillInfos();
    const still = new URLSearchParams(location.search).get('still');
    if (still !== null) {
      show('stage');
      Demo.still($('screen'), demoData(), parseFloat(still) || 0);
      return;
    }
    if (localStorage.getItem(seenStore(key))) show('rsvp');
    else {
      $('start-name').textContent = anon() ? (plural() ? 'euch' : 'dich') : invite.name;
      Music.preload(AUDIO);
      show('start');
    }
  }

  // ---------- Demo ----------
  // Texte der Demo kommen aus der Datenbank; Platzhalter {dir} {dich} {du} {name} je nach Gast
  const DEMO_DEFAULT = {
    intro: 'Vor langer Zeit, an einem gar nicht so fernen Ort …',
    episode: 'Episode XL', crawl_title: 'Das Erwachen der Vierzig',
    crawl: '… wurde ein Kind geboren, das nun seinen vierzigsten Geburtstag mit {dir} feiern möchte.\n\nMöge die Party mit {dir} sein.',
  };
  function personal(text) {
    const pl = plural();
    const words = { dir: pl ? 'euch' : 'dir', dich: pl ? 'euch' : 'dich', du: pl ? 'ihr' : 'du', name: invite.name };
    return String(text || '').replace(/\{(dir|dich|du|name)\}/g, (_, w) => words[w]);
  }
  function demoData() {
    const ev = invite.event, has = !!ev.crawl;
    const pick = f => personal(has ? ev[f] : DEMO_DEFAULT[f]);
    return { intro: pick('intro'), episode: pick('episode'), crawlTitle: pick('crawl_title'), crawl: pick('crawl') };
  }

  // Musik liegt als vorab berechnete Datei vor; sie wird geladen, sobald der Startdialog erscheint
  const AUDIO = 'audio/demo.mp3?v=31';
  // Vollbild ist immer quer. Handy: ganze Seite ins Vollbild und quer sperren (Android);
  // das iPhone kann beides nicht, dort füllt das CSS (Klasse full) den Schirm und dreht das Video
  // quer, solange das Handy hochkant gehalten wird. PC: nur die Bühne ins Vollbild.
  const isFull = () => PHONE ? document.documentElement.classList.contains('full') : !!document.fullscreenElement;
  function fullLabel() { $('btn-full').textContent = isFull() ? '✕ Vollbild beenden' : '⛶ Vollbild'; }
  function enterFull() {
    if (!PHONE) { $('stage').requestFullscreen?.().catch(() => {}); return; }
    document.documentElement.classList.add('full');
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) {
      el.requestFullscreen({ navigationUI: 'hide' })
        .then(() => screen.orientation?.lock?.('landscape'))
        .catch(() => {});
    }
    fullLabel();
  }
  function leaveFull() {
    document.documentElement.classList.remove('full');
    try { screen.orientation?.unlock?.(); } catch (_) { /* nicht unterstützt */ }
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    fullLabel();
  }
  const toggleFull = () => (isFull() ? leaveFull() : enterFull());

  // Knöpfe im Video nach 3 s ausblenden; Tippen oder Mausbewegung blendet sie wieder ein
  let idleTimer = 0;
  function wake() {
    $('stage').classList.remove('idle');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => $('stage').classList.add('idle'), 3000);
  }

  async function play(e) {
    Music.unlock();                    // im Klick: Ton freischalten (iPhone)
    Music.preload(AUDIO);
    const btn = e && e.currentTarget, label = btn ? btn.textContent : '';
    if (!Music.isReady() && btn) { btn.disabled = true; btn.textContent = 'Ton wird geladen …'; }
    await Music.ready(8000);           // lädt sie nicht, wird die Musik live erzeugt
    if (btn) { btn.disabled = false; btn.textContent = label; }
    show('stage');
    wake();
    Demo.start($('screen'), demoData(), endDemo);
  }
  function endDemo() {
    Demo.stop();
    localStorage.setItem(seenStore(key), '1');
    clearTimeout(idleTimer);
    leaveFull();
    show('rsvp');
  }

  // ---------- Antwort ----------
  function setStatus(s) {
    status = s;
    for (const b of document.querySelectorAll('.choice')) b.setAttribute('aria-checked', String(b.dataset.status === s));
    $('f-people-wrap').hidden = invite.max_people <= 1 || s === 'no';
    $('btn-send').disabled = !s;
    // Gespeicherte Antwort nur bestätigen, solange sie noch ausgewählt ist
    if (invite.rsvp && s !== invite.rsvp.status) $('rsvp-status').textContent = '';
  }

  function fillRsvp() {
    const ev = invite.event, r = invite.rsvp;
    const pl = plural();
    $('rsvp-lead').textContent = ev.host
      ? `${ev.host} wird 40 – und ${pl ? 'ihr seid' : 'du bist'} eingeladen!`
      : `${pl ? 'Ihr seid' : 'Du bist'} zum 40. Geburtstag eingeladen!`;
    $('rsvp-question').textContent = pl ? 'Kommt ihr?' : 'Kommst du?';
    const LABELS = pl ? { yes: 'Wir kommen', maybe: 'Wissen wir noch nicht', no: 'Können leider nicht' }
      : { yes: 'Ich komme', maybe: 'Weiß noch nicht', no: 'Kann leider nicht' };
    for (const b of document.querySelectorAll('.choice')) b.querySelector('span').textContent = LABELS[b.dataset.status];
    $('rsvp-when').textContent = whenLine(ev);
    // Anonyme Einladung („Du“/„Ihr“): Namensfeld leer und optional, nicht mit „Du“ vorausfüllen
    $('f-name').value = r && r.name && !isAnon(r.name) ? r.name : anon() ? '' : invite.name;
    $('f-message').value = r ? r.message || '' : '';
    const sel = $('f-people');
    sel.textContent = '';
    for (let i = 1; i <= invite.max_people; i++) sel.add(new Option(String(i), String(i)));
    sel.value = String(r && r.people > 0 ? r.people : invite.max_people);
    $('rsvp-until').textContent = ev.rsvp_until ? `Bitte ${pl ? 'meldet euch' : 'melde dich'} bis zum ${dayOnly(ev.rsvp_until)}.` : '';
    setStatus(r ? r.status : null);
    showSaved(r);
  }

  // Einladung für mehrere Personen (Paar, Familie): „ihr“ statt „du“
  const plural = () => invite.max_people > 1;
  // Anonyme Einladung: Gast heißt in der Datenbank nur „Du“ (oder „Ihr“), zuordnen lässt er sich über die Nummer
  const isAnon = n => /^(du|ihr)$/i.test(String(n || '').trim());
  const anon = () => isAnon(invite.name);
  const comma = n => n ? ', ' + n : '';
  const THANKS = {
    yes: (n, p) => `Stark${comma(n)} – ich freue mich auf ${p ? 'euch' : 'dich'}!`,
    maybe: (n, p) => `Alles klar${comma(n)}. ${p ? 'Sagt' : 'Sag'} Bescheid, sobald ${p ? 'ihr es wisst' : 'du es weißt'}.`,
    no: (n, p) => `Schade${comma(n)}! Danke, dass ${p ? 'ihr' : 'du'} Bescheid ${p ? 'gebt' : 'gibst'}.`,
  };
  function showSaved(r) {
    // Begrüßung mit dem selbst eingetragenen Namen, sobald es einen gibt (anonyme Einladung heißt sonst „Du“)
    $('rsvp-name').textContent = r && r.name && !isAnon(r.name) ? r.name : invite.name;
    const el = $('rsvp-status');
    el.className = 'status ok';
    const n = $('f-name').value.trim() || (anon() ? '' : invite.name);
    el.textContent = r ? THANKS[r.status](isAnon(n) ? '' : n, plural()) : '';
    $('btn-send').textContent = r ? 'Antwort ändern' : 'Antwort senden';
    // Frist nur zeigen, solange keine Zu- oder Absage gespeichert ist („Weiß noch nicht“ behält sie)
    $('rsvp-until').hidden = !!r && r.status !== 'maybe';
  }

  async function send(e) {
    e.preventDefault();
    if (!status) return;
    const a = {
      status,
      people: status === 'no' ? 0 : parseInt($('f-people').value, 10) || 1,
      name: $('f-name').value.trim(),
      message: $('f-message').value.trim(),
    };
    const btn = $('btn-send');
    btn.disabled = true;
    $('rsvp-status').className = 'status';
    $('rsvp-status').textContent = 'Wird gespeichert …';
    try {
      const res = await Api.answer(key, a);
      invite.rsvp = { ...a, people: res.people, updated_at: res.updated_at };
      showSaved(invite.rsvp);
    } catch (err) {
      $('rsvp-status').className = 'status error';
      $('rsvp-status').textContent = err.message === 'invalid_key'
        ? 'Dieser Link ist nicht mehr gültig.'
        : 'Speichern hat nicht geklappt. Bitte nochmal versuchen.';
    }
    btn.disabled = false;
  }

  // ---------- Infos ----------
  function fillInfos() {
    const ev = invite.event;
    $('i-title').textContent = ev.title || 'Infos';
    $('i-date').textContent = ev.starts_at ? dateLong(ev.starts_at) : 'wird noch bekannt gegeben';
    $('i-time').textContent = ev.starts_at
      ? (ev.ends_at ? `${time(ev.starts_at)} – ${time(ev.ends_at)} Uhr` : `ab ${time(ev.starts_at)} Uhr`) : '–';
    $('i-place').textContent = ev.place || '';
    $('i-address').textContent = ev.address || '';
    $('i-map').hidden = !ev.map_url;
    if (ev.map_url && /^https:\/\//.test(ev.map_url)) $('i-map').href = ev.map_url;
    else $('i-map').hidden = true;
    for (const [id, val] of [['i-info', ev.info], ['i-contact', ev.contact],
      ['i-until', ev.rsvp_until ? `Antwort bitte bis ${dayOnly(ev.rsvp_until)}` : '']]) {
      $(id).textContent = val || '';
      $(id).hidden = $(id + '-k').hidden = !val;
    }
    $('btn-ics').hidden = !ev.starts_at;
  }

  // Kalendereintrag (.ics) – ohne Ende gelten 6 Stunden.
  function ics() {
    const ev = invite.event;
    const stamp = d => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const esc = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
    const start = new Date(ev.starts_at);
    const end = ev.ends_at ? new Date(ev.ends_at) : new Date(start.getTime() + 6 * 3600e3);
    const loc = [ev.place, (ev.address || '').replace(/\n/g, ', ')].filter(Boolean).join(', ');
    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//40//Einladung//DE', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      `UID:b40-${stamp(start)}@einladung`, `DTSTAMP:${stamp(Date.now())}`,
      `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`,
      `SUMMARY:${esc(ev.title)}`, `LOCATION:${esc(loc)}`, `DESCRIPTION:${esc(ev.info)}`,
      'END:VEVENT', 'END:VCALENDAR',
    ];
    const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'einladung-40.ics' });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ---------- Ereignisse ----------
  $('msg-retry').addEventListener('click', load);
  $('btn-play').addEventListener('click', play);
  $('btn-skip-start').addEventListener('click', endDemo);
  $('btn-skip').addEventListener('click', endDemo);
  $('btn-replay').addEventListener('click', play);
  // Vollbild-Knopf: am Handy immer (notfalls per CSS), am PC nur, wo der Browser Vollbild kann
  $('btn-full').hidden = !PHONE && !document.fullscreenEnabled;
  $('btn-full').addEventListener('click', toggleFull);
  document.addEventListener('fullscreenchange', () => {
    // Am Handy per Zurück-Geste verlassen: auch die CSS-Vollbildansicht beenden
    if (PHONE && !document.fullscreenElement) leaveFull(); else fullLabel();
  });
  $('stage').addEventListener('dblclick', toggleFull);
  $('stage').addEventListener('pointerdown', wake);
  $('stage').addEventListener('pointermove', wake);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('stage').hidden) endDemo();
  });
  for (const b of document.querySelectorAll('.choice')) b.addEventListener('click', () => setStatus(b.dataset.status));
  $('rsvp-form').addEventListener('submit', send);
  const openInfos = () => $('infos').showModal();
  $('btn-infos').addEventListener('click', openInfos);
  $('btn-infos2').addEventListener('click', openInfos);
  $('btn-close').addEventListener('click', () => $('infos').close());
  $('infos').addEventListener('click', e => { if (e.target === $('infos')) $('infos').close(); });
  $('btn-ics').addEventListener('click', ics);
  window.addEventListener('hashchange', () => { Demo.stop(); load(); });

  load();
})();
