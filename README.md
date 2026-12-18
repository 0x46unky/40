# 40

Persönliche Einladung zum 40. Geburtstag als kurze Retro-3D-Demo. Danach sagt man zu, ab oder „weiß noch nicht“.
Statische Seite ohne Build und ohne Bibliotheken, ausgeliefert über GitHub Pages.
Die Daten liegen im selben Supabase-Projekt wie Gamefrens (Tabellen und Funktionen mit Präfix `b40_`).

## Persönliche Links
Jeder Gast (oder Haushalt) bekommt einen eigenen Link: `https://0x46unky.github.io/40/#k=<Schlüssel>`.
Gäste sind anonym: In der Datenbank heißen sie „Du“ (oder „Ihr“) und haben eine Nummer G1, G2, … Wer zu welcher
Nummer gehört, steht nur in der eigenen Liste. Trägt ein Gast beim Antworten einen Namen ein, zeigt die Übersicht ihn an.
Die Seite schickt den Schlüssel an Supabase. Nur mit einem gültigen Schlüssel kommen Name, Datum, Ort und die
bisherige Antwort zurück. **Im Repository stehen keine persönlichen Daten**, nur Code, Demo und Platzhalter.
Der Teil hinter `#` geht nicht an GitHub, die Seite merkt sich den Schlüssel im Browser.
Auch die Texte der Demo (Ort, Datum) stehen in der Datenbank (`b40_event`: `intro`, `episode`, `crawl_title`, `crawl`).

## Einrichten
1. `supabase/schema.sql` im Supabase-Dashboard unter „SQL Editor“ ausführen.
2. Eckdaten und Gäste nach `supabase/setup.example.sql` eintragen. Echte Daten nicht ins Repository,
   lokal ggf. als `supabase/setup.sql` speichern (steht in `.gitignore`).
3. `select * from public.b40_links;` listet alle Links zum Verschicken.
4. Link zur Gastgeber-Übersicht: `select 'https://0x46unky.github.io/40/admin.html#k=' || admin_key from public.b40_event;`
   Der Link ist ein Generalschlüssel (alle Antworten und Gast-Links), nicht weitergeben. Neuer Schlüssel, falls er
   doch in falsche Hände gerät: `update public.b40_event set admin_key = default where id = 1;`

## Gäste ändern
Im Supabase-Dashboard unter „SQL Editor“; der Link eines Gasts bleibt dabei gleich. Weitere Befehle stehen in
`supabase/setup.example.sql`.
```sql
-- Gast G3 als Paar/Familie: bis 2 Personen, Anrede „ihr/euch“, Auswahl der Personenzahl
update public.b40_guests set name = 'Ihr', max_people = 2 where nr = 3;
-- zurück auf Einzeleinladung
update public.b40_guests set name = 'Du', max_people = 1 where nr = 3;
-- neuen Gast anlegen (nächste Nummer, gibt den Link zurück): einzeln bzw. als Paar
select public.b40_add_guest();
select public.b40_add_guest('Ihr', 2);
-- Link sperren bzw. wieder freigeben
update public.b40_guests set active = false where nr = 3;
update public.b40_guests set active = true where nr = 3;
-- Gast zurücksetzen: Antwort löschen und Aufrufe vergessen (wie frisch verschickt)
delete from public.b40_rsvp where guest_id = (select id from public.b40_guests where nr = 3);
update public.b40_guests set opened_at = null, seen_at = null where nr = 3;
```
Beim Zurücksetzen bleibt der Link gleich. Auf einem Gerät, das die Einladung schon abgespielt hat, merkt
sich der Browser das weiterhin (localStorage) und springt direkt zur Antwortseite.
`max_people` entscheidet über Einzahl oder Mehrzahl; `name = 'Ihr'` passt die Anrede im Startdialog an
(„Post für euch“) und gehört deshalb dazu.

## Lokal starten
In diesem Ordner `python -m http.server 8000` und öffnen:
- http://localhost:8000/?mock#k=test – Testdaten ohne Server (Gast mit 2 Personen; `#k=solo` für 1 Person, `#k=anonym` für einen anonymen Gast „Du“)
- http://localhost:8000/?mock&still=30#k=test – Standbild der Demo bei Sekunde 30
- http://localhost:8000/admin.html?mock#k=admin – Gastgeber-Übersicht mit Testdaten
- Erneut die Demo statt direkt der Antwort: im Browser `localStorage` leeren (`b40.seen.*`).

## Dateien
| Datei | Inhalt |
|---|---|
| `index.html`, `css/style.css` | Seite: Start, Demo, Antwort, Infos |
| `js/config.js` | Supabase-Projekt und öffentlicher Schlüssel |
| `js/api.js` | RPC-Aufrufe (`invite`, `answer`, `overview`), Testmodus `?mock` |
| `js/app.js` | Ablauf, Antwort, Infos, Kalendereintrag |
| `admin.html`, `js/admin.js` | Gastgeber-Übersicht: Antworten, Summen, Links kopieren |
| `js/demo.js` | Demo: Sterne, Schriftzug AGING WARS, Lauftext, Verstärker, Gitarren-Raumschiff, Explosion |
| `js/music.js` | Soundtrack (WebAudio) und Zeitplan der Demo (`Music.T`) |
| `audio/demo.mp3` | Soundtrack vorab berechnet (wird abgespielt; live erzeugt nur, falls die Datei nicht lädt) |
| `tools/render-music.js` | erzeugt `audio/demo.mp3` aus `js/music.js` |
| `supabase/schema.sql` | Tabellen, Funktionen, Rechte |
| `supabase/setup.example.sql` | Vorlage für Eckdaten und Gäste |

## Musik ändern
Die Musik wird in `js/music.js` komponiert, abgespielt wird aber die vorab berechnete Datei `audio/demo.mp3`
(Live-Erzeugung mit Hunderten Oszillatoren überfordert Handys neben der 3D-Grafik und knackt).
Nach jeder Änderung an der Musik: `node tools/render-music.js` (braucht Playwright mit Chromium und ffmpeg),
dann in `js/app.js` die Versionsnummer in `AUDIO` erhöhen.

Plan und nächste Schritte: [PLAN.md](PLAN.md). Versionen: [CHANGELOG.md](CHANGELOG.md).
