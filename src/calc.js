/* PrePipe – Rechenkern (Vorauslegung Rohrleitungen und Lüftungskanäle)
 * Läuft im Browser (global: PP) und in Node (module.exports) für Tests. */
(function (root) {
  'use strict';

  function num(x, d) { return (typeof x === 'number' && isFinite(x)) ? x : (d || 0); }

  // ---------------------------------------------------------------- Rohrreihen
  // [Bezeichnung, Außendurchmesser mm, Wanddicke mm]; k = Rauigkeit in mm
  function series(name, k, rows) {
    return {
      name: name, k: k,
      sizes: rows.map(function (r) {
        return { dn: r[0], da: r[1], s: r[2], di: Math.round((r[1] - 2 * r[2]) * 100) / 100 };
      })
    };
  }
  var PIPE_SERIES = {
    steel_10255: series('Stahlrohr EN 10255 (Gewinderohr, mittlere Reihe)', 0.045, [
      ['DN 10', 17.2, 2.3], ['DN 15', 21.3, 2.6], ['DN 20', 26.9, 2.6], ['DN 25', 33.7, 3.2],
      ['DN 32', 42.4, 3.2], ['DN 40', 48.3, 3.2], ['DN 50', 60.3, 3.6], ['DN 65', 76.1, 3.6],
      ['DN 80', 88.9, 4.0], ['DN 100', 114.3, 4.5], ['DN 125', 139.7, 5.0], ['DN 150', 165.1, 5.0]
    ]),
    steel_10220: series('Stahlrohr EN 10220 (Siederohr)', 0.045, [
      ['DN 15', 21.3, 2.0], ['DN 20', 26.9, 2.3], ['DN 25', 33.7, 2.6], ['DN 32', 42.4, 2.6],
      ['DN 40', 48.3, 2.6], ['DN 50', 60.3, 2.9], ['DN 65', 76.1, 2.9], ['DN 80', 88.9, 3.2],
      ['DN 100', 114.3, 3.6], ['DN 125', 139.7, 4.0], ['DN 150', 168.3, 4.5], ['DN 200', 219.1, 6.3],
      ['DN 250', 273.0, 6.3], ['DN 300', 323.9, 7.1], ['DN 350', 355.6, 8.0], ['DN 400', 406.4, 8.8],
      ['DN 500', 508.0, 11.0]
    ]),
    copper: series('Kupferrohr EN 1057', 0.0015, [
      ['12 × 1', 12, 1], ['15 × 1', 15, 1], ['18 × 1', 18, 1], ['22 × 1', 22, 1],
      ['28 × 1,5', 28, 1.5], ['35 × 1,5', 35, 1.5], ['42 × 1,5', 42, 1.5], ['54 × 2', 54, 2],
      ['64 × 2', 64, 2], ['76,1 × 2', 76.1, 2], ['88,9 × 2', 88.9, 2], ['108 × 2,5', 108, 2.5]
    ]),
    stainless: series('Edelstahlrohr (Pressfitting)', 0.0015, [
      ['15 × 1', 15, 1], ['18 × 1', 18, 1], ['22 × 1,2', 22, 1.2], ['28 × 1,2', 28, 1.2],
      ['35 × 1,5', 35, 1.5], ['42 × 1,5', 42, 1.5], ['54 × 1,5', 54, 1.5], ['76,1 × 2', 76.1, 2],
      ['88,9 × 2', 88.9, 2], ['108 × 2', 108, 2]
    ]),
    cstahl: series('C-Stahlrohr (Pressfitting)', 0.01, [
      ['15 × 1,2', 15, 1.2], ['18 × 1,2', 18, 1.2], ['22 × 1,5', 22, 1.5], ['28 × 1,5', 28, 1.5],
      ['35 × 1,5', 35, 1.5], ['42 × 1,5', 42, 1.5], ['54 × 1,5', 54, 1.5], ['76,1 × 2', 76.1, 2],
      ['88,9 × 2', 88.9, 2], ['108 × 2', 108, 2]
    ]),
    mlc: series('Mehrschichtverbundrohr', 0.007, [
      ['16 × 2', 16, 2], ['20 × 2', 20, 2], ['26 × 3', 26, 3], ['32 × 3', 32, 3],
      ['40 × 3,5', 40, 3.5], ['50 × 4', 50, 4], ['63 × 4,5', 63, 4.5]
    ]),
    pe100: series('PE 100 SDR 11', 0.007, [
      ['d 20', 20, 2.0], ['d 25', 25, 2.3], ['d 32', 32, 3.0], ['d 40', 40, 3.7], ['d 50', 50, 4.6],
      ['d 63', 63, 5.8], ['d 75', 75, 6.8], ['d 90', 90, 8.2], ['d 110', 110, 10.0],
      ['d 125', 125, 11.4], ['d 160', 160, 14.6], ['d 200', 200, 18.2], ['d 225', 225, 20.5],
      ['d 250', 250, 22.7], ['d 315', 315, 28.6]
    ])
  };

  // ---------------------------------------------------------------- Kanäle
  var DUCT_ROUND = [63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1400, 1600];
  var DUCT_RECT = [100, 150, 200, 250, 300, 400, 500, 600, 800, 1000, 1200, 1400, 1600, 1800, 2000];
  var DUCT_MATERIALS = {
    galv: { name: 'Stahlblech verzinkt', k: 0.15 },
    stainless: { name: 'Edelstahl', k: 0.05 },
    alu: { name: 'Aluminium', k: 0.05 },
    plastic: { name: 'Kunststoff (PVC/PP)', k: 0.01 },
    flex: { name: 'Flexrohr', k: 1.0 }
  };

  // ---------------------------------------------------------------- Stoffwerte
  var DATA = root.PP_DATA || (typeof require === 'function' ? require('./data.js') : null);
  var SAT = DATA.SAT, GLY = DATA.GLY;

  var MEDIA = {
    water: { name: 'Wasser', type: 'liquid' },
    eg: { name: 'Ethylenglykol', type: 'glycol' },
    pg: { name: 'Propylenglykol', type: 'glycol' },
    co2: { name: 'CO₂ (R744)', type: 'ref' },
    nh3: { name: 'Ammoniak (R717)', type: 'ref' },
    propane: { name: 'Propan (R290)', type: 'ref' },
    air: { name: 'Luft', type: 'gas' },
    custom: { name: 'Benutzerdefiniert', type: 'custom' }
  };
  var REF_LINES = { suction: 'Saugleitung', discharge: 'Heißgasleitung', liquid: 'Flüssigkeitsleitung' };
  var GLYCOL_CONC = GLY.eg.conc;
  function mediaType(m) { return (MEDIA[m] || MEDIA.water).type; }

  function interp(table, T, col) {
    if (T <= table[0][0]) return table[0][col];
    for (var i = 1; i < table.length; i++) {
      if (T <= table[i][0]) {
        var a = table[i - 1], b = table[i];
        return a[col] + (b[col] - a[col]) * (T - a[0]) / (b[0] - a[0]);
      }
    }
    return table[table.length - 1][col];
  }
  /** Lineare (oder logarithmische) Interpolation über Stützstellen; null-Werte werden übersprungen, außerhalb wird begrenzt. */
  function interp1(xs, ys, x, log) {
    var i0 = 0, i1 = xs.length - 1;
    while (i0 < i1 && ys[i0] == null) i0++;
    while (i1 > i0 && ys[i1] == null) i1--;
    if (x <= xs[i0]) return ys[i0];
    if (x >= xs[i1]) return ys[i1];
    var i = i0;
    while (xs[i + 1] < x) i++;
    var t = (x - xs[i]) / (xs[i + 1] - xs[i]);
    return log ? Math.exp(Math.log(ys[i]) + t * (Math.log(ys[i + 1]) - Math.log(ys[i]))) : ys[i] + t * (ys[i + 1] - ys[i]);
  }
  var WATER_CP = [[0, 4.218], [10, 4.192], [20, 4.182], [30, 4.178], [40, 4.179], [50, 4.181],
    [60, 4.184], [70, 4.190], [80, 4.196], [90, 4.205], [100, 4.216]];

  function waterProps(T) {
    var Tc = Math.max(0, Math.min(isFinite(T) ? T : 20, 150));
    return {
      rho: 1000 * (1 - (Tc + 288.9414) / (508929.2 * (Tc + 68.12963)) * Math.pow(Tc - 3.9863, 2)),
      cp: interp(WATER_CP, Tc, 1) * 1000,
      eta: 2.414e-5 * Math.pow(10, 247.8 / (Tc + 273.15 - 140))
    };
  }
  /** Wasser-Glykol-Gemisch (Vol.-%): rho, cp [J/(kg·K)], eta [Pa·s], freeze [°C] */
  function glycolProps(key, conc, T) {
    var g = GLY[key] || GLY.eg, cs = g.conc;
    var c = Math.max(cs[0], Math.min(isFinite(conc) ? conc : 30, cs[cs.length - 1]));
    var i = 0;
    while (i < cs.length - 2 && cs[i + 1] <= c) i++;
    var t = (c - cs[i]) / (cs[i + 1] - cs[i]);
    function at(arr, log) { var a = interp1(g.T, arr[i], T, log), b = interp1(g.T, arr[i + 1], T, log); return a + t * (b - a); }
    return {
      rho: at(g.rho), cp: at(g.cp) * 1000, eta: at(g.mu, true) / 1000,
      freeze: g.freeze[i] + t * (g.freeze[i + 1] - g.freeze[i])
    };
  }
  /** Sättigungszustand eines Mediums bei t [°C] (Dampfdrucktafel): p [bar abs], Dichten, Enthalpien, Viskositäten */
  function satProps(key, t) {
    var s = SAT[key];
    if (!s) return null;
    var lo = s.T[0], hi = s.T[s.T.length - 1], x = Math.max(lo, Math.min(t, hi));
    return {
      t: x, out: t < lo - 1e-9 || t > hi + 1e-9, min: lo, max: hi,
      p: interp1(s.T, s.p, x, true), rl: interp1(s.T, s.rl, x), rv: interp1(s.T, s.rv, x, true),
      hl: interp1(s.T, s.hl, x), hv: interp1(s.T, s.hv, x), ml: interp1(s.T, s.ml, x, true) * 1e-6, mv: interp1(s.T, s.mv, x) * 1e-6,
      dpdT: (interp1(s.T, s.p, Math.min(x + 0.5, hi), true) - interp1(s.T, s.p, Math.max(x - 0.5, lo), true)) /
        (Math.min(x + 0.5, hi) - Math.max(x - 0.5, lo))
    };
  }

  function airProps(T) {
    T = isFinite(T) ? T : 20;
    var TK = T + 273.15;
    return {
      rho: 101325 / (287.05 * TK), cp: 1006,
      eta: 1.716e-5 * Math.pow(TK / 273.15, 1.5) * (273.15 + 110.4) / (TK + 110.4)
    };
  }

  /** Stoffwerte und Zustandsgrößen des Mediums einer Rohrleitung. */
  function pipeMedium(seg) {
    var type = mediaType(seg.medium), warn = null;
    if (type === 'ref') {
      var t0 = num(seg.t0, -10), tc = num(seg.tc, 35), sh = Math.max(0, num(seg.sh));
      var s0 = satProps(seg.medium, t0), sc = satProps(seg.medium, tc);
      var line = REF_LINES[seg.refLine] ? seg.refLine : 'suction';
      if (tc <= t0) warn = 'tc muss über t0 liegen';
      else if (sc.out && seg.medium === 'co2') warn = 'tc über ' + sc.max + ' °C: transkritischer CO₂-Betrieb wird nicht abgebildet';
      else if (s0.out || sc.out) warn = 'Temperatur außerhalb der Dampfdrucktafel (' + s0.min + ' … ' + s0.max + ' °C)';
      var rho, eta, ref = line === 'suction' ? s0 : sc;
      if (line === 'liquid') { rho = sc.rl; eta = sc.ml; }
      else { rho = ref.rv * (ref.t + 273.15) / (ref.t + 273.15 + sh); eta = ref.mv; }
      return {
        type: type, rho: rho, eta: eta, cp: null, warn: warn, line: line, lineName: REF_LINES[line],
        t0: t0, tc: tc, sh: line === 'liquid' ? 0 : sh, p0: s0.p, pc: sc.p, dh: sc.out && tc > sc.max ? 0 : s0.hv - sc.hl, dpdT: ref.dpdT
      };
    }
    if (type === 'custom') {
      var c = seg.custom || {}, r = c.rho > 0 ? c.rho : 1000;
      return { type: type, rho: r, cp: (c.cp > 0 ? c.cp : 4.18) * 1000, eta: (c.nu > 0 ? c.nu : 1) * 1e-6 * r, dT: Math.abs(num(seg.dT)), warn: null };
    }
    var tVL = num(seg.tVL, 70), tRL = num(seg.tRL, 50), Tm = (tVL + tRL) / 2, f;
    if (type === 'glycol') {
      f = glycolProps(seg.medium, seg.conc, Tm);
      if (Math.min(tVL, tRL) < f.freeze) warn = 'Temperatur unter dem Gefrierpunkt des Gemischs (' + f.freeze.toFixed(1).replace('.', ',') + ' °C)';
    } else if (type === 'gas') f = airProps(Tm);
    else {
      f = waterProps(Tm);
      if (Math.min(tVL, tRL) < 0) warn = 'Wasser unter 0 °C – Glykolgemisch wählen';
    }
    return { type: type, rho: f.rho, cp: f.cp, eta: f.eta, freeze: f.freeze, tVL: tVL, tRL: tRL, Tm: Tm, dT: Math.abs(tVL - tRL), warn: warn };
  }

  // ---------------------------------------------------------------- Hydraulik
  /** Rohrreibungszahl: laminar 64/Re, turbulent Colebrook-White */
  function frictionFactor(Re, relRough) {
    if (!(Re > 0)) return 0;
    if (Re < 2320) return 64 / Re;
    var f = 0.02;
    for (var i = 0; i < 40; i++) {
      var n = 1 / Math.pow(-2 * Math.log10(relRough / 3.71 + 2.51 / (Re * Math.sqrt(f))), 2);
      if (Math.abs(n - f) < 1e-10) { f = n; break; }
      f = n;
    }
    return f;
  }

  /** Strömung in einem Querschnitt. V [m³/s], A [m²], dh [m], k [m] */
  function flowState(V, A, dh, k, fl) {
    var v = A > 0 ? V / A : 0;
    var Re = fl.eta > 0 ? fl.rho * v * dh / fl.eta : 0;
    var lam = frictionFactor(Re, k / dh);
    var R = dh > 0 ? lam / dh * fl.rho / 2 * v * v : 0;
    return { v: v, Re: Re, lambda: lam, R: R, pdyn: fl.rho / 2 * v * v };
  }

  function okLimits(st, vMax, rMax) {
    return (!(vMax > 0) || st.v <= vMax + 1e-9) && (!(rMax > 0) || st.R <= rMax + 1e-9);
  }

  
  // ---------------------------------------------------------------- Durchfluss (inkl. Summen)
  /** Ermittelt Volumenstrom [m³/h], Massenstrom [kg/h] und Leistung [kW] einer Teilstrecke.
   *  Rohre werden über den Massenstrom summiert (unterschiedliche Dichten), Kanäle über den Volumenstrom. */
  function resolveFlow(seg, byId, stack) {
    stack = stack || [];
    var isPipe = seg.kind === 'pipe';
    var med = isPipe ? pipeMedium(seg) : null;
    if (stack.indexOf(seg.id) >= 0) return { V: 0, m: 0, Q: null, error: 'Zirkelbezug in der Summenbildung' };
    if (seg.flowMode === 'sum') {
      var V = 0, m = 0, Q = 0, hasQ = true, err = null, n = 0;
      (seg.sumIds || []).forEach(function (id) {
        var o = byId[id];
        if (!o || o.kind !== seg.kind) return;
        var r = resolveFlow(o, byId, stack.concat([seg.id]));
        if (r.error) err = r.error;
        V += r.V; m += r.m; n++;
        if (r.Q == null) hasQ = false; else Q += r.Q;
      });
      if (isPipe) V = med.rho > 0 ? m / med.rho : 0;
      return { V: V, m: m, Q: (hasQ && n > 0 && isPipe) ? Q : null, error: err };
    }
    if (isPipe && seg.flowMode === 'power') {
      var Qk = Math.abs(num(seg.Q)), ms;
      if (med.type === 'ref') {
        if (!(med.dh > 0)) return { V: 0, m: 0, Q: Qk, error: 'Enthalpiedifferenz nicht bestimmbar (t0 / tc prüfen)' };
        ms = Qk / med.dh; // kg/s
      } else {
        if (!(med.dT > 0)) return { V: 0, m: 0, Q: Qk, error: 'Spreizung fehlt (VL = RL)' };
        ms = Qk * 1000 / (med.cp * med.dT);
      }
      return { V: ms / med.rho * 3600, m: ms * 3600, Q: Qk, error: null };
    }
    var Vin = Math.abs(num(seg.V));
    return { V: Vin, m: isPipe ? Vin * med.rho : 0, Q: null, error: null };
  }

  // ---------------------------------------------------------------- Rohr
  function calcPipe(seg, byId, lengthM) {
    var fl = pipeMedium(seg);
    var flow = resolveFlow(seg, byId);
    var ser = PIPE_SERIES[seg.series] || PIPE_SERIES.steel_10255;
    var Vs = flow.V / 3600;
    var k = ser.k / 1000;
    var chosen = null, st = null, warn = fl.warn || flow.error || null;

    function state(sz) { var d = sz.di / 1000; return flowState(Vs, Math.PI * d * d / 4, d, k, fl); }

    if (seg.auto === false) {
      chosen = ser.sizes.filter(function (s) { return s.dn === seg.manual; })[0] || ser.sizes[0];
      st = state(chosen);
      if (!warn && !okLimits(st, seg.vMax, seg.rMax)) warn = 'Grenzwert überschritten (manuelle Dimension)';
    } else {
      for (var i = 0; i < ser.sizes.length; i++) {
        var s = state(ser.sizes[i]);
        if (okLimits(s, seg.vMax, seg.rMax)) { chosen = ser.sizes[i]; st = s; break; }
      }
      if (!chosen) {
        chosen = ser.sizes[ser.sizes.length - 1]; st = state(chosen);
        if (!warn) warn = 'Größte Dimension der Rohrreihe reicht nicht aus';
      }
    }
    var L = num(lengthM) + Math.max(0, num(seg.extraLen));
    var dpR = st.R * L;
    var dpTot = dpR * (1 + Math.max(0, num(seg.zeta)) / 100);
    var di = chosen.di / 1000;
    return {
      kind: 'pipe', fluid: fl, V: flow.V, Q: flow.Q, m: flow.m,
      dim: chosen.dn, size: chosen, di: chosen.di, k: ser.k, seriesName: ser.name,
      v: st.v, R: st.R, Re: st.Re, lambda: st.lambda, pdyn: st.pdyn,
      Lplan: num(lengthM), L: L, dpR: dpR, dpTot: dpTot,
      dTsat: fl.type === 'ref' && fl.dpdT > 0 ? dpTot / (fl.dpdT * 1e5) : null, // Druckverlust als Sättigungstemperatur [K]
      volume: Math.PI * di * di / 4 * L * 1000, // Liter
      auto: seg.auto !== false, warn: warn,
      noFlow: !(flow.V > 0)
    };
  }

  // ---------------------------------------------------------------- Kanal
  function ductGeom(shape, a, b) {
    if (shape === 'round') {
      var d = a / 1000;
      return { A: Math.PI * d * d / 4, dh: d, U: Math.PI * d, dim: 'Ø ' + a, w: null, h: null, d: a };
    }
    var w = a / 1000, h = b / 1000;
    return { A: w * h, dh: 2 * w * h / (w + h), U: 2 * (w + h), dim: a + ' × ' + b, w: a, h: b, d: null };
  }

  function calcDuct(seg, byId, lengthM) {
    var fl = airProps(seg.airTemp);
    var flow = resolveFlow(seg, byId);
    var Vs = flow.V / 3600;
    var k = (num(seg.k) > 0 ? seg.k : 0.15) / 1000;
    var shape = seg.shape === 'rect' ? 'rect' : 'round';
    var g = null, st = null, warn = flow.error || null;

    if (seg.auto === false) {
      g = shape === 'round'
        ? ductGeom('round', num(seg.manualD) > 0 ? seg.manualD : 100)
        : ductGeom('rect', num(seg.manualW) > 0 ? seg.manualW : 200, num(seg.manualH) > 0 ? seg.manualH : 100);
      st = flowState(Vs, g.A, g.dh, k, fl);
      if (!warn && !okLimits(st, seg.vMax, seg.rMax)) warn = 'Grenzwert überschritten (manuelle Dimension)';
    } else if (shape === 'round') {
      for (var i = 0; i < DUCT_ROUND.length; i++) {
        var gg = ductGeom('round', DUCT_ROUND[i]);
        var s = flowState(Vs, gg.A, gg.dh, k, fl);
        if (okLimits(s, seg.vMax, seg.rMax)) { g = gg; st = s; break; }
      }
      if (!g) {
        g = ductGeom('round', DUCT_ROUND[DUCT_ROUND.length - 1]); st = flowState(Vs, g.A, g.dh, k, fl);
        if (!warn) warn = 'Größter Durchmesser reicht nicht aus';
      }
    } else {
      var hMax = num(seg.hMax) > 0 ? seg.hMax : Infinity;
      var wMax = num(seg.wMax) > 0 ? seg.wMax : Infinity;
      var ratio = num(seg.ratioMax) >= 1 ? seg.ratioMax : 4;
      var best = null, biggest = null;
      DUCT_RECT.forEach(function (w) {
        DUCT_RECT.forEach(function (h) {
          if (h > w || h > hMax || w > wMax || w / h > ratio + 1e-9) return;
          var c = ductGeom('rect', w, h);
          var cs = flowState(Vs, c.A, c.dh, k, fl);
          if (!biggest || c.A > biggest.g.A) biggest = { g: c, st: cs };
          if (!okLimits(cs, seg.vMax, seg.rMax)) return;
          if (!best || c.A < best.g.A - 1e-12 ||
            (Math.abs(c.A - best.g.A) < 1e-12 && w / h < best.g.w / best.g.h)) best = { g: c, st: cs };
        });
      });
      if (best) { g = best.g; st = best.st; }
      else if (biggest) {
        g = biggest.g; st = biggest.st;
        if (!warn) warn = 'Kein Querschnitt innerhalb der Vorgaben (Höhe/Breite/Seitenverhältnis)';
      } else {
        g = ductGeom('rect', 100, 100); st = flowState(Vs, g.A, g.dh, k, fl);
        if (!warn) warn = 'Vorgaben für Höhe/Breite lassen keinen Querschnitt zu';
      }
    }
    var L = num(lengthM) + Math.max(0, num(seg.extraLen));
    var dpR = st.R * L;
    return {
      kind: 'duct', fluid: fl, V: flow.V, Q: null,
      dim: g.dim, shape: shape, w: g.w, h: g.h, d: g.d, dh: g.dh * 1000, A: g.A, k: k * 1000,
      v: st.v, R: st.R, Re: st.Re, lambda: st.lambda, pdyn: st.pdyn,
      Lplan: num(lengthM), L: L, dpR: dpR, dpTot: dpR * (1 + Math.max(0, num(seg.zeta)) / 100),
      surface: g.U * L, auto: seg.auto !== false, warn: warn, noFlow: !(flow.V > 0)
    };
  }

  /** Berechnet alle Teilstrecken. lengthOf(seg) liefert die Planlänge in m. */
  function calcAll(segments, lengthOf) {
    var byId = {}, out = {};
    segments.forEach(function (s) { byId[s.id] = s; });
    segments.forEach(function (s) {
      var L = lengthOf ? lengthOf(s) : 0;
      out[s.id] = s.kind === 'duct' ? calcDuct(s, byId, L) : calcPipe(s, byId, L);
    });
    return out;
  }

  var PP = {
    PIPE_SERIES: PIPE_SERIES, DUCT_ROUND: DUCT_ROUND, DUCT_RECT: DUCT_RECT, DUCT_MATERIALS: DUCT_MATERIALS,
    MEDIA: MEDIA, REF_LINES: REF_LINES, GLYCOL_CONC: GLYCOL_CONC, SAT: SAT, GLY: GLY, mediaType: mediaType,
    waterProps: waterProps, glycolProps: glycolProps, satProps: satProps, pipeMedium: pipeMedium, airProps: airProps, frictionFactor: frictionFactor,
    resolveFlow: resolveFlow, calcPipe: calcPipe, calcDuct: calcDuct, calcAll: calcAll
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = PP;
  root.PP = PP;
})(typeof window !== 'undefined' ? window : globalThis);
