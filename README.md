# Textline

Schneller Text- und Code-Editor für Windows, Linux und macOS. Farben für über 140 Sprachen (Python, HTML, CSS, JavaScript, C, Java, Markdown, JSON …), Python eingebaut zum Ausführen – mit Konsole, Eingaben und einer Paketverwaltung wie in Thonny.

**[Releases](https://github.com/erqf1/textline/releases)** · Lizenz: [Apache 2.0](LICENSE)

## Fertige Pakete

| System | Optionen |
| --- | --- |
| Windows | **Installer** (`Textline-Setup-*.exe`, trägt Textline bei „Öffnen mit“ für Text- und Code-Dateien ein und fügt „Mit Textline öffnen“ ins Kontextmenü; Skripte wie `.bat` bekommen „Mit Textline bearbeiten“) oder **portabel** (`Textline-*-portable.exe`, keine Installation) |
| Linux | `.deb` (Debian/Ubuntu), `.pacman` (Arch) oder `.tar.gz` (portabel, jede Distribution) |
| macOS | `.zip` für Apple Silicon oder Intel (App-Bundle, immer portabel) |

Der Installer stellt **keine Standard-Programme** um und fasst den Standardwert einer Endung nie an: `.py`-Dateien laufen per Doppelklick weiter wie gewohnt. Ausführbare Dateien und Skripte (`.bat`, `.cmd`, `.ps1`, `.js`, `.vbs`, `.reg` …) trägt er nicht als neue App ein (sonst fragt Windows beim Doppelklick nach einer App, statt sie auszuführen) – sie starten weiter per Doppelklick. Textline steht dort als zuletzt benutzte App unter „Öffnen mit“ und als „Mit Textline bearbeiten“ im Rechtsklick-Menü. Welche Typen das sind, steht in `tools/filetypes.json` (`scripts`). Wer Textline als Standard will, wählt es einmal unter „Öffnen mit“ → „Immer“.

Das **Desktop-Symbol** legt der Installer nur bei der ersten Installation an. Updates (automatisch oder per neuem Setup) lassen es in Ruhe: Es bleibt an seinem Platz, und wer es gelöscht hat, bekommt es nicht zurück. Beim Deinstallieren wird es entfernt.

### Linux

`.deb` und `.pacman` installieren sich wie gewohnt über den Paketmanager. Bei `.tar.gz`: entpacken, dann `./textline` ausführen. Startet die App mit einer Meldung zum „SUID sandbox helper“ nicht (z. B. Ubuntu 24.04+):

```bash
sudo chown root:root chrome-sandbox && sudo chmod 4755 chrome-sandbox   # empfohlen
./textline --no-sandbox                                                 # Notlösung, schwächere Isolation
```

### macOS

Die App ist **nicht signiert**. Einmalig nach dem Entpacken im Terminal:

```bash
xattr -cr Textline.app
codesign --force --deep --sign - Textline.app   # nötig auf Apple Silicon
```

## Was drin ist

- **Farben für über 140 Sprachen**, erkannt an Dateiendung oder erster Zeile (`#!/usr/bin/env python3`). Sprache unten rechts jederzeit umstellbar.
- **Einrücken wie in einer IDE:** Tab/Shift+Tab für markierte Zeilen, automatisches Einrücken nach `:` und in Klammern, Leerzeichen oder Tabs, Breite einstellbar, Einrückung der Datei wird erkannt.
- **Python:** F5 führt die Datei aus, die Konsole nimmt Eingaben für `input()` an, Fehlermeldungen sind anklickbar und springen zur Zeile, Syntaxfehler werden schon beim Tippen unterstrichen. Danach läuft eine Python-Konsole zum Ausprobieren.
- **Pakete** (Würfel-Symbol): PyPI durchsuchen, beliebte Pakete mit einem Klick, `requirements.txt` installieren. Pakete landen in einer eigenen Umgebung von Textline – ohne Adminrechte, ohne das System-Python anzufassen.
- **Markdown- und HTML-Vorschau** neben dem Text.
- **Mit dem System starten** (1.5, Einstellung, standardmäßig aus): startet beim Anmelden unsichtbar (`--hidden`) mit Symbol im Infobereich; Dateien gehen per Doppelklick sofort auf, Schließen versteckt nur (Tabs bleiben). Windows/macOS über die Anmeldeelemente, Linux über `~/.config/autostart` (`src/autostart.js`).
- **Suchen und Ersetzen** (auch mit regulären Ausdrücken), Gehe zu Zeile, mehrere Cursor, Zeilen falten, Klammern-Paare, Kommentieren per Strg+/.
- **Kodierungen und Zeilenenden** (UTF-8, UTF-16, Windows-1252 …, LF/CRLF) werden erkannt und beim Speichern beibehalten. Ändert ein anderes Programm die Datei, lädt Textline sie neu.
- **Stil wie das System:** Unter Windows sieht Textline aus wie ein Programm von Windows 11 (Schrift Segoe UI Variable, Symbole von Windows, Tabs in der Titelleiste, Mica unter Windows 11), unter Linux wie ein GNOME-Programm (Kopfleiste mit Dateiname in der Mitte, Tabs darunter). Einstellungen → Aussehen → Stil: Automatisch, Windows 11, GNOME oder **Klassisch (altes Design)**. Farben und Schrift wechseln sofort, für den Fensterrahmen bietet Textline einen Neustart an.
- **Designs:** Standard, Ozean, Wald, Sonnenuntergang, Graphit, **Acryl** (Rauch in der Akzentfarbe, Leisten wie mattes Glas), **Minimalist** (wie Notepad++: Menü, Symbolreihe, kleine Tabs, graue Zeilennummern, Statusleiste mit Länge/Zeilen), **Simple** (eckig wie der Windows-Editor) und **Terminal** (durchsichtig mit Acryl/Mica wie Windows Terminal, 8 Farbschemata von Catppuccin bis Campbell, Hintergrundfarbe und -bild, mitgelieferte JetBrains Mono) – jeweils hell oder dunkel, alle mit beliebiger Akzentfarbe. Die Menüleiste lässt sich in jedem Design ein- und ausschalten; Cursor (Strich, Block, Unterstrich, Blinken) und Zeilenhöhe sind einstellbar.
- **Dateisymbole:** Wählt man Textline als Standard für einen Dateityp, bekommt die Datei ein eigenes Symbol (Blatt mit Textline-Logo und Endung, z. B. „py“ oder „md“). Zuordnung in `tools/filetypes.json`, Symbole erzeugt `python tools/make-filetype-icons.py`.
- **12 Sprachen:** Deutsch, Englisch, Spanisch, Französisch, Italienisch, Portugiesisch, Niederländisch, Polnisch, Türkisch, Russisch, Japanisch, Chinesisch.

## Tastenkürzel

Auf dem Mac ⌘ statt Strg.

| Aktion | Taste |
| --- | --- |
| Neue Datei / Öffnen / Speichern | Strg+N / Strg+O / Strg+S |
| Ausführen / Stoppen | F5 / Shift+F5 |
| Suchen / Ersetzen | Strg+F / Strg+H (Mac: ⌘⌥F) |
| Weitersuchen | F3 / Shift+F3 |
| Gehe zu Zeile | Strg+G |
| Ein-/Ausrücken | Tab / Shift+Tab |
| Kommentar an/aus | Strg+/ |
| Zeile verschieben / verdoppeln | Alt+↑ / Alt+↓ / Shift+Alt+↓ |
| Nächstes gleiches Wort mitmarkieren | Strg+D |
| Cursor darüber/darunter | Strg+Alt+↑ / Strg+Alt+↓ |
| Geschlossenen Tab wieder öffnen | Strg+Shift+T |
| Zeilenumbruch an/aus | Alt+Z |
| Vorschau | Strg+Shift+V |
| Konsole | Strg+J |
| Zoom | Strg+= / Strg+- / Strg+0 |
| Einstellungen | Strg+, |

## Selbst bauen

```bash
npm ci
npm start              # bauen und starten
npm run build:win      # Windows-Installer + portabel nach dist/
node tools/make-icon.js   # App-Symbol neu erzeugen
```

Selbsttest (tippt echte Tasten in ein verstecktes Fenster, startet Python, macht Bilder): `npx electron . --selftest <ordner>`.

Bilder für die Website (ebenfalls unsichtbar, Englisch und Deutsch, PNG und WebP): `npx electron . --force-device-scale-factor=2 --siteshots <ordner>`. Nur einige Bilder: `TEXTLINE_SHOTS=theme,file` (Anfang des Namens), nur eine Sprache: `TEXTLINE_SHOT_LANGS=de`.
