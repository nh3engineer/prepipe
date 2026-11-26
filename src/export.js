/* PrePipe – Exporte: Excel (alle Parameter) und Plan (PDF / PNG) */
'use strict';

const NOTICE = 'VORAUSLEGUNG – Die Werte dienen der Vordimensionierung und ersetzen keine Rohrnetz- bzw. Kanalnetzberechnung der Ausführungsplanung.';
const deDate = (iso) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(iso || ''); return m ? `${m[3]}.${m[2]}.${m[1]}` : (iso || ''); };
const rnd = (x, d) => (x == null || !isFinite(x)) ? null : Math.round(x * Math.pow(10, d)) / Math.pow(10, d);
const FLOW_MODES = { power: 'Leistung', flow: 'Volumenstrom', sum: 'Summe aus Teilstrecken' };
const sumNames = (s) => (s.sumIds || []).map((id) => (state.segments.find((x) => x.id === id) || {}).name).filter(Boolean).join(', ');

// Spalten: h = Überschrift, w = Breite, v = Wert(seg, res), f = Zahlenformat, sum = Summenzeile
const PIPE_COLS = [
  { h: 'Nr.', w: 9, v: (s) => s.name },
  { h: 'Bemerkung', w: 20, v: (s) => s.desc || '' },
  { h: 'System', w: 15, v: (s) => CAT_NAMES.pipe[s.cat] },
  { h: 'Leitungstyp', w: 28, v: (s) => sysOf(s).name },
  { h: 'Plan-Seite', w: 8, v: (s) => s.page + 1 },
  { h: 'Medium', w: 20, v: (s) => PP.MEDIA[s.medium] ? PP.MEDIA[s.medium].name : s.medium },
  { h: 'Glykol-anteil [Vol.-%]', w: 10, v: (s, r) => (r.fluid.type === 'glycol' ? s.conc : null), f: '0' },
  { h: 'Gefrierpunkt [°C]', w: 10, v: (s, r) => (r.fluid.freeze != null ? rnd(r.fluid.freeze, 1) : null), f: '0.0' },
  { h: 'VL-Temperatur [°C]', w: 11, v: (s, r) => (r.fluid.tVL != null ? r.fluid.tVL : null), f: '0.0' },
  { h: 'RL-Temperatur [°C]', w: 11, v: (s, r) => (r.fluid.tRL != null ? r.fluid.tRL : null), f: '0.0' },
  { h: 'Spreizung ΔT [K]', w: 10, v: (s, r) => (r.fluid.type === 'ref' ? null : rnd(r.fluid.dT, 2)), f: '0.0' },
  { h: 'Verdampfung t₀ [°C]', w: 11, v: (s, r) => (r.fluid.type === 'ref' ? r.fluid.t0 : null), f: '0.0' },
  { h: 'Kondensation tc [°C]', w: 11, v: (s, r) => (r.fluid.type === 'ref' ? r.fluid.tc : null), f: '0.0' },
  { h: 'p₀ [bar abs.]', w: 9, v: (s, r) => (r.fluid.type === 'ref' ? rnd(r.fluid.p0, 3) : null), f: '0.00' },
  { h: 'pc [bar abs.]', w: 9, v: (s, r) => (r.fluid.type === 'ref' ? rnd(r.fluid.pc, 3) : null), f: '0.00' },
  { h: 'Überhitzung [K]', w: 10, v: (s, r) => (r.fluid.type === 'ref' ? r.fluid.sh : null), f: '0.0' },
  { h: 'Δh Verdampfer [kJ/kg]', w: 11, v: (s, r) => (r.fluid.type === 'ref' ? rnd(r.fluid.dh, 1) : null), f: '0.0' },
  { h: 'Dichte [kg/m³]', w: 10, v: (s, r) => rnd(r.fluid.rho, 3), f: '0.00' },
  { h: 'Spez. Wärme-kapazität [kJ/(kg·K)]', w: 13, v: (s, r) => (r.fluid.cp ? rnd(r.fluid.cp / 1000, 3) : null), f: '0.000' },
  { h: 'Kin. Viskosität [mm²/s]', w: 12, v: (s, r) => rnd(r.fluid.eta / r.fluid.rho * 1e6, 3), f: '0.000' },
  { h: 'Eingabeart', w: 22, v: (s) => FLOW_MODES[s.flowMode] },
  { h: 'Summe aus', w: 16, v: (s) => (s.flowMode === 'sum' ? sumNames(s) : '') },
  { h: 'Leistung [kW]', w: 11, v: (s, r) => rnd(r.Q, 2), f: '#,##0.00' },
  { h: 'Massenstrom [kg/h]', w: 12, v: (s, r) => rnd(r.m, 1), f: '#,##0' },
  { h: 'Volumenstrom [m³/h]', w: 12, v: (s, r) => rnd(r.V, 3), f: '#,##0.000' },
  { h: 'Volumenstrom [l/s]', w: 12, v: (s, r) => rnd(r.V / 3.6, 3), f: '#,##0.000' },
  { h: 'Rohrart', w: 34, v: (s, r) => r.seriesName },
  { h: 'Rauigkeit k [mm]', w: 10, v: (s, r) => r.k, f: '0.0000' },
  { h: 'Nennweite / Dimension', w: 13, v: (s, r) => r.dim, bold: true },
  { h: 'Außen-Ø [mm]', w: 9, v: (s, r) => r.size.da, f: '0.0' },
  { h: 'Wanddicke [mm]', w: 9, v: (s, r) => r.size.s, f: '0.0' },
  { h: 'Innen-Ø [mm]', w: 9, v: (s, r) => r.di, f: '0.0' },
  { h: 'Dimensionierung', w: 14, v: (s, r) => (r.auto ? 'automatisch' : 'manuell') },
  { h: 'Geschwindigkeit v [m/s]', w: 13, v: (s, r) => rnd(r.v, 3), f: '0.00' },
  { h: 'v max [m/s]', w: 9, v: (s) => s.vMax || null, f: '0.00' },
  { h: 'Druckgefälle R [Pa/m]', w: 12, v: (s, r) => rnd(r.R, 1), f: '#,##0.0' },
  { h: 'R max [Pa/m]', w: 9, v: (s) => s.rMax || null, f: '#,##0' },
  { h: 'Reynolds-Zahl', w: 11, v: (s, r) => rnd(r.Re, 0), f: '#,##0' },
  { h: 'Rohrreibungs-zahl λ', w: 11, v: (s, r) => rnd(r.lambda, 4), f: '0.0000' },
  { h: 'Länge Plan [m]', w: 10, v: (s, r) => rnd(r.Lplan, 2), f: '#,##0.00', sum: true },
  { h: 'Zusatzlänge [m]', w: 10, v: (s) => s.extraLen || 0, f: '#,##0.00', sum: true },
  { h: 'Länge gesamt [m]', w: 10, v: (s, r) => rnd(r.L, 2), f: '#,##0.00', sum: true },
  { h: 'Δp Rohrreibung [Pa]', w: 12, v: (s, r) => rnd(r.dpR, 0), f: '#,##0' },
  { h: 'Zuschlag Einzelwid. [%]', w: 11, v: (s) => s.zeta || 0, f: '0' },
  { h: 'Δp gesamt [Pa]', w: 11, v: (s, r) => rnd(r.dpTot, 0), f: '#,##0' },
  { h: 'Δp als Sättigungs-temp. [K]', w: 12, v: (s, r) => rnd(r.dTsat, 3), f: '0.00' },
  { h: 'Rohrinhalt [l]', w: 10, v: (s, r) => rnd(r.volume, 1), f: '#,##0.0', sum: true },
  { h: 'Linientyp', w: 15, v: (s) => DASH_NAMES[s.dash] },
  { h: 'Linienstärke [pt]', w: 9, v: (s) => s.width, f: '0.0' },
  { h: 'Farbe', w: 10, v: (s) => s.color.toUpperCase(), color: true },
  { h: 'Beschriftung (Zusatztext)', w: 24, v: (s) => s.label.text || '' },
  { h: 'Hinweis', w: 40, v: (s, r) => r.warn || (r.noFlow ? 'Kein Volumenstrom' : ''), warn: true }
];
const DUCT_COLS = [
  { h: 'Nr.', w: 9, v: (s) => s.name },
  { h: 'Bemerkung', w: 20, v: (s) => s.desc || '' },
  { h: 'System', w: 13, v: (s) => CAT_NAMES.duct[s.cat] },
  { h: 'Leitungstyp', w: 16, v: (s) => sysOf(s).name },
  { h: 'Plan-Seite', w: 8, v: (s) => s.page + 1 },
  { h: 'Luft-temperatur [°C]', w: 11, v: (s) => s.airTemp, f: '0.0' },
  { h: 'Luftdichte [kg/m³]', w: 10, v: (s, r) => rnd(r.fluid.rho, 3), f: '0.000' },
  { h: 'Eingabeart', w: 22, v: (s) => FLOW_MODES[s.flowMode] },
  { h: 'Summe aus', w: 16, v: (s) => (s.flowMode === 'sum' ? sumNames(s) : '') },
  { h: 'Volumenstrom [m³/h]', w: 12, v: (s, r) => rnd(r.V, 1), f: '#,##0' },
  { h: 'Volumenstrom [l/s]', w: 12, v: (s, r) => rnd(r.V / 3.6, 1), f: '#,##0.0' },
  { h: 'Querschnitts-form', w: 12, v: (s, r) => (r.shape === 'rect' ? 'rechteckig' : 'rund') },
  { h: 'Material', w: 20, v: (s) => (PP.DUCT_MATERIALS[s.material] || {}).name || '' },
  { h: 'Rauigkeit k [mm]', w: 10, v: (s, r) => rnd(r.k, 3), f: '0.00' },
  { h: 'Dimension [mm]', w: 14, v: (s, r) => r.dim, bold: true },
  { h: 'Breite [mm]', w: 9, v: (s, r) => r.w, f: '0' },
  { h: 'Höhe [mm]', w: 9, v: (s, r) => r.h, f: '0' },
  { h: 'Durch-messer [mm]', w: 9, v: (s, r) => r.d, f: '0' },
  { h: 'Hydr. Durchmesser [mm]', w: 12, v: (s, r) => rnd(r.dh, 0), f: '0' },
  { h: 'Querschnitt [m²]', w: 11, v: (s, r) => rnd(r.A, 4), f: '0.0000' },
  { h: 'Dimensionierung', w: 14, v: (s, r) => (r.auto ? 'automatisch' : 'manuell') },
  { h: 'Max. Höhe [mm]', w: 9, v: (s, r) => (r.shape === 'rect' && r.auto && s.hMax > 0 ? s.hMax : null), f: '0' },
  { h: 'Max. Breite [mm]', w: 9, v: (s, r) => (r.shape === 'rect' && r.auto && s.wMax > 0 ? s.wMax : null), f: '0' },
  { h: 'Max. Seiten-verhältnis', w: 10, v: (s, r) => (r.shape === 'rect' && r.auto ? s.ratioMax : null), f: '0.0' },
  { h: 'Geschwindigkeit v [m/s]', w: 13, v: (s, r) => rnd(r.v, 3), f: '0.00' },
  { h: 'v max [m/s]', w: 9, v: (s) => s.vMax || null, f: '0.00' },
  { h: 'Druckgefälle R [Pa/m]', w: 12, v: (s, r) => rnd(r.R, 3), f: '0.00' },
  { h: 'R max [Pa/m]', w: 9, v: (s) => s.rMax || null, f: '0.00' },
  { h: 'Dyn. Druck [Pa]', w: 9, v: (s, r) => rnd(r.pdyn, 2), f: '0.0' },
  { h: 'Reynolds-Zahl', w: 11, v: (s, r) => rnd(r.Re, 0), f: '#,##0' },
  { h: 'Reibungszahl λ', w: 10, v: (s, r) => rnd(r.lambda, 4), f: '0.0000' },
  { h: 'Länge Plan [m]', w: 10, v: (s, r) => rnd(r.Lplan, 2), f: '#,##0.00', sum: true },
  { h: 'Zusatzlänge [m]', w: 10, v: (s) => s.extraLen || 0, f: '#,##0.00', sum: true },
  { h: 'Länge gesamt [m]', w: 10, v: (s, r) => rnd(r.L, 2), f: '#,##0.00', sum: true },
  { h: 'Δp Reibung [Pa]', w: 11, v: (s, r) => rnd(r.dpR, 2), f: '#,##0.0' },
  { h: 'Zuschlag Einzelwid. [%]', w: 11, v: (s) => s.zeta || 0, f: '0' },
  { h: 'Δp gesamt [Pa]', w: 11, v: (s, r) => rnd(r.dpTot, 2), f: '#,##0.0' },
  { h: 'Kanal-oberfläche [m²]', w: 11, v: (s, r) => rnd(r.surface, 2), f: '#,##0.00', sum: true },
  { h: 'Linientyp', w: 15, v: (s) => DASH_NAMES[s.dash] },
  { h: 'Linienstärke [pt]', w: 9, v: (s) => s.width, f: '0.0' },
  { h: 'Farbe', w: 10, v: (s) => s.color.toUpperCase(), color: true },
  { h: 'Beschriftung (Zusatztext)', w: 24, v: (s) => s.label.text || '' },
  { h: 'Hinweis', w: 40, v: (s, r) => r.warn || (r.noFlow ? 'Kein Volumenstrom' : ''), warn: true }
];

const XL = { orange: 'FFF59F00', dark: 'FF0F1924', zebra: 'FFF4F6F9', line: 'FFD5DBE3', warn: 'FFB93800' };
const thin = { style: 'thin', color: { argb: XL.line } };
const fill = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });

function sheetHead(ws, title, nCols) {
  const p = state.project;
  ws.mergeCells(1, 1, 1, nCols);
  const c1 = ws.getCell(1, 1);
  c1.value = title; c1.font = { bold: true, size: 16, color: { argb: 'FF2B1B00' } }; c1.fill = fill(XL.orange);
  c1.alignment = { vertical: 'middle', indent: 1 }; ws.getRow(1).height = 32;
  ws.mergeCells(2, 1, 2, nCols);
  ws.getCell(2, 1).value = `Projekt: ${p.name || '–'}      Projekt-Nr.: ${p.number || '–'}      Bearbeiter: ${p.author || '–'}      Datum: ${deDate(p.date)}      Plan: ${bg.name || '–'}`;
  ws.getCell(2, 1).font = { bold: true, size: 11 }; ws.getCell(2, 1).alignment = { vertical: 'middle', indent: 1 }; ws.getRow(2).height = 22;
  ws.mergeCells(3, 1, 3, nCols);
  ws.getCell(3, 1).value = NOTICE;
  ws.getCell(3, 1).font = { italic: true, size: 10, color: { argb: XL.warn } }; ws.getCell(3, 1).alignment = { vertical: 'middle', indent: 1 };
  ws.pageSetup = { orientation: 'landscape', paperSize: 8, fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.4, right: 0.4, top: 0.7, bottom: 0.6, header: 0.3, footer: 0.3 } };
  const pn = (p.name || 'Projekt').replace(/&/g, '&&');
  ws.headerFooter.oddHeader = `&L&B&14VORAUSLEGUNG&C&B${pn}&R${deDate(p.date)}`;
  ws.headerFooter.oddFooter = '&LPrePipe – Vorauslegung, keine Ausführungsplanung&RSeite &P / &N';
}
function headRow(ws, rowNo, titles) {
  const row = ws.getRow(rowNo);
  titles.forEach((t, i) => {
    const c = row.getCell(i + 1);
    c.value = t; c.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 }; c.fill = fill(XL.dark);
    c.alignment = { wrapText: true, vertical: 'middle', horizontal: 'center' };
    c.border = { left: { style: 'thin', color: { argb: 'FF2A3A4D' } } };
  });
  row.height = 44;
}

function buildDataSheet(wb, name, title, cols, segs) {
  const ws = wb.addWorksheet(name, { properties: { tabColor: { argb: XL.orange } } });
  sheetHead(ws, title, cols.length);
  const H = 5;
  headRow(ws, H, cols.map((c) => c.h));
  cols.forEach((c, i) => { ws.getColumn(i + 1).width = c.w; });
  segs.forEach((s, n) => {
    const r = results[s.id], row = ws.getRow(H + 1 + n);
    cols.forEach((c, i) => {
      const cell = row.getCell(i + 1), v = c.v(s, r);
      cell.value = (v === undefined || v === null) ? null : v;
      if (c.f && typeof v === 'number') cell.numFmt = c.f;
      cell.border = { bottom: thin, left: thin };
      cell.alignment = { vertical: 'middle', horizontal: typeof v === 'number' ? 'right' : 'left' };
      if (n % 2) cell.fill = fill(XL.zebra);
      if (c.bold || i === 0) cell.font = { bold: true };
      if (c.warn && v) cell.font = { color: { argb: XL.warn }, bold: true };
      if (c.color) {
        cell.fill = fill('FF' + s.color.slice(1).toUpperCase());
        const [rr, gg, bb] = [1, 3, 5].map((k) => parseInt(s.color.substr(k, 2), 16));
        cell.font = { color: { argb: (rr * 0.299 + gg * 0.587 + bb * 0.114) > 150 ? 'FF000000' : 'FFFFFFFF' }, size: 9 };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      }
    });
  });
  const last = H + segs.length;
  if (segs.length) {
    const sr = ws.getRow(last + 1);
    sr.getCell(1).value = 'Summe';
    cols.forEach((c, i) => {
      const cell = sr.getCell(i + 1);
      cell.font = { bold: true }; cell.border = { top: { style: 'medium', color: { argb: XL.dark } } };
      if (c.sum) {
        const L = ws.getColumn(i + 1).letter;
        cell.value = { formula: `SUM(${L}${H + 1}:${L}${last})`, result: rnd(segs.reduce((a, s) => a + (c.v(s, results[s.id]) || 0), 0), 2) };
        cell.numFmt = c.f;
      }
    });
    ws.autoFilter = { from: { row: H, column: 1 }, to: { row: last, column: cols.length } };
  } else {
    ws.getCell(H + 1, 1).value = 'Keine Teilstrecken vorhanden.';
    ws.getCell(H + 1, 1).font = { italic: true, color: { argb: 'FF667485' } };
  }
  ws.views = [{ state: 'frozen', xSplit: 1, ySplit: H }];
  ws.pageSetup.printTitlesRow = `${H}:${H}`;
  return ws;
}

function buildSummarySheet(wb) {
  const ws = wb.addWorksheet('Zusammenstellung', { properties: { tabColor: { argb: XL.orange } } });
  sheetHead(ws, 'VORAUSLEGUNG – Zusammenstellung (Massenauszug)', 7);
  [36, 18, 16, 14, 16, 16, 14].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  let row = 5;
  const section = (title, heads, rows, fmts) => {
    ws.getCell(row, 1).value = title; ws.getCell(row, 1).font = { bold: true, size: 12 }; row++;
    headRow(ws, row, heads); ws.getRow(row).height = 30; row++;
    if (!rows.length) { ws.getCell(row, 1).value = '–'; row++; }
    rows.forEach((r, n) => {
      r.forEach((v, i) => {
        const c = ws.getCell(row, i + 1);
        c.value = v; c.border = { bottom: thin }; if (fmts[i] && typeof v === 'number') c.numFmt = fmts[i];
        if (n % 2) c.fill = fill(XL.zebra);
      });
      row++;
    });
    row += 2;
  };
  const group = (kind, keyFn, rowFn) => {
    const map = new Map();
    state.segments.filter((s) => s.kind === kind).forEach((s) => {
      const r = results[s.id], k = keyFn(s, r);
      if (!map.has(k)) map.set(k, { s, r, L: 0, x: 0, n: 0 });
      const g = map.get(k);
      g.L += r.L; g.x += kind === 'pipe' ? r.volume : r.surface; g.n++;
    });
    return Array.from(map.values()).sort((a, b) => rowFn(a)[0].localeCompare(rowFn(b)[0]) || (kind === 'pipe' ? a.r.di - b.r.di : a.r.A - b.r.A)).map(rowFn);
  };
  section('Rohrleitungen', ['Rohrart', 'Dimension', 'da × s [mm]', 'Innen-Ø [mm]', 'Länge gesamt [m]', 'Rohrinhalt [l]', 'Anzahl Teilstrecken'],
    group('pipe', (s, r) => s.series + '|' + r.dim, (g) => [g.r.seriesName, g.r.dim, `${fmtIn(g.r.size.da)} × ${fmtIn(g.r.size.s)}`, g.r.di, rnd(g.L, 2), rnd(g.x, 1), g.n]),
    [null, null, null, '0.0', '#,##0.00', '#,##0.0', '0']);
  section('Lüftungskanäle', ['Material', 'Dimension [mm]', 'Form', 'Querschnitt [m²]', 'Länge gesamt [m]', 'Oberfläche [m²]', 'Anzahl Teilstrecken'],
    group('duct', (s, r) => s.material + '|' + r.dim, (g) => [(PP.DUCT_MATERIALS[g.s.material] || {}).name || '', g.r.dim, g.r.shape === 'rect' ? 'rechteckig' : 'rund', rnd(g.r.A, 4), rnd(g.L, 2), rnd(g.x, 2), g.n]),
    [null, null, null, '0.0000', '#,##0.00', '#,##0.00', '0']);
}

function buildProjectSheet(wb) {
  const ws = wb.addWorksheet('Projekt & Grundlagen', { properties: { tabColor: { argb: XL.orange } } });
  sheetHead(ws, 'VORAUSLEGUNG – Projektdaten und Berechnungsgrundlagen', 3);
  ws.getColumn(1).width = 38; ws.getColumn(2).width = 30; ws.getColumn(3).width = 70;
  const p = state.project, d = state.settings.defaults;
  let row = 5;
  const head = (t) => { row++; const c = ws.getCell(row, 1); c.value = t; c.font = { bold: true, size: 12 }; c.border = { bottom: { style: 'medium', color: { argb: XL.orange } } }; ws.getCell(row, 2).border = c.border; ws.getCell(row, 3).border = c.border; row++; };
  const kv = (k, v, note) => { ws.getCell(row, 1).value = k; ws.getCell(row, 2).value = v; ws.getCell(row, 2).alignment = { horizontal: 'left', wrapText: true }; if (note) { ws.getCell(row, 3).value = note; ws.getCell(row, 3).font = { color: { argb: 'FF667485' } }; } row++; };
  row--; head('Projekt');
  kv('Status', 'VORAUSLEGUNG'); ws.getCell(row - 1, 2).font = { bold: true, color: { argb: XL.warn } };
  kv('Projektname', p.name || '–'); kv('Projekt-Nr.', p.number || '–'); kv('Bearbeiter', p.author || '–'); kv('Datum', deDate(p.date));
  kv('Notiz', p.notes || ''); kv('Plandatei', bg.name || '–');
  for (let i = 0; i < Math.max(1, bg.numPages); i++) kv(`Maßstab Seite ${i + 1}`, '1 : ' + fmt(pageScale(i), Number.isInteger(pageScale(i)) ? 0 : 1), state.pages[i] && state.pages[i].calibrated ? 'über Referenzstrecke kalibriert' : '');
  kv('Export erstellt', new Date().toLocaleString('de-DE'));
  head('Vorgabewerte Dimensionierung');
  kv('Rohr – Hauptleitung', `v ≤ ${fmt(d.pipe.main.v, 2)} m/s, R ≤ ${fmt(d.pipe.main.R, 0)} Pa/m`);
  kv('Rohr – Nebenleitung', `v ≤ ${fmt(d.pipe.branch.v, 2)} m/s, R ≤ ${fmt(d.pipe.branch.R, 0)} Pa/m`);
  kv('Kanal – Hauptkanal', `v ≤ ${fmt(d.duct.main.v, 2)} m/s, R ≤ ${fmt(d.duct.main.R, 2)} Pa/m`);
  kv('Kanal – Nebenkanal', `v ≤ ${fmt(d.duct.branch.v, 2)} m/s, R ≤ ${fmt(d.duct.branch.R, 2)} Pa/m`);
  kv('Hinweis', 'Je Teilstrecke gelten die in den Datenblättern ausgewiesenen Grenzwerte (v max, R max).');
  head('Berechnungsgrundlagen');
  kv('Dimensionierung', 'Kleinste Dimension, die v max und R max einhält', 'Bei „manuell“ wird die festgelegte Dimension nachgerechnet.');
  kv('Rohrreibung', 'R = λ / d · ρ / 2 · v²', 'λ laminar = 64/Re (Re < 2320), turbulent nach Colebrook-White');
  kv('Kanäle rechteckig', 'hydraulischer Durchmesser dh = 2·B·H / (B + H)', 'Geschwindigkeit bezogen auf den tatsächlichen Querschnitt');
  kv('Einzelwiderstände', 'prozentualer Zuschlag auf die Rohrreibung', 'Δp gesamt = R · L · (1 + Zuschlag)');
  kv('Volumenstrom aus Leistung', 'V̇ = Q / (ρ · cp · ΔT)', 'ΔT = |VL − RL|, Stoffwerte bei der Mitteltemperatur');
  kv('Kältemittel', 'ṁ = Q₀ / (h″(t₀) − h′(tc))', 'Sättigungszustand ohne Unterkühlung; Saugleitung bei t₀, Heißgas- und Flüssigkeitsleitung bei tc; Überhitzung über ideale Gasgleichung');
  kv('Stoffwerte', 'Wasser, Glykolgemische (Vol.-%), CO₂, Ammoniak, Propan', 'Dampfdrucktafeln und Glykol-Stoffwerte aus CoolProp, linear interpoliert');
  kv('Längen', 'aus dem Plan (Maßstab) zzgl. Zusatzlänge je Teilstrecke', 'Steig- und Fallstrecken über die Zusatzlänge berücksichtigen.');
  row++;
  ws.mergeCells(row, 1, row, 3);
  ws.getCell(row, 1).value = NOTICE; ws.getCell(row, 1).font = { bold: true, color: { argb: XL.warn } }; ws.getCell(row, 1).alignment = { wrapText: true, vertical: 'middle' };
  ws.getRow(row).height = 34;
}

/** Textmarkierungen aus dem Plan (Schreibmaschine, Textfeld, Beschreibung) */
function buildNotesSheet(wb) {
  const notes = (state.annots || []).filter((a) => A_TEXT.includes(a.type) && String(a.text || '').trim());
  if (!notes.length) return;
  const ws = wb.addWorksheet('Anmerkungen', { properties: { tabColor: { argb: XL.orange } } });
  sheetHead(ws, 'VORAUSLEGUNG – Anmerkungen im Plan', 4);
  headRow(ws, 5, ['Nr.', 'Plan-Seite', 'Art', 'Text']); ws.getRow(5).height = 26;
  [8, 12, 20, 110].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  notes.sort((a, b) => a.page - b.page).forEach((a, i) => {
    [i + 1, a.page + 1, A_TYPES[a.type], a.text.trim()].forEach((v, c) => {
      const cell = ws.getCell(6 + i, c + 1);
      cell.value = v; cell.border = { bottom: thin }; cell.alignment = { vertical: 'top', wrapText: c === 3 };
    });
  });
}

/** Dampfdrucktafeln der im Projekt verwendeten Kältemittel */
function buildSatSheets(wb) {
  const used = Array.from(new Set(state.segments.filter(isRef).map((s) => s.medium)));
  used.forEach((key) => {
    const d = PP.SAT[key];
    const ws = wb.addWorksheet('Dampfdrucktafel ' + ({ co2: 'CO2', nh3: 'NH3', propane: 'Propan' }[key] || key), { properties: { tabColor: { argb: XL.orange } } });
    sheetHead(ws, 'VORAUSLEGUNG – Dampfdrucktafel ' + d.name, 8);
    headRow(ws, 5, ['t [°C]', 'p abs. [bar]', 'p Überdruck [bar]', 'ρ′ Flüssigkeit [kg/m³]', 'ρ″ Dampf [kg/m³]', 'h′ [kJ/kg]', 'h″ [kJ/kg]', 'r [kJ/kg]']);
    const fm = ['0', '0.000', '0.00', '0.0', '0.000', '0.0', '0.0', '0.0'];
    d.T.forEach((t, i) => {
      [t, d.p[i], rnd(d.p[i] - 1.01325, 3), d.rl[i], d.rv[i], d.hl[i], d.hv[i], rnd(d.hv[i] - d.hl[i], 2)].forEach((v, c) => {
        const cell = ws.getCell(6 + i, c + 1);
        cell.value = v; cell.numFmt = fm[c]; cell.border = { bottom: thin }; if (i % 2) cell.fill = fill(XL.zebra);
      });
    });
    for (let c = 1; c <= 8; c++) ws.getColumn(c).width = 16;
    ws.views = [{ state: 'frozen', ySplit: 5 }];
  });
}

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
async function buildExcelBlob() {
    recompute();
    const wb = new ExcelJS.Workbook();
    wb.creator = 'PrePipe'; wb.created = new Date(); wb.title = 'Vorauslegung ' + (state.project.name || '');
    wb.subject = 'Vorauslegung'; wb.keywords = 'Vorauslegung';
    buildDataSheet(wb, 'Rohrleitungen', 'VORAUSLEGUNG – Rohrleitungen', PIPE_COLS, state.segments.filter((s) => s.kind === 'pipe'));
    buildDataSheet(wb, 'Lüftungskanäle', 'VORAUSLEGUNG – Lüftungskanäle', DUCT_COLS, state.segments.filter((s) => s.kind === 'duct'));
    buildSummarySheet(wb);
    buildSatSheets(wb);
    buildNotesSheet(wb);
    buildProjectSheet(wb);
    return new Blob([await wb.xlsx.writeBuffer()], { type: XLSX_MIME });
}
async function exportExcel() {
  try {
    const blob = await buildExcelBlob();
    const name = `Vorauslegung_${safeName(state.project.name)}_${state.project.date || new Date().toISOString().slice(0, 10)}.xlsx`;
    downloadBlob(blob, name);
    toast(`Excel exportiert: ${name}`, 'ok');
  } catch (e) { console.error(e); toast('Excel-Export fehlgeschlagen: ' + e.message, 'err'); }
}

// ============================================================ Plan-Export
function drawStamp(c, pageIdx, w, h) {
  const used = [];
  state.segments.filter((s) => s.page === pageIdx).forEach((s) => {
    const key = [s.kind, s.system, s.color, s.dash].join('|');
    if (!used.some((u) => u.key === key)) used.push({ key, s });
  });
  const fs = clamp(Math.min(w, h) / 85, 6.5, 30), pad = fs * 0.8, lh = fs * 1.5, p = state.project;
  const lines = [p.name || 'Projekt', [p.number, deDate(p.date), p.author].filter(Boolean).join(' · '),
    'Maßstab 1:' + fmt(pageScale(pageIdx), Number.isInteger(pageScale(pageIdx)) ? 0 : 1)].filter(Boolean);
  c.font = `700 ${fs * 1.35}px ${FONT}`;
  let bw = c.measureText('VORAUSLEGUNG').width;
  c.font = `400 ${fs}px ${FONT}`;
  lines.forEach((l) => { bw = Math.max(bw, c.measureText(l).width); });
  used.forEach((u) => { bw = Math.max(bw, fs * 4.2 + c.measureText(`${sysOf(u.s).name} (${u.s.kind === 'pipe' ? 'Rohr' : 'Kanal'})`).width); });
  bw += pad * 2;
  const bh = pad * 2 + fs * 1.9 + lines.length * lh + (used.length ? fs * 0.8 + used.length * lh : 0);
  const x = fs * 1.2, y = h - bh - fs * 1.2;
  c.fillStyle = 'rgba(255,255,255,.95)'; c.strokeStyle = '#0f1924'; c.lineWidth = fs * 0.08;
  c.beginPath(); c.rect(x, y, bw, bh); c.fill(); c.stroke();
  c.fillStyle = '#f59f00'; c.fillRect(x, y, bw, fs * 0.35);
  c.textBaseline = 'middle'; c.textAlign = 'left';
  let cy = y + pad + fs * 0.95;
  c.fillStyle = '#b45309'; c.font = `700 ${fs * 1.35}px ${FONT}`; c.fillText('VORAUSLEGUNG', x + pad, cy);
  cy += fs * 0.95;
  c.font = `400 ${fs}px ${FONT}`; c.fillStyle = '#111827';
  lines.forEach((l, i) => { cy += lh; c.font = `${i === 0 ? 700 : 400} ${fs}px ${FONT}`; c.fillText(l, x + pad, cy - lh / 2); });
  if (used.length) {
    cy += fs * 0.4; c.strokeStyle = '#cfd6de'; c.lineWidth = fs * 0.06; c.beginPath(); c.moveTo(x + pad, cy); c.lineTo(x + bw - pad, cy); c.stroke(); cy += fs * 0.4;
    used.forEach((u) => {
      cy += lh;
      const lw = Math.max(fs * 0.18, Math.min(u.s.width, fs * 0.3));
      c.strokeStyle = u.s.color; c.lineWidth = lw; c.lineCap = u.s.dash === 'dotted' ? 'round' : 'butt';
      c.setLineDash(dashPattern(u.s.dash, lw)); c.beginPath(); c.moveTo(x + pad, cy - lh / 2); c.lineTo(x + pad + fs * 3.4, cy - lh / 2); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#111827'; c.font = `400 ${fs}px ${FONT}`;
      c.fillText(`${sysOf(u.s).name} (${u.s.kind === 'pipe' ? 'Rohr' : 'Kanal'})`, x + pad + fs * 4.2, cy - lh / 2);
    });
  }
}

async function renderPlanCanvas(pageIdx) {
  let w = bg.w, h = bg.h, page = null;
  if (bg.type === 'pdf') {
    page = await bg.pdf.getPage(pageIdx + 1);
    const vp = page.getViewport({ scale: 1 }); w = vp.width; h = vp.height;
  }
  const s = bg.type === 'image' ? Math.min(1, Math.sqrt(24e6 / (w * h))) : Math.min(200 / 72, Math.sqrt(24e6 / (w * h)));
  const c = document.createElement('canvas');
  c.width = Math.round(w * s); c.height = Math.round(h * s);
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  if (page) await page.render({ canvasContext: x, viewport: page.getViewport({ scale: s }) }).promise;
  else if (bg.type === 'image' && bg.base) x.drawImage(bg.base, 0, 0, c.width, c.height);
  x.setTransform(s, 0, 0, s, 0, 0);
  const keepBoxes = labelBoxes;
  drawOverlay(x, s, { page: pageIdx, interactive: false, minPx: 1 });
  labelBoxes = keepBoxes;
  drawStamp(x, pageIdx, w, h);
  return { canvas: c, w, h };
}

async function exportPlan(kind) {
  if (!bg.type) { toast('Bitte zuerst einen Plan öffnen.', 'err'); return; }
  try {
    recompute();
    const base = `Vorauslegung_${safeName(state.project.name)}`;
    if (kind === 'png') {
      const r = await renderPlanCanvas(state.curPage);
      const blob = await new Promise((res) => r.canvas.toBlob(res, 'image/png'));
      downloadBlob(blob, `${base}_Seite${state.curPage + 1}.png`);
      toast('Plan als Bild exportiert.', 'ok'); return;
    }
    toast('Plan-PDF wird erstellt …');
    await new Promise((r) => setTimeout(r, 30));
    downloadBlob(await buildPlanPdfBlob(), base + '_Plan.pdf');
    toast('Plan-PDF exportiert.', 'ok');
  } catch (e) { console.error(e); toast('Plan-Export fehlgeschlagen: ' + e.message, 'err'); }
}
async function buildPlanPdfBlob() {
    recompute();
    let pages = Array.from(new Set(state.segments.map((s) => s.page))).filter((i) => i < bg.numPages).sort((a, b) => a - b);
    if (!pages.length) pages = [state.curPage];
    let doc = null;
    for (const i of pages) {
      const r = await renderPlanCanvas(i);
      const fmtPage = [r.w, r.h], ori = r.w > r.h ? 'landscape' : 'portrait';
      if (!doc) doc = new jspdf.jsPDF({ unit: 'pt', format: fmtPage, orientation: ori, compress: true });
      else doc.addPage(fmtPage, ori);
      doc.addImage(r.canvas.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, r.w, r.h, undefined, 'FAST');
    }
    doc.setProperties({ title: 'Vorauslegung ' + (state.project.name || ''), subject: 'Vorauslegung', creator: 'PrePipe' });
    return doc.output('blob');
}

init();
