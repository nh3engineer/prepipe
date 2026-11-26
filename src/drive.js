/* PrePipe – Google Drive: Pläne/Projekte laden, Projekt speichern.
 * Nutzt Google Identity Services (Anmeldung im Browser) und die Drive-REST-API.
 * Voraussetzung: App läuft über http(s) (z. B. http://localhost:8765) und eine eigene OAuth-Client-ID ist hinterlegt. */
'use strict';

const DRIVE_SCOPES = 'https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/drive.file';
const DRIVE_TYPES = "(mimeType='application/vnd.google-apps.folder' or mimeType='application/pdf' or mimeType='image/png' or mimeType='image/jpeg' or name contains '.prepipe')";
const FOLDER = 'application/vnd.google-apps.folder';
const drv = { token: null, exp: 0, client: null, clientFor: '', stack: [], root: 'my', query: '', seq: 0, what: { proj: true, pdf: true, xlsx: true } };
const cfgGet = (k) => { try { return localStorage.getItem('prepipe-' + k) || ''; } catch (e) { return ''; } };
const cfgSet = (k, v) => { try { localStorage.setItem('prepipe-' + k, v); } catch (e) { /* egal */ } };

function loadGis() {
  if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
  return new Promise((res, rej) => {
    const s = el('script', { src: 'https://accounts.google.com/gsi/client' });
    s.onload = res;
    s.onerror = () => rej(new Error('Google-Anmeldung konnte nicht geladen werden (Internetverbindung?).'));
    document.head.append(s);
  });
}

/** Liefert ein gültiges Zugriffstoken; öffnet bei Bedarf das Google-Anmeldefenster. */
async function driveToken(force) {
  if (!force && drv.token && Date.now() < drv.exp) return drv.token;
  const id = cfgGet('gclient');
  await loadGis();
  return new Promise((res, rej) => {
    if (!drv.client || drv.clientFor !== id) {
      drv.client = google.accounts.oauth2.initTokenClient({ client_id: id, scope: DRIVE_SCOPES, callback: () => { } });
      drv.clientFor = id;
    }
    drv.client.callback = (r) => {
      if (r.error) return rej(new Error('Anmeldung abgelehnt: ' + (r.error_description || r.error)));
      drv.token = r.access_token; drv.exp = Date.now() + (Number(r.expires_in || 3600) - 90) * 1000;
      res(drv.token);
    };
    drv.client.error_callback = (e) => rej(new Error(e && e.type === 'popup_closed' ? 'Anmeldung abgebrochen.'
      : e && e.type === 'popup_failed_to_open' ? 'Anmeldefenster wurde blockiert – bitte Pop-ups für diese Seite erlauben.' : 'Anmeldung fehlgeschlagen.'));
    drv.client.requestAccessToken({ prompt: '', login_hint: cfgGet('gaccount') || undefined });
  });
}

async function driveFetch(path, opts) {
  opts = opts || {};
  const token = await driveToken();
  const r = await fetch('https://www.googleapis.com/' + path, Object.assign({}, opts, { headers: Object.assign({ Authorization: 'Bearer ' + token }, opts.headers) }));
  if (r.status === 401) { drv.token = null; throw new Error('Sitzung abgelaufen – bitte erneut versuchen.'); }
  if (!r.ok) {
    let msg = 'HTTP ' + r.status;
    try { msg = (await r.json()).error.message || msg; } catch (e) { /* egal */ }
    const err = new Error(msg); err.status = r.status; throw err;
  }
  return r;
}

const ROOTS = {
  my: { name: 'Meine Ablage', id: 'root' },
  shared: { name: 'Für mich freigegeben', special: 'shared' },
  drives: { name: 'Geteilte Ablagen', special: 'drives' }
};

async function driveList() {
  const cur = drv.stack[drv.stack.length - 1];
  const esc = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  if (cur.special === 'drives' && !drv.query) {
    const j = await (await driveFetch('drive/v3/drives?pageSize=100&fields=drives(id,name)')).json();
    return (j.drives || []).map((d) => ({ id: d.id, name: d.name, mimeType: FOLDER, driveId: d.id }));
  }
  let q;
  if (drv.query) q = `name contains '${esc(drv.query)}' and trashed=false and ${DRIVE_TYPES}`;
  else if (cur.special === 'shared') q = `sharedWithMe and trashed=false and ${DRIVE_TYPES}`;
  else q = `'${esc(cur.id)}' in parents and trashed=false and ${DRIVE_TYPES}`;
  const p = new URLSearchParams({
    q, fields: 'files(id,name,mimeType,modifiedTime,size,parents)', orderBy: 'folder,name_natural', pageSize: '300',
    supportsAllDrives: 'true', includeItemsFromAllDrives: 'true'
  });
  if (cur.driveId) { p.set('corpora', 'drive'); p.set('driveId', cur.driveId); }
  else if (drv.query) p.set('corpora', 'allDrives');
  const j = await (await driveFetch('drive/v3/files?' + p)).json();
  return (j.files || []).map((f) => Object.assign(f, { driveId: cur.driveId }));
}

async function driveOpenFile(f) {
  const here = drv.stack[drv.stack.length - 1];
  if ((drv.query || here.special) && f.parents && f.parents[0]) {
    // Datei über Suche/Freigaben geöffnet: ihren Ordner merken, damit dort gespeichert werden kann
    drv.query = ''; drv.stack = [Object.assign({}, ROOTS[drv.root]), { id: f.parents[0], name: 'Ordner von „' + f.name + '“', driveId: f.driveId }];
  }
  closeDrive();
  toast(`„${f.name}“ wird aus Google Drive geladen …`);
  try {
    const r = await driveFetch(`drive/v3/files/${encodeURIComponent(f.id)}?alt=media&supportsAllDrives=true`);
    const buf = await r.arrayBuffer();
    if (/\.prepipe(\.json)?$|\.json$/i.test(f.name)) {
      await loadProjectData(JSON.parse(new TextDecoder().decode(buf)));
      driveProj = { id: f.id, name: f.name };
    } else await openPlanFile(new File([buf], f.name, { type: f.mimeType }));
  } catch (e) { console.error(e); toast('Laden aus Google Drive fehlgeschlagen: ' + e.message, 'err'); }
}

/** Dateinamen: JJMMTT_<Projekt>[_Art]_V001 – Datum vorne, fortlaufende Version hinten. */
function driveDatePrefix() {
  const d = new Date(), two = (n) => String(n).padStart(2, '0');
  return two(d.getFullYear() % 100) + two(d.getMonth() + 1) + two(d.getDate());
}
/** Nächste Versionsnummer. Die Zählung gehört zum Projekt, nicht zum Namen: maßgeblich sind die im Projekt
 *  gemerkte letzte Version und die im Ordner vorhandenen Dateien unter dem aktuellen und allen früheren Projektnamen. */
async function driveNextVersion(cur, bases) {
  const esc = (b) => b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp('^\\d{6}_(?:' + bases.map(esc).join('|') + ')(?:_[A-Za-z]+)?_V(\\d{3,})\\.');
  let max = Number(state.project.rev) || 0, token = '';
  for (let page = 0; page < 20; page++) {
    const p = new URLSearchParams({
      q: `'${cur.id}' in parents and trashed=false`, fields: 'nextPageToken,files(name)', pageSize: '1000',
      supportsAllDrives: 'true', includeItemsFromAllDrives: 'true'
    });
    if (cur.driveId) { p.set('corpora', 'drive'); p.set('driveId', cur.driveId); }
    if (token) p.set('pageToken', token);
    const j = await (await driveFetch('drive/v3/files?' + p)).json();
    (j.files || []).forEach((f) => { const m = re.exec(f.name); if (m) max = Math.max(max, Number(m[1])); });
    token = j.nextPageToken;
    if (!token) break;
  }
  return max + 1;
}
async function driveUpload(name, mime, blob, folderId) {
  const b = 'prepipe' + uid() + uid();
  const body = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
    JSON.stringify({ name, parents: [folderId], mimeType: mime }),
    `\r\n--${b}\r\nContent-Type: ${mime}\r\n\r\n`, blob, `\r\n--${b}--`]);
  return (await driveFetch('upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name',
    { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body })).json();
}

/** Speichert Projekt, Plan-PDF und/oder Excel als neue Version in den geöffneten Drive-Ordner. */
async function driveSave() {
  const cur = drv.stack[drv.stack.length - 1], what = Object.assign({}, drv.what);
  if (cur.special || drv.query) { toast('Bitte zuerst einen Ordner öffnen.', 'err'); return; }
  if (!what.proj && !what.pdf && !what.xlsx) { toast('Bitte mindestens eine Datei zum Speichern auswählen.', 'err'); return; }
  if (what.pdf && !bg.type) { toast('Für das Plan-PDF bitte zuerst einen Plan öffnen.', 'err'); return; }
  closeDrive();
  toast('Speichere in Google Drive …');
  const done = [];
  try {
    const base = safeName(state.project.name), pr = state.project;
    const names = Array.from(new Set((pr.revNames || []).concat([base])));
    const n = await driveNextVersion(cur, names);
    pr.rev = n; pr.revNames = names; commit();   // vor dem Speichern, damit die Projektdatei ihre Version kennt
    const v = 'V' + String(n).padStart(3, '0'), d = driveDatePrefix();
    if (what.proj) {
      const j = await driveUpload(`${d}_${base}_${v}.prepipe.json`, 'application/json', projectBlob(), cur.id);
      driveProj = { id: j.id, name: j.name }; done.push(j.name);
    }
    if (what.pdf) done.push((await driveUpload(`${d}_${base}_Plan_${v}.pdf`, 'application/pdf', await buildPlanPdfBlob(), cur.id)).name);
    if (what.xlsx) done.push((await driveUpload(`${d}_${base}_Vorauslegung_${v}.xlsx`, XLSX_MIME, await buildExcelBlob(), cur.id)).name);
    toast(`In Google Drive gespeichert (Ordner „${cur.name}“): ${done.join(', ')}`, 'ok');
  } catch (e) {
    console.error(e);
    toast('Speichern in Google Drive fehlgeschlagen: ' + e.message + (done.length ? ` – bereits gespeichert: ${done.join(', ')}` : ''), 'err');
  }
}

function closeDrive() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; drv.seq++; }

function renderDrive() {
  const m = $('#modal'), cur = drv.stack[drv.stack.length - 1];
  const list = el('div', { class: 'drv-list' }, el('div', { class: 'drv-msg' }, 'Lade …'));
  const search = el('input', { type: 'text', placeholder: 'In Google Drive suchen …', value: drv.query });
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter') { drv.query = search.value.trim(); renderDrive(); } e.stopPropagation(); });
  const setRoot = (k) => { drv.root = k; drv.query = ''; drv.stack = [Object.assign({}, ROOTS[k])]; renderDrive(); };
  const crumbs = el('div', { class: 'drv-crumbs' }, drv.query
    ? [el('span', {}, `Suche nach „${drv.query}“ `), el('button', { onclick: () => { drv.query = ''; renderDrive(); } }, 'Suche beenden')]
    : drv.stack.flatMap((s, i) => [i ? ' › ' : null, el('button', { onclick: () => { drv.stack = drv.stack.slice(0, i + 1); renderDrive(); } }, s.name)]));
  const canSave = !cur.special && !drv.query;
  const d = el('div', { class: 'dlg wide' },
    el('h2', {}, 'Google Drive'),
    el('div', { class: 'drv-top' },
      el('div', { class: 'seg-ctl' }, Object.keys(ROOTS).map((k) => el('button', { class: drv.root === k ? 'on' : '', onclick: () => setRoot(k) }, ROOTS[k].name))),
      search),
    crumbs, list,
    el('div', { class: 'drv-save' }, el('b', {}, 'Speichern:'),
      ...[['proj', 'Projekt'], ['pdf', 'Plan-PDF'], ['xlsx', 'Excel']].map(([k, t]) => {
        const c = el('input', { type: 'checkbox', checked: drv.what[k] });
        c.addEventListener('change', () => { drv.what[k] = c.checked; });
        return el('label', { class: 'check' }, c, el('span', {}, t));
      }),
      el('span', { class: 'mut' }, `Name: ${driveDatePrefix()}_${safeName(state.project.name)}_V… (fortlaufend)`)),
    el('div', { class: 'acts' },
      el('button', { class: 'btn ghost grow', html: icon('gear') + 'Einrichtung', onclick: () => driveSetup() }),
      el('button', { class: 'btn', onclick: closeDrive }, 'Schließen'),
      el('button', { class: 'btn primary', disabled: !canSave, title: canSave ? '' : 'Zum Speichern einen Ordner öffnen', onclick: () => driveSave() }, 'In diesen Ordner speichern')));
  d.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrive(); });
  m.innerHTML = ''; m.append(d); m.hidden = false;
  const seq = ++drv.seq;
  driveList().then((files) => {
    if (seq !== drv.seq) return;
    list.innerHTML = '';
    if (!files.length) { list.append(el('div', { class: 'drv-msg' }, 'Keine Ordner, PDF-Pläne, Bilder oder PrePipe-Projekte gefunden.')); return; }
    files.forEach((f) => {
      const isF = f.mimeType === FOLDER;
      list.append(el('button', {
        class: 'drv-row' + (isF ? ' folder' : ''), onclick: () => {
          if (!isF) return driveOpenFile(f);
          if (drv.query) { drv.query = ''; drv.stack = [Object.assign({}, ROOTS[drv.root])]; }
          drv.stack.push({ id: f.id, name: f.name, driveId: f.driveId || cur.driveId }); renderDrive();
        }
      }, el('span', { html: icon(isF ? 'folder' : /pdf|image/.test(f.mimeType) ? 'plan' : 'file') }), el('span', { class: 'nm' }, f.name),
      el('span', { class: 'mt' }, isF ? '' : [f.size ? fmt(f.size / 1048576, 1) + ' MB' : '', f.modifiedTime ? deDate(f.modifiedTime) : ''].filter(Boolean).join(' · '))));
    });
  }).catch((e) => {
    if (seq !== drv.seq) return;
    console.error(e);
    list.innerHTML = ''; list.append(el('div', { class: 'drv-msg' }, 'Google Drive konnte nicht gelesen werden: ' + e.message));
  });
}

/** Einrichtungsdialog: Client-ID und Google-Konto (werden nur lokal in diesem Browser gespeichert). */
function driveSetup() {
  return new Promise((resolve) => {
    const m = $('#modal'), origin = location.origin;
    const idIn = el('input', { type: 'text', value: cfgGet('gclient'), placeholder: '…apps.googleusercontent.com', spellcheck: 'false' });
    const accIn = el('input', { type: 'text', value: cfgGet('gaccount'), placeholder: 'name@gmail.com', spellcheck: 'false' });
    const done = (ok) => {
      if (ok) {
        const id = idIn.value.trim();
        if (!/\.apps\.googleusercontent\.com$/.test(id)) { idIn.classList.add('bad'); idIn.focus(); return; }
        cfgSet('gclient', id); cfgSet('gaccount', accIn.value.trim());
        drv.token = null; drv.client = null;
      }
      m.hidden = true; m.innerHTML = ''; resolve(ok);
    };
    const d = el('div', { class: 'dlg wide' },
      el('h2', {}, 'Google Drive einrichten'),
      el('p', {}, 'Einmalig nötig: Google verlangt für den Zugriff auf Drive eine eigene Client-ID. Sie wird nur in diesem Browser gespeichert.'),
      el('ol', {
        html: '<li>In der Google Cloud Console (console.cloud.google.com) ein Projekt anlegen und die <b>Google Drive API</b> aktivieren.</li>' +
          '<li>OAuth-Zustimmungsbildschirm einrichten (Typ „Extern“, Status „Test“) und das eigene Google-Konto als Testnutzer eintragen.</li>' +
          `<li>Anmeldedaten → <b>OAuth-Client-ID</b> → Typ „Webanwendung“ → Autorisierte JavaScript-Quelle: <code>${escapeHtml(origin)}</code></li>` +
          '<li>Die erzeugte Client-ID unten einfügen.</li>'
      }),
      el('span', { class: 'lbl' }, 'OAuth-Client-ID'), el('div', { class: 'fc' }, idIn),
      el('span', { class: 'lbl' }, 'Google-Konto (wird bei der Anmeldung vorausgewählt)'), el('div', { class: 'fc' }, accIn),
      el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(false) }, 'Abbrechen'),
        el('button', { class: 'btn primary', onclick: () => done(true) }, 'Speichern & verbinden')));
    d.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); e.stopPropagation(); });
    m.innerHTML = ''; m.append(d); m.hidden = false; idIn.focus();
  }).then((ok) => { if (ok) openDrive(); return ok; });
}

async function openDrive() {
  if (!/^https?:$/.test(location.protocol)) {
    await dialog({
      title: 'Google Drive', cancelText: 'Schließen', okText: 'Verstanden',
      text: 'Die Google-Anmeldung funktioniert nicht per Doppelklick auf die Datei, sondern nur in der Web-App (https-Adresse) ' +
        'oder über http://localhost („PrePipe-starten-GoogleDrive.bat“). Alternative ohne Einrichtung: „Google Drive für Desktop“ installieren, ' +
        'dann erscheinen die Drive-Dateien als Laufwerk und lassen sich über „Plan öffnen“ / „Projekt öffnen“ laden.'
    });
    return;
  }
  if (!cfgGet('gclient')) { driveSetup(); return; }
  try {
    await driveToken();
    if (!drv.stack.length) drv.stack = [Object.assign({}, ROOTS[drv.root])];
    renderDrive();
  } catch (e) { console.error(e); toast(e.message, 'err'); }
}

$('#btnDrive').innerHTML = icon('cloud') + '<span>Google Drive</span>';
$('#btnDrive').onclick = openDrive;
