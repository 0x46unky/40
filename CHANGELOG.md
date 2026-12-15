# Änderungen

Kennung jeder Version: **vN**. Sie steht unten auf der Seite und als Git-Tag (`vN`).

| Version | Neu | Datenbank |
|---|---|---|
| **v1** | Grundgerüst: persönliche Links (`#k=…`), Einladung aus Supabase laden, beim ersten Aufruf Startdialog und Demo (vorerst Platzhalter ohne Musik), danach Antwort (komme / weiß noch nicht / kann nicht, Name, Personen, Nachricht), jederzeit änderbar. „Video nochmal“, Infos mit Datum, Zeit, Ort, Karte, Kalendereintrag (.ics). Testmodus `?mock` | `supabase/schema.sql` (Grundlage) |

## Neue Version veröffentlichen
1. `v1` im Fuß von `index.html` und alle `?v=` auf die neue Nummer setzen.
2. Diese Tabelle ergänzen. Braucht die Version Änderungen an der Datenbank: an `supabase/schema.sql` anhängen
   bzw. ändern und **zuerst in Supabase ausführen**.
3. Committen, Git-Tag setzen (`git tag -a vN -m vN`) und hochladen (`git push --follow-tags`).
