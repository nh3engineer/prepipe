const test = require('node:test');
const assert = require('node:assert');
const PP = require('../src/calc.js');

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b} (±${tol})`);

test('Stoffwerte Wasser', () => {
  const w20 = PP.fluidProps('water', 20);
  near(w20.rho, 998.2, 0.3);
  near(w20.eta, 1.002e-3, 0.03e-3);
  near(w20.cp, 4182, 2);
  near(PP.fluidProps('water', 60).rho, 983.2, 0.5);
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
  const seg = { id: 'a', kind: 'pipe', flowMode: 'power', Q: 20, dT: 20, medium: 'water', temp: 60,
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
  const seg = { id: 'a', kind: 'pipe', flowMode: 'power', Q: 20, dT: 20, medium: 'water', temp: 60,
    series: 'steel_10255', vMax: 1.0, rMax: 100, auto: true };
  const d1 = PP.calcPipe(seg, {}, 1).dim;
  const d2 = PP.calcPipe({ ...seg, Q: 200 }, {}, 1).dim;
  const d3 = PP.calcPipe({ ...seg, dT: 5 }, {}, 1).dim;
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
  const mk = (id, Q) => ({ id, kind: 'pipe', flowMode: 'power', Q, dT: 10, medium: 'water', temp: 50,
    series: 'copper', vMax: 1, rMax: 150, auto: true });
  const a = mk('a', 5), b = mk('b', 7);
  const main = { ...mk('m', 0), flowMode: 'sum', sumIds: ['a', 'b'] };
  const res = PP.calcAll([a, b, main], () => 1);
  near(res.m.V, res.a.V + res.b.V, 1e-9);
  near(res.m.Q, 12, 1e-9);
  a.flowMode = 'sum'; a.sumIds = ['m'];
  assert.ok(PP.calcAll([a, b, main], () => 1).m.warn);
});
