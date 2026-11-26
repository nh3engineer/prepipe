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

## Web-App

Der Workflow `.github/workflows/pages.yml` veröffentlicht die App bei jedem Push auf GitHub Pages.
Einmalig im Repository unter **Settings → Pages → Source** „GitHub Actions“ wählen; danach ist die App unter
`https://<konto>.github.io/prepipe/` erreichbar. In Edge/Chrome lässt sie sich über „Als App installieren“
auf den Desktop legen. Pläne und Projekte bleiben im Browser bzw. in Google Drive – auf der Webseite selbst
liegen keine Projektdaten.

## Google Drive

**Drive öffnen** zeigt die zuletzt verwendeten Pläne (PDF/Bild) und PrePipe-Projekte; ein Klick öffnet die Datei
(außerdem Meine Ablage, Für mich freigegeben, Geteilte Ablagen, Suche). **Drive speichern** ist erst aktiv, wenn
ein Plan geöffnet ist, und schlägt den Ordner der geöffneten Datei als Ziel vor.

Gespeichert werden wahlweise Projekt, Plan-PDF und Excel in den geöffneten Ordner – jeweils als neue Version mit
dem Namensschema `JJMMTT_<Projekt>[_Plan|_Vorauslegung]_V001` (Datum vorne, fortlaufende Version hinten; die
Zählung gehört zum Projekt und läuft auch nach einer Umbenennung oder in einem anderen Ordner weiter; bereits
gespeicherte Dateien bleiben unverändert).

Die Google-Anmeldung funktioniert nicht per Doppelklick auf die Datei, sondern nur in der Web-App oder über `http://localhost`:

1. Web-App öffnen (siehe oben) **oder** lokal mit `PrePipe-starten-GoogleDrive.bat` starten (`http://localhost:8765`).
2. Einmalig in der Google Cloud Console: Projekt anlegen, **Google Drive API** aktivieren, OAuth-Zustimmungsbildschirm
   (Extern, Test) mit dem eigenen Konto als Testnutzer, dann **OAuth-Client-ID** vom Typ „Webanwendung“ mit der
   autorisierten JavaScript-Quelle erstellen: die Adresse der Web-App ohne Pfad (z. B. `https://<konto>.github.io`)
   bzw. `http://localhost:8765`.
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
- Rohre: Leistung oder Volumenstrom; 7 Rohrreihen
- Medien: CO₂, Ammoniak, Propan, Wasser, Luft, Ethylen- und Propylenglykol (10–55 Vol.-% in 5er-Schritten)
- Wasser/Glykol: VL- und RL-Temperatur oder VL-Temperatur + Spreizung; Kältemittel: t₀ und tc
- Leitungstypen (Heizung, Kaltwasser, Sole, Rückkühlung, Saug-/Heißgas-/Flüssigkeitsleitung …) setzen Farbe,
  Linienart, Medium und Temperaturniveau automatisch
- Hinterlegte Dampfdrucktafeln (CO₂, Ammoniak, Propan, Wasser), in der App und im Excel-Export einsehbar
- Kanäle: rund oder rechteckig, mit max. Höhe/Breite und Seitenverhältnis
- Summenbildung: Hauptleitung = Summe gewählter Teilstrecken (wird automatisch nachgeführt)
- Linientyp, Farbe und Linienstärke je Teilstrecke, verschiebbare Beschriftungen mit Zusatztext
- Markierungen zur Dokumentation: Linie, Pfeil, Rechteck, Ellipse, Polygon, Linienzug, Wolke sowie Schreibmaschine,
  Textfeld und Beschreibung (Textfeld mit Hinweispfeil); Farbe, Stärke, Füllung und Schriftgröße einstellbar
- Excel-Export aller Parameter (Rohrleitungen, Lüftungskanäle, Massenauszug, Grundlagen) – gekennzeichnet als **Vorauslegung**
- Plan-Export als PDF oder PNG mit Leitungen, Legende und Stempel „Vorauslegung“

## Tastatur

`V` Auswahl · `R` Rohr · `L` Kanal · `M` Maßstab · `H`/Leertaste verschieben · `F` ganze Seite ·
`Enter`/Doppelklick Linie beenden · `Esc` abbrechen · `Entf` löschen · `Strg+Z/Y` · `Strg+S`

Im Auswahlwerkzeug: Punkte ziehen, Doppelklick auf Linie fügt einen Punkt ein, Doppelklick auf Punkt entfernt ihn.

## Berechnung

Rohrreibung `R = λ/d · ρ/2 · v²`, λ laminar `64/Re`, turbulent nach Colebrook-White; rechteckige Kanäle
über den hydraulischen Durchmesser. Einzelwiderstände als prozentualer Zuschlag.

Kältemittel: Massenstrom `ṁ = Q₀ / (h″(t₀) − h′(tc))` (Sättigung, ohne Unterkühlung). Saugleitung mit Sattdampf
bei t₀, Heißgasleitung mit Sattdampf bei tc, Flüssigkeitsleitung mit siedender Flüssigkeit bei tc; eine
Überhitzung verringert die Dampfdichte über die ideale Gasgleichung. Transkritischer CO₂-Betrieb wird nicht abgebildet.

Dampfdrucktafeln und Glykol-Stoffwerte stammen aus CoolProp (`tools/gen_data.py` erzeugt `src/data.js`). Die Ergebnisse sind eine Vorauslegung und ersetzen keine
Rohrnetz- bzw. Kanalnetzberechnung.

## Entwicklung

```bash
npm install
npm test
npm run build
```

Quellen in `src/`, der Build schreibt `dist/PrePipe.html`.
