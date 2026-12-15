# Änderungen

Kennung jeder Version: **vN**. Sie steht unten auf der Seite und als Git-Tag (`vN`).

| Version | Neu | Datenbank |
|---|---|---|
| **v2** | Die Demo (etwa 72 s): Sternenhimmel mit zarten Streichern und blauer Einleitungszeile, Fanfare, die 40 fliegt ein, Lauftext in Perspektive (Episode XL) zu „Happy Birthday“ als Bläsermarsch, Kameraschwenk zum Verstärker, Gitarren-Raumschiff schießt ihn ab, Explosion. Orchester-Soundtrack mit WebAudio (eigene Komposition, keine Audiodateien). Demo-Texte kommen aus der Datenbank, Platzhalter {dir} {dich} {du} {name} je nach Gast | `b40_event`: Spalten `intro`, `episode`, `crawl_title`, `crawl` – eingespielt, dazu 50 Platzhalter-Gäste „Gast 01“ bis „Gast 50“ |
| **v1** | Grundgerüst: persönliche Links (`#k=…`), Einladung aus Supabase laden, beim ersten Aufruf Startdialog und Demo (vorerst Platzhalter ohne Musik), danach Antwort (komme / weiß noch nicht / kann nicht, Name, Personen, Nachricht), jederzeit änderbar. „Video nochmal“, Infos mit Datum, Zeit, Ort, Karte, Kalendereintrag (.ics). Testmodus `?mock` | `supabase/schema.sql` (Grundlage) |

## Neue Version veröffentlichen
1. `v1` im Fuß von `index.html` und alle `?v=` auf die neue Nummer setzen.
2. Diese Tabelle ergänzen. Braucht die Version Änderungen an der Datenbank: an `supabase/schema.sql` anhängen
   bzw. ändern und **zuerst in Supabase ausführen**.
3. Committen, Git-Tag setzen (`git tag -a vN -m vN`) und hochladen (`git push --follow-tags`).
