'use strict';

// Selbsttest (unsichtbar): textline --selftest <ordner>
// Tippt wie ein Mensch (echte Tastendrücke an das versteckte Fenster), prüft Einrücken, Klammern, Kommentare,
// führt ein Python-Programm mit Eingabe aus, nutzt pip und macht Bilder von allen Designs.
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

module.exports = function selftest(win, dir, { python, autostart }) {
  const out = path.join(dir, 'shots');
  fs.mkdirSync(out, { recursive: true });
  const logFile = path.join(dir, 'selftest.txt');
  fs.writeFileSync(logFile, '');
  const log = (s) => fs.appendFileSync(logFile, `${s}\n`);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const js = (code) => win.webContents.executeJavaScript(code, true);
  // Aktion ohne Rückgabewert (Tabs/Zustände lassen sich nicht übertragen); fire = nicht auf Dialoge warten
  const act = (code) => js(`(async () => { await (${code}); return 0; })()`);
  const fire = (code) => js(`void (${code}); 0`);
  const shot = async (name) => {
    await wait(300);
    // Verstecktes Fenster neu zeichnen lassen, sonst kommt manchmal noch das alte Bild
    win.webContents.invalidate();
    await wait(250);
    const img = await win.webContents.capturePage();
    fs.writeFileSync(path.join(out, `${name}.png`), img.toPNG());
  };
  let fails = 0;
  const check = (name, ok, extra = '') => {
    if (!ok) fails++;
    log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? `  (${extra})` : ''}`);
  };

  // Echte Tasten (gehen durch Chromium wie beim Tippen)
  const key = async (keyCode, modifiers = []) => {
    win.webContents.sendInputEvent({ type: 'keyDown', keyCode, modifiers });
    if (keyCode.length === 1 && !modifiers.some((m) => m === 'control' || m === 'meta')) win.webContents.sendInputEvent({ type: 'char', keyCode, modifiers });
    win.webContents.sendInputEvent({ type: 'keyUp', keyCode, modifiers });
    await wait(25);
  };
  const type = async (text) => {
    for (const ch of text) {
      if (ch === '\n') await key('Enter');
      else await key(ch);
    }
    await wait(60);
  };
  const doc = () => js('window.__textline.view.state.doc.toString()');
  const lineText = (n) => js(`window.__textline.view.state.doc.line(${n}).text`);

  win.webContents.on('console-message', (e, level, message, line, source) => {
    const d = e && e.message !== undefined ? e : { message, lineNumber: line, sourceId: source, level };
    log(`console[${d.level}]: ${d.message} (${String(d.sourceId || '').split('/').pop()}:${d.lineNumber})`);
  });
  win.webContents.once('did-finish-load', async () => {
    try {
      win.setSize(1180, 760);
      await win.webContents.insertCSS('*, *::before, *::after { animation: none !important; transition: none !important; }');
      await wait(1500);
      win.webContents.focus();
      // Nach einem Neustart mit Stil "Klassisch": altes Aussehen samt normalem Fensterrahmen (TEXTLINE_LOOK=standard)
      if (process.env.TEXTLINE_TEST === 'classic') {
        check('Klassisch nach Neustart: normaler Fensterrahmen ohne eigene Titelleiste', await js(`window.__textline.INFO.chrome.overlay === false && !document.querySelector('#titlebar') && document.documentElement.dataset.chrome === 'native'`));
        check('Klassisch nach Neustart: altes Aussehen', await js(`document.documentElement.dataset.look === 'standard' && getComputedStyle(document.documentElement).getPropertyValue('--radius').trim() === '10px' && !document.querySelector('.fl') && document.querySelector('.tabrow').parentElement.id === 'topbar'`));
        await shot('classic-restart');
        log(`RESULT: ${fails} failed`);
        setTimeout(() => app.exit(0), 300);
        return;
      }
      // Wer bisher das alte Aussehen hatte, bekommt einmalig "Automatisch" (settings.json vorher mit look: 'standard')
      if (process.env.TEXTLINE_TEST === 'migrate') {
        const st = await js(`(() => { const s = window.__textline.S(); return [s.look, s.theme]; })()`);
        check('Umstellung: altes Standard-Aussehen wird einmalig Automatisch, Design bleibt', st[0] === 'auto' && st[1] === 'ocean', JSON.stringify(st));
        log(`RESULT: ${fails} failed`);
        setTimeout(() => app.exit(0), 300);
        return;
      }
      const sample = path.join(dir, 'beispiel.py');
      fs.writeFileSync(sample, [
        '# Kleines Spiel: Zahl raten',
        'import random',
        '',
        '',
        'def raten(maximum: int = 100) -> int:',
        '    """Lässt den Spieler eine Zahl raten und zählt die Versuche."""',
        '    ziel = random.randint(1, maximum)',
        '    versuche = 0',
        '    while True:',
        '        tipp = int(input(f"Zahl zwischen 1 und {maximum}: "))',
        '        versuche += 1',
        '        if tipp < ziel:',
        '            print("Zu klein!")',
        '        elif tipp > ziel:',
        '            print("Zu groß!")',
        '        else:',
        '            print(f"Richtig nach {versuche} Versuchen 🎉")',
        '            return versuche',
        '',
        '',
        'if __name__ == "__main__":',
        '    raten()',
        '',
      ].join('\n'));

      // ---------------------------------------------------------- Tippen in einer neuen Python-Datei
      await act(`window.__textline.newFile('Python')`);
      await wait(400);
      await js('window.__textline.view.focus()');
      await type('def f(x):\n');
      check('Enter after ":" indents', (await lineText(2)) === '    ', JSON.stringify(await lineText(2)));
      await type('return x\n');
      check('Enter after "return" dedents', (await lineText(3)) === '', JSON.stringify(await lineText(3)));
      await type('if True:\n');
      await type('pass\n');
      check('Enter after "pass" dedents', (await lineText(5)) === '', JSON.stringify(await lineText(5)));
      await key('Tab');
      check('Tab inserts 4 spaces', (await lineText(5)) === '    ', JSON.stringify(await lineText(5)));
      await key('Tab');
      await key('Backspace');
      check('Backspace removes one indent level', (await lineText(5)) === '    ', JSON.stringify(await lineText(5)));
      await key('Tab', ['shift']);
      check('Shift+Tab outdents', (await lineText(5)) === '', JSON.stringify(await lineText(5)));
      await type('print(');
      check('"(" closes the bracket', (await lineText(5)) === 'print()', JSON.stringify(await lineText(5)));
      await type('"hi');
      check('quote closes too', (await lineText(5)) === 'print("hi")', JSON.stringify(await lineText(5)));
      await key('End');
      await key('/', ['control']);
      check('Ctrl+/ comments the line', (await lineText(5)).startsWith('# print'), JSON.stringify(await lineText(5)));
      await key('/', ['control']);
      check('Ctrl+/ uncomments', (await lineText(5)) === 'print("hi")', JSON.stringify(await lineText(5)));
      await key('Home', ['control']);
      await key('Down', ['shift']);
      await key('Down', ['shift']);
      await key('Tab');
      check('Tab with selection indents lines', (await lineText(1)) === '    def f(x):' && (await lineText(2)).startsWith('        return'), JSON.stringify([await lineText(1), await lineText(2)]));
      await wait(700);
      await key('Tab', ['shift']);
      check('Shift+Tab with selection outdents lines', (await lineText(1)) === 'def f(x):', JSON.stringify(await lineText(1)));
      await wait(700);
      await key('Z', ['control']);
      check('Undo works', (await lineText(1)) === '    def f(x):', JSON.stringify(await lineText(1)));
      await key('Y', ['control']);
      check('Redo works', (await lineText(1)) === 'def f(x):', JSON.stringify(await lineText(1)));
      await key('End', ['control']);
      await type('\nx = [1, 2,\n');
      const cont = await js('(() => { const s = window.__textline.view.state, h = s.selection.main.head, l = s.doc.lineAt(h); return l.text.slice(0, h - l.from); })()');
      check('Enter inside [ ] continues indented', /^\s{4,}$/.test(cont), JSON.stringify(cont));
      log(`doc: ${JSON.stringify(await doc())}`);

      // ---------------------------------------------------------- Sprachen erkennen
      const want = { 'a.py': 'Python', 'b.js': 'JavaScript', 'c.html': 'HTML', 'd.css': 'CSS', 'e.json': 'JSON', 'f.md': 'Markdown', 'g.rs': 'Rust', 'h.cpp': 'C++', 'i.bat': 'Batch', Makefile: 'Makefile', 'j.sh': 'Shell', 'k.yml': 'YAML', 'l.sql': 'SQL', 'm.ps1': 'PowerShell', 'n.txt': null, Dockerfile: 'Dockerfile', 'o.toml': 'TOML', 'p.ts': 'TypeScript', 'q.java': 'Java', 'r.cs': 'C#', 's.lua': 'Lua', 't.go': 'Go', 'u.php': 'PHP', 'v.xml': 'XML', 'w.kt': 'Kotlin', 'x.swift': 'Swift', 'y.rb': 'Ruby', '.env': 'Properties files', 'z.ini': 'Properties files', 'CMakeLists.txt': 'CMake' };
      const got = await js(`(() => { const r = {}; for (const n of ${JSON.stringify(Object.keys(want))}) r[n] = window.__textline.detect(n); return r; })()`);
      const wrong = Object.keys(want).filter((n) => got[n] !== want[n]).map((n) => `${n}=${got[n]}`);
      check(`detects ${Object.keys(want).length} file types`, !wrong.length, wrong.join(' '));
      check('shebang detection', (await js(`window.__textline.detect('run', '#!/usr/bin/env python3')`)) === 'Python');

      // ---------------------------------------------------------- Datei öffnen, Bilder der Designs
      await act(`window.__textline.openPaths([${JSON.stringify(sample)}])`);
      await wait(800);
      log('active after open: ' + await js('window.__textline.active.path'));
      const langName = await js('window.__textline.active.lang && window.__textline.active.lang.name');
      check('beispiel.py detected as Python', langName === 'Python', String(langName));
      await act(`window.__textline.update({ language: 'en' })`);
      for (const theme of ['standard', 'ocean', 'forest', 'sunset', 'graphite', 'simple', 'minimalist']) {
        for (const mode of ['dark', 'light']) {
          await act(`window.__textline.update({ theme: '${theme}', mode: '${mode}' })`);
          await shot(`theme-${theme}-${mode}`);
        }
      }
      // Jedes Design nimmt eine eigene Akzentfarbe (auch Simple und Minimalist)
      for (const theme of ['simple', 'minimalist']) {
        await act(`window.__textline.update({ theme: '${theme}', mode: 'light', accent: '#ff4d6d' })`);
        const acc = await js(`getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()`);
        check(`${theme} takes a custom accent color`, acc === '#ff4d6d', acc);
        await shot(`accent-${theme}`);
      }
      await act(`window.__textline.update({ accent: '' })`);
      // Menüleiste: in jedem Design an (Standard), abschaltbar
      await act(`window.__textline.update({ theme: 'standard', mode: 'dark' })`);
      check('menu bar is shown by default', await js(`getComputedStyle(document.querySelector('#menubar')).display === 'flex'`));
      await act(`window.__textline.update({ menuBar: false })`);
      check('menu bar can be switched off', await js(`getComputedStyle(document.querySelector('#menubar')).display === 'none' && getComputedStyle(document.querySelector('#main-menu')).display !== 'none'`));
      await shot('standard-no-menubar');
      await act(`window.__textline.update({ theme: 'minimalist' })`);
      await shot('minimalist-no-menubar');
      await act(`window.__textline.update({ menuBar: true, theme: 'minimalist', mode: 'light' })`);
      check('Minimalist shows the Notepad++ toolbar', await js(`document.querySelectorAll('#classicbar .cb-btn').length > 15`));
      await act(`window.__textline.update({ theme: 'standard', mode: 'dark', accent: '#4aa3ff' })`);
      await shot('accent-blue');
      await act(`window.__textline.update({ accent: '' })`);

      // ---------------------------------------------------------- Aussehen wie das System (1.4)
      await act(`window.__textline.update({ look: 'auto', theme: 'standard', mode: 'dark', menuBar: true })`);
      const plat = await js('window.__textline.INFO.platform');
      const wantSkin = { win32: 'fluent', linux: 'adwaita' }[plat] || 'standard';
      check('Aussehen Automatisch: Windows 11 unter Windows, GNOME unter Linux', await js(`window.__textline.skin() === '${wantSkin}' && document.documentElement.dataset.look === '${wantSkin}'`));
      check('Eigene Titelleiste mit Platz für die Fensterknöpfe des Systems', plat === 'darwin' || await js(`document.documentElement.dataset.chrome === 'overlay' && !!document.querySelector('#topbar > #titlebar .tb-caption') && getComputedStyle(document.querySelector('#titlebar')).webkitAppRegion === 'drag' && getComputedStyle(document.querySelector('#titlebar button')).webkitAppRegion === 'no-drag'`));
      await act(`window.__textline.update({ look: 'fluent', mode: 'light', accent: '' })`);
      check('Windows 11: Tabs in der Titelleiste, Segoe UI Variable, Radius 4/8', await js(`document.documentElement.dataset.look === 'fluent' && (document.documentElement.dataset.chrome !== 'overlay' || !!document.querySelector('#titlebar[data-mode="tabs"] .tabrow #tabs')) && /Segoe UI Variable/.test(getComputedStyle(document.body).fontFamily) && getComputedStyle(document.querySelector('.tab.active')).borderTopLeftRadius === '8px' && getComputedStyle(document.querySelector('#toolbar .icon-btn')).borderTopLeftRadius === '4px'`));
      check('Windows 11: Akzent im Hellen lesbar abgedunkelt', (await js(`getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()`)) !== '#f5a524');
      if (plat === 'win32') check('Windows 11: Symbole aus Segoe Fluent Icons', await js(`!!document.querySelector('#toolbar .fl') && document.fonts.check('16px "Segoe Fluent Icons"')`));
      else check('Windows-Symbole nur unter Windows', await js(`!document.querySelector('.fl')`));
      await shot('look-windows11-light');
      await act(`window.__textline.update({ mode: 'dark' })`);
      await shot('look-windows11-dark');
      await act(`window.__textline.update({ look: 'adwaita', mode: 'dark' })`);
      check('GNOME: Kopfleiste mit Dateiname mittig, Tabs darunter, eigene Symbole', await js(`document.documentElement.dataset.look === 'adwaita' && !document.querySelector('.fl') && (document.documentElement.dataset.chrome !== 'overlay' || (document.querySelector('#titlebar').dataset.mode === 'header' && getComputedStyle(document.querySelector('.tb-title')).textAlign === 'center' && document.querySelector('.tb-title').textContent.length > 0 && document.querySelector('.tabrow').parentElement.id === 'topbar')) && getComputedStyle(document.querySelector('#toolbar .icon-btn')).height === '34px'`));
      await shot('look-gnome-dark');
      await act(`window.__textline.update({ mode: 'light' })`);
      await shot('look-gnome-light');
      await act(`window.__textline.update({ look: 'adwaita', theme: 'minimalist' })`);
      check('Minimalist behält seine eckigen Formen auch mit Stil GNOME', await js(`document.documentElement.dataset.look === 'standard' && getComputedStyle(document.documentElement).getPropertyValue('--radius').trim() === '0px'`));
      await shot('look-gnome-minimalist');
      // jederzeit zurück zum alten Design (Klassisch), mit Angebot zum Neustart für den Fensterrahmen
      await act(`window.__textline.update({ theme: 'standard', mode: 'dark' })`);
      await fire(`window.__textline.settingsDialog('look')`);
      await wait(500);
      await js(`(() => { const sel = [...document.querySelectorAll('.settings-dialog select')].find((x) => [...x.options].some((o) => o.value === 'adwaita')); sel.value = 'standard'; sel.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`);
      await wait(500);
      check('Zurück zum alten Design: Stil Klassisch wirkt sofort', await js(`window.__textline.S().look === 'standard' && document.documentElement.dataset.look === 'standard' && !document.querySelector('.fl') && getComputedStyle(document.documentElement).getPropertyValue('--radius').trim() === '10px'`));
      check('Zurück zum alten Design: Neustart für den Fensterrahmen wird angeboten', plat === 'darwin' || await js(`(() => { const d = [...document.querySelectorAll('.overlay')].pop(); const p = d.querySelector('.btn.primary'); return !!p && ${JSON.stringify(require('../src/shared/i18n.js').LANGS.map(([c]) => require('../src/shared/i18n.js').t(c, 'restartNow')))}.includes(p.textContent) && /Textline/.test(d.textContent); })()`));
      check('Neustart ist im Test abgeschaltet', (await js('window.api.relaunch()')) === false);
      await shot('look-classic-restart-offer');
      await js(`(() => { const d = [...document.querySelectorAll('.overlay')].pop(); const b = [...d.querySelectorAll('.btn')].find((x) => !x.classList.contains('primary')); b.click(); return 1; })()`);
      await wait(300);
      await key('Escape');
      await wait(300);
      check('Einstellungen geschlossen', await js(`!document.querySelector('.overlay')`));
      await act(`window.__textline.update({ look: 'auto' })`);

      // Terminal: Farbschema, Durchsichtigkeit (wo das System es kann), Cursor-Form
      await act(`window.__textline.update({ theme: 'terminal', mode: 'dark', termScheme: 'catppuccin', termOpacity: 0.7, termBlur: 'acrylic', cursorStyle: 'block' })`);
      const tbg = await js(`getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()`);
      check('terminal uses the Catppuccin colors', /^rgba\(30, 30, 46/.test(tbg) || tbg === '#1e1e2e', tbg);
      check('terminal is see-through where possible', tbg.endsWith('0.7)') || process.platform === 'linux', tbg);
      check('terminal uses the bundled/terminal font', /JetBrains/.test(await js(`getComputedStyle(document.documentElement).getPropertyValue('--editor-font')`)));
      check('block cursor is set', (await js(`document.documentElement.dataset.cursor`)) === 'block');
      await shot('theme-terminal-catppuccin');
      for (const sch of ['dracula', 'tokyonight', 'onedark', 'gruvbox', 'nord', 'rosepine', 'campbell']) {
        await act(`window.__textline.update({ termScheme: '${sch}' })`);
        await shot(`theme-terminal-${sch}`);
      }
      await act(`window.__textline.update({ termScheme: 'catppuccin', mode: 'light' })`);
      check('Catppuccin switches to Latte in light mode', (await js(`getComputedStyle(document.documentElement).getPropertyValue('--text').trim()`)) === '#4c4f69');
      await act(`window.__textline.update({ termBlur: 'none' })`);
      check('blur off makes it solid', !(await js(`getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()`)).startsWith('rgba'));
      await fire(`window.__textline.settingsDialog('look')`);
      await wait(400);
      check('terminal settings show the color schemes', await js(`document.querySelectorAll('.scheme-card').length === 8`));
      await shot('settings-terminal');
      await key('Escape');
      await act(`window.__textline.update({ theme: 'standard', mode: 'dark', cursorStyle: 'bar', termBlur: 'acrylic' })`);

      // Simple: Menü "Datei" offen
      await act(`window.__textline.update({ theme: 'simple', mode: 'light', language: 'de' })`);
      await js(`document.querySelector('.menubar-item').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))`);
      await shot('simple-menu-datei');
      await key('Escape');
      await act(`window.__textline.update({ theme: 'standard', mode: 'dark' })`);
      await js(`document.querySelector('#main-menu').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))`);
      await wait(100);
      await js(`(() => { const r = document.querySelectorAll('.menu-item')[1]; r.dispatchEvent(new MouseEvent('mouseenter')); })()`);
      await shot('standard-menu');
      await key('Escape');
      await key('Escape');

      // Suchleiste
      await js('window.__textline.view.focus()');
      await key('F', ['control']);
      await wait(300);
      await type('versuche');
      check('typing goes into the search field', (await js(`(document.querySelector('.cm-search input[name=search]') || {}).value`)) === 'versuche', String(await js(`document.activeElement && document.activeElement.outerHTML.slice(0, 80)`)));
      await shot('search');
      await key('Escape');

      // Einstellungen
      await fire(`window.__textline.settingsDialog('look')`);
      await wait(300);
      check('settings dialog opens', await js(`!!document.querySelector('.settings-dialog .theme-grid')`));
      await shot('settings-look-de');
      await key('Escape');
      await fire(`window.__textline.settingsDialog('python')`);
      await wait(1500);
      await shot('settings-python-de');
      await key('Escape');
      // ---------------------------------------------------------- Endlosschleife: Fenster bleibt bedienbar, Stopp geht
      const loopTest = async () => {
        const env = await python.resolve({ pythonMode: 'env' });
        if (env.needsEnv) await python.ensureEnv();
        const loop = path.join(dir, 'schleife.py');
        fs.writeFileSync(loop, 'i = 0\nwhile True:\n    i += 1\n    print("Zeile", i)\n');
        await act(`window.__textline.openPaths([${JSON.stringify(loop)}])`);
        await wait(600);
        await key('F5');
        let running = false;
        for (let i = 0; i < 120 && !running; i++) {
          await wait(250);
          running = await js(`document.querySelector('.console-out').textContent.includes('Zeile')`);
        }
        check('endless loop starts', running);
        // 4 Sekunden laufen lassen und dabei messen, wie schnell das Fenster antwortet
        let worst = 0;
        for (let i = 0; i < 16; i++) {
          await wait(250);
          const t0 = Date.now();
          await js('1');
          worst = Math.max(worst, Date.now() - t0);
        }
        check('window stays responsive during the loop', worst < 400, `${worst} ms`);
        const info = await js(`(() => { const o = document.querySelector('.console-out'); return { nodes: o.childNodes.length, chars: o.textContent.length, skip: /übersprungen|skipped/.test(o.textContent) }; })()`);
        check('console stays small', info.chars <= 400000 + 70000 && info.nodes <= 4000, JSON.stringify({ nodes: info.nodes, chars: info.chars }));
        check('skipped lines are reported', info.skip);
        await shot('endless-loop');
        await key('F5', ['shift']);
        let stopped = false;
        for (let i = 0; i < 40 && !stopped; i++) {
          await wait(250);
          stopped = await js(`(() => { const t = document.querySelector('.console-out').textContent; const i = t.lastIndexOf('Gestoppt'); return i >= 0 && !/Zeile/.test(t.slice(i)); })()`);
        }
        check('Shift+F5 stops the endless loop (no output after "Gestoppt")', stopped);
        await wait(400);
        check('console follows to the bottom', await js(`(() => { const o = document.querySelector('.console-out'); return o.scrollHeight - o.scrollTop - o.clientHeight < 80; })()`));
        await shot('endless-loop-stopped');
      };
      // ---------------------------------------------------------- Als Standard-App festlegen (nur lesen, nichts umstellen)
      if (process.env.TEXTLINE_TEST === 'defaults') {
        const st = await js('window.api.defaults.state()');
        log(`defaults state: ${JSON.stringify(st).slice(0, 900)}`);
        check('default apps: state for all 9 groups', st && st.groups.length === 9);
        check('default apps: current program known for text files', st.groups.find((g) => g.id === 'text').current !== '' || st.groups.find((g) => g.id === 'text').mine);
        await js(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
        const opened = await js(`(() => { const f = document.querySelector('.menubar-item'); if (!f) return false; f.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); return true; })()`);
        await wait(300);
        const viaMenu = await js(`(() => { const it = [...document.querySelectorAll('.menu-item')].find((x) => /Standard-App|default app/i.test(x.textContent)); if (it) it.click(); return !!it; })()`);
        log(`defaults: menu entry found ${viaMenu}`);
        if (!viaMenu) await fire('window.__textline.defaultAppsDialog()');
        let rows = 0;
        for (let i = 0; i < 40 && rows < 9; i++) {
          await wait(250);
          rows = await js(`document.querySelectorAll('.defaults-row').length`);
        }
        check('default apps: dialog lists 9 groups', rows === 9, `menu ${opened}/${viaMenu}, rows ${rows}`);
        const pre = await js(`[...document.querySelectorAll('.defaults-row')].map((r) => (r.querySelector('input').checked ? '1' : '0') + r.querySelector('b').textContent + '=' + r.querySelector('.defaults-now').textContent).join(' | ')`);
        log(`defaults rows: ${pre}`);
        check('default apps: HTML and SVG not preselected', !/1HTML|1SVG/.test(pre));
        log(`defaults dialogs: ${await js("document.querySelectorAll('.defaults-dialog').length")}, loading: ${await js("document.querySelectorAll('.defaults-loading').length")}`);
        await wait(800);
        const [w0, h0] = win.getSize();
        win.setSize(w0 + 1, h0);
        await wait(300);
        win.setSize(w0, h0);
        await wait(300);
        await shot('default-apps');
        log(`RESULT: ${fails} failed`);
        setTimeout(() => app.exit(0), 300);
        return;
      }
      if (process.env.TEXTLINE_TEST === 'loop') {
        await loopTest();
        log(`RESULT: ${fails} failed`);
        python.stopAll();
        setTimeout(() => app.exit(0), 300);
        return;
      }
      await fire(`window.__textline.languagePicker()`);
      await type('ru');
      await shot('language-picker');
      await key('Escape');

      // ---------------------------------------------------------- Python ausführen (mit Eingabe)
      const resolved = await python.resolve({ pythonMode: 'env' });
      log(`python resolve: ${JSON.stringify(resolved)}`);
      const prog = path.join(dir, 'eingabe.py');
      fs.writeFileSync(prog, 'name = input("Wie heißt du? ")\nprint(f"Hallo {name}!")\nfor i in range(3):\n    print("Zeile", i)\nprint(1 / 0)\n');
      await act(`window.__textline.openPaths([${JSON.stringify(prog)}])`);
      await wait(600);
      await key('F5');
      // Beim ersten Mal wird die eigene Umgebung angelegt (dauert)
      let started = false;
      for (let i = 0; i < 120 && !started; i++) {
        await wait(500);
        started = await js(`document.querySelector('.console-out').textContent.includes('Wie heißt du')`);
      }
      check('program runs and asks for input', started);
      await js(`document.querySelector('#console-input').focus()`);
      await type('Mert\n');
      let finished = false;
      for (let i = 0; i < 40 && !finished; i++) {
        await wait(250);
        finished = await js(`/code 1|Code 1/.test(document.querySelector('.console-out').textContent)`);
      }
      const consoleText = await js(`document.querySelector('.console-out').textContent`);
      check('input reaches the program', consoleText.includes('Hallo Mert!'), consoleText.slice(-200).replace(/\n/g, '⏎'));
      check('traceback shown and program ends with error', finished && consoleText.includes('ZeroDivisionError'));
      check('traceback line is clickable', await js(`!!document.querySelector('.console-link')`));
      await shot('console-run');
      // Python-Konsole (>>>) nach dem Programm
      await js(`document.querySelector('#console-input').focus()`);
      await type('21 * 2\n');
      let shellOk = false;
      for (let i = 0; i < 40 && !shellOk; i++) {
        await wait(250);
        shellOk = await js(`document.querySelector('.console-out').textContent.includes('42')`);
      }
      check('python console answers 21 * 2', shellOk);

      // Syntaxfehler-Prüfung
      await act(`window.__textline.newFile('Python')`);
      await wait(300);
      await js('window.__textline.view.focus()');
      await type('def oops(:\n');
      let lint = false;
      for (let i = 0; i < 30 && !lint; i++) {
        await wait(300);
        lint = await js(`!!document.querySelector('.cm-lintRange-error')`);
      }
      check('syntax error is underlined', lint);
      await shot('syntax-error');

      // ---------------------------------------------------------- pip
      const env = await python.resolve({ pythonMode: 'env' });
      if (env.python) {
        const list = await python.pipList(env.python);
        check('pip list works', Array.isArray(list.packages), JSON.stringify(list).slice(0, 120));
        const { done } = python.pip(env.python, ['install', 'six']);
        const r = await done;
        const list2 = await python.pipList(env.python);
        check('pip install six', r.code === 0 && list2.packages.some((p) => p.name === 'six'));
      } else check('pip (no env)', false);
      await fire(`window.__textline.CMD.packages.run()`);
      await wait(2500);
      await shot('packages');
      await key('Escape');

      // ---------------------------------------------------------- Markdown-Vorschau, Start-Bildschirm, Speichern
      const md = path.join(dir, 'liesmich.md');
      fs.writeFileSync(md, '# Textline\n\nEin **schneller** Editor.\n\n- Farben für 140+ Sprachen\n- Python mit Konsole\n\n```python\nprint("Hallo")\n```\n\n| Taste | Aktion |\n|---|---|\n| F5 | Ausführen |\n');
      await act(`window.__textline.openPaths([${JSON.stringify(md)}])`);
      await wait(500);
      await fire(`window.__textline.togglePreview(true)`);
      await wait(600);
      await shot('markdown-preview');

      const enc = path.join(dir, 'latin1.txt');
      fs.writeFileSync(enc, Buffer.from([0x47, 0x72, 0xfc, 0xdf, 0x65, 0x0d, 0x0a, 0x5a, 0x65, 0x69, 0x6c, 0x65, 0x20, 0x32, 0x0d, 0x0a]));
      await act(`window.__textline.openPaths([${JSON.stringify(enc)}])`);
      await wait(500);
      const encInfo = await js(`(() => { const a = window.__textline.active; return [a.encoding, a.eol, window.__textline.view.state.doc.toString()]; })()`);
      check('Windows-1252 + CRLF detected', encInfo[0] === 'windows1252' && encInfo[1] === 'crlf' && encInfo[2].startsWith('Grüße'), JSON.stringify(encInfo));
      await js('window.__textline.view.focus()');
      await key('End', ['control']);
      await type('Neu');
      await key('S', ['control']);
      await wait(400);
      const bytes = fs.readFileSync(enc);
      check('saved in the same encoding and line endings', bytes.includes(Buffer.from([0x47, 0x72, 0xfc, 0xdf, 0x65, 0x0d, 0x0a])) && bytes.slice(-3).toString('latin1') === 'Neu', bytes.toString('hex'));

      fs.writeFileSync(enc, 'von außen geändert\n');
      await wait(1200);
      const reloaded = await js('window.__textline.view.state.doc.toString()');
      check('external change reloads the tab', reloaded.startsWith('von au'), JSON.stringify(reloaded));

      await fire(`window.__textline.CMD.closeAll.run()`);
      await wait(400);
      // Ungespeicherte Tabs fragen nach -> "Nicht speichern"
      for (let i = 0; i < 6; i++) {
        const open = await js(`!!document.querySelector('.overlay')`);
        if (!open) break;
        await js(`document.querySelector('.dialog-buttons .btn.danger').click()`);
        await wait(250);
      }
      await shot('welcome-de');
      // Design wechseln ohne offenen Tab (Einstellungen vom Startbildschirm aus)
      let lookErr = '';
      try {
        await act(`window.__textline.update({ theme: 'ocean', mode: 'light', accent: '#4aa3ff' })`);
        await act(`window.__textline.update({ theme: 'standard', mode: 'dark', accent: '' })`);
      } catch (e) {
        lookErr = String(e && e.message);
      }
      check('changing the look without an open tab', !lookErr, lookErr);
      // Mit dem System starten: nur im Testordner, echter Autostart bleibt unberührt
      const AS = autostart;
      check('autostart is off by default', !AS.auto().get() && !AS.tray());
      await act(`window.__textline.update({ autostart: true })`);
      await wait(300);
      const entry = AS.auto().entry();
      check('autostart on: login entry starts hidden (--hidden)', AS.auto().get() && /^Exec=.*--hidden$/m.test(entry) && /^Name=Textline$/m.test(entry), (entry.split('\n').find((l) => l.startsWith('Exec=')) || ''));
      check('autostart on: tray icon with open and quit', !!AS.tray() && AS.menu().filter((m) => m.label).length === 2);
      win.close();
      await wait(400);
      check('autostart on: closing only hides the window', !win.isDestroyed());
      const asFile = path.join(dir, 'sofort-offen.txt');
      fs.writeFileSync(asFile, 'sofort da\n');
      app.emit('second-instance', {}, [process.execPath, '.', asFile], dir);
      let asOpen = false;
      for (let i = 0; i < 40 && !asOpen; i++) {
        await wait(150);
        asOpen = await js(`window.__textline.tabs.some((x) => x.path === ${JSON.stringify(asFile)})`);
      }
      check('double-clicking a file brings the window back and opens it at once', AS.revealed() && asOpen);
      await act(`window.__textline.update({ autostart: false })`);
      await wait(300);
      check('autostart off: login entry and tray icon are gone', !AS.auto().get() && !AS.tray());
      await act(`window.__textline.update({ language: 'ja' })`);
      await shot('welcome-ja');
    } catch (e) {
      fails++;
      log(`ERROR ${e && e.stack ? e.stack : e}`);
    }
    log(`RESULT: ${fails} failed`);
    python.stopAll();
    setTimeout(() => app.exit(0), 300);
  });
};
