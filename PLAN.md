# 40 – Einladung als Retro-3D-Demo

Persönliche Einladung zum 40. Geburtstag: eine kurze Retro-3D-Demo mit Musik, danach Zu- oder Absage.
Statische Seite ohne Build und ohne Bibliotheken, ausgeliefert über GitHub Pages aus dem Repo `40`.
Daten liegen im selben Supabase-Projekt wie Gamefrens (`nsagxgjqmulcmznhsxnk`).

## Grundlage aus Gamefrens
- **Berater/** (Grußdemo „10 Jahre Die Unternehmensberater“) ist fast genau das, was wir brauchen:
  Software-3D in Canvas 2D, Pixelschrift 5×7, Sternenflug, Plasma, Rotozoomer, Sinus-Scroller,
  Neon-Stadt, Feuerwerk, eigener Synthwave-Soundtrack mit WebAudio, Standbild-Test über `?t=63&still`.
  → `demo.js` und `music.js` übernehmen, Szenen und Texte für den 40. umbauen, Logo und Firmenbezug entfernen.
- **Supabase-Muster aus Gamefrens:** Tabellen für den Browser gesperrt (RLS, `revoke all`), Zugriff nur über
  `security definer`-Funktionen, Aufruf per `fetch` auf `/rest/v1/rpc/…` mit dem öffentlichen Schlüssel.
- **Farbschema:** Snekfrens/Gamefrens-Variablen (`--bg #1c1230`, `--panel #2a1c45`, `--accent #7bd389` …),
  in der Demo selbst Neon-Magenta/Cyan wie bei Berater.

## Zugriffsschutz – Empfehlung: persönliche Einladungslinks statt Passwort
Eine statische Seite auf GitHub Pages ist immer öffentlich abrufbar, auch wenn das Repo privat ist.
Ein Passwort, das nur im JavaScript geprüft wird, schützt deshalb nichts – es steht im Quelltext.
Schützen lässt sich nur, was der **Server** herausgibt.

**Vorschlag:** Jeder Gast (oder Haushalt) bekommt einen eigenen Link, z. B.
`https://0x46unky.github.io/40/#k=Xb7…` (zufälliger Schlüssel, 16+ Zeichen).
- Der Schlüssel steht hinter `#` und geht damit nicht in Server-Logs oder Verweise.
- Die Seite fragt Supabase mit dem Schlüssel: gültig → Gastname, Einladungstext, **Datum, Zeit, Ort**
  und die bisherige Antwort kommen zurück. Ungültig → nur „Diese Einladung ist persönlich.“
- **Datum, Adresse usw. stehen nie im Repo**, nur in der Datenbank. Die Demo selbst darf jeder sehen,
  sie enthält nichts Privates (die Ortsangabe in der Demo wird zur Laufzeit eingesetzt).
- Vorteile gegenüber einem gemeinsamen Passwort: nichts zu tippen, Name ist vorausgefüllt, man sieht,
  wer geantwortet hat, ein weitergegebener Link lässt sich einzeln sperren, und die Demo kann den Gast
  mit Namen begrüßen („HALLO ANNA!“ im Scroller).
- Nachteil: Links müssen einzeln verschickt werden (eine Liste mit fertigen Links erzeugen wir).

Alternative, falls ein einziger Link für alle gewünscht ist: **gemeinsamer Code**, den der Server prüft
(gleiche Funktion, nur ein Schlüssel für alle; Gäste tragen ihren Namen selbst ein). Ein reines
Client-Passwort (oder verschlüsselte Seite à la StatiCrypt) wäre die schwächste Variante.

## Ablauf für den Gast
1. **Erster Aufruf** (Schlüssel gültig, noch keine Antwort): kurzer Startdialog „▶ Einladung abspielen“
   (Klick nötig, damit der Ton starten darf) → Demo läuft (~60–80 s, Esc/Tippen = überspringen).
2. **Nach der Demo:** Antwortkarte mit
   - Name (vorausgefüllt, änderbar), optional Anzahl Personen und kurze Nachricht
   - drei Knöpfe: **✅ Ich komme · 🤔 Weiß noch nicht · ❌ Ich kann leider nicht**
   - Bestätigung „Danke, Anna – du bist dabei!“, Antwort jederzeit änderbar
3. **Erneuter Aufruf:** direkt die Antwortkarte mit der gespeicherten Antwort, dazu
   **↻ Video nochmal** und **ℹ Infos**.
4. **Infos:** Dialog mit Datum, Uhrzeit, Ort (mit Kartenlink), ggf. Dresscode, Mitbringen, Übernachtung,
   Kontakt, Kalendereintrag (.ics zum Herunterladen).

„Schon gesehen“ merkt sich die Seite im Browser (`localStorage`), die Antwort selbst liegt in Supabase –
so klappt es auch auf einem anderen Gerät mit demselben Link.

## Die Demo (umgesetzt, etwa 51 s, Zeitplan in `Music.T`)
| Zeit | Szene | Musik |
|---|---|---|
| 0–9 s | Sternenhimmel, blaue Einleitungszeile | zarte Streicher, Harfe; dissonanter Aufbau |
| 9–17 s | Gelb umrandeter Schriftzug „AGING WARS“ (zwei Zeilen) erscheint bildfüllend und schrumpft in die Tiefe | Fanfare mit Gong, Rückungen As/B-Dur |
| 12–34 s | Lauftext in Perspektive (Episode XL), startet mit dem Auftakt der Melodie, Tempo passt sich der Textlänge an | „Happy Birthday“ als Marsch im Bläsersatz, ein Durchlauf in C voll besetzt (12–27 s), dann Flötenoutro (27–34 s) |
| 34–38 s | direkt danach: Kamera schwenkt nach unten, der Verstärker fliegt kreiselnd aus der Tiefe ein | geheimnisvoll, Tremolo, Harfe |
| 38–47 s | Telecaster-Raumschiff (Retro-3D, Butterscotch Blonde) fliegt von außerhalb ins Bild und schießt | düsteres Ostinato, Laser |
| 47–51 s | Explosion mit Druckwelle, Schiff fliegt davon | Schlussakkord D-Dur |

Texte der Demo (Einleitung, Episode, Überschrift, Lauftext) stehen in der Datenbank, nicht im Repo.

## Datenbank (Supabase, `supabase/schema.sql`, Präfix `b40_`)
```
b40_event   (id=1, Titel, Datum/Zeit, Ort, Adresse, Kartenlink, Infotext, Antwortfrist)
b40_guests  (id, key text unique, name, max_personen, created_at)
b40_rsvp    (guest_id, status 'yes'|'maybe'|'no', personen, nachricht, updated_at)
```
Alle drei Tabellen mit RLS gesperrt. Funktionen:
- `b40_invite(p_key)` → Gastname, Eventdaten, aktuelle Antwort (oder Fehler `invalid_key`)
- `b40_answer(p_key, p_status, p_personen, p_nachricht, p_name)` → speichert/ändert die Antwort
- `b40_overview(p_admin_key)` → alle Gäste mit Antworten, Summen (für die Gastgeber-Übersicht)

Gegen Durchprobieren: lange Zufallsschlüssel genügen (keine Ratbarkeit); zusätzlich einfache Drosselung
bei vielen Fehlversuchen möglich.

## Gastgeber-Seite
`admin.html#k=<Admin-Schlüssel>`: Tabelle aller Gäste mit Antwort, Personen, Nachricht und Summen
(kommen / unsicher / abgesagt / offen); Knopf „Links kopieren“ zum Verschicken (umgesetzt in v8).
Der Admin-Schlüssel wird nicht im Browser gespeichert und gleich aus der Adresszeile entfernt.
Achtung: Der Admin-Link ist ein Generalschlüssel, die Übersicht enthält auch alle Gast-Links.
Gäste anlegen zunächst per SQL-Schnipsel (`supabase/guests.sql`, nicht im Repo, steht in `.gitignore`),
später ggf. direkt auf der Admin-Seite.

## Dateien
```
index.html        Bühne, Startdialog, Antwortkarte, Infos-Dialog
css/style.css
js/config.js      Supabase-Projekt und öffentlicher Schlüssel (wie Gamefrens)
js/api.js         RPC-Aufrufe (invite, answer)
js/app.js         Ablauf: Schlüssel lesen, Demo oder direkt Antwort, Dialoge
js/demo.js        Demo (aus Berater abgeleitet)
js/music.js       Soundtrack
admin.html, js/admin.js
supabase/schema.sql
README.md, CHANGELOG.md (Versionen vN, Git-Tags vN)
```

## Schritte
1. ✅ Repo `40` verbinden, Grundgerüst, Farbschema (v1). GitHub Pages einschalten.
2. ✅ `schema.sql` eingespielt, 50 Platzhalter-Gäste „Gast 01“–„Gast 50“ (Namen und Personenzahl folgen).
3. ✅ Ablauf und Dialoge mit Platzhalter-Demo (v1): Schlüssel → Antwortkarte → Infos → speichern/ändern.
4. ✅ Demo im Stil eines Weltraum-Film-Intros mit eigenem Orchester-Soundtrack (v2); Texte aus der Datenbank.
5. ✅ Admin-Übersicht (v8).
6. Test auf Handy und PC (Ton, Hochformat, Vollbild, langsames Netz, ungültiger Link).
7. Echte Daten eintragen, Gästeliste anlegen, Links erzeugen und verschicken.

## Offen vor dem Verschicken
- `schema.sql` für v9 ausführen (Nummern G1–G50, alle Gäste heißen „Du“).
- Personenzahl je Gast eintragen (`update public.b40_guests set max_people = 2 where nr = 1;`), für Paare/Familien
  ggf. Anrede „Ihr“. Zuordnung Nummer → Person nur in der eigenen Liste, nicht in Datenbank oder Repository.
- Infos für den Infos-Knopf: Uhrzeit, Adresse, Kartenlink, Antwortfrist, weitere Hinweise.
- Test-Antworten bei G1 und G2 (früher „Gast 01“/„Gast 02“) zurücksetzen (Links wurden zum Testen verwendet).
- Test auf echten Handys (Schritt 6).

## Offene Ideen
**Demo**
- Nach der Explosion kurz „SAVE THE DATE“ mit dem Datum einblenden, bevor die Antwortkarte kommt.
- Kalenderblatt mit dem Datum, das im Lauftext oder als Abspann aufblitzt.
- Mini-Szene, z. B. Raumschiffe mit den Initialen der Gäste.
- Demo als Video speichern (wie bei Berater, MediaRecorder).

**Gitarren-Raumschiff**
- Weitere Teile wie Positionslichter oder Saiten als Antennen.
- Erledigt (v15): Telecaster in Butterscotch Blonde mit schwarzem Schlagbrett und hellem Ahorngriffbrett.

**Musik**
- Echte Instrumentenaufnahmen statt Synthese für den Bläsersatz (bräuchte Audiodateien).

**Erledigt bzw. verworfen**
- Fanfare verlängern: nicht nötig, sie bleibt so.
- Dissonante Flächen unter dem Marsch: ausprobiert, ganz entfernt (v7).
