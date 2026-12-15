// Zugriff auf Supabase über die RPC-Funktionen aus supabase/schema.sql.
// Mit ?mock in der Adresse läuft alles ohne Server mit erfundenen Testdaten (Schlüssel: test oder solo).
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
  const MOCK_GUESTS = { test: { name: 'Anna & Tom', max_people: 2 }, solo: { name: 'Markus', max_people: 1 } };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function mockInvite(key) {
    await wait(250);
    const g = MOCK_GUESTS[key];
    if (!g) throw new Error('invalid_key');
    const rsvp = JSON.parse(localStorage.getItem('b40.mock.rsvp.' + key) || 'null');
    return { ...g, event: MOCK_EVENT, rsvp };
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

  return {
    mock: MOCK,
    /** Einladung laden: { name, max_people, event, rsvp|null }. Fehler: invalid_key, offline, http_… */
    invite: key => MOCK ? mockInvite(key) : rpc('b40_invite', { p_key: key }),
    /** Antwort speichern: a = { status: yes|maybe|no, people, name, message } */
    answer: (key, a) => MOCK ? mockAnswer(key, a) : rpc('b40_answer', {
      p_key: key, p_status: a.status, p_people: a.people, p_name: a.name, p_message: a.message,
    }),
  };
})();
