# Zeitungskarte

Zwei Karten von Deutschland auf einer Website: welche Tageszeitung in welcher Gemeinde mit einer Lokalausgabe erscheint, und welche Schule eine Schülerzeitung hat oder hatte.

https://zeitungskarte.linusrath.de

## Starten

```sh
npm install
sh skripte/karte/bauen.sh   # einmalig: Kartendateien nach karte/ (Docker, 1,3 GB)
npm run daten               # daten/ prüfen und für die App aufbereiten
npm run dev
```

`npm run pruefen` prüft die Daten, `npm test` die Logik, `npm run build` baut alles nach `dist/`, samt einer Seite je Zeitung, Gemeinde und Schülerzeitung.

## Daten

| Ort | Inhalt |
|---|---|
| `daten/zeitungen/<id>.json` | eine Tageszeitung: Verlag, Gruppe, Ausgaben mit Gemeinden (amtliche Schlüssel), Belege |
| `daten/auflagen.json` | verkaufte Auflage je Zeitung laut IVW oder Verlag, mit den Titeln, für die sie gemeinsam gilt |
| `daten/gruppen.json` | Verlagsgruppen |
| `daten/mediadaten.json` | Verzeichnis der ausgewerteten Mediadaten mit Fundort, Abrufdatum und Prüfsumme |
| `daten/schuelerzeitungen/<land>.json` | Schülerzeitungen und ihre Schulen |
| `daten/umgezogen.json` | alte Adressen von Schülerzeitungen, deren Einträge zusammengelegt wurden |
| `daten/gebiete/` | Gemeinden, Kreise, Nachbarschaften, geänderte Schlüssel |
| `daten/logos/` | Zeitungslogos |

Die Mediadaten selbst gehören den Verlagen und liegen nicht im Repo.

Bei den Ausgaben einer Zeitung bedeutet `kern`: gehört laut Verlag zum Verbreitungsgebiet. `teile`: nur einzelne Ortsteile gehören dazu. `rand`: nur am Rand verbreitet, oder die Zeitung berichtet dort, ohne dass eine regelmäßige Verbreitung belegt ist. `sicherheit` sagt, wie gut das Gebiet belegt ist.

Bei Schülerzeitungen leitet sich `stand` aus dem neuesten Nachweis ab: `aktiv` seit dem Schuljahr 2025/26 oder wenn die Schule die Zeitung heute ohne Datum vorstellt (`aktuellGenannt`), `ruhend` ab 2018, sonst `historisch`. `frueher` sind ältere Titel, `damals` ist der Name der Schule zur Zeit der Zeitung, wenn sie heute anders heißt. `vorgaenger` und `nachfolger` verbinden Zeitungen, die laut Bibliothekskatalog aufeinander folgten. Namen von Personen gehören nicht in die Daten.

## Fehler melden

Als [Issue](https://github.com/rathlinus/zeitungskarte/issues/new) oder Pull Request, am besten mit einem Link, der die Änderung belegt.

## Lizenz

Quelltext: [AGPL-3.0](LICENSE). Gemeindegrenzen: © GeoBasis-DE / BKG 2026, dl-de/by-2-0. Hintergrundkarte: © OpenStreetMap-Mitwirkende, ODbL, aufbereitet von Protomaps. Postleitzahlen: OpenPLZ, ODbL. Logos und Zeitungsnamen gehören den Verlagen.
