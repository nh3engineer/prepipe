/* PrePipe – Rechenkern (Vorauslegung Rohrleitungen und Lüftungskanäle)
 * Läuft im Browser (global: PP) und in Node (module.exports) für Tests. */
(function (root) {
  'use strict';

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
  var WATER_CP = [[0, 4.218], [10, 4.192], [20, 4.182], [30, 4.178], [40, 4.179], [50, 4.181],
    [60, 4.184], [70, 4.190], [80, 4.196], [90, 4.205], [100, 4.216]];
  // Näherungswerte Glykolgemische 30 Vol.-%: [T °C, rho kg/m³, cp kJ/kgK, eta mPa·s]
  var EG30 = [[-10, 1054, 3.56, 6.2], [0, 1051, 3.59, 4.0], [20, 1043, 3.66, 2.15], [40, 1033, 3.74, 1.30],
    [60, 1022, 3.81, 0.88], [80, 1008, 3.89, 0.64]];
  var PG30 = [[-10, 1039, 3.73, 10.6], [0, 1035, 3.77, 6.2], [20, 1026, 3.84, 2.9], [40, 1015, 3.91, 1.6],
    [60, 1002, 3.97, 1.03], [80, 987, 4.04, 0.72]];

  var MEDIA = {
    water: { name: 'Wasser' },
    eg30: { name: 'Wasser-Ethylenglykol 30 % (Näherung)' },
    pg30: { name: 'Wasser-Propylenglykol 30 % (Näherung)' },
    custom: { name: 'Benutzerdefiniert' }
  };

  /** Stoffwerte: rho [kg/m³], cp [J/(kg·K)], eta [Pa·s] */
  function fluidProps(medium, T, custom) {
    T = isFinite(T) ? T : 20;
    if (medium === 'eg30' || medium === 'pg30') {
      var t = medium === 'eg30' ? EG30 : PG30;
      return { rho: interp(t, T, 1), cp: interp(t, T, 2) * 1000, eta: interp(t, T, 3) / 1000 };
    }
    if (medium === 'custom' && custom) {
      var rho = custom.rho > 0 ? custom.rho : 1000;
      return { rho: rho, cp: (custom.cp > 0 ? custom.cp : 4.18) * 1000, eta: (custom.nu > 0 ? custom.nu : 1) * 1e-6 * rho };
    }
    var Tc = Math.max(0, Math.min(T, 150));
    var rhoW = 1000 * (1 - (Tc + 288.9414) / (508929.2 * (Tc + 68.12963)) * Math.pow(Tc - 3.9863, 2));
    var etaW = 2.414e-5 * Math.pow(10, 247.8 / (Tc + 273.15 - 140));
    return { rho: rhoW, cp: interp(WATER_CP, Tc, 1) * 1000, eta: etaW };
  }

  function airProps(T) {
    T = isFinite(T) ? T : 20;
    var TK = T + 273.15;
    return {
      rho: 101325 / (287.05 * TK),
      eta: 1.716e-5 * Math.pow(TK / 273.15, 1.5) * (273.15 + 110.4) / (TK + 110.4)
    };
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

  function num(x, d) { return (typeof x === 'number' && isFinite(x)) ? x : (d || 0); }

  // ---------------------------------------------------------------- Durchfluss (inkl. Summen)
  /** Ermittelt Volumenstrom [m³/h] und Leistung [kW] einer Teilstrecke. */
  function resolveFlow(seg, byId, stack) {
    stack = stack || [];
    if (stack.indexOf(seg.id) >= 0) return { V: 0, Q: null, error: 'Zirkelbezug in der Summenbildung' };
    if (seg.flowMode === 'sum') {
      var V = 0, Q = 0, hasQ = true, err = null, n = 0;
      (seg.sumIds || []).forEach(function (id) {
        var o = byId[id];
        if (!o || o.kind !== seg.kind) return;
        var r = resolveFlow(o, byId, stack.concat([seg.id]));
        if (r.error) err = r.error;
        V += r.V; n++;
        if (r.Q == null) hasQ = false; else Q += r.Q;
      });
      return { V: V, Q: (hasQ && n > 0 && seg.kind === 'pipe') ? Q : null, error: err, m: null };
    }
    if (seg.kind === 'pipe' && seg.flowMode === 'power') {
      var fl = fluidProps(seg.medium, seg.temp, seg.custom);
      var dT = Math.abs(num(seg.dT));
      var Qk = Math.abs(num(seg.Q));
      if (!(dT > 0)) return { V: 0, Q: Qk, error: 'Spreizung ΔT fehlt' };
      var m = Qk * 1000 / (fl.cp * dT); // kg/s
      return { V: m / fl.rho * 3600, Q: Qk, error: null };
    }
    return { V: Math.abs(num(seg.V)), Q: null, error: null };
  }

  // ---------------------------------------------------------------- Rohr
  function calcPipe(seg, byId, lengthM) {
    var fl = fluidProps(seg.medium, seg.temp, seg.custom);
    var flow = resolveFlow(seg, byId);
    var ser = PIPE_SERIES[seg.series] || PIPE_SERIES.steel_10255;
    var Vs = flow.V / 3600;
    var k = ser.k / 1000;
    var chosen = null, st = null, warn = flow.error || null;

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
      kind: 'pipe', fluid: fl, V: flow.V, Q: flow.Q, m: flow.V / 3600 * fl.rho * 3600,
      dim: chosen.dn, size: chosen, di: chosen.di, k: ser.k, seriesName: ser.name,
      v: st.v, R: st.R, Re: st.Re, lambda: st.lambda, pdyn: st.pdyn,
      Lplan: num(lengthM), L: L, dpR: dpR, dpTot: dpTot,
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
    MEDIA: MEDIA, fluidProps: fluidProps, airProps: airProps, frictionFactor: frictionFactor,
    resolveFlow: resolveFlow, calcPipe: calcPipe, calcDuct: calcDuct, calcAll: calcAll
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = PP;
  root.PP = PP;
})(typeof window !== 'undefined' ? window : globalThis);
