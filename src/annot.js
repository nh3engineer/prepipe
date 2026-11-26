/* PrePipe – Markierungen zur Plan-Dokumentation: Formen (Linie, Pfeil, Rechteck, Ellipse, Polygon, Linienzug, Wolke)
 * und Texte (Schreibmaschine, Textfeld, Beschreibung mit Hinweispfeil). */
'use strict';

const A_TYPES = {
  line: 'Linie', arrow: 'Pfeil', rect: 'Rechteck', ellipse: 'Ellipse', polygon: 'Polygon', polyline: 'Linienzug', cloud: 'Wolke',
  text: 'Schreibmaschine', textbox: 'Textfeld', callout: 'Beschreibung'
};
const A_TEXT = ['text', 'textbox', 'callout'], A_MULTI = ['polygon', 'polyline'], A_FILL = ['rect', 'ellipse', 'polygon', 'cloud', 'textbox', 'callout'];
Object.assign(ICONS, {
  a_line: 'M5 19L19 5', a_arrow: 'M5 19L19 5 M10 5h9v9', a_rect: 'M4 6h16v12H4z', a_ellipse: 'M12 5a9 7 0 1 0 0 14a9 7 0 1 0 0-14',
  a_polygon: 'M12 3l9 7-3.5 11h-11L3 10z', a_polyline: 'M3 17l5-9 6 6 7-9', a_cloud: ICONS.cloud,
  a_text: 'M5 6h14 M12 6v13 M9 19h6', a_textbox: 'M3 5h18v14H3z M8 9h8 M12 9v7', a_callout: 'M9 4h12v9H9z M9 11l-6 9 M12 7h6 M12 10h4'
});
Object.keys(A_TYPES).forEach((k) => TOOLS.push({
  id: 'a_' + k, icon: 'a_' + k, title: A_TYPES[k],
  hint: `<b>${A_TYPES[k]}</b> – ` + (A_MULTI.includes(k) ? 'Klick setzt Punkte · Doppelklick / Enter beendet · Esc bricht ab'
    : k === 'text' ? 'an die gewünschte Stelle klicken und Text eingeben'
      : k === 'callout' ? 'am Ziel drücken, zum Textfeld ziehen, loslassen' : 'mit gedrückter Maustaste aufziehen (Umschalt = 45°-Raster)')
}));
Object.assign(ui, { selA: null, adraw: null, aStyle: { color: '#e03131', width: 1.5, dash: 'solid', fill: '', alpha: 0.25, fontSize: 10 } });
let annotBoxes = {};

const getSelA = () => (state.annots || []).find((a) => a.id === ui.selA) || null;
function newAnnot(type, pts) {
  const st = ui.aStyle, box = type === 'textbox' || type === 'callout';
  return {
    id: uid(), type, page: state.curPage, pts, color: st.color, width: st.width, dash: st.dash,
    fill: box ? '#ffffff' : (A_FILL.includes(type) ? st.fill : ''), alpha: box ? 1 : st.alpha, text: '', fontSize: st.fontSize
  };
}
function selectAnnot(id) { ui.selA = id; ui.sel = null; if (id) ui.tab = 'seg'; renderSide(); renderTable(); draw(); }
function deleteAnnot(id) {
  state.annots = state.annots.filter((a) => a.id !== id);
  if (ui.selA === id) ui.selA = null;
  commit(); renderSide(); draw();
}
function focusAnnotText() { setTimeout(() => { const t = $('#annText'); if (t) { t.focus(); t.select(); } }, 0); }
function boxOf(p, q) { return { x: Math.min(p.x, q.x), y: Math.min(p.y, q.y), w: Math.abs(p.x - q.x), h: Math.abs(p.y - q.y) }; }
const inBox = (p, b, m) => p.x >= b.x - (m || 0) && p.x <= b.x + b.w + (m || 0) && p.y >= b.y - (m || 0) && p.y <= b.y + b.h + (m || 0);

// ------------------------------------------------------------ Zeichnen
function wrapLines(c, text, maxW) {
  const out = [];
  String(text).split('\n').forEach((par) => {
    let line = '';
    par.split(/(\s+)/).forEach((tok) => {
      if (line && c.measureText(line + tok).width > maxW && tok.trim()) { out.push(line.trimEnd()); line = tok; }
      else line += tok;
    });
    out.push(line.trimEnd());
  });
  return out;
}
function cloudPath(c, b) {
  const r = clamp(Math.min(b.w, b.h) / 5, 3, 12);
  const corners = [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]];
  c.beginPath();
  for (let e = 0; e < 4; e++) {
    const a = corners[e], d = corners[(e + 1) % 4], len = Math.hypot(d[0] - a[0], d[1] - a[1]);
    const n = Math.max(1, Math.round(len / (2 * r))), th = Math.atan2(d[1] - a[1], d[0] - a[0]), s = len / n;
    for (let i = 0; i < n; i++) {
      const mx = a[0] + (d[0] - a[0]) * (i + 0.5) / n, my = a[1] + (d[1] - a[1]) * (i + 0.5) / n;
      c.arc(mx, my, s / 2, th + Math.PI, th + 2 * Math.PI);
    }
  }
  c.closePath();
}
function arrowHead(c, from, to, size) {
  const a = Math.atan2(to.y - from.y, to.x - from.x);
  c.beginPath(); c.moveTo(to.x, to.y);
  c.lineTo(to.x - size * Math.cos(a - 0.38), to.y - size * Math.sin(a - 0.38));
  c.lineTo(to.x - size * Math.cos(a + 0.38), to.y - size * Math.sin(a + 0.38));
  c.closePath(); c.fill();
}
function drawAnnot(c, z, a, o, boxes) {
  const w = Math.max(a.width || 1, 0.8 / z), p = a.pts;
  c.save();
  c.lineWidth = w; c.strokeStyle = a.color; c.lineJoin = 'round';
  c.lineCap = a.dash === 'solid' || a.dash === 'dotted' ? 'round' : 'butt';
  c.setLineDash(dashPattern(a.dash, w));
  const fillStroke = () => {
    if (a.fill) { c.save(); c.globalAlpha = clamp(a.alpha == null ? 0.25 : a.alpha, 0, 1); c.fillStyle = a.fill; c.fill(); c.restore(); }
    c.stroke();
  };
  const poly = (close) => { c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); if (close) c.closePath(); };
  const fs = Math.max(3, a.fontSize || 10), lh = fs * 1.3, pad = fs * 0.45;
  const txt = a.text || (o.interactive ? 'Text …' : '');
  const textAt = (lines, x, y, color) => {
    c.font = `${fs}px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'left';
    c.fillStyle = a.text ? color : '#9aa5b1';
    lines.forEach((l, i) => c.fillText(l, x, y + lh * (i + 0.5)));
  };
  if (a.type === 'line' || a.type === 'polyline') { poly(false); c.stroke(); }
  else if (a.type === 'arrow') {
    const head = Math.max(w * 4.5, 7), d = dist(p[0], p[1]) || 1, k = Math.max(0, d - head * 0.8) / d;
    c.beginPath(); c.moveTo(p[0].x, p[0].y); c.lineTo(p[0].x + (p[1].x - p[0].x) * k, p[0].y + (p[1].y - p[0].y) * k); c.stroke();
    c.setLineDash([]); c.fillStyle = a.color; arrowHead(c, p[0], p[1], head);
  } else if (a.type === 'polygon') { poly(p.length > 2 && !o.open); fillStroke(); }
  else if (a.type === 'rect') { const b = boxOf(p[0], p[1]); c.beginPath(); c.rect(b.x, b.y, b.w, b.h); fillStroke(); }
  else if (a.type === 'ellipse') { const b = boxOf(p[0], p[1]); c.beginPath(); c.ellipse(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2, 0, 0, 7); fillStroke(); }
  else if (a.type === 'cloud') { const b = boxOf(p[0], p[1]); c.setLineDash([]); cloudPath(c, b); fillStroke(); }
  else if (a.type === 'text') {
    c.font = `${fs}px ${FONT}`;
    const lines = String(txt).split('\n'), tw = Math.max(...lines.map((l) => c.measureText(l).width), fs);
    boxes[a.id] = { x: p[0].x, y: p[0].y, w: tw, h: lines.length * lh };
    textAt(lines, p[0].x, p[0].y, a.color);
  } else { // textbox / callout
    const q0 = a.type === 'callout' ? p[1] : p[0], q1 = a.type === 'callout' ? p[2] : p[1];
    const b = boxOf(q0, q1);
    c.font = `${fs}px ${FONT}`;
    b.w = Math.max(b.w, fs * 3);
    const lines = wrapLines(c, txt, b.w - 2 * pad);
    b.h = Math.max(b.h, lines.length * lh + 2 * pad);
    boxes[a.id] = b;
    if (a.type === 'callout') {
      const t = p[0], e = { x: clamp(t.x, b.x, b.x + b.w), y: clamp(t.y, b.y, b.y + b.h) };
      if (dist(t, e) > 1) {
        const head = Math.max(w * 4.5, 7), d = dist(e, t), k = Math.max(0, d - head * 0.8) / d;
        c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(e.x + (t.x - e.x) * k, e.y + (t.y - e.y) * k); c.stroke();
        c.save(); c.setLineDash([]); c.fillStyle = a.color; arrowHead(c, e, t, head); c.restore();
      }
    }
    c.beginPath(); c.rect(b.x, b.y, b.w, b.h); fillStroke();
    textAt(lines, b.x + pad, b.y + pad, '#111827');
  }
  c.restore();
}
/** Zeichnet alle Markierungen einer Seite; texts = false: Formen (unter den Leitungen), true: Texte (darüber). */
function drawAnnots(c, z, o, texts) {
  const boxes = o.interactive ? annotBoxes : {};
  if (o.interactive && !texts) annotBoxes = {};
  const list = (state.annots || []).filter((a) => a.page === o.page && A_TEXT.includes(a.type) === texts);
  list.forEach((a) => drawAnnot(c, z, a, o, o.interactive ? annotBoxes : boxes));
  if (!o.interactive || !texts) return;
  const d = ui.adraw;
  if (d) drawAnnot(c, z, Object.assign({}, d.a, { pts: d.cur ? d.a.pts.concat([d.cur]) : d.a.pts }), { interactive: true, open: true }, {});
  const s = getSelA();
  if (s && s.page === o.page && ui.tool === 'select') {
    const b = annotBoxes[s.id] || boxOf({ x: Math.min(...s.pts.map((q) => q.x)), y: Math.min(...s.pts.map((q) => q.y)) },
      { x: Math.max(...s.pts.map((q) => q.x)), y: Math.max(...s.pts.map((q) => q.y)) });
    c.save(); c.strokeStyle = '#0b6bcb'; c.lineWidth = 1 / z; c.setLineDash([4 / z, 3 / z]);
    c.strokeRect(b.x - 4 / z, b.y - 4 / z, b.w + 8 / z, b.h + 8 / z); c.setLineDash([]);
    s.pts.forEach((q) => { c.beginPath(); c.arc(q.x, q.y, 5 / z, 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2 / z; c.stroke(); });
    c.restore();
  }
}

// ------------------------------------------------------------ Treffer
function hitAnnot(p) {
  const list = (state.annots || []).filter((a) => a.page === state.curPage);
  const tol = 6 / view.z;
  const inPoly = (pts) => { let ins = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { if ((pts[i].y > p.y) !== (pts[j].y > p.y) && p.x < (pts[j].x - pts[i].x) * (p.y - pts[i].y) / (pts[j].y - pts[i].y) + pts[i].x) ins = !ins; } return ins; };
  for (let i = list.length - 1; i >= 0; i--) {
    const a = list[i], t = tol + (a.width || 1) / 2;
    if (A_TEXT.includes(a.type)) {
      const b = annotBoxes[a.id];
      if (b && inBox(p, b, tol / 2)) return a;
      if (a.type === 'callout' && b && nearestOnPolyline([a.pts[0], { x: clamp(a.pts[0].x, b.x, b.x + b.w), y: clamp(a.pts[0].y, b.y, b.y + b.h) }], p).d < t) return a;
    } else if (a.type === 'line' || a.type === 'arrow' || a.type === 'polyline') { if (nearestOnPolyline(a.pts, p).d < t) return a; }
    else if (a.type === 'polygon') { if (nearestOnPolyline(a.pts.concat([a.pts[0]]), p).d < t || (a.fill && inPoly(a.pts))) return a; }
    else {
      const b = boxOf(a.pts[0], a.pts[1]);
      if (a.type === 'ellipse') {
        const rx = b.w / 2 || 1, ry = b.h / 2 || 1, r = Math.hypot((p.x - b.x - rx) / rx, (p.y - b.y - ry) / ry), k = t / Math.min(rx, ry);
        if (a.fill ? r <= 1 + k : Math.abs(r - 1) <= k) return a;
      } else if (inBox(p, b, t) && (a.fill || !inBox(p, { x: b.x + t, y: b.y + t, w: b.w - 2 * t, h: b.h - 2 * t }))) return a;
    }
  }
  return null;
}

// ------------------------------------------------------------ Maus
const snap45 = (from, p) => {
  const dx = p.x - from.x, dy = p.y - from.y, ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4), len = dx * Math.cos(ang) + dy * Math.sin(ang);
  return { x: from.x + Math.cos(ang) * len, y: from.y + Math.sin(ang) * len };
};
function addAnnot(a) {
  state.annots.push(a); commit();
  if (A_TEXT.includes(a.type)) { setTool('select'); selectAnnot(a.id); focusAnnotText(); } else { ui.selA = a.id; ui.sel = null; ui.tab = 'seg'; renderSide(); renderTable(); draw(); }
}
function annotDown(e, p, s) {
  const type = ui.tool.slice(2);
  if (A_MULTI.includes(type)) {
    if (!ui.adraw) ui.adraw = { a: newAnnot(type, []), cur: null, multi: true };
    const pts = ui.adraw.a.pts, q = e.shiftKey && pts.length ? snap45(pts[pts.length - 1], p) : p;
    pts.push({ x: q.x, y: q.y }); ui.adraw.cur = null; draw(); return;
  }
  if (type === 'text') { addAnnot(newAnnot('text', [{ x: p.x, y: p.y }])); return; }
  ui.adraw = { a: newAnnot(type, type === 'callout' ? [p, p, p] : [p, p]), start: s };
  drag = { type: 'aNew' }; cv.setPointerCapture(e.pointerId);
}
function calloutBox(a, q) { const fs = a.fontSize || 10; a.pts[1] = { x: q.x, y: q.y }; a.pts[2] = { x: q.x + fs * 11, y: q.y + fs * 2.4 }; }
function annotDrag(d, p, s, e) {
  if (d.type === 'aNew') {
    const a = ui.adraw.a;
    if (a.type === 'callout') calloutBox(a, p);
    else a.pts[1] = e.shiftKey && (a.type === 'line' || a.type === 'arrow') ? snap45(a.pts[0], p) : { x: p.x, y: p.y };
  } else if (d.type === 'aHandle') {
    const a = d.a, other = a.pts[d.idx === 0 ? 1 : d.idx - 1];
    a.pts[d.idx] = e.shiftKey && other && !A_TEXT.includes(a.type) ? snap45(other, p) : { x: p.x, y: p.y }; d.moved = true;
  } else if (d.type === 'aMove') {
    const dx = p.x - d.last.x, dy = p.y - d.last.y;
    if (!d.moved && Math.hypot(dx, dy) * view.z < 3) return;
    d.a.pts = d.a.pts.map((q) => ({ x: q.x + dx, y: q.y + dy })); d.last = p; d.moved = true;
  }
  draw();
}
function annotUp(e) {
  const d = ui.adraw; ui.adraw = null;
  if (!d) return;
  const a = d.a, s = evPos(e), small = dist(s, d.start) < 5, fs = a.fontSize || 10, p0 = a.pts[0];
  if (small) {
    if (a.type === 'textbox') a.pts[1] = { x: p0.x + fs * 14, y: p0.y + fs * 3 };
    else if (a.type === 'callout') calloutBox(a, { x: p0.x + fs * 4, y: p0.y - fs * 6 });
    else { draw(); return; }
  }
  addAnnot(a);
}
function finishAdraw() {
  const d = ui.adraw; ui.adraw = null;
  if (!d) return;
  const a = d.a;
  a.pts = a.pts.filter((q, i) => i === 0 || dist(q, a.pts[i - 1]) > 2.5 / view.z);
  if (a.pts.length < (a.type === 'polygon' ? 3 : 2)) { draw(); return; }
  addAnnot(a);
}

// ------------------------------------------------------------ Eigenschaften
function renderAnnotTab(b, a) {
  const keep = () => { ['color', 'width', 'dash', 'fontSize'].forEach((k) => { ui.aStyle[k] = a[k]; }); if (!A_TEXT.includes(a.type) && A_FILL.includes(a.type)) { ui.aStyle.fill = a.fill; ui.aStyle.alpha = a.alpha; } };
  const redraw = () => { keep(); draw(); };
  const colorFld = (key, label) => {
    const ci = el('input', { type: 'color', value: a[key] || '#ffffff' });
    ci.addEventListener('input', () => { a[key] = ci.value; redraw(); });
    ci.addEventListener('change', commit);
    return fld(label, [ci, el('div', { class: 'swatches' }, PALETTE.map((col) => el('button', { style: `background:${col}`, title: col, onclick: () => { a[key] = col; keep(); commit(); renderSide(); draw(); } })))]);
  };
  b.append(el('div', { class: 'seg-head' }, el('div', { class: 'kind', html: icon('a_' + a.type) }), el('b', { style: 'font-size:15px' }, A_TYPES[a.type])));
  if (A_TEXT.includes(a.type)) {
    const t = txtIn(a, 'text', { area: true, placeholder: 'Text eingeben (mehrzeilig möglich)', onInput: draw });
    t.id = 'annText'; t.style.height = '96px';
    b.append(sec('Text', el('div', { class: 'fc', style: 'margin-bottom:8px' }, t), fld('Schriftgröße', numIn(a, 'fontSize', { onInput: redraw }), 'pt')));
  }
  const look = [colorFld('color', a.type === 'text' ? 'Textfarbe' : 'Linienfarbe')];
  if (a.type !== 'text') {
    look.push(fld('Linienstärke', numIn(a, 'width', { onInput: redraw }), 'pt'));
    if (a.type !== 'cloud') look.push(fld('Linientyp', selIn(a, 'dash', Object.keys(DASHES).map((k) => [k, DASHES[k]]), keep)));
  }
  if (A_FILL.includes(a.type)) {
    const c = el('input', { type: 'checkbox', checked: !!a.fill });
    c.addEventListener('change', () => { a.fill = c.checked ? (A_TEXT.includes(a.type) ? '#ffffff' : a.color) : ''; keep(); commit(); renderSide(); draw(); });
    look.push(el('label', { class: 'check', style: 'margin-top:6px' }, c, el('span', {}, 'Fläche füllen')));
    if (a.fill) {
      const px = { pct: Math.round((a.alpha == null ? 0.25 : a.alpha) * 100) };
      look.push(colorFld('fill', 'Füllfarbe'), fld('Deckkraft', numIn(px, 'pct', { onInput: () => { a.alpha = clamp(px.pct / 100, 0, 1); redraw(); } }), '%'));
    }
  }
  b.append(sec('Darstellung', ...look));
  b.append(el('div', { class: 'note' }, 'Im Auswahlwerkzeug: Markierung ziehen zum Verschieben, Punkte ziehen zum Ändern, Entf löscht. Farbe und Stärke gelten auch für die nächsten neuen Markierungen.'));
  b.append(el('div', { class: 'row-btns' }, el('button', { class: 'btn sm danger', html: icon('trash') + 'Markierung löschen', onclick: () => deleteAnnot(a.id) })));
}
