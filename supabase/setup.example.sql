-- Vorlage für die echten Daten. NICHT mit echten Daten ins Repository!
-- Entweder direkt im Supabase-SQL-Editor anpassen und ausführen, oder lokal als supabase/setup.sql kopieren
-- (diese Datei steht in .gitignore).

-- ---------- Eckdaten der Feier ----------
update public.b40_event set
  title      = 'Mein 40. Geburtstag',
  host       = 'Vorname',
  starts_at  = '2027-01-01 19:00 Europe/Berlin',
  ends_at    = null,                                   -- oder z. B. '2027-01-02 02:00 Europe/Berlin'
  place      = 'Name des Orts',
  address    = E'Straße 1\n12345 Stadt',
  map_url    = 'https://www.openstreetmap.org/…',      -- oder Google-Maps-Link, leer lassen geht auch
  info       = E'Für Essen und Getränke ist gesorgt.\nGeschenke: …',
  contact    = 'Telefon oder Mail für Rückfragen',
  rsvp_until = '2026-12-31',
  -- Demo-Texte; Platzhalter {dir} {dich} {du} {name}, Absätze mit Leerzeile
  intro       = 'Vor langer Zeit, an einem gar nicht so fernen Ort …',
  episode     = 'Episode XL',
  crawl_title = 'Das Erwachen der Vierzig',
  crawl       = E'Erster Absatz mit {dir} …\n\nZweiter Absatz.'
where id = 1;

-- ---------- Gäste ----------
-- Jeder Aufruf gibt den persönlichen Link zurück. Zahl = höchstens so viele Personen dürfen zusagen.
select public.b40_add_guest('Anna & Tom', 2);
select public.b40_add_guest('Markus', 1);
-- Gast umbenennen / Personenzahl ändern (der Link bleibt gleich):
--   update public.b40_guests set name = 'Anna & Tom', max_people = 2 where name = 'Gast 01';

-- ---------- Nützliches ----------
-- Alle Links:                 select * from public.b40_links;
-- Link sperren:               update public.b40_guests set active = false where name = 'Markus';
-- Neuen Link für einen Gast:  update public.b40_guests set key = translate(rtrim(encode(decode(replace(gen_random_uuid()::text, '-', ''), 'hex'), 'base64'), '='), '+/', '-_') where name = 'Markus';
-- Gast löschen (mit Antwort): delete from public.b40_guests where name = 'Markus';
-- Antworten ansehen:          select g.name, r.* from public.b40_guests g left join public.b40_rsvp r on r.guest_id = g.id;
-- Link zur Gastgeber-Übersicht (admin.html):
--                             select 'https://0x46unky.github.io/40/admin.html#k=' || admin_key from public.b40_event;
-- Neuer Admin-Schlüssel (alter Link ungültig): update public.b40_event set admin_key = default where id = 1;
