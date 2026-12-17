// Gastgeber-Übersicht: alle Gäste mit Aufruf und Antwort, Summen, Links zum Verschicken.
// Der Admin-Schlüssel liegt nur in einer Variablen dieser Seite: Er wird nicht im Browser gespeichert
// (kein localStorage/sessionStorage) und nach dem Öffnen aus der Adresszeile entfernt.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const TZ = 'Europe/Berlin';
  const KEY_RE = /^[A-Za-z0-9_-]{20,64}$/;

  let adminKey = null, data = null, filter = 'all';

  // ---------- Anzeige ----------
  const SECTIONS = ['login', 'msg', 'overview'];
  function show(id) {
    for (const s of SECTIONS) $(s).hidden = s !== id;
    $('btn-reload').hidden = $('btn-lock').hidden = id !== 'overview';
  }
  function message(text) { $('msg-text').textContent = text; show('msg'); }
  function login(error = '') {
    adminKey = null; data = null;
    if ($('message').open) $('message').close();
    $('o-rows').textContent = '';
    $('login-key').value = '';
    $('login-error').textContent = error;
    show('login');
    $('login-key').focus();
  }

  // ---------- Schlüssel ----------
  // Aus „…/admin.html#k=…“ oder dem bloßen Schlüssel
  function parseKey(text) {
    const s = String(text || '').trim();
    const m = s.match(/[#&]k=([^&\s]+)/);
    const k = m ? m[1] : s;
    return KEY_RE.test(k) || (Api.mock && k === 'admin') ? k : null;
  }
  // Schlüssel aus der Adresse übernehmen und dort sofort entfernen (Verlauf, Lesezeichen, Bildschirmfotos)
  function takeKeyFromHash() {
    if (!/[#&]k=/.test(location.hash)) return null;
    const k = parseKey(location.hash);
    history.replaceState(null, '', location.pathname + location.search);
    return k || '';
  }

  // ---------- Laden ----------
  async function load(key) {
    message('Wird geladen …');
    try {
      data = await Api.overview(key);
    } catch (e) {
      if (e.message === 'invalid_key') { login('Dieser Schlüssel ist nicht gültig.'); return; }
      // Schlüssel im Speicher behalten, damit „Aktualisieren“ es nochmal versuchen kann
      adminKey = key;
      message('Keine Verbindung zum Server.');
      $('btn-reload').hidden = $('btn-lock').hidden = false;
      return;
    }
    adminKey = key;
    render();
    show('overview');
  }

  // ---------- Hilfen ----------
  const fmt = (iso, opts) => iso ? new Intl.DateTimeFormat('de-DE', { timeZone: TZ, ...opts }).format(new Date(iso)) : '';
  const stamp = iso => fmt(iso, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '');
  const dateLong = iso => fmt(iso, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const sum = (list, f) => list.reduce((n, g) => n + (f(g) || 0), 0);
  const groupOf = g => !g.active ? 'blocked' : g.status || 'open';
  // Anonyme Gäste heißen in der Datenbank „Du“ (oder „Ihr“); angezeigt wird dann der selbst eingetragene Name
  const isAnon = n => /^(du|ihr)$/i.test(String(n || '').trim());
  const ownName = g => g.answer_name && !isAnon(g.answer_name) ? g.answer_name.trim() : '';
  const shownName = g => ownName(g) || g.name;
  const nrOf = g => g.nr != null ? 'G' + g.nr : '';
  const label = g => [nrOf(g), shownName(g)].filter(Boolean).join(': ');

  function guestLink(g) {
    const base = location.origin + location.pathname.replace(/admin\.html$/, '');
    return base + (Api.mock ? '?mock' : '') + '#k=' + g.key;
  }

  // ---------- Übersicht ----------
  const FILTERS = {
    all: { label: 'Alle Gäste', test: g => g.active },
    yes: { label: 'Zusagen', test: g => groupOf(g) === 'yes' },
    maybe: { label: 'Unsicher', test: g => groupOf(g) === 'maybe' },
    no: { label: 'Absagen', test: g => groupOf(g) === 'no' },
    open: { label: 'Offen', test: g => groupOf(g) === 'open' },
  };
  const STATUS = { yes: '✅ kommt', maybe: '🤔 unsicher', no: '❌ abgesagt', open: '⏳ offen', blocked: '🚫 gesperrt' };

  function render() {
    const ev = data.event || {};
    $('o-event').textContent = [ev.title, ev.starts_at ? dateLong(ev.starts_at) + ' Uhr' : '', ev.place].filter(Boolean).join(' · ');

    const all = data.guests || [];
    const active = all.filter(g => g.active);
    const by = s => active.filter(g => groupOf(g) === s);
    const yes = by('yes'), maybe = by('maybe'), no = by('no'), open = by('open');
    const blocked = all.length - active.length;
    const notOpened = open.filter(g => !g.opened_at).length;

    $('s-all').textContent = active.length;
    $('s-all-p').textContent = `bis ${sum(active, g => g.max_people)} Pers.` + (blocked ? ` · ${blocked} gesperrt` : '');
    $('s-yes').textContent = sum(yes, g => g.people);
    $('s-yes-p').textContent = `Personen · ${yes.length} ${yes.length === 1 ? 'Einladung' : 'Einladungen'}`;
    $('s-maybe').textContent = maybe.length;
    $('s-maybe-p').textContent = maybe.length ? `bis ${sum(maybe, g => g.max_people)} Pers.` : '';
    $('s-no').textContent = no.length;
    $('s-no-p').textContent = '';
    $('s-open').textContent = open.length;
    $('s-open-p').textContent = notOpened ? `${notOpened} nie aufgerufen` : (open.length ? 'alle aufgerufen' : '');

    for (const t of document.querySelectorAll('.tile')) t.setAttribute('aria-pressed', String(t.dataset.filter === filter));

    // Gesperrte nur unter „Alle“ zeigen, ans Ende
    const list = filter === 'all'
      ? [...active, ...all.filter(g => !g.active)]
      : all.filter(FILTERS[filter].test);
    const rows = $('o-rows');
    rows.textContent = '';
    for (const g of list) rows.append(row(g));
    if (!list.length) {
      const tr = el('tr'); const td = el('td', 'muted center', 'Keine Gäste in dieser Auswahl.');
      td.colSpan = 6; tr.append(td); rows.append(tr);
    }
    const copyable = list.filter(g => g.active).length;
    $('o-filter').textContent = `${FILTERS[filter].label}: ${list.length}`;
    $('btn-copy-all').textContent = `🔗 ${copyable === 1 ? 'Link' : 'Links'} kopieren (${copyable})`;
    $('btn-copy-all').disabled = !copyable;
  }

  function row(g) {
    const grp = groupOf(g);
    const tr = el('tr', 'g-' + grp);

    const name = el('td', 'name');
    name.append(el('div', null, label(g)));
    // Eingeladen unter einem Namen, geantwortet mit einem anderen: beides zeigen
    if (ownName(g) && !isAnon(g.name) && ownName(g) !== g.name) name.append(el('div', 'muted small', 'eingeladen als ' + g.name));
    tr.append(name);

    const st = el('td', 'state');
    st.append(el('span', 'badge ' + grp, STATUS[grp]));
    if (g.updated_at && g.status) st.append(el('div', 'muted small', stamp(g.updated_at)));
    tr.append(st);

    const people = g.status === 'yes' || g.status === 'maybe' ? `${g.people} / ${g.max_people}` : `– / ${g.max_people}`;
    tr.append(el('td', 'num', people));
    // Nachricht: am PC als Text, auf dem Handy als Knopf, der sie in einem Dialog öffnet
    const msg = el('td', 'msg-cell');
    if (g.message) {
      msg.append(el('span', 'msg-text', g.message));
      const b = el('button', 'key-btn icon msg-btn', '💬');
      b.type = 'button';
      b.title = `Nachricht von ${label(g)}`;
      b.setAttribute('aria-label', b.title);
      b.addEventListener('click', () => showMessage(g));
      msg.append(b);
    }
    tr.append(msg);

    const seen = el('td', 'seen small');
    if (g.opened_at) {
      seen.append(el('span', 'first', stamp(g.opened_at)));
      if (g.seen_at && g.seen_at !== g.opened_at) seen.append(el('span', 'last muted', 'zuletzt ' + stamp(g.seen_at)));
    } else seen.append(el('span', 'never muted', 'nie'));
    tr.append(seen);

    const act = el('td', 'act');
    if (g.active) {
      const b = el('button', 'key-btn icon', '🔗');
      b.type = 'button';
      b.title = `Link für ${label(g)} kopieren`;
      b.setAttribute('aria-label', b.title);
      b.addEventListener('click', () => copy(guestLink(g), `Link für ${label(g)} kopiert.`));
      act.append(b);
    }
    tr.append(act);
    return tr;
  }

  function showMessage(g) {
    $('m-title').textContent = label(g);
    $('m-meta').textContent = g.status ? STATUS[groupOf(g)] + (g.updated_at ? ' · ' + stamp(g.updated_at) : '') : '';
    $('m-text').textContent = g.message;
    $('message').showModal();
  }

  // ---------- Kopieren ----------
  async function copy(text, done) {
    const st = $('o-status');
    try {
      await navigator.clipboard.writeText(text);
    } catch (_) {
      // Ohne Zwischenablage-Recht: Textfeld markieren und kopieren
      const ta = Object.assign(document.createElement('textarea'), { value: text, readOnly: true });
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.append(ta); ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (!ok) { st.className = 'status error'; st.textContent = 'Kopieren hat nicht geklappt.'; return; }
    }
    st.className = 'status ok';
    st.textContent = done;
    clearTimeout(copy.t);
    copy.t = setTimeout(() => { st.textContent = ''; }, 4000);
  }
  function copyAll() {
    const list = (data.guests || []).filter(g => g.active && FILTERS[filter].test(g));
    // Je Zeile „G1: Link“, bei bekanntem Namen „G1: Link – Anna“
    const text = list.map(g => {
      const n = isAnon(shownName(g)) ? '' : ' – ' + shownName(g);
      return `${nrOf(g) || g.name}: ${guestLink(g)}${nrOf(g) ? n : ''}`;
    }).join('\n');
    copy(text, `${list.length} ${list.length === 1 ? 'Link' : 'Links'} kopiert (je Zeile Nummer und Link).`);
  }

  // ---------- Ereignisse ----------
  $('login-form').addEventListener('submit', e => {
    e.preventDefault();
    const k = parseKey($('login-key').value);
    $('login-key').value = '';
    if (!k) { $('login-error').textContent = 'Das sieht nicht nach einem Admin-Link aus.'; return; }
    load(k);
  });
  for (const t of document.querySelectorAll('.tile')) {
    t.addEventListener('click', () => { filter = t.dataset.filter === filter ? 'all' : t.dataset.filter; render(); });
  }
  $('btn-copy-all').addEventListener('click', copyAll);
  $('btn-reload').addEventListener('click', () => { if (adminKey) load(adminKey); });
  $('btn-lock').addEventListener('click', () => login());
  $('m-close').addEventListener('click', () => $('message').close());
  $('message').addEventListener('click', e => { if (e.target === $('message')) $('message').close(); });
  // Neuen Admin-Link in dieselbe Seite einfügen
  window.addEventListener('hashchange', () => {
    const k = takeKeyFromHash();
    if (k) load(k); else if (k === '') login('Dieser Link enthält keinen gültigen Schlüssel.');
  });

  const k = takeKeyFromHash();
  if (k) load(k);
  else login(k === '' ? 'Dieser Link enthält keinen gültigen Schlüssel.' : '');
})();
