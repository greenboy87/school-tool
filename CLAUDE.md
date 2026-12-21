# Hinweise für Claude Code

## Nicht in einen Cloud-Ordner legen

Dieses Repository darf nicht in einem synchronisierten Ordner liegen (iCloud
Drive, OneDrive, Dropbox). Solche Dienste benennen bei Konflikten um, statt
zusammenzuführen, und beschädigen dabei `.git`: Es entstehen Konfliktkopien wie
`refs/remotes/origin/main 2`, während die echte Ref-Datei verschwindet.
`git fetch` läuft dann stillschweigend ins Leere und `git status` meldet einen
Stand, der nicht stimmt — im schlimmsten Fall „ahead", obwohl der Ordner in
Wahrheit veraltet ist.

## Dem lokalen Stand nicht ungeprüft glauben

Vor jedem Urteil über den Stand eines Ordners erst abgleichen: `git fetch`, oder
`git ls-remote origin main` — das schreibt nichts und funktioniert auch in einem
beschädigten `.git`. Und bevor ein Ordner gelöscht oder verschoben wird, prüfen,
ob dort Commits liegen, die es auf GitHub noch nicht gibt.

## Abgleich zwischen mehreren Rechnern

Läuft über GitHub, nicht über Dateisynchronisation: `git pull` vor dem Arbeiten,
`git commit` und `git push` danach.

## Versionsnummer nach jeder CSS/JS-Änderung hochzählen

Alle eingebundenen Dateien tragen eine Versionsnummer (`style.css?v=62`). Nach
einer Änderung an CSS oder JS diese Zahl in **allen fünf** HTML-Dateien auf
denselben Wert hochzählen: `index.html`, `ampel.html`, `gruppen.html`,
`tinyband.html` und `ex.html`. Sonst liefern Browser die zwischengespeicherte alte Fassung —
`ampel.html` hing dadurch schon einmal 45 Versionen zurück, während der Rest
aktuell war.

## Keine Schuldokumente ins Repository

Die Seite ist öffentlich erreichbar. Klassenlisten, Gruppeneinteilungen,
Sitzpläne und Notenlisten bleiben lokal; `.gitignore` hält `*.pdf`, `*.csv`,
`*.doc` und `*.docx` bewusst draußen.

## music-trainer

`js/musiktrainer.js` verbindet Klassen mit dem music-trainer (eigenes
Repository `music-trainer`, Cloudflare-Worker). Die Zuordnung Pseudonym → Kind
steht nur hier (`cls.musiktrainer`, `schueler.mt`) und darf nie zum Worker
gehen. `MT_SPIELE` muss zur Spielliste im music-trainer passen, auch in der
`reihe` der Stufen (Stufennummern sind gespeicherte Schlüssel, `reihe` nur die
Anzeige). Zum Worker geht dagegen die Auswahl für die Note (`benotung`: nur
`spiel|stufe`), damit jedes Kind im music-trainer unter „Meine Note“ seine
eigene Note sieht. Seit 17.11.2026 ist das aus (`MEINE_NOTE: false`, Tom braucht
es nicht): Es geht eine leere Auswahl zum Worker, die Kinder sehen keinen Kasten. Festgelegt
wird sie beim Übertragen in die Klassenliste, nicht beim Umschalten der
Kategorien (`kategorien`: Bereiche × Spiele × Stufen je Bereich).
Auswahl der Kategorien (`kategorienHtml`): Einzelwahl als Liste, eine Zeile je Kategorie (`katKarte`)
mit „x von y Levels“; Antippen der Kopfzeile klappt nur auf (`katOffen`, localStorage), gewählt wird innen (Stufe in gemeinsamer Zeile wählt keine Spiele mit) – aufgeklappt immer alle Spiele und Stufen,
damit beim Antippen nichts springt (Tom, 7.12.2026). „Alle Spiele zeigen“ wird bei voller Auswahl zu „Keine Spiele zeigen“ (`allesGewaehlt`).
Daneben „Nach Lernpfad wählen“ (`lernpfadHtml`, Etappen wie `music-trainer/js/lernpfad.js`) und
„Auswahl einklappen“ (`katZu`, zeigt nur eine Zeile mit der Auswahl).
Notentabelle mit zusammengefassten Spalten (Tom, 19.12.2026): je Bereich erst eine Spalte mit dem Durchschnitt
(▸ Ø aus n), Klick auf den Kopf klappt die Spiele auf, ein Spiel mit mehreren Stufen ebenso (`spaltenSicht`,
`spaltenZelle`, gemerkt in `spaltenAuf`/localStorage, Knopf „Alle Aufgaben aufklappen“). Nur Ansicht: Die Note
rechts zählt weiter jede Aufgabe einzeln. Grauer Ring = nicht alle Aufgaben darin gespielt. Das Scoreboard nutzt
weiter `kopf()` mit allen Stufen.
Aufgaben mit Frist (Tom, 19.12.2026) über der Notentabelle (`aufgabenHtml`, `aufgabeNeu`, `aufgabenSenden`):
`cls.musiktrainer.aufgaben` ist maßgeblich und geht per PATCH zum Worker; „erledigt“ kommt vom Worker
(`klasse.aufgabenStand`). Keine Prüfungen, kein Piano, keine Drums (Drums werden grundsätzlich nicht bewertet).
Aufgaben mit Frist (Tom, 21.12.2026): Unter „Fristen“ steht je Aufgabe nur, was enthalten ist (`afRaster`, Etappen wie im Lernpfad).
Antippen einer Etappe dort startet das Bearbeiten (`afEdit`) und streicht sie durch (wird entfernt). Solange eine Aufgabe bearbeitet wird,
kommt oben neu Angewähltes umrandet dazu (`afAbgleich`, Vergleich vorher/nachher in `klick`/`aenderung`). „Speichern“ schickt es los,
`seit` bleibt. „Neue Aufgabe“ startet mit der Auswahl oben.
„Zählt ab“ im Editor (`afSeit`): jetzt (Zeitpunkt des Stellens) / ab Datum (Tagesbeginn) / alles bisher Gespielte (`seit: 1`,
der Worker verlangt > 0). Beim Bearbeiten bleibt das genaue alte `seit`, solange das Datum nicht geändert wird.

## Trainer-Knopf im Stundenplan (Tom, 21.12.2026)
Stunden von Klassen mit `cls.musiktrainer` haben im Stundenplan (Woche: Symbol, Tag: „Trainer“) und in der Live-Karte
einen Knopf `data-trainer`: `Stundenplan.trainerOeffnen` öffnet die Klasse und den Unterreiter music-trainer.

## Beamer-Fenster (`js/bildschirm.js`, Tom 11.12.2026)
Knopf „Auf den Beamer“ nur IM Vollbild oben mittig (`.bs-wechsel`, nur Chrome/Edge – Window Management API): öffnet
ein eigenes Fenster auf dem anderen Bildschirm mit einer Live-Kopie der Vollbild-Ansicht (cloneNode, skaliert).
Esc am MacBook (oder im Beamer-Fenster) schließt das Beamer-Fenster gleich mit – Tom friert vorher den Beamer selbst ein. Eingebunden in `index.html` und `ampel.html`.
Beamer-Ansicht „Notenschlüssel am Beamer“ passt sich per `zoom` auf eine Seite ein (`beamerAnpassen`).

## Tiny-Band-Sammlung fortsetzen und bearbeiten (Tom, 15.12.2026)
- `LiveGroups.merken()` speichert auch `tiny` (Modus, Bandzahl, Song – stehen nur im QR-Code) und die bearbeitete Einteilung.
  `fortsetzen()` geht jetzt auch für Tiny Band; ohne Merkzettel: Song aus `meta.projekt`, Weg B wenn `zuordnung` Bands/Instrumente hat.
- Weg B: Knopf „Bands bearbeiten“ (`TinyBandLehrer.bearbeiten`) macht aus den Live-Bands eine `einteilung` wie bei Weg A →
  Matrix (umbenennen, umhängen, Instrument, „+ Band“). Ab dann nehmen Senden/Übernehmen/Beamer die Einteilung.

## Nur ein School-Tool-Tab bei iPad-Buchungen (Tom, 15.12.2026)
Das Lesezeichen springt im Schulmanager-Tab zurück ins School-Tool (`#plan&ipads=…`). Startet ein Tab mit diesem Anker,
fragt er per `BroadcastChannel('school-tool-tabs')` (Ende von `js/ipad-buchen.js`), ob ein entsperrter Tab offen ist.
Wenn ja: Anker dorthin (`location.hash`), selbst `location.replace('uebergeben.html')` (Seite ohne School-Tool-Code,
versucht `window.close()`). Sonst nach 0,6 s wie bisher. `Stundenplan` wartet, solange `IpadBuchen.uebergibt` gilt.

## Ex-Assistent (`js/ex-assistent.js`, Tom 19.12.2026)
Knopf „Ex-Assistent“ oben im Reiter Exen: Dialog mit Schritten Klasse → Ex (+ Nummer) → Zeit → Anwesenheit → Übersicht.
Er hat keine eigene Start-Logik, sondern füllt die Felder von „Ex starten“ (ExSitzung) und ruft am Ende `ExSitzung.warteraumOeffnen()`.
Neue Felder in „Ex starten“ deshalb auch im Assistenten ergänzen. Ein offenes Nachschreiben bricht er beim Öffnen ab.
In der Klassenansicht gibt es dazu den Unterreiter „Exen“ mit drei Kacheln (Schreiben → Assistent mit Klasse, Korrigieren, Bibliothek).
Keine Ex-Knöpfe im Klassenkopf (Tom fand das unschön, 19.12.2026).

## Ex wiederherstellen (Tom, 21.12.2026)
„Aus Sicherungsdatei wiederherstellen …“ unter Exen → Korrigieren liest eine `tom-ex-wiederherstellung/1`-Datei (Antworten je Kind,
z. B. aus der Druckfassung zurückgewonnen). Die Abgaben landen nur lokal in `exSitzungen[code].wiederhergestellt`
(info/teilnehmer/abgaben wie in der Datenbank), nicht in Firebase. `ExAuswertung.sitzungLesen(code)` liest von dort oder aus Firebase.
