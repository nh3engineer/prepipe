/* PrePipe – Anwendung (Oberfläche, Zeichnen, Plan-Darstellung) */
'use strict';

// ============================================================ Hilfsfunktionen
const $ = (s) => document.querySelector(s);
function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const k in (attrs || {})) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'value') e.value = v;
    else if (k === 'checked') e.checked = !!v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  kids.flat().forEach((c) => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
  return e;
}
const ICONS = {
  select: 'M5 3l14 7-6 2-2 6z',
  pipe: 'M4 18h8V6h8 M4 18m-1.6 0a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0 M20 6m-1.6 0a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0',
  duct: 'M3 8h18v8H3z M7 12h9 M13 9.5l3 2.5-3 2.5',
  ruler: 'M3 17L17 3l4 4L7 21z M7.5 12.5l2 2 M10.5 9.5l2 2 M13.5 6.5l2 2',
  pan: 'M12 2v20 M2 12h20 M9 5l3-3 3 3 M9 19l3 3 3-3 M5 9l-3 3 3 3 M19 9l3 3-3 3',
  fit: 'M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5',
  undo: 'M9 14L4 9l5-5 M4 9h10a6 6 0 0 1 0 12h-3',
  redo: 'M15 14l5-5-5-5 M20 9H10a6 6 0 0 0 0 12h3',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  plan: 'M6 2h9l5 5v15H6z M15 2v5h5 M9 17l3-4 2 2 2-3',
  save: 'M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M7 3v6h8V3 M7 21v-7h10v7',
  table: 'M3 5h18v14H3z M3 10h18 M3 15h18 M9 5v14',
  download: 'M12 3v12 M8 11l4 4 4-4 M4 19h16',
  image: 'M3 5h18v14H3z M3 16l5-5 4 4 3-3 6 6 M15.5 9.5m-1.5 0a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0',
  trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13',
  moon: 'M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z',
  plus: 'M12 5v14 M5 12h14',
  minus: 'M5 12h14',
  chevd: 'M6 9l6 6 6-6',
  chevl: 'M15 6l-6 6 6 6',
  chevr: 'M9 6l6 6-6 6',
  cursor: 'M5 3l14 7-6 2-2 6z',
  cloud: 'M7 18a4 4 0 0 1-.6-7.96A6 6 0 0 1 18 9.6a4.2 4.2 0 0 1 .4 8.4z',
  file: 'M6 2h9l5 5v15H6z M15 2v5h5',
  gear: 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6 M12 2v3 M12 19v3 M2 12h3 M19 12h3 M4.9 4.9l2.1 2.1 M17 17l2.1 2.1 M4.9 19.1L7 17 M17 7l2.1-2.1'
};
const icon = (n) => `<svg class="ic" viewBox="0 0 24 24"><path d="${ICONS[n]}"/></svg>`;

const fmt = (x, d = 2) => (x == null || !isFinite(x)) ? '–'
  : x.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtFlow = (V) => fmt(V, V >= 100 ? 0 : V >= 10 ? 1 : 2);
const fmtIn = (v) => (v == null || v === '') ? '' : String(v).replace('.', ',');
const parseNum = (s) => {
  s = String(s).trim().replace(/\s/g, '').replace(',', '.');
  if (s === '') return null;
  const v = Number(s);
  return isFinite(v) ? v : null;
};
const uid = () => Math.random().toString(36).slice(2, 10);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function toast(msg, type) {
  const t = el('div', { class: 'toast ' + (type || '') }, msg);
  $('#toasts').append(t);
  setTimeout(() => t.remove(), type === 'err' ? 7000 : 3800);
}

function dialog(o) {
  return new Promise((resolve) => {
    const m = $('#modal');
    const inp = o.input != null ? el('input', { type: 'text', value: o.input, inputmode: 'decimal' }) : null;
    const done = (v) => { m.hidden = true; m.innerHTML = ''; resolve(v); };
    const ok = el('button', { class: 'btn primary' + (o.danger ? ' danger' : ''), onclick: () => done(inp ? inp.value : true) }, o.okText || 'OK');
    const d = el('div', { class: 'dlg' },
      el('h2', {}, o.title), o.text ? el('p', {}, o.text) : null,
      inp ? el('div', { class: 'fc' }, inp, o.unit ? el('span', { class: 'un' }, o.unit) : null) : null,
      el('div', { class: 'acts' }, el('button', { class: 'btn', onclick: () => done(null) }, o.cancelText || 'Abbrechen'), ok));
    d.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); ok.click(); }
      if (e.key === 'Escape') done(null);
      e.stopPropagation();
    });
    m.innerHTML = ''; m.append(d); m.hidden = false;
    (inp || ok).focus();
    if (inp) inp.select();
  });
}

function downloadBlob(blob, name) {
  const a = el('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const safeName = (s) => (s || 'Projekt').replace(/[^\wäöüÄÖÜß\-]+/g, '_').replace(/^_+|_+$/g, '') || 'Projekt';

// ============================================================ Stammdaten
// Leitungstypen: voreingestellte Farbe, Linienart, Medium und Temperaturniveau
const SYSTEMS = {
  pipe: [
    { id: 'hz_vl', name: 'Heizung Vorlauf', color: '#e03131', dash: 'solid', medium: 'water', tVL: 70, tRL: 50 },
    { id: 'hz_rl', name: 'Heizung Rücklauf', color: '#1c7ed6', dash: 'dashed', medium: 'water', tVL: 70, tRL: 50 },
    { id: 'k_vl', name: 'Kaltwasser Vorlauf', color: '#0c8599', dash: 'solid', medium: 'water', tVL: 6, tRL: 12 },
    { id: 'k_rl', name: 'Kaltwasser Rücklauf', color: '#15aabf', dash: 'dashed', medium: 'water', tVL: 6, tRL: 12 },
    { id: 'sole', name: 'Sole / Glykol Vorlauf', color: '#7048e8', dash: 'solid', medium: 'eg', conc: 30, tVL: -8, tRL: -4 },
    { id: 'sole_rl', name: 'Sole / Glykol Rücklauf', color: '#9775fa', dash: 'dashed', medium: 'eg', conc: 30, tVL: -8, tRL: -4 },
    { id: 'rk_vl', name: 'Rückkühlung Vorlauf', color: '#d6336c', dash: 'solid', medium: 'eg', conc: 35, tVL: 45, tRL: 40 },
    { id: 'rk_rl', name: 'Rückkühlung Rücklauf', color: '#f06595', dash: 'dashed', medium: 'eg', conc: 35, tVL: 45, tRL: 40 },
    { id: 'km_s', name: 'Kältemittel Saugleitung', color: '#1864ab', dash: 'solid', ref: 'suction', v: 12 },
    { id: 'km_h', name: 'Kältemittel Heißgasleitung', color: '#c92a2a', dash: 'solid', ref: 'discharge', v: 15 },
    { id: 'km_f', name: 'Kältemittel Flüssigkeitsleitung', color: '#2b8a3e', dash: 'solid', ref: 'liquid', v: 1 },
    { id: 'tw_k', name: 'Trinkwasser kalt', color: '#2f9e44', dash: 'solid', medium: 'water', tVL: 10, tRL: 10, flow: true },
    { id: 'tw_w', name: 'Trinkwasser warm', color: '#e8590c', dash: 'solid', medium: 'water', tVL: 60, tRL: 60, flow: true },
    { id: 'tw_z', name: 'Zirkulation', color: '#ae3ec9', dash: 'dashdot', medium: 'water', tVL: 60, tRL: 55, flow: true },
    { id: 'sonst', name: 'Sonstige', color: '#495057', dash: 'solid' }
  ],
  duct: [
    { id: 'zul', name: 'Zuluft', color: '#1971c2', dash: 'solid' },
    { id: 'abl', name: 'Abluft', color: '#f08c00', dash: 'solid' },
    { id: 'aul', name: 'Außenluft', color: '#2f9e44', dash: 'solid' },
    { id: 'fol', name: 'Fortluft', color: '#8d5524', dash: 'solid' },
    { id: 'uml', name: 'Umluft', color: '#ae3ec9', dash: 'dashed' },
    { id: 'sonst', name: 'Sonstige', color: '#495057', dash: 'solid' }
  ]
};
const sysOf = (seg) => SYSTEMS[seg.kind].find((s) => s.id === seg.system) || SYSTEMS[seg.kind][0];
const isRef = (seg) => seg.kind === 'pipe' && PP.mediaType(seg.medium) === 'ref';
const catDefaults = (seg) => { const d = state.settings.defaults[seg.kind]; return d[seg.cat] || d.main; };

/** Leitungstyp gewählt: Farbe, Linienart, Medium und Temperaturniveau automatisch setzen. */
function applyPreset(seg) {
  const s = sysOf(seg);
  seg.color = s.color; seg.dash = s.dash;
  if (seg.kind !== 'pipe') return;
  const wasRef = isRef(seg);
  if (s.ref) {
    seg.refLine = s.ref;
    if (!wasRef) seg.medium = 'nh3';
    seg.vMax = s.v; seg.rMax = 0;
    if (seg.flowMode === 'flow') seg.flowMode = 'power';
    return;
  }
  if (s.medium) { seg.medium = s.medium; if (s.conc) seg.conc = s.conc; seg.tVL = s.tVL; seg.tRL = s.tRL; }
  else if (wasRef) seg.medium = 'water';
  if (wasRef) { const d = catDefaults(seg); seg.vMax = d.v; seg.rMax = d.R; }
  if (s.flow && seg.flowMode === 'power') seg.flowMode = 'flow';
}
/** Medium gewählt: Leitungstyp passend halten (Kältemittel ↔ Wasser/Glykol/Luft). */
function mediumChanged(seg, before) {
  const now = PP.mediaType(seg.medium), was = PP.mediaType(before);
  if (now === 'ref' && was !== 'ref') { seg.system = 'km_s'; applyPreset(seg); }
  else if (now !== 'ref' && was === 'ref') {
    seg.system = 'sonst'; const s = sysOf(seg), d = catDefaults(seg);
    seg.color = s.color; seg.dash = s.dash; seg.vMax = d.v; seg.rMax = d.R;
  }
  if (now === 'glycol' && !(seg.conc >= 10)) seg.conc = 30;
}
/** Wechsel Rohrleitung ↔ Lüftungskanal: Verlauf, Beschriftung und Bemerkung bleiben erhalten. */
function convertKind(seg, kind, cat) {
  const keep = { id: seg.id, page: seg.page, pts: seg.pts, desc: seg.desc, label: seg.label, extraLen: seg.extraLen };
  const n = newSegment(kind, seg.pts);
  Object.keys(seg).forEach((k) => delete seg[k]);
  Object.assign(seg, n, keep, { cat });
  const d = catDefaults(seg);
  seg.vMax = d.v; seg.rMax = d.R; seg.width = kind === 'pipe' ? (cat === 'main' ? 2.5 : 1.5) : (cat === 'main' ? 3 : 2);
  if (kind === 'pipe') applyPreset(seg);
  state.segments.forEach((x) => { x.sumIds = (x.sumIds || []).filter((id) => id !== seg.id); });
  ui.lastUsed[kind] = seg.id;
}
const DASHES = {
  solid: '────── Durchgezogen', dashed: '– – – –  Gestrichelt', longdash: '──  ──  Lang gestrichelt',
  dotted: '· · · · · ·  Gepunktet', dashdot: '– · – · –  Strichpunkt'
};
const DASH_NAMES = { solid: 'durchgezogen', dashed: 'gestrichelt', longdash: 'lang gestrichelt', dotted: 'gepunktet', dashdot: 'Strichpunkt' };
const CAT_NAMES = { pipe: { main: 'Hauptleitung', branch: 'Nebenleitung' }, duct: { main: 'Hauptkanal', branch: 'Nebenkanal' } };
const SCALES = [10, 20, 25, 50, 75, 100, 200, 250, 500, 1000];
const PALETTE = ['#e03131', '#e8590c', '#f08c00', '#2f9e44', '#0c8599', '#1971c2', '#1c7ed6', '#7048e8', '#ae3ec9', '#8d5524', '#495057', '#111827'];
const PT_M = 0.0254 / 72; // 1 PDF-Punkt in Metern (Papier)

function dashPattern(type, w) {
  switch (type) {
    case 'dashed': return [5 * w, 3.5 * w];
    case 'longdash': return [11 * w, 4.5 * w];
    case 'dotted': return [0.01, 2.6 * w];
    case 'dashdot': return [8 * w, 3 * w, 1.2 * w, 3 * w];
    default: return [];
  }
}

// ============================================================ Zustand
function freshState() {
  return {
    project: { name: '', number: '', author: '', date: new Date().toISOString().slice(0, 10), notes: '' },
    settings: {
      label: { nr: true, dim: true, flow: true, power: false, v: false, len: false, fontSize: 9 },
      ortho: true, snap: true,
      defaults: {
        pipe: { main: { v: 1.2, R: 150 }, branch: { v: 0.8, R: 100 } },
        duct: { main: { v: 6, R: 1.0 }, branch: { v: 4, R: 1.0 } }
      }
    },
    pages: [{ scale: 100 }], curPage: 0, segments: [], annots: [], counters: { pipe: 1, duct: 1 }
  };
}
function normalizeState(s) {
  const f = freshState();
  s = s || {};
  const out = {
    project: Object.assign(f.project, s.project),
    settings: {
      label: Object.assign(f.settings.label, s.settings && s.settings.label),
      ortho: s.settings ? s.settings.ortho !== false : true,
      snap: s.settings ? s.settings.snap !== false : true,
      defaults: f.settings.defaults
    },
    pages: Array.isArray(s.pages) && s.pages.length ? s.pages : f.pages,
    annots: Array.isArray(s.annots) ? s.annots : [],
    curPage: s.curPage || 0,
    segments: Array.isArray(s.segments) ? s.segments : [],
    counters: Object.assign(f.counters, s.counters)
  };
  const d = s.settings && s.settings.defaults;
  if (d) ['pipe', 'duct'].forEach((k) => ['main', 'branch'].forEach((c) => {
    if (d[k] && d[k][c]) Object.assign(out.settings.defaults[k][c], d[k][c]);
  }));
  out.segments.forEach((g) => {
    g.label = Object.assign({ show: true, text: '', pos: null }, g.label); g.sumIds = g.sumIds || [];
    if (g.kind !== 'pipe') return;
    // Übernahme älterer Projektdateien (Medientemperatur + Spreizung, Glykol 30 %)
    if (g.medium === 'eg30' || g.medium === 'pg30') { g.medium = g.medium.slice(0, 2); g.conc = 30; }
    if (g.tVL == null) { const T = g.temp != null ? g.temp : 60, dT = g.dT > 0 ? g.dT : 20; g.tVL = T + dT / 2; g.tRL = T - dT / 2; }
    Object.keys({ conc: 1, tMode: 1, t0: 1, tc: 1, sh: 1, refLine: 1 }).forEach((k) => {
      if (g[k] == null) g[k] = { conc: 30, tMode: 'rl', t0: -10, tc: 35, sh: 0, refLine: 'suction' }[k];
    });
  });
  return out;
}

let state = freshState();
let results = {};
const ui = { tool: 'select', sel: null, tab: 'seg', drawing: null, calib: null, snapMark: null, lastUsed: {} };
const view = { z: 1, x: 0, y: 0 };
const bg = { type: null, name: '', mime: '', bytes: null, pdf: null, page: null, numPages: 1, w: 1190.55, h: 841.89, base: null, sharp: null, sharpView: null };
let labelBoxes = {};

const getSel = () => state.segments.find((s) => s.id === ui.sel) || null;
const pageScale = (i) => { const p = state.pages[i]; return (p && p.scale > 0) ? p.scale : 100; };
const unitM = (i) => PT_M * pageScale(i);
function planLength(seg) {
  let L = 0;
  for (let i = 1; i < seg.pts.length; i++) L += dist(seg.pts[i - 1], seg.pts[i]);
  return L * unitM(seg.page);
}

// ------------------------------------------------------------ Verlauf (Undo/Redo)
let hist = [], hIdx = -1;
const snapshot = () => JSON.stringify(state);
function commit() {
  const s = snapshot();
  if (hist[hIdx] === s) return;
  hist = hist.slice(0, hIdx + 1); hist.push(s);
  if (hist.length > 150) hist.shift();
  hIdx = hist.length - 1;
  updateUndoButtons(); scheduleAutosave();
}
function resetHistory() { hist = [snapshot()]; hIdx = 0; updateUndoButtons(); }
function undoRedo(dir) {
  const n = hIdx + dir;
  if (n < 0 || n >= hist.length) return;
  hIdx = n;
  const page = state.curPage;
  state = normalizeState(JSON.parse(hist[hIdx]));
  state.curPage = page;
  if (!getSel()) ui.sel = null;
  if (!getSelA()) ui.selA = null;
  ui.adraw = null;
  ui.drawing = null;
  refreshAll(); updateUndoButtons(); scheduleAutosave();
}
function updateUndoButtons() {
  $('#btnUndo').disabled = hIdx <= 0;
  $('#btnRedo').disabled = hIdx >= hist.length - 1;
}

function recompute() { results = PP.calcAll(state.segments, planLength); }
/** Nach jeder Werteänderung: neu rechnen und alle Anzeigen aktualisieren (ohne Eingabefelder neu aufzubauen). */
function changed() { recompute(); renderResult(); renderTable(); draw(); }
function refreshAll() { recompute(); renderSide(); renderTable(); renderStatus(); renderPagebar(); draw(); if (typeof updateDriveButtons === 'function') updateDriveButtons(); }

// ============================================================ Teilstrecken
function newSegment(kind, pts) {
  const d = state.settings.defaults[kind];
  const base = kind === 'pipe' ? {
    cat: 'main', system: 'hz_vl', medium: 'water', conc: 30, tVL: 70, tRL: 50, tMode: 'rl', t0: -10, tc: 35, sh: 0, refLine: 'suction',
    custom: { rho: 1000, cp: 4.18, nu: 1 }, flowMode: 'power', Q: 10, dT: 20, V: 1, series: 'steel_10255', vMax: d.main.v, rMax: d.main.R,
    zeta: 30, auto: true, manual: 'DN 25', width: 2.5
  } : {
    cat: 'main', system: 'zul', flowMode: 'flow', V: 1000, shape: 'rect', material: 'galv', k: 0.15, airTemp: 20,
    vMax: d.main.v, rMax: d.main.R, hMax: 400, wMax: 0, ratioMax: 4, zeta: 50, auto: true,
    manualD: 315, manualW: 400, manualH: 300, width: 3
  };
  const tpl = state.segments.find((s) => s.id === ui.lastUsed[kind] && s.kind === kind);
  const seg = Object.assign(base, tpl ? JSON.parse(JSON.stringify(tpl)) : {});
  if (seg.flowMode === 'sum') seg.flowMode = kind === 'pipe' ? 'power' : 'flow';
  if (!tpl) { const sy = sysOf(Object.assign({ kind }, seg)); seg.color = sy.color; seg.dash = sy.dash; }
  Object.assign(seg, {
    id: uid(), kind, page: state.curPage, pts, name: (kind === 'pipe' ? 'R' : 'L') + (state.counters[kind]++),
    desc: '', sumIds: [], extraLen: 0, label: { show: true, text: '', pos: null }
  });
  return seg;
}
function deleteSeg(id) {
  state.segments = state.segments.filter((s) => s.id !== id);
  state.segments.forEach((s) => { s.sumIds = (s.sumIds || []).filter((x) => x !== id); });
  if (ui.sel === id) ui.sel = null;
  commit(); refreshAll();
}
function select(id, opts) {
  ui.sel = id; ui.selA = null;
  const seg = getSel();
  if (seg) {
    ui.lastUsed[seg.kind] = seg.id;
    ui.tab = 'seg';
    if (seg.page !== state.curPage && opts && opts.jump) { showPage(seg.page); return; }
  }
  renderSide(); renderTable(); draw();
}

// ============================================================ Hintergrund (PDF / Bild / leer)
const cv = $('#cv'), ctx = cv.getContext('2d');
let dpr = window.devicePixelRatio || 1;

function initPdfWorker() {
  if (!window.pdfjsLib) return;
  try {
    if (window.__PDF_WORKER_B64__) {
      const bin = atob(window.__PDF_WORKER_B64__), arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([arr], { type: 'text/javascript' }));
    } else if (window.__PDF_WORKER_SRC__) pdfjsLib.GlobalWorkerOptions.workerSrc = window.__PDF_WORKER_SRC__;
  } catch (e) { console.warn(e); }
}

async function setBackground(type, bytes, name, mime) {
  bg.type = null; bg.pdf = null; bg.page = null; bg.base = null; bg.sharp = null; bg.sharpView = null;
  bg.bytes = bytes || null; bg.name = name || ''; bg.mime = mime || '';
  if (type === 'pdf') {
    bg.pdf = await pdfjsLib.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
    bg.numPages = bg.pdf.numPages;
  } else if (type === 'image') {
    bg.base = await createImageBitmap(new Blob([bytes], { type: mime || 'image/png' }));
    bg.w = bg.base.width; bg.h = bg.base.height; bg.numPages = 1;
  } else { bg.w = 1190.55; bg.h = 841.89; bg.numPages = 1; }
  bg.type = type;
  while (state.pages.length < bg.numPages) state.pages.push({ scale: state.pages[0] ? state.pages[0].scale : 100 });
  $('#welcome').hidden = true;
  await showPage(clamp(state.curPage, 0, bg.numPages - 1), true);
  bgDirty = true; scheduleAutosave();
}

async function showPage(i, fitView) {
  const first = fitView || i !== state.curPage;
  state.curPage = i;
  ui.drawing = null; ui.calib = null;
  bg.sharp = null; bg.sharpView = null;
  if (bg.type === 'pdf') {
    bg.base = null;
    const page = await bg.pdf.getPage(i + 1);
    bg.page = page;
    const vp = page.getViewport({ scale: 1 });
    bg.w = vp.width; bg.h = vp.height;
    if (first) fit();
    const s = Math.min(2, Math.sqrt(6e6 / (bg.w * bg.h)));
    const c = document.createElement('canvas');
    c.width = Math.round(bg.w * s); c.height = Math.round(bg.h * s);
    try {
      await page.render({ canvasContext: c.getContext('2d'), viewport: page.getViewport({ scale: s }) }).promise;
      if (bg.page === page) { bg.base = c; bg.baseScale = s; }
    } catch (e) { console.warn(e); }
  } else if (first) fit();
  refreshAll(); scheduleSharp();
}

let sharpTimer = null, sharpTask = null;
function scheduleSharp() { clearTimeout(sharpTimer); sharpTimer = setTimeout(renderSharp, 160); }
async function renderSharp() {
  if (bg.type !== 'pdf' || !bg.page) return;
  if (sharpTask) { try { sharpTask.cancel(); } catch (e) { /* egal */ } sharpTask = null; }
  if (view.z * dpr <= (bg.baseScale || 1) * 1.05) { bg.sharp = null; draw(); return; }
  const v = { z: view.z, x: view.x, y: view.y, dpr };
  const c = document.createElement('canvas');
  c.width = cv.width; c.height = cv.height;
  const vp = bg.page.getViewport({ scale: v.z * dpr, offsetX: v.x * dpr, offsetY: v.y * dpr });
  const task = bg.page.render({ canvasContext: c.getContext('2d'), viewport: vp });
  sharpTask = task;
  try {
    await task.promise;
    if (sharpTask === task) { sharpTask = null; bg.sharp = c; bg.sharpView = v; draw(); }
  } catch (e) { /* abgebrochen */ }
}

// ============================================================ Ansicht
const toPage = (s) => ({ x: (s.x - view.x) / view.z, y: (s.y - view.y) / view.z });
const evPos = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
function fit() {
  const W = cv.clientWidth, H = cv.clientHeight;
  if (!W || !H) return;
  view.z = Math.min((W - 60) / bg.w, (H - 60) / bg.h);
  view.x = (W - bg.w * view.z) / 2; view.y = (H - bg.h * view.z) / 2;
}
function zoomAt(s, factor) {
  const z = clamp(view.z * factor, 0.03, 60), p = toPage(s);
  view.z = z; view.x = s.x - p.x * z; view.y = s.y - p.y * z;
  draw(); renderStatus(); scheduleSharp();
}
function resize() {
  dpr = window.devicePixelRatio || 1;
  const W = cv.clientWidth, H = cv.clientHeight;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  }
  draw(); scheduleSharp();
}

// ============================================================ Zeichnen der Szene
function draw() {
  const W = cv.clientWidth, H = cv.clientHeight;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (!bg.type) return;
  const { z, x, y } = view;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.28)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#fff'; ctx.fillRect(x, y, bg.w * z, bg.h * z);
  ctx.restore();
  if (bg.type === 'blank') drawGrid(ctx, z, x, y);
  ctx.imageSmoothingQuality = 'high';
  if (bg.base) ctx.drawImage(bg.base, x, y, bg.w * z, bg.h * z);
  if (bg.sharp && bg.sharpView) {
    const v0 = bg.sharpView, k = z / v0.z;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, bg.w * z, bg.h * z); ctx.clip();
    ctx.drawImage(bg.sharp, x - v0.x * k, y - v0.y * k, bg.sharp.width / v0.dpr * k, bg.sharp.height / v0.dpr * k);
    ctx.restore();
  }
  ctx.save(); ctx.translate(x, y); ctx.scale(z, z);
  drawOverlay(ctx, z, { page: state.curPage, interactive: true, minPx: 1.4 });
  ctx.restore();
}

function drawGrid(c, z, x, y) {
  const step = 14.1732 * (z < 0.6 ? 2 : 1); // 5 mm bzw. 10 mm Papier
  c.save(); c.beginPath(); c.rect(x, y, bg.w * z, bg.h * z); c.clip();
  c.strokeStyle = 'rgba(30,60,110,.07)'; c.lineWidth = 1; c.beginPath();
  for (let gx = 0; gx <= bg.w; gx += step) { c.moveTo(x + gx * z, y); c.lineTo(x + gx * z, y + bg.h * z); }
  for (let gy = 0; gy <= bg.h; gy += step) { c.moveTo(x, y + gy * z); c.lineTo(x + bg.w * z, y + gy * z); }
  c.stroke(); c.restore();
}

function labelLines(seg, res) {
  const L = state.settings.label, l1 = [], l2 = [];
  if (L.nr) l1.push(seg.name);
  if (L.dim) l1.push(res.dim);
  if (L.flow && res.V > 0) l2.push(fmtFlow(res.V) + ' m³/h');
  if (L.power && res.Q != null && res.Q > 0) l2.push(fmt(res.Q, 1) + ' kW');
  if (L.v && res.V > 0) l2.push(fmt(res.v, 2) + ' m/s');
  if (L.len) l2.push(fmt(res.L, 1) + ' m');
  const lines = [];
  if (l1.length) lines.push({ t: l1.join('  '), b: true });
  if (l2.length) lines.push({ t: l2.join(' · '), b: false });
  String(seg.label.text || '').split('\n').forEach((t) => { if (t.trim()) lines.push({ t: t.trim(), b: false }); });
  return lines;
}
const FONT = '"Segoe UI", system-ui, -apple-system, Roboto, Arial, sans-serif';

function nearestOnPolyline(pts, p) {
  let best = { d: Infinity, pt: pts[0], leg: 0 };
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
    const t = l2 ? clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / l2, 0, 1) : 0;
    const q = { x: a.x + t * dx, y: a.y + t * dy }, d = dist(p, q);
    if (d < best.d) best = { d, pt: q, leg: i - 1 };
  }
  return best;
}

function layoutLabel(c, seg, res, minFs) {
  const lines = labelLines(seg, res);
  if (!lines.length) return null;
  const fs = Math.max(3, state.settings.label.fontSize || 9, minFs || 0), pad = fs * 0.4, lh = fs * 1.25;
  let w = 0;
  lines.forEach((l) => { c.font = `${l.b ? 700 : 400} ${fs}px ${FONT}`; w = Math.max(w, c.measureText(l.t).width); });
  const bw = w + pad * 2, bh = lines.length * lh + pad * 1.4;
  let cx, cy;
  if (seg.label.pos) { cx = seg.label.pos.x; cy = seg.label.pos.y; }
  else {
    let bi = 0, bl = -1;
    for (let i = 1; i < seg.pts.length; i++) { const l = dist(seg.pts[i - 1], seg.pts[i]); if (l > bl) { bl = l; bi = i - 1; } }
    const a = seg.pts[bi], b = seg.pts[bi + 1];
    const ux = (b.x - a.x) / (bl || 1), uy = (b.y - a.y) / (bl || 1);
    let nx = -uy, ny = ux;
    if (Math.abs(uy) < Math.abs(ux) ? ny > 0 : nx < 0) { nx = -nx; ny = -ny; }
    const off = Math.abs(nx) * bw / 2 + Math.abs(ny) * bh / 2 + seg.width / 2 + fs * 0.4;
    cx = (a.x + b.x) / 2 + nx * off; cy = (a.y + b.y) / 2 + ny * off;
  }
  return { lines, fs, pad, lh, x: cx - bw / 2, y: cy - bh / 2, w: bw, h: bh, cx, cy };
}

/** Zeichnet alle Leitungen einer Seite in Seitenkoordinaten. z = Pixel je Seiteneinheit. */
function drawOverlay(c, z, o) {
  const segs = state.segments.filter((s) => s.page === o.page);
  const boxes = {};
  drawAnnots(c, z, o, false);
  c.lineJoin = 'round';
  segs.forEach((seg) => {
    const w = Math.max(seg.width || 2, o.minPx / z);
    const path = () => { c.beginPath(); seg.pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); };
    if (o.interactive && seg.id === ui.sel) {
      path(); c.strokeStyle = 'rgba(11,107,203,.22)'; c.lineWidth = w + 9 / z; c.lineCap = 'round'; c.setLineDash([]); c.stroke();
    }
    path();
    c.strokeStyle = seg.color; c.lineWidth = w;
    c.lineCap = seg.dash === 'dotted' ? 'round' : 'butt';
    c.setLineDash(dashPattern(seg.dash, w));
    c.stroke(); c.setLineDash([]);
    c.fillStyle = seg.color;
    [seg.pts[0], seg.pts[seg.pts.length - 1]].forEach((p) => { c.beginPath(); c.arc(p.x, p.y, w * 0.95, 0, 7); c.fill(); });
  });
  drawAnnots(c, z, o, true);
  // Beschriftungen über allen Linien
  segs.forEach((seg) => {
    const res = results[seg.id];
    if (!res || !seg.label.show) return;
    const lb = layoutLabel(c, seg, res, o.interactive ? 10 / z : 0);
    if (!lb) return;
    boxes[seg.id] = lb;
    const near = nearestOnPolyline(seg.pts, { x: lb.cx, y: lb.cy });
    if (near.d > Math.max(lb.w, lb.h) * 0.75) {
      c.beginPath(); c.moveTo(lb.cx, lb.cy); c.lineTo(near.pt.x, near.pt.y);
      c.strokeStyle = seg.color; c.lineWidth = Math.max(0.5, 0.8 / z); c.stroke();
    }
    const r = lb.fs * 0.3;
    c.beginPath();
    if (c.roundRect) c.roundRect(lb.x, lb.y, lb.w, lb.h, r); else c.rect(lb.x, lb.y, lb.w, lb.h);
    c.fillStyle = 'rgba(255,255,255,.93)'; c.fill();
    c.strokeStyle = seg.color; c.lineWidth = Math.max(lb.fs * 0.07, 0.8 / z); c.stroke();
    c.fillStyle = res.warn ? '#b93800' : '#111827'; c.textBaseline = 'middle'; c.textAlign = 'left';
    lb.lines.forEach((l, i) => {
      c.font = `${l.b ? 700 : 400} ${lb.fs}px ${FONT}`;
      if (i > 0) c.fillStyle = '#111827';
      c.fillText(l.t, lb.x + lb.pad, lb.y + lb.pad * 0.7 + lb.lh * (i + 0.5));
    });
  });
  if (!o.interactive) return;
  labelBoxes = boxes;

  // Griffe der ausgewählten Teilstrecke
  const sel = getSel();
  if (sel && sel.page === o.page && ui.tool === 'select') {
    sel.pts.forEach((p) => {
      c.beginPath(); c.arc(p.x, p.y, 5 / z, 0, 7);
      c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#0b6bcb'; c.lineWidth = 2 / z; c.stroke();
    });
  }
  // laufende Zeichnung
  const d = ui.drawing;
  if (d && d.pts.length) {
    const col = d.kind === 'pipe' ? '#e03131' : '#1971c2';
    const pts = d.cur ? d.pts.concat([d.cur]) : d.pts;
    c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
    c.strokeStyle = col; c.lineWidth = 2.2 / z; c.setLineDash([6 / z, 4 / z]); c.stroke(); c.setLineDash([]);
    d.pts.forEach((p) => { c.beginPath(); c.arc(p.x, p.y, 3.5 / z, 0, 7); c.fillStyle = col; c.fill(); });
    if (d.cur) {
      let L = 0; for (let i = 1; i < pts.length; i++) L += dist(pts[i - 1], pts[i]);
      const last = dist(pts[pts.length - 2], d.cur) * unitM(o.page);
      tag(c, z, d.cur, `${fmt(last, 2)} m  ·  Σ ${fmt(L * unitM(o.page), 2)} m`);
    }
  }
  const cal = ui.calib;
  if (cal && cal.pts.length) {
    const b = cal.pts[1] || cal.cur;
    c.strokeStyle = '#f08c00'; c.fillStyle = '#f08c00'; c.lineWidth = 2 / z;
    if (b) { c.beginPath(); c.moveTo(cal.pts[0].x, cal.pts[0].y); c.lineTo(b.x, b.y); c.stroke(); }
    [cal.pts[0], b].forEach((p) => { if (p) { c.beginPath(); c.arc(p.x, p.y, 4 / z, 0, 7); c.fill(); } });
    if (b) tag(c, z, b, `${fmt(dist(cal.pts[0], b) * unitM(o.page), 2)} m (aktueller Maßstab)`);
  }
  const sm = ui.snapMark;
  if (sm) {
    c.strokeStyle = '#12b886'; c.lineWidth = 1.6 / z; const r = 7 / z;
    c.beginPath();
    if (sm.mark === 'vertex') c.rect(sm.x - r, sm.y - r, 2 * r, 2 * r);
    else { c.moveTo(sm.x - r, sm.y - r); c.lineTo(sm.x + r, sm.y + r); c.moveTo(sm.x + r, sm.y - r); c.lineTo(sm.x - r, sm.y + r); }
    c.stroke();
  }
}
function tag(c, z, p, text) {
  const fs = 11.5 / z;
  c.font = `600 ${fs}px ${FONT}`;
  const w = c.measureText(text).width + 12 / z, h = 20 / z, x = p.x + 14 / z, y = p.y + 14 / z;
  c.fillStyle = 'rgba(15,25,36,.92)';
  c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, 5 / z); else c.rect(x, y, w, h); c.fill();
  c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.textAlign = 'left';
  c.fillText(text, x + 6 / z, y + h / 2);
}

// ============================================================ Fang
function snapPoint(p, o) {
  o = o || {};
  let q = { x: p.x, y: p.y };
  const ortho = state.settings.ortho !== !!o.shift;
  if (ortho && o.from) {
    const dx = p.x - o.from.x, dy = p.y - o.from.y;
    const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
    const len = dx * Math.cos(ang) + dy * Math.sin(ang);
    q = { x: o.from.x + Math.cos(ang) * len, y: o.from.y + Math.sin(ang) * len };
  }
  if (!state.settings.snap) return q;
  const segs = state.segments.filter((s) => s.page === state.curPage);
  let best = null;
  segs.forEach((s) => s.pts.forEach((pt, i) => {
    if (o.skip && o.skip.seg === s && o.skip.idx === i) return;
    const d = dist(p, pt);
    if (d < 10 / view.z && (!best || d < best.d)) best = { d, pt };
  }));
  if (best) return { x: best.pt.x, y: best.pt.y, mark: 'vertex' };
  let bl = null;
  segs.forEach((s) => {
    if (o.skip && o.skip.seg === s) return;
    const n = nearestOnPolyline(s.pts, q);
    if (n.d < 7 / view.z && (!bl || n.d < bl.d)) bl = n;
  });
  if (bl) return { x: bl.pt.x, y: bl.pt.y, mark: 'line' };
  return q;
}

// ============================================================ Werkzeuge & Maus
const TOOLS = [
  { id: 'select', icon: 'select', key: 'V', title: 'Auswählen / Bearbeiten', hint: '' },
  { id: 'pipe', icon: 'pipe', key: 'R', title: 'Rohrleitung zeichnen', hint: '<b>Rohrleitung</b> – Klick setzt Punkte · Doppelklick / Enter beendet · Esc bricht ab' },
  { id: 'duct', icon: 'duct', key: 'L', title: 'Lüftungskanal zeichnen', hint: '<b>Lüftungskanal</b> – Klick setzt Punkte · Doppelklick / Enter beendet · Esc bricht ab' },
  { id: 'calib', icon: 'ruler', key: 'M', title: 'Maßstab kalibrieren', hint: '<b>Maßstab kalibrieren</b> – zwei Punkte mit bekanntem Abstand anklicken' },
  { id: 'pan', icon: 'pan', key: 'H', title: 'Ansicht verschieben (Leertaste / Mausrad-Taste)', hint: '' }
];
function setTool(id) {
  if (ui.drawing && ui.drawing.pts.length >= 2) finishDrawing(); else ui.drawing = null;
  if (ui.adraw) { if (ui.adraw.multi) finishAdraw(); else ui.adraw = null; }
  ui.calib = id === 'calib' ? { pts: [], cur: null } : null;
  ui.tool = id; ui.snapMark = null;
  document.querySelectorAll('.tool[data-tool]').forEach((b) => b.classList.toggle('active', b.dataset.tool === id));
  cv.style.cursor = (id === 'pipe' || id === 'duct' || id === 'calib' || id.startsWith('a_')) ? 'crosshair' : id === 'pan' ? 'grab' : 'default';
  renderStatus(); draw();
}
function buildTools() {
  const t = $('#tools');
  const grp = (title, ids) => {
    if (title) t.append(el('div', { class: 'tgrp' }, title));
    const g = el('div', { class: 'tgrid' });
    ids.forEach((id) => {
      const d = TOOLS.find((x) => x.id === id);
      g.append(el('button', { class: 'tool', 'data-tool': d.id, title: d.title + (d.key ? ` (${d.key})` : ''), html: icon(d.icon) + (d.key ? `<kbd>${d.key}</kbd>` : ''), onclick: () => bg.type && setTool(d.id) }));
    });
    t.append(g); return g;
  };
  grp('', ['select', 'pan']);
  grp('Leitung', ['pipe', 'duct']);
  grp('Plan', ['calib']).append(el('button', { class: 'tool', title: 'Ganze Seite anzeigen (F)', html: icon('fit'), onclick: () => { fit(); draw(); renderStatus(); scheduleSharp(); } }));
  grp('Formen', ['a_line', 'a_arrow', 'a_rect', 'a_ellipse', 'a_polygon', 'a_polyline', 'a_cloud']);
  grp('Text', ['a_text', 'a_textbox', 'a_callout']);
}

function finishDrawing() {
  const d = ui.drawing;
  ui.drawing = null; ui.snapMark = null;
  if (!d) return;
  const pts = d.pts.filter((p, i) => i === 0 || dist(p, d.pts[i - 1]) > 2.5 / view.z).map((p) => ({ x: p.x, y: p.y }));
  if (pts.length < 2) { draw(); return; }
  const seg = newSegment(d.kind, pts);
  state.segments.push(seg);
  commit();
  ui.sel = seg.id; ui.lastUsed[seg.kind] = seg.id; ui.tab = 'seg';
  refreshAll();
}

let drag = null, spaceDown = false;
cv.addEventListener('pointerdown', (e) => {
  if (!bg.type) return;
  cv.focus();
  const s = evPos(e), p = toPage(s);
  if (e.button === 1 || (e.button === 0 && (ui.tool === 'pan' || spaceDown))) { startPan(e, s); return; }
  if (e.button !== 0) return;
  if (ui.tool === 'pipe' || ui.tool === 'duct') {
    if (!ui.drawing) ui.drawing = { kind: ui.tool, pts: [], cur: null };
    const d = ui.drawing;
    const q = snapPoint(p, { from: d.pts[d.pts.length - 1], shift: e.shiftKey });
    d.pts.push({ x: q.x, y: q.y }); d.cur = null;
    draw(); return;
  }
  if (ui.tool === 'calib') {
    const c = ui.calib;
    c.pts.push(snapPoint(p, { from: c.pts[0], shift: e.shiftKey }));
    if (c.pts.length === 2) finishCalib();
    draw(); return;
  }
  if (ui.tool.startsWith('a_')) { annotDown(e, p, s); return; }
  // Auswahlwerkzeug
  const sel = getSel(), tol = 8 / view.z, sa = getSelA();
  if (sa && sa.page === state.curPage) {
    const ai = sa.pts.findIndex((pt) => dist(pt, p) < tol);
    if (ai >= 0) { drag = { type: 'aHandle', a: sa, idx: ai, moved: false }; cv.setPointerCapture(e.pointerId); return; }
  }
  if (sel && sel.page === state.curPage) {
    const idx = sel.pts.findIndex((pt) => dist(pt, p) < tol);
    if (idx >= 0) { drag = { type: 'vertex', seg: sel, idx, moved: false }; cv.setPointerCapture(e.pointerId); return; }
  }
  const ids = Object.keys(labelBoxes).reverse();
  for (const id of ids) {
    const b = labelBoxes[id];
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      const seg = state.segments.find((g) => g.id === id);
      if (ui.sel !== id) select(id);
      drag = { type: 'label', seg, ox: p.x - b.cx, oy: p.y - b.cy, moved: false, start: s };
      cv.setPointerCapture(e.pointerId); return;
    }
  }
  const hit = hitSegment(p);
  if (hit) { if (ui.sel !== hit.id) select(hit.id); return; }
  const ha = hitAnnot(p);
  if (ha) {
    if (ui.selA !== ha.id) selectAnnot(ha.id);
    drag = { type: 'aMove', a: ha, last: p, moved: false }; cv.setPointerCapture(e.pointerId); return;
  }
  if (ui.sel || ui.selA) select(null);
  startPan(e, s);
});
function hitSegment(p) {
  let best = null;
  state.segments.forEach((s) => {
    if (s.page !== state.curPage) return;
    const n = nearestOnPolyline(s.pts, p);
    const tol = Math.max(6 / view.z, (s.width || 2) / 2 + 3 / view.z);
    if (n.d < tol && (!best || n.d < best.d)) best = { d: n.d, id: s.id, seg: s, leg: n.leg, pt: n.pt };
  });
  return best;
}
function startPan(e, s) {
  drag = { type: 'pan', sx: s.x, sy: s.y, vx: view.x, vy: view.y };
  cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing';
}
cv.addEventListener('pointermove', (e) => {
  if (!bg.type) return;
  const s = evPos(e), p = toPage(s);
  $('#stPos').textContent = `x ${fmt(p.x * unitM(state.curPage), 2)} m   y ${fmt(p.y * unitM(state.curPage), 2)} m`;
  if (drag) {
    if (drag.type[0] === 'a') { annotDrag(drag, p, s, e); return; }
    if (drag.type === 'pan') { view.x = drag.vx + s.x - drag.sx; view.y = drag.vy + s.y - drag.sy; draw(); return; }
    if (drag.type === 'vertex') {
      const g = drag.seg, i = drag.idx;
      const from = g.pts[i - 1] || g.pts[i + 1];
      const q = snapPoint(p, { from, shift: e.shiftKey, skip: { seg: g, idx: i } });
      g.pts[i] = { x: q.x, y: q.y }; drag.moved = true;
      ui.snapMark = q.mark ? q : null;
      changed(); return;
    }
    if (drag.type === 'label') {
      if (!drag.moved && dist(s, drag.start) < 3) return;
      drag.seg.label.pos = { x: p.x - drag.ox, y: p.y - drag.oy }; drag.moved = true;
      draw(); return;
    }
  }
  if (ui.adraw && ui.adraw.multi) { const ap = ui.adraw.a.pts; ui.adraw.cur = e.shiftKey && ap.length ? snap45(ap[ap.length - 1], p) : p; draw(); return; }
  if (ui.drawing) {
    const d = ui.drawing;
    const q = snapPoint(p, { from: d.pts[d.pts.length - 1], shift: e.shiftKey });
    d.cur = q; ui.snapMark = q.mark ? q : null; draw(); return;
  }
  if (ui.tool === 'pipe' || ui.tool === 'duct') {
    const q = snapPoint(p, {}); const had = ui.snapMark; ui.snapMark = q.mark ? q : null;
    if (had || ui.snapMark) draw(); return;
  }
  if (ui.calib) { ui.calib.cur = ui.calib.pts.length ? snapPoint(p, { from: ui.calib.pts[0], shift: e.shiftKey }) : null; draw(); return; }
  if (ui.tool === 'select') {
    const sel = getSel();
    let cur = 'default';
    if (sel && sel.page === state.curPage && sel.pts.some((pt) => dist(pt, p) < 8 / view.z)) cur = 'move';
    else if (Object.values(labelBoxes).some((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h)) cur = 'move';
    else if (hitSegment(p)) cur = 'pointer';
    else if (hitAnnot(p)) cur = 'move';
    cv.style.cursor = cur;
  }
});
cv.addEventListener('pointerup', (e) => {
  if (!drag) return;
  const d = drag; drag = null;
  try { cv.releasePointerCapture(e.pointerId); } catch (err) { /* egal */ }
  if (d.type === 'pan') { cv.style.cursor = ui.tool === 'pan' ? 'grab' : (ui.tool === 'select' ? 'default' : 'crosshair'); scheduleSharp(); return; }
  ui.snapMark = null;
  if (d.type === 'aNew') { annotUp(e); return; }
  if (d.moved) { commit(); changed(); }
});
cv.addEventListener('dblclick', (e) => {
  if (ui.drawing) { finishDrawing(); return; }
  if (ui.adraw && ui.adraw.multi) { finishAdraw(); return; }
  if (ui.tool !== 'select') return;
  if (getSelA() && A_TEXT.includes(getSelA().type) && hitAnnot(toPage(evPos(e))) === getSelA()) { focusAnnotText(); return; }
  const p = toPage(evPos(e)), sel = getSel();
  if (sel && sel.page === state.curPage) {
    const idx = sel.pts.findIndex((pt) => dist(pt, p) < 8 / view.z);
    if (idx >= 0) { if (sel.pts.length > 2) { sel.pts.splice(idx, 1); commit(); changed(); } return; }
  }
  const hit = hitSegment(p);
  if (hit) { hit.seg.pts.splice(hit.leg + 1, 0, { x: hit.pt.x, y: hit.pt.y }); select(hit.id); commit(); changed(); }
});
cv.addEventListener('contextmenu', (e) => { e.preventDefault(); if (ui.drawing) finishDrawing(); if (ui.adraw && ui.adraw.multi) finishAdraw(); });
cv.addEventListener('wheel', (e) => {
  if (!bg.type) return;
  e.preventDefault();
  const dy = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
  zoomAt(evPos(e), Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0016)));
}, { passive: false });

async function finishCalib() {
  const c = ui.calib, d = dist(c.pts[0], c.pts[1]);
  draw();
  const v = d > 0 ? await dialog({ title: 'Maßstab kalibrieren', text: 'Reale Länge der markierten Strecke:', input: '', unit: 'm', okText: 'Übernehmen' }) : null;
  const m = v == null ? null : parseNum(v);
  if (m > 0) {
    state.pages[state.curPage] = { scale: m / (d * PT_M), calibrated: true };
    commit(); toast(`Maßstab gesetzt: 1:${fmt(pageScale(state.curPage), 1)}`, 'ok');
  }
  setTool('select'); refreshAll();
}

window.addEventListener('keydown', (e) => {
  const t = e.target, typing = t && (t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || (t.tagName === 'INPUT' && !/^(checkbox|color|file)$/.test(t.type)));
  if (!$('#modal').hidden) return;
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); saveProject(); return; }
  if (typing) { if (e.key === 'Escape') t.blur(); return; }
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); undoRedo(e.shiftKey ? 1 : -1); return; }
  if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); undoRedo(1); return; }
  if (mod) return;
  if (e.key === ' ') { spaceDown = true; e.preventDefault(); return; }
  if (e.key === 'Escape') {
    if (ui.drawing) { ui.drawing = null; ui.snapMark = null; draw(); }
    else if (ui.adraw) { ui.adraw = null; draw(); }
    else if (ui.tool !== 'select') setTool('select'); else if (ui.sel || ui.selA) select(null);
    return;
  }
  if (e.key === 'Enter' && ui.drawing) { finishDrawing(); return; }
  if (e.key === 'Enter' && ui.adraw && ui.adraw.multi) { finishAdraw(); return; }
  if (e.key === 'Backspace' && ui.adraw && ui.adraw.multi) { ui.adraw.a.pts.pop(); if (!ui.adraw.a.pts.length) ui.adraw = null; draw(); return; }
  if ((e.key === 'Delete' || e.key === 'Backspace') && ui.selA) { deleteAnnot(ui.selA); return; }
  if (e.key === 'Backspace' && ui.drawing) { ui.drawing.pts.pop(); if (!ui.drawing.pts.length) ui.drawing = null; draw(); return; }
  if ((e.key === 'Delete' || e.key === 'Backspace') && ui.sel) { deleteSeg(ui.sel); return; }
  if (e.key === '+' || e.key === '=') return zoomAt({ x: cv.clientWidth / 2, y: cv.clientHeight / 2 }, 1.25);
  if (e.key === '-') return zoomAt({ x: cv.clientWidth / 2, y: cv.clientHeight / 2 }, 0.8);
  const k = e.key.toUpperCase();
  if (k === 'F') { fit(); draw(); renderStatus(); scheduleSharp(); return; }
  const tool = TOOLS.find((x) => x.key === k);
  if (tool && bg.type) setTool(tool.id);
});
window.addEventListener('keyup', (e) => { if (e.key === ' ') spaceDown = false; });

// ============================================================ Seitenleiste
function fld(label, control, unit) {
  return el('div', { class: 'fld' }, el('span', { class: 'fl' }, label),
    el('div', { class: 'fc' }, control, unit ? el('span', { class: 'un' }, unit) : null));
}
function sec(title, ...kids) { return el('div', { class: 'sec' }, el('h3', {}, title), ...kids); }
function numIn(obj, key, o) {
  o = o || {};
  const i = el('input', { type: 'text', class: 'num', inputmode: 'decimal', value: (o.zeroEmpty && !obj[key]) ? '' : fmtIn(obj[key]), placeholder: o.placeholder || '' });
  i.addEventListener('input', () => {
    const v = parseNum(i.value);
    i.classList.toggle('bad', v == null && i.value.trim() !== '');
    obj[key] = v == null ? 0 : v;
    (o.onInput || changed)();
  });
  i.addEventListener('change', () => { commit(); if (o.rerender) renderSide(); });
  i.addEventListener('focus', () => i.select());
  return i;
}
function txtIn(obj, key, o) {
  o = o || {};
  const i = el(o.area ? 'textarea' : 'input', { type: o.type || 'text', value: obj[key] || '', placeholder: o.placeholder || '' });
  i.addEventListener('input', () => { obj[key] = i.value; (o.onInput || changed)(); });
  i.addEventListener('change', commit);
  return i;
}
function selIn(obj, key, options, onChange) {
  const s = el('select', {}, options.map((o) => el('option', { value: o[0] }, o[1])));
  s.value = obj[key];
  s.addEventListener('change', () => { obj[key] = s.value; if (onChange) onChange(s.value); commit(); recompute(); renderSide(); renderTable(); draw(); });
  return s;
}
function segCtl(obj, key, options, onChange) {
  return el('div', { class: 'seg-ctl' }, options.map((o) => el('button', {
    class: obj[key] === o[0] ? 'on' : '', onclick: () => {
      if (obj[key] === o[0]) return;
      obj[key] = o[0]; if (onChange) onChange(o[0]);
      commit(); recompute(); renderSide(); renderTable(); draw();
    }
  }, o[1])));
}
function chk(obj, key, label, onChange) {
  const c = el('input', { type: 'checkbox', checked: !!obj[key] });
  c.addEventListener('change', () => { obj[key] = c.checked; if (onChange) onChange(); commit(); changed(); });
  return el('label', { class: 'check' }, c, el('span', {}, label));
}

function renderSide() {
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === ui.tab));
  const b = $('#sideBody');
  const scroll = b.scrollTop;
  b.innerHTML = '';
  if (ui.tab === 'proj') renderProjectTab(b); else renderSegTab(b);
  b.scrollTop = scroll;
}

function renderSegTab(b) {
  const an = getSelA();
  if (an) { renderAnnotTab(b, an); return; }
  const seg = getSel();
  if (!seg) {
    b.append(el('div', { class: 'emptystate', html: icon('cursor') + '<b>Nichts ausgewählt</b>Leitung oder Markierung im Plan bzw. in der Tabelle anklicken – oder mit den Werkzeugen <b style="display:inline">Rohrleitung (R)</b> bzw. <b style="display:inline">Lüftungskanal (L)</b> einen Verlauf einzeichnen.' }));
    return;
  }
  const isPipe = seg.kind === 'pipe', defs = state.settings.defaults[seg.kind];
  b.append(el('div', { class: 'seg-head' }, el('div', { class: 'kind', html: icon(isPipe ? 'pipe' : 'duct') }),
    txtIn(seg, 'name', { placeholder: 'Bezeichnung' })));
  b.append(el('div', { class: 'result', id: 'resCard' }));

  // --- Allgemein
  const sysSel = el('select', {}, [['pipe:main', 'Hauptleitung'], ['pipe:branch', 'Nebenleitung'], ['duct:main', 'Lüftungskanal (Hauptkanal)'], ['duct:branch', 'Lüftungskanal (Nebenkanal)']]
    .map((o) => el('option', { value: o[0] }, o[1])));
  sysSel.value = seg.kind + ':' + seg.cat;
  sysSel.addEventListener('change', () => {
    const [kind, cat] = sysSel.value.split(':');
    if (kind !== seg.kind) convertKind(seg, kind, cat);
    else {
      seg.cat = cat;
      if (!isRef(seg)) { seg.vMax = defs[cat].v; seg.rMax = defs[cat].R; }
      seg.width = isPipe ? (cat === 'main' ? 2.5 : 1.5) : (cat === 'main' ? 3 : 2);
    }
    commit(); refreshAll();
  });
  b.append(sec('Allgemein',
    fld('System', sysSel),
    fld('Leitungstyp', selIn(seg, 'system', SYSTEMS[seg.kind].map((s) => [s.id, s.name]), () => applyPreset(seg))),
    fld('Bemerkung', txtIn(seg, 'desc', { placeholder: 'z. B. Strang Nord' }))
  ));

  // --- Durchfluss
  const flow = [];
  const mtype = isPipe ? PP.mediaType(seg.medium) : 'gas';
  const modes = isPipe ? [['power', 'Leistung'], ['flow', 'Volumenstrom'], ['sum', 'Summe']] : [['flow', 'Volumenstrom'], ['sum', 'Summe']];
  if (isPipe) {
    const before = seg.medium;
    flow.push(fld('Medium', selIn(seg, 'medium', ['co2', 'nh3', 'propane', 'water', 'air', 'eg', 'pg', 'custom'].map((k) => [k, PP.MEDIA[k].name]), () => mediumChanged(seg, before))));
    if (mtype === 'glycol') {
      flow.push(fld('Konzentration', selIn(seg, 'conc', PP.GLYCOL_CONC.map((c) => [c, c + ' %']), (v) => { seg.conc = Number(v); }), 'Vol.'));
    }
    if (mtype === 'ref') {
      flow.push(fld('Verdampfung t₀', numIn(seg, 't0'), '°C'), fld('Kondensation tc', numIn(seg, 'tc'), '°C'));
      if (seg.refLine !== 'liquid') flow.push(fld('Überhitzung', numIn(seg, 'sh'), 'K'));
    } else if (mtype === 'custom') {
      seg.custom = seg.custom || { rho: 1000, cp: 4.18, nu: 1 };
      flow.push(fld('Dichte', numIn(seg.custom, 'rho'), 'kg/m³'), fld('Wärmekapazität', numIn(seg.custom, 'cp'), 'kJ/kgK'),
        fld('Kin. Viskosität', numIn(seg.custom, 'nu'), 'mm²/s'), fld('Spreizung ΔT', numIn(seg, 'dT'), 'K'));
    } else {
      flow.push(fld('Temperaturen', segCtl(seg, 'tMode', [['rl', 'VL / RL'], ['dt', 'VL + Spreizung']])));
      if (seg.tMode === 'dt') {
        const px = { dT: Math.round(Math.abs(seg.tVL - seg.tRL) * 100) / 100 }, sign = seg.tRL > seg.tVL ? 1 : -1;
        const upd = () => { seg.tRL = seg.tVL + sign * Math.abs(px.dT); changed(); };
        flow.push(fld('VL-Temperatur', numIn(seg, 'tVL', { onInput: upd }), '°C'), fld('Spreizung ΔT', numIn(px, 'dT', { onInput: upd }), 'K'));
      } else flow.push(fld('VL-Temperatur', numIn(seg, 'tVL'), '°C'), fld('RL-Temperatur', numIn(seg, 'tRL'), '°C'));
    }
    if (PP.SAT[seg.medium]) flow.push(el('div', { class: 'row-btns', style: 'margin:2px 0 10px' },
      el('button', { class: 'btn sm', html: icon('table') + 'Dampfdrucktafel ' + escapeHtml(PP.MEDIA[seg.medium].name), onclick: () => showSatTable(seg.medium, mtype === 'ref' ? [seg.t0, seg.tc] : []) })));
  }
  flow.push(fld('Eingabe', segCtl(seg, 'flowMode', modes)));
  if (seg.flowMode === 'power') flow.push(fld(mtype === 'ref' ? 'Kälteleistung Q₀' : 'Leistung', numIn(seg, 'Q'), 'kW'));
  else if (seg.flowMode === 'flow') flow.push(fld('Volumenstrom', numIn(seg, 'V'), 'm³/h'));
  else {
    const others = state.segments.filter((s) => s.kind === seg.kind && s.id !== seg.id);
    flow.push(el('div', { class: 'note' }, 'Volumenstrom = Summe der angehakten Teilstrecken. Ändert sich eine davon, wird diese Leitung automatisch neu dimensioniert.'));
    flow.push(el('div', { class: 'sumlist' }, others.length ? others.map((o) => {
      const c = el('input', { type: 'checkbox', checked: seg.sumIds.includes(o.id) });
      c.addEventListener('change', () => {
        seg.sumIds = seg.sumIds.filter((x) => x !== o.id);
        if (c.checked) seg.sumIds.push(o.id);
        commit(); changed();
      });
      const r = results[o.id];
      return el('label', { class: 'check' }, c, el('span', {}, o.name), el('span', { class: 'mut' }, r ? `${r.dim} · ${fmtFlow(r.V)} m³/h` : ''));
    }) : el('div', { class: 'note' }, 'Noch keine weiteren Teilstrecken vorhanden.')));
  }
  if (!isPipe) flow.push(fld('Lufttemperatur', numIn(seg, 'airTemp'), '°C'));
  b.append(sec('Durchfluss', ...flow));

  // --- Dimensionierung
  const dim = [];
  const res = results[seg.id];
  if (isPipe) {
    dim.push(fld('Rohrart', selIn(seg, 'series', Object.keys(PP.PIPE_SERIES).map((k) => [k, PP.PIPE_SERIES[k].name]), () => {
      const sizes = PP.PIPE_SERIES[seg.series].sizes;
      if (!sizes.some((s) => s.dn === seg.manual)) {
        const di = res ? res.di : 25;
        seg.manual = sizes.reduce((a, s) => (Math.abs(s.di - di) < Math.abs(a.di - di) ? s : a), sizes[0]).dn;
      }
    })));
  } else {
    dim.push(fld('Querschnitt', segCtl(seg, 'shape', [['rect', 'Rechteckig'], ['round', 'Rund']])));
    dim.push(fld('Material', selIn(seg, 'material', Object.keys(PP.DUCT_MATERIALS).map((k) => [k, PP.DUCT_MATERIALS[k].name]), (v) => { seg.k = PP.DUCT_MATERIALS[v].k; })));
    dim.push(fld('Rauigkeit k', numIn(seg, 'k'), 'mm'));
  }
  dim.push(fld('v max', numIn(seg, 'vMax', { zeroEmpty: true, placeholder: 'ohne Grenze' }), 'm/s'));
  dim.push(fld('R max (Druckgefälle)', numIn(seg, 'rMax', { zeroEmpty: true, placeholder: 'ohne Grenze' }), 'Pa/m'));
  if (!isPipe && seg.shape === 'rect' && seg.auto !== false) {
    dim.push(fld('Max. Höhe', numIn(seg, 'hMax', { placeholder: 'frei' }), 'mm'));
    dim.push(fld('Max. Breite', numIn(seg, 'wMax', { placeholder: 'frei' }), 'mm'));
    dim.push(fld('Max. Seitenverh.', numIn(seg, 'ratioMax'), ': 1'));
  }
  dim.push(fld(isPipe ? 'Nennweite' : 'Dimension', segCtl(seg, 'auto', [[true, 'Automatisch'], [false, 'Manuell']], (v) => {
    if (v === false && res) {
      if (isPipe) seg.manual = res.dim;
      else { if (res.d) seg.manualD = res.d; if (res.w) { seg.manualW = res.w; seg.manualH = res.h; } }
    }
  })));
  if (seg.auto === false) {
    if (isPipe) dim.push(fld('Festlegung', selIn(seg, 'manual', PP.PIPE_SERIES[seg.series].sizes.map((s) => [s.dn, `${s.dn}   (di ${fmt(s.di, 1)} mm)`]))));
    else if (seg.shape === 'round') dim.push(fld('Durchmesser', numIn(seg, 'manualD'), 'mm'));
    else dim.push(fld('Breite', numIn(seg, 'manualW'), 'mm'), fld('Höhe', numIn(seg, 'manualH'), 'mm'));
  }
  b.append(sec('Dimensionierung', ...dim));

  // --- Länge / Druckverlust
  b.append(sec('Länge & Druckverlust',
    fld('Zusatzlänge', numIn(seg, 'extraLen'), 'm'),
    el('div', { class: 'note' }, 'Zusatzlänge für Steig-/Fallstrecken, die im Grundriss nicht sichtbar sind.'),
    fld('Zuschlag Einzelwiderst.', numIn(seg, 'zeta'), '%')
  ));

  // --- Darstellung
  const col = el('input', { type: 'color', value: seg.color });
  col.addEventListener('input', () => { seg.color = col.value; draw(); renderTable(); });
  col.addEventListener('change', commit);
  b.append(sec('Darstellung',
    fld('Farbe', [col, el('div', { class: 'swatches' }, PALETTE.map((c) => el('button', {
      style: `background:${c}`, title: c, onclick: () => { seg.color = c; commit(); renderSide(); renderTable(); draw(); }
    })))]),
    fld('Linientyp', selIn(seg, 'dash', Object.keys(DASHES).map((k) => [k, DASHES[k]]))),
    fld('Linienstärke', numIn(seg, 'width'), 'pt'),
    el('div', { class: 'row-btns' }, el('button', {
      class: 'btn sm', title: 'Farbe, Linientyp und Stärke auf alle Teilstrecken desselben Systems und Typs übertragen', onclick: () => {
        let n = 0;
        state.segments.forEach((s) => { if (s.kind === seg.kind && s.system === seg.system && s.cat === seg.cat && s !== seg) { s.color = seg.color; s.dash = seg.dash; s.width = seg.width; n++; } });
        commit(); changed(); toast(`Stil auf ${n} weitere Teilstrecke(n) übertragen`, 'ok');
      }
    }, 'Stil auf System anwenden'))
  ));

  // --- Beschriftung
  b.append(sec('Beschriftung',
    chk(seg.label, 'show', 'Beschriftung im Plan anzeigen'),
    fld('Zusatztext', txtIn(seg.label, 'text', { area: true, placeholder: 'Freier Text (optional, mehrzeilig)' })),
    el('div', { class: 'note' }, 'Beschriftung im Plan mit der Maus verschieben. Inhalt (Nr., Dimension, Volumenstrom …) unter „Projekt & Einstellungen“.'),
    el('div', { class: 'row-btns' },
      el('button', { class: 'btn sm', onclick: () => { seg.label.pos = null; commit(); draw(); } }, 'Position zurücksetzen'),
      el('button', { class: 'btn sm danger', html: icon('trash') + 'Teilstrecke löschen', onclick: () => deleteSeg(seg.id) }))
  ));
  renderResult();
}

function meter(label, val, max, unit, dec) {
  const has = max > 0, ratio = has ? val / max : 0;
  const cls = !has ? '' : ratio > 1.0001 ? ' ov' : ratio > 0.9 ? ' hi' : '';
  return `<div class="meter${cls}"><div class="mrow"><span>${label}</span><span><b>${fmt(val, dec)}</b>${has ? ' / ' + fmt(max, dec) : ''} ${unit}</span></div>
    <div class="bar"><i style="width:${has ? clamp(ratio * 100, 0, 100) : 0}%"></i></div></div>`;
}
function renderResult() {
  const box = $('#resCard'), seg = getSel();
  if (!box || !seg) return;
  const r = results[seg.id];
  if (!r) return;
  const kv = (a, b) => `<div><span>${a}</span><span>${b}</span></div>`;
  let sub, extra;
  if (r.kind === 'pipe') {
    sub = `${fmtIn(r.size.da)} × ${fmtIn(r.size.s)} mm · d<sub>i</sub> ${fmt(r.di, 1)} mm`;
    const f = r.fluid;
    if (f.type === 'ref') sub += ` · ${f.lineName}`;
    extra = kv('Volumenstrom', fmtFlow(r.V) + ' m³/h') + kv('Massenstrom', fmt(r.m, r.m < 100 ? 1 : 0) + ' kg/h') +
      (r.Q != null ? kv('Leistung', fmt(r.Q, 1) + ' kW') : kv('Volumenstrom', fmt(r.V / 3.6, 2) + ' l/s')) + kv('Dichte', fmt(f.rho, f.rho < 100 ? 2 : 0) + ' kg/m³') +
      (f.type === 'ref' ? kv('p₀ (abs.)', fmt(f.p0, 2) + ' bar') + kv('pc (abs.)', fmt(f.pc, 2) + ' bar') + kv('Δh', fmt(f.dh, 1) + ' kJ/kg') + kv('Δp als ΔT', fmt(r.dTsat, 2) + ' K')
        : f.type === 'custom' ? '' : kv('Mitteltemp.', fmt(f.Tm, 1) + ' °C') + (f.freeze != null ? kv('Gefrierpunkt', fmt(f.freeze, 1) + ' °C') : kv('Spreizung', fmt(f.dT, 1) + ' K'))) +
      kv('Länge', fmt(r.L, 2) + ' m') + kv('Inhalt', fmt(r.volume, 1) + ' l') +
      kv('Δp Reibung', fmt(r.dpR, 0) + ' Pa') + kv('Δp gesamt', fmt(r.dpTot, 0) + ' Pa');
  } else {
    sub = (r.shape === 'rect' ? 'B × H in mm' : 'Durchmesser in mm') + ` · A ${fmt(r.A, 3)} m²`;
    extra = kv('Volumenstrom', fmtFlow(r.V) + ' m³/h') + kv('in l/s', fmt(r.V / 3.6, 0) + ' l/s') +
      kv('Hydr. Durchm.', fmt(r.dh, 0) + ' mm') + kv('Dyn. Druck', fmt(r.pdyn, 1) + ' Pa') +
      kv('Länge', fmt(r.L, 2) + ' m') + kv('Oberfläche', fmt(r.surface, 2) + ' m²') +
      kv('Δp Reibung', fmt(r.dpR, 1) + ' Pa') + kv('Δp gesamt', fmt(r.dpTot, 1) + ' Pa');
  }
  box.innerHTML = `<div class="big"><b>${r.dim}</b><span>${sub}</span><span class="chip mode">${r.auto ? 'Auto' : 'Manuell'}</span></div>` +
    meter('Geschwindigkeit', r.v, seg.vMax, 'm/s', 2) + meter('Druckgefälle R', r.R, seg.rMax, 'Pa/m', r.kind === 'pipe' ? 0 : 2) +
    `<div class="kv">${extra}</div>` + (r.warn ? `<div class="warnbox">⚠ ${r.warn}</div>` : '') +
    (r.noFlow && !r.warn ? '<div class="warnbox">Kein Volumenstrom – bitte Durchfluss eingeben.</div>' : '');
}

function renderProjectTab(b) {
  const p = state.project, st = state.settings, L = st.label, d = st.defaults;
  const nameIn = txtIn(p, 'name', { placeholder: 'Projektname', onInput: () => { $('#projName').value = p.name; } });
  b.append(sec('Projekt',
    fld('Projektname', nameIn), fld('Projekt-Nr.', txtIn(p, 'number', { onInput: () => { } })),
    fld('Bearbeiter', txtIn(p, 'author', { onInput: () => { } })), fld('Datum', txtIn(p, 'date', { type: 'date', onInput: () => { } })),
    fld('Notiz', txtIn(p, 'notes', { area: true, onInput: () => { } }))
  ));
  b.append(sec('Plan & Maßstab',
    fld('Plandatei', el('span', { class: 'note', style: 'margin:0;overflow:hidden;text-overflow:ellipsis' }, bg.type ? (bg.name || 'Leeres Blatt') : '–')),
    fld('Maßstab Seite ' + (state.curPage + 1), el('b', {}, '1 : ' + fmt(pageScale(state.curPage), Number.isInteger(pageScale(state.curPage)) ? 0 : 1))),
    el('div', { class: 'row-btns' }, el('button', { class: 'btn sm', html: icon('ruler') + 'Maßstab kalibrieren', onclick: () => bg.type && setTool('calib') })),
    el('div', { class: 'note', style: 'margin-top:8px' }, 'Maßstab unten in der Statuszeile wählen oder über zwei Punkte mit bekanntem Abstand kalibrieren. Die Leitungslängen werden daraus berechnet.')
  ));
  const lc = (k, t) => chk(L, k, t);
  b.append(sec('Beschriftung im Plan',
    el('div', { class: 'checks' }, lc('nr', 'Nummer'), lc('dim', 'Dimension'), lc('flow', 'Volumenstrom'), lc('power', 'Leistung'), lc('v', 'Geschwindigkeit'), lc('len', 'Länge')),
    fld('Schriftgröße', numIn(L, 'fontSize', { onInput: draw }), 'pt')
  ));
  const row = (title, o) => [el('div', { class: 'note', style: 'margin:8px 0 4px;font-weight:600;color:var(--text)' }, title),
    fld('v max', numIn(o, 'v', { onInput: () => { } }), 'm/s'), fld('R max (Druckgefälle)', numIn(o, 'R', { onInput: () => { } }), 'Pa/m')];
  b.append(sec('Vorgabewerte Dimensionierung',
    el('div', { class: 'note' }, 'Grenzwerte für neue Teilstrecken und beim Wechsel Haupt-/Nebenleitung.'),
    ...row('Rohr – Hauptleitung', d.pipe.main), ...row('Rohr – Nebenleitung', d.pipe.branch),
    ...row('Kanal – Hauptkanal', d.duct.main), ...row('Kanal – Nebenkanal', d.duct.branch),
    el('div', { class: 'row-btns' }, el('button', {
      class: 'btn sm', onclick: () => {
        state.segments.forEach((s) => { const x = d[s.kind][s.cat] || d[s.kind].main; s.vMax = x.v; s.rMax = x.R; });
        commit(); changed(); toast('Vorgabewerte auf alle Teilstrecken angewendet – Dimensionen neu berechnet', 'ok');
      }
    }, 'Auf alle Teilstrecken anwenden'))
  ));
  b.append(el('div', { class: 'warnbox', style: 'margin-top:4px' }, 'Vorauslegung: Die Ergebnisse dienen der Vordimensionierung (Rohrreibung nach Colebrook-White, Einzelwiderstände als prozentualer Zuschlag, Kältemittel im Sättigungszustand ohne Unterkühlung) und ersetzen keine Rohrnetz- bzw. Kanalnetzberechnung der Ausführungsplanung.'));
}

// ============================================================ Dampfdrucktafel
function showSatTable(key, marks) {
  const d = PP.SAT[key], m = $('#modal');
  const close = () => { m.hidden = true; m.innerHTML = ''; };
  const near = (t) => (marks || []).some((x) => isFinite(x) && Math.abs(x - t) <= 2.5 && x - t > -2.5);
  const rows = d.T.map((t, i) => `<tr${near(t) ? ' class="sel"' : ''}><td class="r"><b>${t}</b></td><td class="r">${fmt(d.p[i], d.p[i] < 10 ? 3 : 2)}</td><td class="r">${fmt(d.p[i] - 1.01325, 2)}</td>` +
    `<td class="r">${fmt(d.rl[i], 1)}</td><td class="r">${fmt(d.rv[i], d.rv[i] < 10 ? 3 : 2)}</td><td class="r">${fmt(d.hl[i], 1)}</td><td class="r">${fmt(d.hv[i], 1)}</td><td class="r">${fmt(d.hv[i] - d.hl[i], 1)}</td></tr>`).join('');
  const dl = el('div', { class: 'dlg wide sat' },
    el('h2', {}, 'Dampfdrucktafel ' + d.name),
    el('p', {}, `Sättigungszustand, kritische Temperatur ${fmt(d.tcrit, 1)} °C. Quelle: CoolProp. Zwischenwerte werden interpoliert.`),
    el('div', { class: 'drv-list sat', html: '<table><thead><tr><th class="r">t [°C]</th><th class="r">p abs. [bar]</th><th class="r">p Überdr. [bar]</th><th class="r">ρ′ [kg/m³]</th><th class="r">ρ″ [kg/m³]</th><th class="r">h′ [kJ/kg]</th><th class="r">h″ [kJ/kg]</th><th class="r">r [kJ/kg]</th></tr></thead><tbody>' + rows + '</tbody></table>' }),
    el('div', { class: 'acts' }, el('button', { class: 'btn primary', onclick: close }, 'Schließen')));
  dl.addEventListener('keydown', (e) => { if (e.key === 'Escape' || e.key === 'Enter') close(); e.stopPropagation(); });
  m.innerHTML = ''; m.append(dl); m.hidden = false; dl.querySelector('button').focus();
}

// ============================================================ Tabelle
function renderTable() {
  const th = (t, r) => `<th${r ? ' class="r"' : ''}>${t}</th>`;
  $('#tbl thead').innerHTML = '<tr>' + th('Nr.') + th('Art') + th('Leitungstyp') + th('System') + th('V̇ [m³/h]', 1) + th('Q [kW]', 1) +
    th('Dimension') + th('v [m/s]', 1) + th('R [Pa/m]', 1) + th('Länge [m]', 1) + th('Δp ges. [Pa]', 1) + th('Seite', 1) + th('Hinweis') + '</tr>';
  const tb = $('#tbl tbody');
  tb.innerHTML = '';
  if (!state.segments.length) {
    tb.innerHTML = '<tr class="empty-row"><td colspan="13">Noch keine Teilstrecken – mit <b>R</b> eine Rohrleitung oder mit <b>L</b> einen Lüftungskanal einzeichnen.</td></tr>';
  }
  let lp = 0, ld = 0;
  state.segments.forEach((s) => {
    const r = results[s.id]; if (!r) return;
    if (s.kind === 'pipe') lp += r.L; else ld += r.L;
    const ov = (val, max) => (max > 0 && val > max * 1.0001 ? ' over' : '');
    const tr = el('tr', {
      class: s.id === ui.sel ? 'sel' : '', onclick: () => select(s.id, { jump: true }),
      html: `<td><span class="sw" style="border-top-color:${s.color};border-top-style:${s.dash === 'solid' ? 'solid' : s.dash === 'dotted' ? 'dotted' : 'dashed'}"></span><b>${escapeHtml(s.name)}</b></td>` +
        `<td><span class="chip">${s.kind === 'pipe' ? 'Rohr' : 'Kanal'}</span></td><td>${sysOf(s).name}</td><td>${CAT_NAMES[s.kind][s.cat]}</td>` +
        `<td class="r">${fmtFlow(r.V)}</td><td class="r">${r.Q != null ? fmt(r.Q, 1) : '–'}</td><td class="dim">${r.dim}</td>` +
        `<td class="r${ov(r.v, s.vMax)}">${fmt(r.v, 2)}</td><td class="r${ov(r.R, s.rMax)}">${fmt(r.R, s.kind === 'pipe' ? 0 : 2)}</td>` +
        `<td class="r">${fmt(r.L, 2)}</td><td class="r">${fmt(r.dpTot, s.kind === 'pipe' ? 0 : 1)}</td><td class="r">${s.page + 1}</td>` +
        `<td class="warn" title="${escapeHtml(r.warn || '')}">${r.warn ? '⚠ ' + escapeHtml(r.warn) : ''}</td>`
    });
    tb.append(tr);
  });
  const np = state.segments.filter((s) => s.kind === 'pipe').length, nd = state.segments.length - np;
  $('#tpSum').textContent = `${np} Rohrleitung(en) · ${fmt(lp, 1)} m     ${nd} Kanal/Kanäle · ${fmt(ld, 1)} m`;
}
const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ============================================================ Statuszeile / Seitenleiste unten
function renderStatus() {
  const t = TOOLS.find((x) => x.id === ui.tool);
  $('#stTool').textContent = t.title;
  $('#hint').innerHTML = bg.type ? t.hint : '';
  $('#stZoom').textContent = bg.type ? `Zoom ${fmt(view.z * 100, 0)} %` : '';
  $('#stOrtho').classList.toggle('on', state.settings.ortho);
  $('#stSnap').classList.toggle('on', state.settings.snap);
  const sel = $('#scaleSel'), cur = pageScale(state.curPage);
  sel.innerHTML = '';
  SCALES.forEach((s) => sel.append(el('option', { value: s }, '1:' + s)));
  if (!SCALES.includes(cur)) sel.append(el('option', { value: cur }, `1:${fmt(cur, 1)} (kalibriert)`));
  sel.value = cur;
}
function renderPagebar() {
  const pb = $('#pagebar');
  pb.innerHTML = '';
  if (!bg.type) return;
  const btn = (ic, title, fn) => el('button', { title, html: icon(ic), onclick: fn });
  if (bg.numPages > 1) {
    pb.append(btn('chevl', 'Vorherige Seite', () => state.curPage > 0 && showPage(state.curPage - 1)),
      el('span', {}, `Seite ${state.curPage + 1} / ${bg.numPages}`),
      btn('chevr', 'Nächste Seite', () => state.curPage < bg.numPages - 1 && showPage(state.curPage + 1)), el('i'));
  }
  const c = () => ({ x: cv.clientWidth / 2, y: cv.clientHeight / 2 });
  pb.append(btn('minus', 'Verkleinern (−)', () => zoomAt(c(), 0.8)), btn('fit', 'Ganze Seite (F)', () => { fit(); draw(); renderStatus(); scheduleSharp(); }),
    btn('plus', 'Vergrößern (+)', () => zoomAt(c(), 1.25)));
}

// ============================================================ Dateien: Plan / Projekt / Autosave
async function openPlanFile(file) {
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const isPdf = /pdf$/i.test(file.type) || /\.pdf$/i.test(file.name);
    if (!isPdf && !/^image\//.test(file.type)) { toast('Bitte eine PDF- oder Bilddatei (PNG/JPG) wählen.', 'err'); return; }
    state.curPage = 0;
    await setBackground(isPdf ? 'pdf' : 'image', bytes, file.name, file.type);
    if (!state.project.name) { state.project.name = file.name.replace(/\.[^.]+$/, ''); $('#projName').value = state.project.name; renderSide(); }
    commit();
    toast(isPdf ? `Plan geladen (${bg.numPages} Seite${bg.numPages > 1 ? 'n' : ''}). Maßstab unten prüfen!` : 'Bild geladen – bitte Maßstab kalibrieren (M).', 'ok');
  } catch (e) { console.error(e); toast('Die Datei konnte nicht geladen werden: ' + e.message, 'err'); }
}
function b64encode(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function b64decode(str) {
  const bin = atob(str), a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return a;
}
let driveProj = null; // zuletzt aus Google Drive geladene / dort gespeicherte Projektdatei
function projectBlob() {
  const data = {
    app: 'PrePipe', version: 1, saved: new Date().toISOString(), state,
    bg: bg.type ? { type: bg.type, name: bg.name, mime: bg.mime, data: bg.bytes ? b64encode(bg.bytes) : null } : null
  };
  return new Blob([JSON.stringify(data)], { type: 'application/json' });
}
function saveProject() {
  downloadBlob(projectBlob(), safeName(state.project.name) + '.prepipe.json');
  toast('Projekt gespeichert (inkl. Plan).', 'ok');
}
async function loadProjectData(data, quiet) {
  if (!data || data.app !== 'PrePipe' || !data.state) throw new Error('Keine gültige PrePipe-Projektdatei.');
  state = normalizeState(data.state);
  driveProj = null;
  ui.sel = null; ui.selA = null; ui.adraw = null; ui.drawing = null; ui.lastUsed = {};
  $('#projName').value = state.project.name;
  if (data.bg && data.bg.type) {
    const bytes = data.bg.bytes || (data.bg.data ? b64decode(data.bg.data) : null);
    await setBackground(data.bg.type, bytes, data.bg.name, data.bg.mime);
  } else { bg.type = null; $('#welcome').hidden = false; refreshAll(); }
  resetHistory(); setTool('select');
  if (!quiet) toast('Projekt geladen.', 'ok');
}
async function openProjectFile(file) {
  try { await loadProjectData(JSON.parse(await file.text())); }
  catch (e) { console.error(e); toast('Projekt konnte nicht geladen werden: ' + e.message, 'err'); }
}
async function newProject() {
  if (state.segments.length || bg.type) {
    const ok = await dialog({ title: 'Neues Projekt', text: 'Das aktuelle Projekt wird geschlossen. Nicht gespeicherte Änderungen gehen verloren.', okText: 'Neues Projekt' });
    if (!ok) return;
  }
  state = freshState(); ui.sel = null; ui.drawing = null; ui.lastUsed = {}; driveProj = null; ui.selA = null; ui.adraw = null;
  bg.type = null; bg.bytes = null; bg.pdf = null; bg.page = null; bg.base = null; bg.sharp = null; bg.name = '';
  $('#projName').value = ''; $('#welcome').hidden = false;
  bgDirty = true; resetHistory(); setTool('select'); refreshAll(); scheduleAutosave();
}

// --- Autosave in IndexedDB (letzte Sitzung wird beim Start wiederhergestellt)
let bgDirty = false, saveTimer = null;
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('prepipe', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function idbSet(key, val) {
  const db = await idb();
  return new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(val, key); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
}
async function idbGet(key) {
  const db = await idb();
  return new Promise((res, rej) => { const r = db.transaction('kv').objectStore('kv').get(key); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
function scheduleAutosave() { clearTimeout(saveTimer); saveTimer = setTimeout(autosave, 900); }
async function autosave() {
  try {
    await idbSet('state', snapshot());
    if (bgDirty) { bgDirty = false; await idbSet('bg', bg.type ? { type: bg.type, name: bg.name, mime: bg.mime, bytes: bg.bytes } : null); }
  } catch (e) { /* Autosave nicht verfügbar – Speichern über Datei bleibt möglich */ }
}
async function restoreSession() {
  try {
    const s = await idbGet('state');
    if (!s) return false;
    const b = await idbGet('bg');
    const st = JSON.parse(s);
    if (!b && !(st.segments && st.segments.length)) return false;
    await loadProjectData({ app: 'PrePipe', state: st, bg: b }, true);
    bgDirty = false;
    toast('Letzte Sitzung wiederhergestellt.', 'ok');
    return true;
  } catch (e) { console.warn(e); return false; }
}

// ============================================================ Start
function init() {
  initPdfWorker();
  buildTools();
  const setBtn = (id, ic, text) => { $(id).innerHTML = icon(ic) + (text ? `<span>${text}</span>` : ''); };
  setBtn('#btnNew', 'plus', 'Neu'); setBtn('#btnOpenPlan', 'plan', 'Plan öffnen'); setBtn('#btnOpenProj', 'folder', 'Projekt öffnen');
  setBtn('#btnSave', 'save', 'Speichern'); setBtn('#btnUndo', 'undo'); setBtn('#btnRedo', 'redo');
  setBtn('#btnPlanPdf', 'download', 'Plan-PDF'); setBtn('#btnPlanPng', 'image', 'Bild'); setBtn('#btnExcel', 'table', 'Excel-Export');
  setBtn('#btnTheme', 'moon'); setBtn('#tpToggle', 'chevd');

  $('#btnNew').onclick = newProject;
  $('#btnOpenPlan').onclick = $('#wOpenPlan').onclick = () => $('#filePlan').click();
  $('#btnOpenProj').onclick = $('#wOpenProj').onclick = () => $('#fileProj').click();
  $('#wBlank').onclick = async () => { state.curPage = 0; await setBackground('blank', null, ''); commit(); };
  $('#filePlan').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) openPlanFile(f); };
  $('#fileProj').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) openProjectFile(f); };
  $('#btnSave').onclick = saveProject;
  $('#btnUndo').onclick = () => undoRedo(-1);
  $('#btnRedo').onclick = () => undoRedo(1);
  $('#btnExcel').onclick = () => exportExcel();
  $('#btnPlanPdf').onclick = () => exportPlan('pdf');
  $('#btnPlanPng').onclick = () => exportPlan('png');
  $('#btnTheme').onclick = () => {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem('prepipe-theme', t); } catch (e) { /* egal */ }
  };
  try { const t = localStorage.getItem('prepipe-theme'); if (t) document.documentElement.dataset.theme = t; } catch (e) { /* egal */ }

  $('#projName').addEventListener('input', (e) => { state.project.name = e.target.value; if (ui.tab === 'proj') renderSide(); });
  $('#projName').addEventListener('change', commit);
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => { ui.tab = t.dataset.tab; renderSide(); }));
  $('#tpToggle').onclick = () => { $('#tablepanel').classList.toggle('collapsed'); };
  $('#stOrtho').onclick = () => { state.settings.ortho = !state.settings.ortho; renderStatus(); scheduleAutosave(); };
  $('#stSnap').onclick = () => { state.settings.snap = !state.settings.snap; renderStatus(); scheduleAutosave(); };
  $('#scaleSel').onchange = (e) => { state.pages[state.curPage] = { scale: Number(e.target.value) }; commit(); refreshAll(); };

  const stage = $('#stage');
  ['dragenter', 'dragover'].forEach((n) => stage.addEventListener(n, (e) => { e.preventDefault(); stage.classList.add('dragover'); }));
  ['dragleave', 'drop'].forEach((n) => stage.addEventListener(n, (e) => { e.preventDefault(); stage.classList.remove('dragover'); }));
  stage.addEventListener('drop', (e) => {
    const f = e.dataTransfer.files[0];
    if (!f) return;
    if (/\.json$|\.prepipe$/i.test(f.name)) openProjectFile(f); else openPlanFile(f);
  });
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => e.preventDefault());
  new ResizeObserver(resize).observe(stage);

  resetHistory(); setTool('select'); refreshAll();
  restoreSession();
}
