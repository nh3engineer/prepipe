const test = require('node:test');
const assert = require('node:assert');
const PP = require('../src/calc.js');

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b} (±${tol})`);

test('Stoffwerte Wasser', () => {
  const w20 = PP.waterProps(20);
  near(w20.rho, 998.2, 0.3);
  near(w20.eta, 1.002e-3, 0.03e-3);
  near(w20.cp, 4182, 2);
  near(PP.waterProps(60).rho, 983.2, 0.5);
});

test('Stoffwerte Luft 20 °C', () => {
  const a = PP.airProps(20);
  near(a.rho, 1.204, 0.005);
  near(a.eta, 1.81e-5, 0.03e-5);
});

test('Rohrreibungszahl', () => {
  near(PP.frictionFactor(1000, 0), 0.064, 1e-9);
  near(PP.frictionFactor(1e5, 0), 0.0180, 0.0003);      // hydraulisch glatt
  near(PP.frictionFactor(1e5, 0.001), 0.0222, 0.0003);  // Moody
});

test('Rohr: 20 kW bei 20 K → DN automatisch, Grenzwerte eingehalten', () => {
  const seg = { id: 'a', kind: 'pipe', flowMode: 'power', Q: 20, medium: 'water', tVL: 70, tRL: 50,
    series: 'steel_10255', vMax: 1.0, rMax: 100, auto: true, zeta: 30, extraLen: 0 };
  const r = PP.calcPipe(seg, { a: seg }, 10);
  near(r.V, 0.875, 0.01);            // m³/h
  assert.equal(r.dim, 'DN 25');
  assert.ok(r.v <= 1.0 && r.R <= 100);
  near(r.dpTot, r.R * 10 * 1.3, 1e-6);
  // nächstkleinere Dimension würde die Grenzwerte verletzen
  const r2 = PP.calcPipe({ ...seg, auto: false, manual: 'DN 20' }, {}, 10);
  assert.ok(r2.R > 100 || r2.v > 1.0);
  assert.ok(r2.warn);
});

test('Rohr: Parameteränderung ändert Nennweite', () => {
  const seg = { id: 'a', kind: 'pipe', flowMode: 'power', Q: 20, medium: 'water', tVL: 70, tRL: 50,
    series: 'steel_10255', vMax: 1.0, rMax: 100, auto: true };
  const d1 = PP.calcPipe(seg, {}, 1).dim;
  const d2 = PP.calcPipe({ ...seg, Q: 200 }, {}, 1).dim;
  const d3 = PP.calcPipe({ ...seg, tRL: 65 }, {}, 1).dim;
  assert.notEqual(d1, d2);
  assert.notEqual(d1, d3);
});

test('Kanal rund: 1000 m³/h, 5 m/s → Ø 315', () => {
  const seg = { id: 'k', kind: 'duct', flowMode: 'flow', V: 1000, shape: 'round', k: 0.15, airTemp: 20,
    vMax: 5, rMax: 0, auto: true };
  const r = PP.calcDuct(seg, {}, 5);
  assert.equal(r.dim, 'Ø 315');
  near(r.v, 3.56, 0.02);
});

test('Kanal rechteckig: Höhenbegrenzung und Seitenverhältnis', () => {
  const seg = { id: 'k', kind: 'duct', flowMode: 'flow', V: 3000, shape: 'rect', k: 0.15, airTemp: 20,
    vMax: 5, rMax: 1.0, hMax: 300, ratioMax: 4, auto: true };
  const r = PP.calcDuct(seg, {}, 5);
  assert.ok(r.h <= 300 && r.w / r.h <= 4);
  assert.ok(r.v <= 5 && r.R <= 1.0);
  near(r.surface, 2 * (r.w + r.h) / 1000 * 5, 1e-9);
});

test('Summenbildung Hauptleitung aus Nebenleitungen + Zirkelbezug', () => {
  const mk = (id, Q) => ({ id, kind: 'pipe', flowMode: 'power', Q, medium: 'water', tVL: 55, tRL: 45,
    series: 'copper', vMax: 1, rMax: 150, auto: true });
  const a = mk('a', 5), b = mk('b', 7);
  const main = { ...mk('m', 0), flowMode: 'sum', sumIds: ['a', 'b'] };
  const res = PP.calcAll([a, b, main], () => 1);
  near(res.m.m, res.a.m + res.b.m, 1e-9);
  near(res.m.V, res.a.V + res.b.V, 1e-9);
  near(res.m.Q, 12, 1e-9);
  a.flowMode = 'sum'; a.sumIds = ['m'];
  assert.ok(PP.calcAll([a, b, main], () => 1).m.warn);
});

test('Dampfdrucktafel: Sättigungsdrücke', () => {
  near(PP.satProps('nh3', -10).p, 2.908, 0.01);     // bar abs
  near(PP.satProps('nh3', 35).p, 13.51, 0.03);
  near(PP.satProps('co2', -10).p, 26.49, 0.05);
  near(PP.satProps('propane', 40).p, 13.69, 0.05);
  near(PP.satProps('water', 100).p, 1.0142, 0.002);
  near(PP.satProps('nh3', -12.5).p, 2.618, 0.01);   // zwischen den Stützstellen
});

test('Glykol: Stoffwerte, Konzentration, Gefrierpunkt', () => {
  const g = PP.glycolProps('eg', 30, 20);
  near(g.rho, 1045.3, 0.5); near(g.cp, 3645, 5); near(g.eta, 2.156e-3, 0.02e-3); near(g.freeze, -15.7, 0.1);
  assert.ok(PP.glycolProps('pg', 40, 0).eta > PP.glycolProps('pg', 20, 0).eta);
  const seg = { kind: 'pipe', medium: 'eg', conc: 20, tVL: -12, tRL: -8, flowMode: 'power', Q: 10, series: 'copper', auto: true };
  assert.match(PP.calcPipe(seg, {}, 1).warn, /Gefrierpunkt/);
});

test('Kältemittel NH3: Massenstrom und Leitungszustände', () => {
  const base = { kind: 'pipe', medium: 'nh3', t0: -10, tc: 35, sh: 0, flowMode: 'power', Q: 100,
    series: 'steel_10220', vMax: 15, rMax: 0, auto: true };
  const sug = PP.calcPipe({ ...base, id: 's', refLine: 'suction' }, {}, 10);
  const liq = PP.calcPipe({ ...base, id: 'l', refLine: 'liquid', vMax: 1 }, {}, 10);
  const hot = PP.calcPipe({ ...base, id: 'h', refLine: 'discharge' }, {}, 10);
  near(sug.m, 100 / 1084.4 * 3600, 1);              // kg/h, Δh = h''(t0) − h'(tc)
  near(sug.m, liq.m, 1e-9);
  near(sug.fluid.rho, 2.391, 0.005); near(liq.fluid.rho, 587.4, 1);
  assert.ok(sug.V > hot.V && hot.V > liq.V);
  assert.ok(sug.di > hot.di && hot.di > liq.di);
  assert.ok(sug.v <= 15 && liq.v <= 1);
  assert.ok(sug.dTsat > 0);
  // Überhitzung verringert die Dichte
  assert.ok(PP.calcPipe({ ...base, refLine: 'suction', sh: 10 }, {}, 10).fluid.rho < sug.fluid.rho);
  // CO2 transkritisch wird gemeldet
  assert.match(PP.calcPipe({ ...base, medium: 'co2', tc: 40 }, {}, 1).warn, /transkritisch/);
});
