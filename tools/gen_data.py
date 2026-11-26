"""Erzeugt src/data.js: Sättigungsdaten (Dampfdrucktafeln) und Glykol-Stoffwerte aus CoolProp.
Aufruf:  pip install CoolProp && python3 tools/gen_data.py"""
import json, os
import CoolProp, CoolProp.CoolProp as CP

def r(x, n=5):
    return float(('%.' + str(n) + 'g') % x)

SAT = {}
for key, fluid, name, lo, hi in [('co2', 'CO2', 'CO₂ (R744)', -50, 30), ('nh3', 'Ammonia', 'Ammoniak (R717)', -50, 70),
                                 ('propane', 'Propane', 'Propan (R290)', -50, 70), ('water', 'Water', 'Wasser', 5, 150)]:
    d = dict(name=name, tcrit=r(CP.PropsSI('Tcrit', fluid) - 273.15), T=[], p=[], rl=[], rv=[], hl=[], hv=[], ml=[], mv=[])
    for t in range(lo, hi + 1, 5):
        T = t + 273.15
        d['T'].append(t)
        d['p'].append(r(CP.PropsSI('P', 'T', T, 'Q', 0, fluid) / 1e5, 6))      # bar abs
        d['rl'].append(r(CP.PropsSI('D', 'T', T, 'Q', 0, fluid)))             # kg/m³
        d['rv'].append(r(CP.PropsSI('D', 'T', T, 'Q', 1, fluid)))
        d['hl'].append(r(CP.PropsSI('H', 'T', T, 'Q', 0, fluid) / 1e3, 6))    # kJ/kg
        d['hv'].append(r(CP.PropsSI('H', 'T', T, 'Q', 1, fluid) / 1e3, 6))
        d['ml'].append(r(CP.PropsSI('V', 'T', T, 'Q', 0, fluid) * 1e6))       # µPa·s
        d['mv'].append(r(CP.PropsSI('V', 'T', T, 'Q', 1, fluid) * 1e6))
    SAT[key] = d

GLY = {}
TS = list(range(-35, 101, 5))
for key, fluid, name in [('eg', 'AEG', 'Ethylenglykol'), ('pg', 'APG', 'Propylenglykol')]:
    d = dict(name=name, conc=list(range(10, 56, 5)), T=TS, freeze=[], rho=[], cp=[], mu=[])
    for c in d['conc']:
        f = 'INCOMP::%s[%g]' % (fluid, c / 100)
        d['freeze'].append(round(CP.PropsSI('T_FREEZE', 'T', 300, 'P', 2e5, f) - 273.15, 1))
        rho, cp, mu = [], [], []
        for t in TS:
            try:
                T = t + 273.15
                rho.append(r(CP.PropsSI('D', 'T', T, 'P', 2e5, f)))           # kg/m³
                cp.append(r(CP.PropsSI('C', 'T', T, 'P', 2e5, f) / 1e3))      # kJ/(kg·K)
                mu.append(r(CP.PropsSI('V', 'T', T, 'P', 2e5, f) * 1e3))      # mPa·s
            except Exception:
                rho.append(None); cp.append(None); mu.append(None)            # unter Gefrierpunkt
        d['rho'].append(rho); d['cp'].append(cp); d['mu'].append(mu)
    GLY[key] = d

out = os.path.join(os.path.dirname(__file__), '..', 'src', 'data.js')
with open(out, 'w', encoding='utf-8') as fh:
    fh.write('/* Automatisch erzeugt mit tools/gen_data.py (CoolProp %s) – nicht von Hand ändern.\n' % CoolProp.__version__)
    fh.write(' * SAT: Sättigungszustand je Temperatur [°C]: p [bar abs], rl/rv Dichte flüssig/Dampf [kg/m³], hl/hv [kJ/kg], ml/mv [µPa·s]\n')
    fh.write(' * GLY: Wasser-Glykol-Gemische (Vol.-%%, ASHRAE): rho [kg/m³], cp [kJ/(kg·K)], mu [mPa·s]; null = unter Gefrierpunkt */\n')
    fh.write('(function (root) {\n  var D = ' + json.dumps(dict(SAT=SAT, GLY=GLY), ensure_ascii=False, separators=(',', ':')) + ';\n')
    fh.write("  if (typeof module !== 'undefined' && module.exports) module.exports = D;\n  root.PP_DATA = D;\n})(typeof window !== 'undefined' ? window : globalThis);\n")
print('ok', os.path.getsize(out))
