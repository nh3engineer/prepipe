# PrePipe – Vorauslegung von Rohrleitungen und Lüftungskanälen

Desktop-App zur Vordimensionierung: PDF-Plan laden, Leitungsverlauf einzeichnen, Nennweiten und
Kanalquerschnitte werden automatisch berechnet und bei jeder Parameteränderung sofort angepasst.

## Starten

Die App ist eine einzige Datei: **`dist/PrePipe.html`** (alle Bibliotheken eingebettet, läuft offline).

- Datei auf den Desktop legen und doppelklicken (Edge oder Chrome), **oder**
- `PrePipe-starten.bat` verwenden – öffnet die App als eigenes Fenster ohne Browserleiste.
  Von der `.bat` eine Verknüpfung auf den Desktop legen.

Die letzte Sitzung wird beim Start automatisch wiederhergestellt. Projekte lassen sich zusätzlich
als Datei (`.prepipe.json`, inklusive Plan) speichern und wieder öffnen.

## Google Drive

Über den Knopf **Google Drive** lassen sich Pläne (PDF/Bild) und PrePipe-Projekte direkt aus Drive laden
und Projekte dort speichern (Meine Ablage, Für mich freigegeben, Geteilte Ablagen, Suche).

Die Google-Anmeldung funktioniert nicht per Doppelklick auf die Datei, sondern nur über `http://localhost`:

1. App mit **`PrePipe-starten-GoogleDrive.bat`** starten (liefert die App lokal unter `http://localhost:8765` aus).
2. Einmalig in der Google Cloud Console: Projekt anlegen, **Google Drive API** aktivieren, OAuth-Zustimmungsbildschirm
   (Extern, Test) mit dem eigenen Konto als Testnutzer, dann **OAuth-Client-ID** vom Typ „Webanwendung“ mit der
   autorisierten JavaScript-Quelle `http://localhost:8765` erstellen.
3. In der App auf **Google Drive** klicken, Client-ID und Google-Konto eintragen.

Client-ID und Konto werden nur lokal im Browser gespeichert. Angeforderte Rechte: Drive lesen sowie Dateien
schreiben, die die App selbst angelegt hat.

Ohne Einrichtung geht es auch mit „Google Drive für Desktop“: Die Drive-Dateien erscheinen dann als Laufwerk
und lassen sich über „Plan öffnen“ / „Projekt öffnen“ laden.

## Funktionen

- PDF-Pläne (mehrseitig) oder Bilder als Hintergrund, Maßstab wählen oder über Referenzstrecke kalibrieren
- Rohrleitungen und Lüftungskanäle als Linienzug zeichnen (Winkelfang 45°, Fang an Punkten/Linien)
- Haupt- und Nebenleitungen mit eigenen Grenzwerten (v max, R max)
- Automatische Dimensionierung: kleinste Dimension, die v max und R max einhält; wahlweise manuell
- Rohre: Leistung + Spreizung oder Volumenstrom; Wasser, Glykolgemische, eigenes Medium; 7 Rohrreihen
- Kanäle: rund oder rechteckig, mit max. Höhe/Breite und Seitenverhältnis
- Summenbildung: Hauptleitung = Summe gewählter Teilstrecken (wird automatisch nachgeführt)
- Linientyp, Farbe und Linienstärke je Teilstrecke, verschiebbare Beschriftungen mit Zusatztext
- Excel-Export aller Parameter (Rohrleitungen, Lüftungskanäle, Massenauszug, Grundlagen) – gekennzeichnet als **Vorauslegung**
- Plan-Export als PDF oder PNG mit Leitungen, Legende und Stempel „Vorauslegung“

## Tastatur

`V` Auswahl · `R` Rohr · `L` Kanal · `M` Maßstab · `H`/Leertaste verschieben · `F` ganze Seite ·
`Enter`/Doppelklick Linie beenden · `Esc` abbrechen · `Entf` löschen · `Strg+Z/Y` · `Strg+S`

Im Auswahlwerkzeug: Punkte ziehen, Doppelklick auf Linie fügt einen Punkt ein, Doppelklick auf Punkt entfernt ihn.

## Berechnung

Rohrreibung `R = λ/d · ρ/2 · v²`, λ laminar `64/Re`, turbulent nach Colebrook-White; rechteckige Kanäle
über den hydraulischen Durchmesser. Einzelwiderstände als prozentualer Zuschlag. Stoffwerte der
Glykolgemische sind Näherungswerte. Die Ergebnisse sind eine Vorauslegung und ersetzen keine
Rohrnetz- bzw. Kanalnetzberechnung.

## Entwicklung

```bash
npm install
npm test
npm run build
```

Quellen in `src/`, der Build schreibt `dist/PrePipe.html`.
