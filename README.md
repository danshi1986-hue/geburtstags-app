# Chantis Geburtstage

Geburtstage und Jahrestage im Blick – als installierbare Web-App (PWA), nur Deutsch, ohne Konto, ohne Server. Alle Daten bleiben lokal im Browser des Geräts.

## Bereiche (feste untere Navigation)

1. **Übersicht** – oben groß der nächste Geburtstag, darunter „Heute“ (falls heute jemand feiert) und „In den nächsten 30 Tagen“, dazu „Auf einen Blick“ (Anzahl Einträge, nächster runder Geburtstag, Durchschnittsalter).
2. **Liste** – alle Einträge, automatisch nach dem nächsten Geburtstag sortiert (nie alphabetisch). Jede Zeile: Name, Datum mit Wochentag, Gruppe, Countdown („in 12 Tagen“) und „wird 34 Jahre alt“. Suche über den Namen, Filter-Chips für die Gruppen Familie / Freunde / Arbeit / Sonstiges.
3. **Kalender** – Monatsblatt mit markierten Geburtstagen (Blättern möglich) und darunter die komplette Jahresübersicht: 12 Monate mit allen Einträgen auf einen Blick.
4. **Einstellungen** – Erinnerungen über den Kalender (ICS-Export), Kontakte übernehmen (vCard/CSV mit Vorschau), Daten sichern/laden (JSON), CSV-Export, alle Daten löschen, Hilfe und App-Version.

## Einträge

- Formular: Art (Geburtstag oder Jahrestag), Name, Tag/Monat, **Geburtsjahr freiwillig** (ohne Jahr zeigt die App nur den Countdown, kein Alter), Gruppe, Telefonnummer (freiwillig), Notiz für Geschenkideen.
- Detailansicht je Person: nächster Termin mit Wochentag, Countdown, erreichtes Alter, exaktes Alter heute (Jahre/Monate/Tage), westliches Sternzeichen und chinesisches Tierkreiszeichen (nur mit Jahr), Notiz, Telefon.
- **WhatsApp-Gratulieren** direkt aus der Detailansicht: drei Grußtexte zur Auswahl; mit gespeicherter Nummer öffnet sich der Chat direkt, ohne Nummer die WhatsApp-Auswahl.
- **Erledigt-Haken** pro Jahr („schon gratuliert / Geschenk besorgt“) – setzt sich nach dem Geburtstag von selbst zurück.
- Runde Geburtstage (wird 10, 20, 30 …) bekommen ein Abzeichen in der Liste.

## Erinnerungen – ehrlich erklärt

Eine lokale PWA ohne Server kann selbst keine Benachrichtigung zu einer festen Uhrzeit einplanen. Deshalb läuft die Erinnerung über den Kalender: In den Einstellungen lassen sich die Vorlauf-Stufen wählen (30/14/7/3/1 Tage vorher und/oder am Tag, jeweils 9:00 Uhr) und alle Einträge als ICS-Datei exportieren. Importiert in den Google Kalender erinnert der Kalender zuverlässig – auch bei geschlossener App.

## Regeln und Technik

- **29. Februar:** Wer am Schalttag Geburtstag hat, wird in Jahren ohne Schalttag am **28. Februar** gefeiert. Countdown und Alter richten sich danach.
- Countdown, Alter und Sternzeichen werden immer frisch aus dem gespeicherten Datum berechnet – nichts wird zwischengespeichert (keine Datumsfehler).
- Daten in `localStorage` (Schlüssel `chantis-geburtstage-v1`), getrennt pro Gerät. Kein Login, keine Übertragung an einen Server.
- **Startdaten:** Die Datei `startdaten.json` (Format wie der JSON-Export, Feld `eintraege`) wird nur beim allerersten Start – wenn noch keine Daten gespeichert sind – einmalig eingelesen. So können Einträge zentral eingepflegt werden, ohne dass später Gelöschtes zurückkommt. Danach kommen neue Einträge über die Importe in den Einstellungen dazu (JSON-Sicherung, vCard oder CSV aus Google Kontakte – jeweils mit Vorschau und Auswahl).
- Sicherung über Export/Import (JSON) in den Einstellungen, zusätzlich CSV-Export der Liste.
- Tests: `node tests/test-logik.js` sowie `NODE_PATH=<pfad-zu-jsdom> node tests/test-dom.js` und `node tests/test-update-v1.js`.
