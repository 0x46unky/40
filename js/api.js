// Zugriff auf Supabase über die RPC-Funktionen aus supabase/schema.sql.
// Mit ?mock in der Adresse läuft alles ohne Server mit erfundenen Testdaten
// (Gast-Schlüssel: test, solo oder anonym; Gastgeber-Übersicht: admin.html?mock#k=admin).
const Api = (() => {
  'use strict';
  const API = `https://${SUPABASE_PROJECT}.supabase.co/rest/v1/rpc/`;
  const MOCK = new URLSearchParams(location.search).has('mock');

  async function rpc(fn, body) {
    let res;
    try {
      res = await fetch(API + fn, {
        method: 'POST',
        headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch (_) {
      throw new Error('offline');
    }
    const text = await res.text();
    if (!res.ok) {
      let msg = `http_${res.status}`;
      try { msg = JSON.parse(text).message || msg; } catch (_) { /* kein JSON */ }
      throw new Error(msg);
    }
    return text ? JSON.parse(text) : null;
  }

  // ---------- Testdaten (nur mit ?mock) ----------
  const MOCK_EVENT = {
    title: 'Mein 40. Geburtstag', host: 'Testperson',
    starts_at: '2027-03-06T18:00:00Z', ends_at: null,
    place: 'Testort', address: 'Musterstraße 1\n12345 Musterstadt',
    map_url: 'https://www.openstreetmap.org/', info: 'Nur Testdaten.\nFür Essen und Getränke ist gesorgt.',
    contact: '0123 456789', rsvp_until: '2027-02-15',
    intro: 'Vor langer Zeit, in einem gar nicht so fernen Testdorf …', episode: 'Episode XL',
    crawl_title: 'Das Erwachen der Vierzig',
    crawl: '… wurde ein Kind geboren, das nun seinen vierzigsten Geburtstag mit {dir} feiern möchte. Das hier sind nur Testdaten.\n\n' +
      'Um Mitternacht wird die Rebellion der Dreißiger zerschlagen sein, und die Garde 40 übernimmt die Macht.\n\n' +
      'Es bedarf der vereinten Stärke der Gemeinschaft, um das Altern niederzuringen.\n\nMöget ihr zahlreich erscheinen!\n\nMöge die Party mit {dir} sein.',
  };
  const MOCK_GUESTS = {
    test: { nr: 1, name: 'Anna & Tom', max_people: 2 },
    solo: { nr: 2, name: 'Markus', max_people: 1 },
    anonym: { nr: 3, name: 'Du', max_people: 1 },
  };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function mockInvite(key) {
    await wait(250);
    const g = MOCK_GUESTS[key];
    if (!g) throw new Error('invalid_key');
    const rsvp = JSON.parse(localStorage.getItem('b40.mock.rsvp.' + key) || 'null');
    return { name: g.name, max_people: g.max_people, event: MOCK_EVENT, rsvp };
  }
  async function mockAnswer(key, a) {
    await wait(250);
    const g = MOCK_GUESTS[key];
    if (!g) throw new Error('invalid_key');
    const people = a.status === 'no' ? 0 : Math.min(Math.max(a.people || 1, 1), g.max_people);
    const rsvp = { status: a.status, people, name: a.name, message: a.message, updated_at: new Date().toISOString() };
    localStorage.setItem('b40.mock.rsvp.' + key, JSON.stringify(rsvp));
    return rsvp;
  }

  // Gastgeber-Übersicht: test, solo und anonym mit den Antworten aus dem Testmodus, dazu erfundene Gäste
  const MOCK_ADMIN_KEY = 'admin';
  const ago = h => new Date(Date.now() - h * 3600e3).toISOString();
  const MOCK_OTHERS = [
    { nr: 4, name: 'Du', key: 'mockFamilieBeispiel0001', max_people: 4, opened_at: ago(70), seen_at: ago(20),
      status: 'yes', people: 3, answer_name: 'Familie Beispiel', message: 'Wir freuen uns! Die Kleine bleibt bei Oma.', updated_at: ago(20) },
    { nr: 5, name: 'Du', key: 'mockLena000000000000002', max_people: 1, opened_at: ago(50), seen_at: ago(50),
      status: 'maybe', people: 1, answer_name: 'Lena', message: '', updated_at: ago(50) },
    { nr: 6, name: 'Du', key: 'mockJonas00000000000003', max_people: 2, opened_at: ago(30), seen_at: ago(5),
      status: 'no', people: 0, answer_name: '', message: 'Da sind wir leider im Urlaub. Feiert schön!', updated_at: ago(5) },
    { nr: 7, name: 'Du', key: 'mockGast07000000000004', max_people: 1, opened_at: ago(2), seen_at: ago(2) },
    { nr: 8, name: 'Du', key: 'mockGast08000000000005', max_people: 2 },
    { nr: 9, name: 'Du', key: 'mockGast09000000000006', max_people: 1, active: false },
  ];
  async function mockOverview(adminKey) {
    await wait(250);
    if (adminKey !== MOCK_ADMIN_KEY) throw new Error('invalid_key');
    const own = Object.entries(MOCK_GUESTS).map(([key, g]) => {
      const r = JSON.parse(localStorage.getItem('b40.mock.rsvp.' + key) || 'null');
      return { nr: g.nr, name: g.name, key, max_people: g.max_people, active: true, opened_at: r ? r.updated_at : null, seen_at: r ? r.updated_at : null,
        status: r ? r.status : null, people: r ? r.people : null, answer_name: r ? r.name : null, message: r ? r.message : null,
        updated_at: r ? r.updated_at : null };
    });
    const others = MOCK_OTHERS.map(g => ({ active: true, opened_at: null, seen_at: null, status: null, people: null,
      answer_name: null, message: null, updated_at: null, ...g }));
    const guests = [...own, ...others].sort((a, b) => a.nr - b.nr);
    return { event: MOCK_EVENT, guests };
  }

  return {
    mock: MOCK,
    /** Einladung laden: { name, max_people, event, rsvp|null }. Fehler: invalid_key, offline, http_… */
    invite: key => MOCK ? mockInvite(key) : rpc('b40_invite', { p_key: key }),
    /** Antwort speichern: a = { status: yes|maybe|no, people, name, message } */
    answer: (key, a) => MOCK ? mockAnswer(key, a) : rpc('b40_answer', {
      p_key: key, p_status: a.status, p_people: a.people, p_name: a.name, p_message: a.message,
    }),
    /** Gastgeber-Übersicht: { event, guests: [{ nr, name, key, max_people, active, opened_at, seen_at,
     *  status|null, people, answer_name, message, updated_at }] }. Fehler: invalid_key, offline, http_… */
    overview: adminKey => MOCK ? mockOverview(adminKey) : rpc('b40_overview', { p_admin_key: adminKey }),
  };
})();
