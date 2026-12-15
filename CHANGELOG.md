# Änderungen

Kennung jeder Version: **vN**. Sie steht unten auf der Seite und als Git-Tag (`vN`).

| Version | Neu | Datenbank |
|---|---|---|
| **v7** | Geburtstagsmarsch als echter Bläsersatz: 1. Trompete Melodie, 2. Trompete und zwei Hörner mit den Akkordtönen darunter, Posaune in der Unteroktave, Tuba auf der Eins, Posaunen-Nachschläge („hm-ta-ta“); zweiter Durchgang mit Hörnern in Oktaven, zweiter Posaune und Piccoloflöte. Eigene Klangfarben für Trompete, Horn, Posaune und Tuba mit Vibrato und kleinen Ungenauigkeiten. Reibende Flächen und Streicherbegleitung im Marsch entfernt | Einleitungszeile: „Vor langer Zeit, in Freudenberg, weit, weit entfernt …“ |
| **v6** | Gitarren-Raumschiff und Verstärker in Retro-3D: flach schattierte Polygone mit Leuchtkanten, eigener kleiner 3D-Renderer. Raumschiff mit Korpus samt Sunburst und Schlagbrett, Tonabnehmern, Hals mit Bünden und leuchtenden Saiten, Kopfplatte mit Mechaniken, gepfeilten Flügeln mit Laserkanonen, achteckigen Triebwerksgondeln, Cockpitkuppel und Bugkanone; rollt und neigt sich beim Überflug, der Korpus donnert groß durchs Bild. Verstärker als drehendes 3D-Gehäuse mit Bespannung, Lautsprecher, Bedienfeld mit Reglern, Kontrolllampe, Metallecken und Griff. Reibende Flächen unter dem Marsch deutlich leiser | – |
| **v5** | Flächen unter dem Marsch zurückgenommen: leiser, erste Strophe mit großer statt kleiner None (schwebend statt reibend), zweite Strophe mit kleiner None, aber leiser und mit schwächerem Blech | – |
| **v4** | Dissonante Flächen unter „Happy Birthday“: je Takt Grundton, Quinte, kleine None und übermäßige Quarte in den Streichern, im zweiten Durchgang mit Tremolo und anschwellender None im tiefen Blech; der Schlusstakt jeder Strophe löst in Dur auf. Die Flöte im ruhigen Teil spielt die Melodie jetzt bis zum Grundton zu Ende (D – A – A7 – D, Harfe zum Abschluss), statt mitten im Auftakt abzubrechen | – |
| **v3** | Dramatischere Fanfare: dissonanter Cluster (Tritonus, kleine Sekunden) schwillt vor dem Einsatz an, Wirbel und Blech-Glissando hinauf, Einsatz mit reibender kleiner None und Gong, tiefes Blech und Pauken stoßen die Triole mit, Rückungen nach As- und B-Dur, Übergang über G7 mit kleiner None | Lauftext: Datum „In der Nacht vom 06. auf den 07.02.2027“ |
| **v2** | Die Demo (etwa 72 s): Sternenhimmel mit zarten Streichern und blauer Einleitungszeile, Fanfare, die 40 fliegt ein, Lauftext in Perspektive (Episode XL) zu „Happy Birthday“ als Bläsermarsch, Kameraschwenk zum Verstärker, Gitarren-Raumschiff schießt ihn ab, Explosion. Orchester-Soundtrack mit WebAudio (eigene Komposition, keine Audiodateien). Demo-Texte kommen aus der Datenbank, Platzhalter {dir} {dich} {du} {name} je nach Gast | `b40_event`: Spalten `intro`, `episode`, `crawl_title`, `crawl` – eingespielt, dazu 50 Platzhalter-Gäste „Gast 01“ bis „Gast 50“ |
| **v1** | Grundgerüst: persönliche Links (`#k=…`), Einladung aus Supabase laden, beim ersten Aufruf Startdialog und Demo (vorerst Platzhalter ohne Musik), danach Antwort (komme / weiß noch nicht / kann nicht, Name, Personen, Nachricht), jederzeit änderbar. „Video nochmal“, Infos mit Datum, Zeit, Ort, Karte, Kalendereintrag (.ics). Testmodus `?mock` | `supabase/schema.sql` (Grundlage) |

## Neue Version veröffentlichen
1. `v1` im Fuß von `index.html` und alle `?v=` auf die neue Nummer setzen.
2. Diese Tabelle ergänzen. Braucht die Version Änderungen an der Datenbank: an `supabase/schema.sql` anhängen
   bzw. ändern und **zuerst in Supabase ausführen**.
3. Committen, Git-Tag setzen (`git tag -a vN -m vN`) und hochladen (`git push --follow-tags`).
