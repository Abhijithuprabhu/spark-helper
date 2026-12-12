/* ===== Spark Helper: circuit engine + levels (pure, no DOM) ===== */
const G = 44, GW = 16, GH = 10;                    // px per grid unit, grid size (points 0..GW, 0..GH)
const GMIN = 1e-12, GOFF = 1e-9, GON = 100, RINT = 0.1;
const BULB_R = 12, BULB_PNOM = 3, BULB_BURN = 1.8;  // 6 V / 12 ohm / 3 W lamp
const LED_VF = 2, LED_RON = 10, LED_MAX = 0.03, LED_REF = 0.015;
const RES_MAXP = 0.5, SHORT_A = 3;

const DEFS = {
  battery:  { name: 'Battery',        terms: { a: [-1, 0], b: [1, 0] } },   // a = minus, b = plus
  bulb:     { name: 'Lamp',           terms: { a: [-1, 0], b: [1, 0] } },
  switch:   { name: 'Switch',         terms: { a: [-1, 0], b: [1, 0] } },
  spdt:     { name: 'Two-way switch', terms: { c: [-1, 0], u: [1, -1], d: [1, 1] } },
  resistor: { name: 'Resistor',       terms: { a: [-1, 0], b: [1, 0] } },
  led:      { name: 'LED',            terms: { a: [-1, 0], b: [1, 0] } },   // a = anode, b = cathode
  fan:      { name: 'Fan',            terms: { a: [-1, 0], b: [1, 0] } },   // shop toy
  buzzer:   { name: 'Buzzer',         terms: { a: [-1, 0], b: [1, 0] } },   // shop toy
  ldr:      { name: 'Light sensor',    terms: { a: [-1, 0], b: [1, 0] } },   // state 0 dark, 1 bright
  ntc:      { name: 'Heat sensor',     terms: { a: [-1, 0], b: [1, 0] } },   // state 0 cold, 1 hot
  nmos:     { name: 'Transistor',      terms: { g: [-1, 0], d: [1, -1], s: [1, 1] } },
  not:      { name: 'NOT gate',        terms: { a: [-1, 0], y: [1, 0] } },
  and:      { name: 'AND gate',        terms: { a: [-1, -1], b: [-1, 1], y: [1, 0] } },
  or:       { name: 'OR gate',         terms: { a: [-1, -1], b: [-1, 1], y: [1, 0] } },
  nand:     { name: 'NAND gate',       terms: { a: [-1, -1], b: [-1, 1], y: [1, 0] } },
  xor:      { name: 'XOR gate',        terms: { a: [-1, -1], b: [-1, 1], y: [1, 0] } }
};
const FAN_R = 15, FAN_NOM = 0.4, BUZ_R = 60, BUZ_NOM = 0.1;
const LDR_DARK = 20000, LDR_LIGHT = 150, NTC_COLD = 15000, NTC_HOT = 10;   // sensors are resistors that change
const FET_RON = 0.5, FET_VTH = 2, FET_MAX = 1;                              // transistor: switch that closes when gate is 2 V above source
const GATE_ROUT = 50, PULLDOWN = 1e-6;                                                       // logic gates are weak: 50 ohm output, powered by the battery
const GATES = { not: a => !a[0], and: a => a[0] && a[1], or: a => a[0] || a[1], nand: a => !(a[0] && a[1]), xor: a => a[0] !== a[1] };
const TOGGLES = { switch: ['off', 'on'], spdt: ['up', 'down'], ldr: ['dark', 'bright'], ntc: ['cold', 'hot'] };
const isToggle = p => !!TOGGLES[p.type];

function rotOff(o, rot) {
  let x = o[0], y = o[1];
  for (let i = 0; i < rot; i++) { const nx = -y, ny = x; x = nx; y = ny; }
  return [x, y];
}
function termPos(p, t) { const o = rotOff(DEFS[p.type].terms[t], p.rot); return [p.x + o[0], p.y + o[1]]; }
function partName(p) { return p.name || (p.type === 'battery' && p.value <= 3 ? 'Cell' : DEFS[p.type].name); }
const BOUNDS = { x0: 0, y0: 0, x1: GW, y1: GH };   // the UI narrows this per level
function fitsInside(p) {
  for (const t in DEFS[p.type].terms) { const q = termPos(p, t); if (q[0] < BOUNDS.x0 || q[0] > BOUNDS.x1 || q[1] < BOUNDS.y0 || q[1] > BOUNDS.y1) return false; }
  return true;
}
function fmtR(v) { return v >= 1000 ? (v / 1000) + 'kΩ' : v + 'Ω'; }

function solveLinear(A, b) {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    if (Math.abs(A[p][i]) < 1e-30) continue;
    if (p !== i) { const t = A[i]; A[i] = A[p]; A[p] = t; const tb = b[i]; b[i] = b[p]; b[p] = tb; }
    for (let r = i + 1; r < n; r++) {
      const f = A[r][i] / A[i][i];
      if (f === 0) continue;
      for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
      b[r] -= f * b[i];
    }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c];
    x[i] = Math.abs(A[i][i]) < 1e-30 ? 0 : s / A[i][i];
  }
  return x;
}

/* Nodal analysis. Wires and coincident terminals merge nets.
   st: optional {partId: 0|1} switch-state overrides. */
function simulate(parts, wires, st) {
  st = st || {};
  const par = {};
  const find = k => {
    if (!(k in par)) par[k] = k;
    let r = k; while (par[r] !== r) r = par[r];
    let c = k; while (par[c] !== r) { const nx = par[c]; par[c] = r; c = nx; }
    return r;
  };
  const uni = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) par[ra] = rb; };
  const keys = new Set(), posMap = {};
  for (const p of parts) {
    for (const t in DEFS[p.type].terms) {
      const k = p.id + '.' + t; keys.add(k); find(k);
      const q = termPos(p, t), pk = q[0] + ',' + q[1];
      if (posMap[pk] !== undefined) uni(posMap[pk], k); else posMap[pk] = k;
    }
  }
  for (const w of wires) if (keys.has(w.from) && keys.has(w.to)) uni(w.from, w.to);

  const bat = parts.find(p => p.type === 'battery');
  const gnd = bat ? find(bat.id + '.a') : null;
  const idx = {}; let n = 0;
  for (const k of keys) { const r = find(k); if (r !== gnd && !(r in idx)) idx[r] = n++; }
  const nd = k => { const r = find(k); return r === gnd ? -1 : idx[r]; };
  const sOf = p => (p.id in st) ? st[p.id] : (p.state || 0);
  const leds = parts.filter(p => p.type === 'led');
  const on = {}; leds.forEach(p => { on[p.id] = false; });
  const fets = parts.filter(p => p.type === 'nmos'), gates = parts.filter(p => GATES[p.type]);
  const fon = {}, gout = {}; fets.forEach(p => { fon[p.id] = false; }); gates.forEach(p => { gout[p.id] = false; });
  const vcc = bat ? (bat.value || 6) : 6;

  function build() {
    const Y = [], rhs = new Array(n).fill(0);
    for (let i = 0; i < n; i++) { Y.push(new Array(n).fill(0)); Y[i][i] += GMIN; }
    const sg = (i, j, g) => {
      if (i >= 0) Y[i][i] += g; if (j >= 0) Y[j][j] += g;
      if (i >= 0 && j >= 0) { Y[i][j] -= g; Y[j][i] -= g; }
    };
    const si = (i, j, I) => { if (i >= 0) rhs[i] += I; if (j >= 0) rhs[j] -= I; };
    for (const p of parts) {
      if (p.type === 'spdt') {
        const c = nd(p.id + '.c'), u = nd(p.id + '.u'), d = nd(p.id + '.d'), s = sOf(p);
        sg(c, u, s ? GOFF : GON); sg(c, d, s ? GON : GOFF); continue;
      }
      if (p.type === 'nmos') { const d = nd(p.id + '.d'), s2 = nd(p.id + '.s'); sg(d, s2, fon[p.id] ? 1 / FET_RON : GOFF); sg(nd(p.id + '.g'), -1, PULLDOWN); continue; }
      if (GATES[p.type]) {
        const y = nd(p.id + '.y'); sg(y, -1, 1 / GATE_ROUT); if (gout[p.id]) si(y, -1, vcc / GATE_ROUT);
        for (const t of ['a', 'b']) if (DEFS[p.type].terms[t]) sg(nd(p.id + '.' + t), -1, PULLDOWN);   // an input nobody pushes reads low
        continue;
      }
      const a = nd(p.id + '.a'), b = nd(p.id + '.b');
      if (p.type === 'battery') { sg(a, b, 1 / RINT); si(b, a, (p.value || 6) / RINT); }
      else if (p.type === 'bulb') sg(a, b, 1 / BULB_R);
      else if (p.type === 'resistor') sg(a, b, 1 / (p.value || 100));
      else if (p.type === 'fan') sg(a, b, 1 / FAN_R);
      else if (p.type === 'buzzer') sg(a, b, 1 / BUZ_R);
      else if (p.type === 'ldr') sg(a, b, 1 / (sOf(p) ? LDR_LIGHT : LDR_DARK));
      else if (p.type === 'ntc') sg(a, b, 1 / (sOf(p) ? NTC_HOT : NTC_COLD));
      else if (p.type === 'switch') sg(a, b, sOf(p) ? GON : GOFF);
      else if (p.type === 'led') {
        if (on[p.id]) { const g = 1 / LED_RON; sg(a, b, g); si(a, b, g * LED_VF); } else sg(a, b, GOFF);
      }
    }
    return { Y, rhs };
  }
  let v = [];
  const volt = k => { const i = nd(k); return i < 0 ? 0 : v[i]; };
  const gateIns = p => ['a', 'b'].filter(t => DEFS[p.type].terms[t]).map(t => volt(p.id + '.' + t) > vcc / 2);
  for (let it = 0; it < 60; it++) {
    const m = build(); v = solveLinear(m.Y, m.rhs);
    let ch = false;
    for (const p of leds) {
      const vak = volt(p.id + '.a') - volt(p.id + '.b');
      if (!on[p.id] && vak > LED_VF + 1e-9) { on[p.id] = true; ch = true; }
      else if (on[p.id] && vak < LED_VF - 1e-9) { on[p.id] = false; ch = true; }
    }
    for (const p of fets) {
      const vgs = volt(p.id + '.g') - volt(p.id + '.s');
      if (!fon[p.id] && vgs > FET_VTH + 1e-9) { fon[p.id] = true; ch = true; }
      else if (fon[p.id] && vgs < FET_VTH - 1e-9) { fon[p.id] = false; ch = true; }
    }
    for (const p of gates) { const o2 = !!GATES[p.type](gateIns(p)); if (o2 !== gout[p.id]) { gout[p.id] = o2; ch = true; } }
    if (!ch) break;
  }

  const info = {}, termI = {}; let short = false;
  for (const p of parts) {
    const o = { v: 0, i: 0, p: 0, bright: 0, burnt: false };
    if (p.type === 'spdt') {
      const vc = volt(p.id + '.c'), vu = volt(p.id + '.u'), vd = volt(p.id + '.d'), s = sOf(p);
      const iu = (vc - vu) * (s ? GOFF : GON), id = (vc - vd) * (s ? GON : GOFF);
      o.i = iu + id; o.state = s;
      termI[p.id + '.c'] = -(iu + id); termI[p.id + '.u'] = iu; termI[p.id + '.d'] = id;
    } else if (p.type === 'nmos') {
      const vd = volt(p.id + '.d'), vs = volt(p.id + '.s'), vg = volt(p.id + '.g');
      const i = fon[p.id] ? (vd - vs) / FET_RON : (vd - vs) * GOFF;
      o.v = vd - vs; o.i = i; o.p = o.v * i; o.on = fon[p.id]; o.bright = fon[p.id] ? 1 : 0; o.burnt = Math.abs(i) > FET_MAX; o.vgs = vg - vs;
      termI[p.id + '.g'] = 0; termI[p.id + '.d'] = -i; termI[p.id + '.s'] = i;
    } else if (GATES[p.type]) {
      const vy = volt(p.id + '.y'), out = gout[p.id], i = ((out ? vcc : 0) - vy) / GATE_ROUT;
      o.out = out ? 1 : 0; o.v = vy; o.i = i; o.bright = o.out; o.ins = gateIns(p).map(x => (x ? 1 : 0));
      for (const t in DEFS[p.type].terms) termI[p.id + '.' + t] = t === 'y' ? i : 0;
    } else {
      const va = volt(p.id + '.a'), vb = volt(p.id + '.b'); let i = 0;
      if (p.type === 'battery') {
        const V = p.value || 6;
        i = V / RINT - (vb - va) / RINT; o.v = vb - va; o.p = o.v * i;
        if (i > SHORT_A) { o.burnt = true; short = true; }
      } else if (p.type === 'bulb') {
        o.v = va - vb; i = o.v / BULB_R; o.p = o.v * i; o.bright = o.p / BULB_PNOM; o.burnt = o.bright > BULB_BURN;
      } else if (p.type === 'resistor') {
        const R = p.value || 100; o.v = va - vb; i = o.v / R; o.p = o.v * i; o.burnt = o.p > RES_MAXP;
      } else if (p.type === 'fan') {
        o.v = va - vb; i = o.v / FAN_R; o.p = o.v * i; o.bright = Math.min(Math.abs(i) / FAN_NOM, 1.3); o.burnt = Math.abs(i) > 0.8;
      } else if (p.type === 'buzzer') {
        o.v = va - vb; i = o.v / BUZ_R; o.p = o.v * i; o.bright = Math.min(Math.abs(i) / BUZ_NOM, 1.3); o.burnt = Math.abs(i) > 0.3;
      } else if (p.type === 'ldr' || p.type === 'ntc') {
        const R = p.type === 'ldr' ? (sOf(p) ? LDR_LIGHT : LDR_DARK) : (sOf(p) ? NTC_HOT : NTC_COLD);
        o.v = va - vb; i = o.v / R; o.p = o.v * i; o.state = sOf(p); o.burnt = o.p > RES_MAXP;
      } else if (p.type === 'switch') {
        const s = sOf(p); o.v = va - vb; i = o.v * (s ? GON : GOFF); o.state = s;
      } else if (p.type === 'led') {
        o.v = va - vb; i = on[p.id] ? (o.v - LED_VF) / LED_RON : o.v * GOFF; if (i < 0) i = 0;
        o.on = on[p.id]; o.bright = Math.min(i / LED_REF, 1.3); o.burnt = i > LED_MAX;
      }
      o.i = i;
      termI[p.id + '.a'] = p.type === 'battery' ? -i : -i; termI[p.id + '.b'] = i;
    }
    info[p.id] = o;
  }
  return { info, termI, short };
}

function allRows(parts, wires) {
  const sw = parts.filter(isToggle).slice(0, 6);
  const rows = [];
  for (let m = 0; m < (1 << sw.length); m++) {
    const st = {}; sw.forEach((p, i) => { st[p.id] = (m >> i) & 1; });
    rows.push({ st, sim: simulate(parts, wires, st) });
  }
  return rows;
}

/* ---------- level helpers ---------- */
const line = (ok, text) => ({ ok, text });
const brightOf = (r, id) => (r.sim.info[id] ? r.sim.info[id].bright : 0);
const mA = a => (a * 1000).toFixed(1) + ' mA';

function describeStates(st, parts) {
  return Object.keys(st).map(id => {
    const p = parts.find(q => q.id === id);
    const base = p ? (p.label || (p.type === 'ldr' ? 'Light' : p.type === 'ntc' ? 'Heat' : 'Switch')) : 'Switch';
    const w = p && TOGGLES[p.type] ? TOGGLES[p.type] : TOGGLES.switch;
    return base + ' ' + w[st[id] ? 1 : 0];
  }).join(', ');
}

/* lamps: ids that must all be on / all be off. expect(st) -> true | false | null (skip) */
function logicEval(rows, parts, lamps, expect, what, verb) {
  what = what || 'lamp'; verb = verb || 'is';
  const bad = []; let tested = 0, partial = false;
  for (const r of rows) {
    const e = expect(r.st); if (e === null) continue; tested++;
    const bs = lamps.map(id => brightOf(r, id));
    const state = bs.every(b => b >= 0.8) ? 1 : bs.every(b => b < 0.05) ? 0 : -1;
    if (state === -1) partial = true;
    if (state !== (e ? 1 : 0)) bad.push({ r, e, state });
  }
  if (!bad.length) return { lines: [line(true, 'Every switch position works (' + tested + ' tested)')], partial };
  return {
    partial,
    lines: bad.slice(0, 3).map(b => line(false,
      (describeStates(b.r.st, parts) || 'No switches') + ': ' + what + ' ' + verb + ' ' +
      (b.state === 1 ? 'on' : b.state === 0 ? 'off' : 'only partly on') + ', should be ' + (b.e ? 'on' : 'off')))
  };
}


/* what: 'off' | 'slow' | 'fast'. expect(st) -> what | null (skip) */
function classEval(rows, parts, id, expect, label) {
  const cls = b => (b < 0.05 ? 'off' : b >= 0.1 && b <= 0.5 ? 'slow' : b >= 0.8 ? 'fast' : 'between');
  const bad = []; let n = 0;
  for (const r of rows) { const e = expect(r.st); if (e === null) continue; n++; const a = cls(brightOf(r, id)); if (a !== e) bad.push({ r, e, a }); }
  if (!bad.length) return { lines: [line(true, label + ': right in every position (' + n + ' tested)')] };
  const word = { off: 'off', slow: 'slow', fast: 'full speed', between: 'in between' };
  return { lines: bad.slice(0, 2).map(b => line(false, (describeStates(b.r.st, parts) || 'No switches') + ': ' + label + ' is ' + word[b.a] + ', should be ' + word[b.e])) };
}

const P = (id, type, x, y, rot, extra) => Object.assign({ id, type, x, y, rot, value: type === 'battery' ? 6 : type === 'resistor' ? 220 : null }, extra || {});

/* ---------- levels ---------- */
const B4 = { x0: 1, y0: 1, x1: 15, y1: 9 };
const RV_BIG = [100, 220, 470, 1000, 4700, 10000];
const LEVELS = [
  {
    id: 1, title: 'Dark Room', who: { name: 'Mina', color: '#e76f51' },
    story: "My room is dark! I have a battery and a lamp, but they are not connected. Can you help me?",
    goal: 'Make the lamp glow.',
    coach: 'Press on a dot and drag to another dot to draw a wire. Join the battery to the lamp.',
    hints: ['Electricity needs a full circle: out of the battery’s + dot, through the lamp, and back to the − dot.',
            'Draw one wire from the battery + to the lamp, and one wire from the lamp back to the battery −.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }), P('lamp', 'bulb', 12, 5, 3, { name: 'Lamp' })],
    fixedWires: [], tray: [], smart: { maxWires: 2 }, parTime: 30, unlocks: ['switch'],
    thanks: 'It is so bright now! Thank you!',
    eval(rows) {
      const b = brightOf(rows[0], 'lamp');
      return { lines: [line(b >= 0.8, 'The lamp glows bright')],
        nudge: b < 0.05 ? 'The lamp is dark. Check that the wires make a full loop: battery + → lamp → battery −.' : 'The lamp is dim. Something is in the way.' };
    },
    solution: { parts: [], wires: [['bat.b', 'lamp.b'], ['lamp.a', 'bat.a']] }
  },
  {
    id: 2, title: 'Click to Light', who: { name: 'Raj', color: '#2a9d8f' },
    story: 'I keep pulling the wire out to turn my lamp off. Please add a switch so I can use my finger instead.',
    goal: 'Add a switch. Lamp on when the switch is on, off when it is off.',
    coach: 'Pick the Switch from your parts, drop it on the board, then wire it into the loop. Click a switch to flip it.',
    hints: ['A switch must sit in the loop, so the current has to pass through it.',
            'Put the switch between the battery + and the lamp. Two wires will do.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }), P('lamp', 'bulb', 13, 5, 3, { name: 'Lamp' })],
    fixedWires: [['bat.a', 'lamp.a']],
    tray: [{ type: 'switch', count: 1, name: 'Switch' }], smart: { maxParts: 1 }, parTime: 45, unlocks: [],
    thanks: 'Click, click! So easy. Thanks!',
    eval(rows, parts) {
      if (!parts.some(p => p.type === 'switch'))
        return { lines: [line(false, 'Add a switch to the loop')], nudge: 'Pick the Switch from your parts and put it in the loop.' };
      const r = logicEval(rows, parts, ['lamp'], st => { const v = Object.values(st); return v.every(x => x) ? true : v.every(x => !x) ? false : null; });
      return { lines: r.lines, nudge: 'The lamp should be on when the switch is on, and off when it is off. Click the switch to flip it and watch the lamp.' };
    },
    solution: { parts: [P('s1', 'switch', 7, 4, 0)], wires: [['bat.b', 's1.a'], ['s1.b', 'lamp.b']] }
  },
  {
    id: 3, title: 'Two Keys', who: { name: 'Dev', color: '#8e6bbf' },
    story: 'The vault lamp must turn on only when both guards press their buttons, A and B. If only one presses, it stays dark.',
    goal: 'Lamp on only when A and B are both on.',
    coach: 'Wire the lamp so the current has to pass through A and then through B. Click the switches to test.',
    hints: ['Current must pass through both switches to reach the lamp.',
            'Put A and B one after the other in the same line (this is called “in series”).'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }), P('lamp', 'bulb', 13, 5, 3, { name: 'Lamp' }),
            P('A', 'switch', 6, 4, 0, { label: 'A', name: 'Switch A' }), P('B', 'switch', 10, 4, 0, { label: 'B', name: 'Switch B' })],
    fixedWires: [['bat.a', 'lamp.a']], tray: [], smart: { maxWires: 3 }, parTime: 60, unlocks: [],
    thanks: 'The vault is safe now. Thank you!',
    eval(rows, parts) {
      const r = logicEval(rows, parts, ['lamp'], st => !!(st.A && st.B));
      return { lines: r.lines, nudge: 'Try all four cases: both off, only A, only B, both on. The lamp should light in the last one only.' };
    },
    solution: { parts: [], wires: [['bat.b', 'A.a'], ['A.b', 'B.a'], ['B.b', 'lamp.b']] }
  },
  {
    id: 4, title: 'Either Door', who: { name: 'Tara', color: '#e9a23b' },
    story: 'My shop has two doors. The lamp should turn on if someone presses A, or B, or both.',
    goal: 'Lamp on when A or B is on.',
    coach: 'This time give the current two separate roads to the lamp. One road through A, one through B.',
    hints: ['If either road is open, current can still get through.',
            'Join the battery + to both A and B. Then join both A and B to the lamp. (This is called “in parallel”.)'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }), P('lamp', 'bulb', 13, 5, 3, { name: 'Lamp' }),
            P('A', 'switch', 7, 3, 0, { label: 'A', name: 'Switch A' }), P('B', 'switch', 7, 5, 0, { label: 'B', name: 'Switch B' })],
    fixedWires: [['bat.a', 'lamp.a']], tray: [], smart: { maxWires: 4 }, parTime: 60, unlocks: ['resistor', 'led'],
    thanks: 'Both doors work. You are great!',
    eval(rows, parts) {
      const r = logicEval(rows, parts, ['lamp'], st => !!(st.A || st.B));
      return { lines: r.lines, nudge: 'The lamp should light when A is on, when B is on, and when both are on.' };
    },
    solution: { parts: [], wires: [['bat.b', 'A.a'], ['bat.b', 'B.a'], ['A.b', 'lamp.b'], ['B.b', 'lamp.b']] }
  },
  {
    id: 5, title: 'Tiny Night-Light', who: { name: 'Nina', color: '#d6456b' },
    story: 'I want a small red night-light. But when I join the LED straight to the battery, it burns out. Help!',
    goal: 'LED glows with 8 to 25 mA. Not too dim, not too bright.',
    coach: 'An LED only works one way round: the triangle points toward the − side. A resistor protects it. Click the resistor to change its value.',
    hints: ['Put a resistor in line with the LED. It limits how much current flows.',
            'Battery + → resistor → LED (flat bar side toward −) → battery −. About 13 mA is nice. Try 220 Ω.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 5, name: 'Battery' })], fixedWires: [],
    tray: [{ type: 'led', count: 1, name: 'LED' }, { type: 'resistor', count: 1, name: 'Resistor', value: 100 }],
    smart: { maxParts: 2 }, parTime: 90, unlocks: ['cells'],
    thanks: 'A perfect little glow. Thank you!',
    eval(rows, parts) {
      const led = parts.find(p => p.type === 'led');
      if (!led) return { lines: [line(false, 'Add the LED from your parts')], nudge: 'Pick the LED from the parts tray and place it on the board.' };
      const i = rows[0].sim.info[led.id].i;
      const lines = [line(i >= 0.008, 'Bright enough (8 mA or more). Now: ' + mA(i)), line(i <= 0.025, 'Not too bright (25 mA or less)')];
      let nudge = '';
      if (i < 0.0005) nudge = 'The LED is dark. Is there a full loop? Is the LED the right way round? The triangle should point toward the battery − side.';
      else if (i < 0.008) nudge = 'Too dim. The resistor is too big. Click it and pick a smaller value.';
      else if (i > 0.025) nudge = 'Too much current. The resistor is too small, and the LED could burn out. Pick a bigger value.';
      return { lines, nudge };
    },
    solution: { parts: [P('d1', 'led', 10, 4, 0), P('r1', 'resistor', 6, 4, 0, { value: 220 })],
      wires: [['bat.b', 'r1.a'], ['r1.b', 'd1.a'], ['d1.b', 'bat.a']] }
  },
  {
    id: 6, title: 'Cell Pack', who: { name: 'Old Joe', color: '#5b7c99' },
    story: 'My lantern needs a 6 V lamp, but I only have little 3 V cells. Careful: too much power will burn the lamp out.',
    goal: 'Lamp glows bright without burning out.',
    coach: 'Cells add up when you join them end to end (+ of one touches − of the next). Parts that touch dot to dot connect by themselves.',
    hints: ['One cell gives 3 V, but the lamp wants 6 V.',
            'Use exactly two cells in a row: + of one to − of the next. Three would give 9 V, which is too much.'],
    fixed: [P('lamp', 'bulb', 13, 5, 3, { name: 'Lamp' })], fixedWires: [],
    tray: [{ type: 'battery', value: 3, count: 3, name: 'Cell 3 V' }],
    smart: { maxParts: 2 }, parTime: 90, unlocks: [],
    thanks: 'Warm light at last. Thank you!',
    eval(rows, parts) {
      const b = brightOf(rows[0], 'lamp');
      const volts = Math.abs(rows[0].sim.info.lamp.v);
      let nudge = '';
      if (b < 0.05) nudge = 'The lamp is dark. Make a full loop through the cells and the lamp.';
      else if (b < 0.8) nudge = 'Too dim. The lamp wants 6 V but it only gets about ' + volts.toFixed(1) + ' V. Join cells end to end.';
      return { lines: [line(b >= 0.8, 'The lamp glows bright (about ' + volts.toFixed(1) + ' V)')], nudge };
    },
    solution: { parts: [P('c1', 'battery', 4, 7, 3, { value: 3 }), P('c2', 'battery', 4, 5, 3, { value: 3 })],
      wires: [['c2.b', 'lamp.b'], ['lamp.a', 'c1.a']] }
  },
  {
    id: 7, title: 'Reading Desk', who: { name: 'Sam', color: '#3d9970' },
    story: 'I have two lamps for my desk. I want both to be bright, with one switch to turn them on and off together.',
    goal: 'Both lamps bright when the switch is on. Both off when it is off.',
    coach: 'If you put the lamps in one line they share the battery and glow dim. Try side by side.',
    hints: ['In one line (series) each lamp only gets half of the 6 V.',
            'Put the lamps side by side (parallel): join their top dots together, and their bottom dots together. The switch goes before them.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }),
            P('lamp1', 'bulb', 10, 5, 3, { name: 'Lamp 1', label: 'Lamp 1' }), P('lamp2', 'bulb', 13, 5, 3, { name: 'Lamp 2', label: 'Lamp 2' })],
    fixedWires: [], tray: [{ type: 'switch', count: 1, name: 'Switch' }], smart: { maxWires: 5 }, parTime: 90, unlocks: ['spdt'],
    thanks: 'Two bright lamps, one switch. Perfect!',
    eval(rows, parts) {
      if (!parts.some(p => p.type === 'switch'))
        return { lines: [line(false, 'Add a switch')], nudge: 'Pick the Switch from your parts and wire it in.' };
      const r = logicEval(rows, parts, ['lamp1', 'lamp2'], st => { const v = Object.values(st); return v.every(x => x) ? true : v.every(x => !x) ? false : null; });
      return { lines: r.lines,
        nudge: r.partial ? 'The lamps are dim because they share the battery in one line. Wire them side by side (parallel) so each gets the full 6 V.' : 'Both lamps should be bright when the switch is on, and both dark when it is off.' };
    },
    solution: { parts: [P('s1', 'switch', 6, 4, 0)],
      wires: [['bat.b', 's1.a'], ['s1.b', 'lamp1.b'], ['lamp1.b', 'lamp2.b'], ['lamp1.a', 'lamp2.a'], ['lamp1.a', 'bat.a']] }
  },
  {
    id: 8, title: 'Hallway Light', who: { name: 'Lakshmi', color: '#c0713a' },
    story: 'My hallway has a switch at each end. I want to turn the light on at one end and off at the other end. Every flip of either switch should change the light.',
    goal: 'Flipping A or B always toggles the lamp.',
    coach: 'These are two-way switches. Click one to flip it up or down. The middle-left dot is the “common” dot.',
    hints: ['Each switch has one common dot and two choices (up and down). The lamp gets power through A’s common and B’s common.',
            'Battery + → A common. Then two wires between A and B (up to up, down to down). Then B common → lamp.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }), P('lamp', 'bulb', 14, 5, 3, { name: 'Lamp' }),
            P('A', 'spdt', 5, 4, 0, { label: 'A', name: 'Switch A' }), P('B', 'spdt', 11, 4, 2, { label: 'B', name: 'Switch B' })],
    fixedWires: [['bat.a', 'lamp.a']], tray: [], smart: { maxWires: 4 }, parTime: 150, unlocks: [],
    thanks: 'Now I never walk in the dark. Thank you!',
    eval(rows, parts) {
      const get = (a, b) => rows.find(r => r.st.A === a && r.st.B === b);
      const lit = r => { const b = brightOf(r, 'lamp'); return b >= 0.8 ? 1 : b < 0.05 ? 0 : -1; };
      const L = [lit(get(0, 0)), lit(get(0, 1)), lit(get(1, 0)), lit(get(1, 1))];
      const clean = L.every(x => x !== -1);
      const flipA = clean && L[0] !== L[2] && L[1] !== L[3];
      const flipB = clean && L[0] !== L[1] && L[2] !== L[3];
      return { lines: [line(clean, 'Lamp is fully on or fully off in every position'), line(flipA, 'Flipping A toggles the lamp'), line(flipB, 'Flipping B toggles the lamp')],
        nudge: 'Start with both switches up. Flip A: the lamp should change. Flip B: it should change again. Both travelling wires between A and B matter.' };
    },
    solution: { parts: [], wires: [['bat.b', 'A.c'], ['A.u', 'B.d'], ['A.d', 'B.u'], ['B.c', 'lamp.b']] }
  },
  {
    id: 9, title: 'Rocket Panel', who: { name: 'Captain Ria', color: '#4e79d4' },
    story: 'The launch lamp turns on if A and B are both pressed, or if the emergency button C is pressed on its own.',
    goal: 'Lamp on when (A and B) or C.',
    coach: 'Mix both ideas: A and B in one line, and C on its own road next to them.',
    hints: ['“A and B” means a line (series). “or C” means a second road (parallel).',
            'Make one road: battery + → A → B → lamp. Make a second road: battery + → C → lamp.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }), P('lamp', 'bulb', 14, 5, 3, { name: 'Lamp' }),
            P('A', 'switch', 6, 3, 0, { label: 'A', name: 'Switch A' }), P('B', 'switch', 10, 3, 0, { label: 'B', name: 'Switch B' }),
            P('C', 'switch', 8, 5, 0, { label: 'C', name: 'Switch C' })],
    fixedWires: [['bat.a', 'lamp.a']], tray: [], smart: { maxWires: 5 }, parTime: 150, unlocks: [],
    thanks: 'Ten, nine, eight… we are go! Thank you!',
    eval(rows, parts) {
      const r = logicEval(rows, parts, ['lamp'], st => !!((st.A && st.B) || st.C));
      return { lines: r.lines, nudge: 'Check: C alone must light the lamp. A alone or B alone must not. A and B together must.' };
    },
    solution: { parts: [], wires: [['bat.b', 'A.a'], ['A.b', 'B.a'], ['B.b', 'lamp.b'], ['bat.b', 'C.a'], ['C.b', 'lamp.b']] }
  },
  {
    id: 10, title: 'Party Sign', who: { name: 'Kiran', color: '#b5483a' },
    story: 'My party sign has two LEDs and a 9 V battery. They burn out fast. Can you protect them? Bonus: use as few resistors as you can!',
    goal: 'Both LEDs glow between 4 and 25 mA. None burns out.',
    coach: '9 V is a lot for an LED. Resistors protect them. Can one resistor protect both?',
    hints: ['Each LED uses about 2 V. The rest of the 9 V must be used up by a resistor.',
            'Try putting both LEDs in one line with one resistor: about 470 Ω gives a nice glow.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 9, name: 'Battery' }),
            P('led1', 'led', 10, 3, 0, { label: 'LED 1', name: 'LED 1' }), P('led2', 'led', 10, 7, 0, { label: 'LED 2', name: 'LED 2' })],
    fixedWires: [], tray: [{ type: 'resistor', count: 2, name: 'Resistor', value: 100 }],
    smart: { maxParts: 1 }, parTime: 150, unlocks: [],
    thanks: 'The party is saved. You are a star!',
    eval(rows) {
      const s = rows[0].sim.info, i1 = s.led1.i, i2 = s.led2.i;
      const ok = i => i >= 0.004 && i <= 0.025;
      const lines = [line(ok(i1), 'LED 1: ' + mA(i1) + (ok(i1) ? '' : i1 < 0.004 ? ' (too dim)' : ' (too bright)')),
                     line(ok(i2), 'LED 2: ' + mA(i2) + (ok(i2) ? '' : i2 < 0.004 ? ' (too dim)' : ' (too bright)'))];
      let nudge = '';
      if (Math.max(i1, i2) < 0.0005) nudge = 'Both LEDs are dark. Make a full loop. The LEDs are fixed, so their triangle direction is already set.';
      else if (Math.max(i1, i2) > 0.025) nudge = 'Too much current. Use a bigger resistor value.';
      else if (Math.min(i1, i2) < 0.004) nudge = 'One LED is dark or dim. Does current flow through both LEDs?';
      return { lines, nudge };
    },
    solution: { parts: [P('r1', 'resistor', 6, 4, 0, { value: 470 })],
      wires: [['bat.b', 'r1.a'], ['r1.b', 'led1.a'], ['led1.b', 'led2.a'], ['led2.b', 'bat.a']] }
  }
,
  /* ================= Chapter 2: The Workshop ================= */
  {
    id: 11, title: 'Hot Afternoon', who: { name: 'Asha', color: '#d98324' }, chapter: 2,
    story: 'It is so hot in my room! I have a battery and a little fan, but nothing is joined. I would like a switch too, so the fan only spins when I want.',
    goal: 'Fan spins fast when the switch is on, and stops when it is off.',
    coach: 'This time you place the parts yourself. Pick the Fan and the Switch from your parts, drop them on the board, then wire a full loop.',
    hints: ['A fan is just like a lamp: it needs a full loop from the battery + dot and back to the − dot.',
            'Battery + → switch → fan → battery −. Three wires will do.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' })], fixedWires: [],
    tray: [{ type: 'fan', count: 1, name: 'Fan' }, { type: 'switch', count: 1, name: 'Switch' }],
    smart: { maxWires: 3 }, parTime: 60, unlocks: [],
    thanks: 'Ahh, a cool breeze. Thank you!',
    eval(rows, parts) {
      const fan = parts.find(p => p.type === 'fan'), sw = parts.find(p => p.type === 'switch');
      if (!fan) return { lines: [line(false, 'Add the fan from your parts')], nudge: 'Pick the Fan from your parts and put it on the board.' };
      if (!sw) return { lines: [line(false, 'Add the switch from your parts')], nudge: 'Pick the Switch from your parts and wire it into the loop.' };
      const r = logicEval(rows, parts, [fan.id], st => !!st[sw.id], 'fan');
      return { lines: r.lines, nudge: 'The fan should spin fast when the switch is on, and stand still when it is off. Click the switch to test it.' };
    },
    solution: { parts: [P('f1', 'fan', 9, 5, 3), P('s1', 'switch', 6, 4, 0)], wires: [['bat.b', 's1.a'], ['s1.b', 'f1.b'], ['f1.a', 'bat.a']] }
  },
  {
    id: 12, title: 'Door Bell', who: { name: 'Mr. Pillai', color: '#2e7d6b' },
    story: 'I have a front door button (A) and a back door button (B). Pressing either one should ring the buzzer AND light the porch lamp, both at full strength.',
    goal: 'Buzzer and lamp both full when A or B is pressed.',
    coach: 'The lamp and the buzzer need different amounts of current. Give each of them its own road to the battery.',
    hints: ['If you put the buzzer and lamp in one line, they share the battery and the lamp stays dark.',
            'First join A and B side by side (parallel). Then join the lamp and the buzzer side by side too.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }),
            P('lamp', 'bulb', 11, 5, 3, { name: 'Porch lamp' }), P('buz', 'buzzer', 14, 5, 3, { name: 'Buzzer' }),
            P('A', 'switch', 6, 3, 0, { label: 'A', name: 'Switch A' }), P('B', 'switch', 6, 5, 0, { label: 'B', name: 'Switch B' })],
    fixedWires: [['bat.a', 'lamp.a'], ['lamp.a', 'buz.a']], tray: [], smart: { maxWires: 5 }, parTime: 90, unlocks: [],
    thanks: 'Ding dong! Both doors work. Thank you!',
    eval(rows, parts) {
      const r = logicEval(rows, parts, ['lamp', 'buz'], st => !!(st.A || st.B), 'the lamp and buzzer', 'are');
      return { lines: r.lines,
        nudge: r.partial ? 'One of them is weak. When parts share one line, each gets only some of the push. Wire the lamp and the buzzer side by side (parallel).' : 'Press A, then B, then both. The lamp and the buzzer should work every time.' };
    },
    solution: { parts: [], wires: [['bat.b', 'A.a'], ['bat.b', 'B.a'], ['A.b', 'lamp.b'], ['B.b', 'lamp.b'], ['lamp.b', 'buz.b']] }
  },
  {
    id: 13, title: 'Gentle Breeze', who: { name: 'Baby Meera’s mum', color: '#b5649a' },
    story: 'My baby sleeps near the fan. With this battery it blows far too hard. Can you slow it down, but not stop it?',
    goal: 'Fan spins slowly: between 10% and 50% of full speed.',
    coach: 'A resistor slows the current down. A bigger resistor means a slower fan. Click the resistor to change its value.',
    hints: ['Put a resistor in line with the fan, just like with the LED.',
            'Battery + → resistor → fan → battery −. Too big a resistor stops the fan, so try 100 Ω.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }), P('fan', 'fan', 13, 5, 3, { name: 'Fan' })],
    fixedWires: [['bat.a', 'fan.a']], tray: [{ type: 'resistor', count: 1, name: 'Resistor', value: 1000 }],
    smart: { maxParts: 1 }, parTime: 90, unlocks: [],
    thanks: 'She is sleeping like a log. Thank you!',
    eval(rows) {
      const b = brightOf(rows[0], 'fan');
      const pct = Math.round(Math.min(b, 1.3) * 100);
      const lines = [line(b >= 0.1, 'Still spinning (at least 10%). Now: ' + pct + '%'), line(b <= 0.5, 'Not too fast (50% or less)')];
      let nudge = '';
      if (b < 0.01) nudge = 'The fan is not moving. Make a full loop through the resistor and the fan.';
      else if (b < 0.1) nudge = 'Too slow, the fan nearly stops. The resistor is too big. Click it and pick a smaller value.';
      else if (b > 0.5) nudge = 'Too fast. Put a resistor in line with the fan to slow it down.';
      return { lines, nudge };
    },
    solution: { parts: [P('r1', 'resistor', 7, 4, 0, { value: 100 })], wires: [['bat.b', 'r1.a'], ['r1.b', 'fan.b']] }
  },
  {
    id: 14, title: 'Two Speeds', who: { name: 'Chef Omar', color: '#c4542d' },
    story: 'My kitchen fan runs at a gentle speed most of the time. When it gets smoky I want to flick one switch for full power. Same battery.',
    goal: 'Switch off: slow (10% to 50%). Switch on: full speed.',
    coach: 'Idea: a switch can jump over a resistor. When the switch is closed the current takes the easy road and skips the resistor.',
    hints: ['Keep the resistor in line with the fan. Then put the switch side by side with the resistor.',
            'Join the switch’s two dots to the resistor’s two dots. Closed switch = resistor skipped = full speed.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }), P('fan', 'fan', 13, 5, 3, { name: 'Fan' })],
    fixedWires: [['bat.a', 'fan.a']],
    tray: [{ type: 'resistor', count: 1, name: 'Resistor', value: 1000 }, { type: 'switch', count: 1, name: 'Switch' }],
    smart: { maxWires: 4 }, parTime: 150, unlocks: [],
    thanks: 'Gentle or powerful, my choice. Thank you!',
    eval(rows, parts) {
      const sw = parts.find(p => p.type === 'switch'), res = parts.find(p => p.type === 'resistor');
      if (!sw || !res) return { lines: [line(false, 'Add the resistor and the switch')], nudge: 'Pick both the Resistor and the Switch from your parts.' };
      const on = rows.find(r => r.st[sw.id] === 1), off = rows.find(r => r.st[sw.id] === 0);
      const bOn = brightOf(on, 'fan'), bOff = brightOf(off, 'fan');
      const lines = [line(bOff >= 0.1 && bOff <= 0.5, 'Switch off: gentle speed (now ' + Math.round(Math.min(bOff, 1.3) * 100) + '%)'),
                     line(bOn >= 0.8, 'Switch on: full speed (now ' + Math.round(Math.min(bOn, 1.3) * 100) + '%)')];
      let nudge = '';
      if (bOff > 0.5) nudge = 'With the switch off the fan is still too fast. The resistor must always be in line, and the switch only jumps over it.';
      else if (bOff < 0.1) nudge = 'With the switch off the fan almost stops. Use a smaller resistor, or check the wires.';
      else if (bOn < 0.8) nudge = 'With the switch on the fan is not full speed yet. Closing the switch should let the current skip the resistor.';
      return { lines, nudge };
    },
    solution: { parts: [P('r1', 'resistor', 7, 4, 0, { value: 100 }), P('s1', 'switch', 7, 6, 0)],
      wires: [['bat.b', 'r1.a'], ['r1.b', 'fan.b'], ['s1.a', 'r1.a'], ['s1.b', 'r1.b']] }
  },
  {
    id: 15, title: 'Cabinet Light', who: { name: 'Gopal', color: '#6a5acd' },
    story: 'My cabinet has a lamp inside. I want a little red LED on the outside that glows whenever the lamp is on, so I know I left it on. One switch for both, please.',
    goal: 'Switch on: lamp bright and LED glowing (5 to 25 mA). Switch off: both dark.',
    coach: 'The LED needs its own resistor to stay safe. Give the LED its own road, side by side with the lamp.',
    hints: ['The lamp and the LED are two separate roads from the same switch. Only the LED road has a resistor.',
            'Battery + → switch. From the switch: one wire to the lamp, and another through the resistor and then the LED. Try 220 Ω.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }), P('lamp', 'bulb', 13, 5, 3, { name: 'Cabinet lamp' })],
    fixedWires: [['bat.a', 'lamp.a']],
    tray: [{ type: 'switch', count: 1, name: 'Switch' }, { type: 'led', count: 1, name: 'LED' }, { type: 'resistor', count: 1, name: 'Resistor', value: 100 }],
    smart: { maxParts: 3 }, parTime: 150, unlocks: [],
    thanks: 'Now I always know. Thank you!',
    eval(rows, parts) {
      const sw = parts.find(p => p.type === 'switch'), led = parts.find(p => p.type === 'led');
      if (!sw) return { lines: [line(false, 'Add a switch')], nudge: 'Pick the Switch from your parts and wire it in.' };
      if (!led) return { lines: [line(false, 'Add the LED')], nudge: 'Pick the LED from your parts and put it on the board.' };
      const on = rows.find(r => r.st[sw.id] === 1), off = rows.find(r => r.st[sw.id] === 0);
      const iOn = on.sim.info[led.id].i, bl = brightOf(on, 'lamp'), iOff = off.sim.info[led.id].i, blOff = brightOf(off, 'lamp');
      const lines = [line(bl >= 0.8, 'Switch on: lamp is bright'),
                     line(iOn >= 0.005 && iOn <= 0.025, 'Switch on: LED glows (5 to 25 mA). Now: ' + mA(iOn)),
                     line(Math.abs(iOff) < 0.0005 && blOff < 0.05, 'Switch off: lamp and LED are both dark')];
      let nudge = '';
      if (bl < 0.8) nudge = 'The lamp is not bright. Is it joined to the switch? Is the LED road taking its power by mistake?';
      else if (iOn < 0.0005) nudge = 'The LED is dark. It needs a full loop, the right way round (triangle toward the − side), and a resistor.';
      else if (iOn < 0.005) nudge = 'The LED is too dim. Pick a smaller resistor.';
      else if (iOn > 0.025) nudge = 'The LED gets too much current. Pick a bigger resistor.';
      else if (!(Math.abs(iOff) < 0.0005)) nudge = 'The switch should turn both the lamp and the LED off. Put it before both roads.';
      return { lines, nudge };
    },
    solution: { parts: [P('s1', 'switch', 6, 4, 0), P('r1', 'resistor', 9, 3, 0, { value: 220 }), P('d1', 'led', 11, 3, 0)],
      wires: [['bat.b', 's1.a'], ['s1.b', 'lamp.b'], ['s1.b', 'r1.a'], ['r1.b', 'd1.a'], ['d1.b', 'lamp.a']] }
  },
  {
    id: 16, title: 'Train Signal', who: { name: 'Ravi', color: '#3a7bbf' },
    story: 'My toy railway has a green lamp and a red lamp. One two-way switch should choose: switch up shows green, switch down shows red. Never both.',
    goal: 'Switch up: only the green lamp. Switch down: only the red lamp.',
    coach: 'A two-way switch sends power to one of two places. Join the common dot to the battery, then each choice to one lamp.',
    hints: ['The common dot (left) takes the power in. The up dot and the down dot are the two choices.',
            'Battery + → common. Up → green lamp. Down → red lamp. The lamps already go back to the battery −.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }),
            P('G', 'bulb', 11, 3, 0, { label: 'Green', name: 'Green lamp', tint: 'G' }), P('R', 'bulb', 11, 7, 0, { label: 'Red', name: 'Red lamp', tint: 'R' })],
    fixedWires: [['bat.a', 'G.b'], ['G.b', 'R.b']],
    tray: [{ type: 'spdt', count: 1, name: 'Two-way switch' }], smart: { maxWires: 3 }, parTime: 90, unlocks: [],
    thanks: 'Green means go, red means stop. Thank you!',
    eval(rows, parts) {
      const sw = parts.find(p => p.type === 'spdt');
      if (!sw) return { lines: [line(false, 'Add the two-way switch')], nudge: 'Pick the Two-way switch from your parts.' };
      const up = rows.find(r => r.st[sw.id] === 0), dn = rows.find(r => r.st[sw.id] === 1);
      const gU = brightOf(up, 'G'), rU = brightOf(up, 'R'), gD = brightOf(dn, 'G'), rD = brightOf(dn, 'R');
      const lines = [line(gU >= 0.8 && rU < 0.05, 'Switch up: only the green lamp is on'),
                     line(rD >= 0.8 && gD < 0.05, 'Switch down: only the red lamp is on')];
      let nudge = 'Click the switch to flip it. Up should show green, down should show red.';
      if (gU < 0.05 && rU < 0.05 && gD < 0.05 && rD < 0.05) nudge = 'Both lamps are always dark. The common dot must join the battery +, and the up and down dots must reach the lamps.';
      else if (rU >= 0.8 && gD >= 0.8) nudge = 'Colours are swapped. Move the wires so that up goes to green and down goes to red.';
      return { lines, nudge };
    },
    solution: { parts: [P('S', 'spdt', 6, 5, 0)], wires: [['bat.b', 'S.c'], ['S.u', 'G.a'], ['S.d', 'R.a']] }
  },
  {
    id: 17, title: 'Burglar Alarm', who: { name: 'Mrs. Kapoor', color: '#a8465a' },
    story: 'My shop alarm should ring if the door sensor (A) or the window sensor (B) is triggered, but only when the master key (M) has switched the alarm on.',
    goal: 'Buzzer rings only when M is on AND (A or B) is on.',
    coach: 'Think of it in two steps. First, A or B (side by side). Then M must be in the same line as that pair.',
    hints: ['M must always be in the path, so it sits in series. A and B are the “either one” part.',
            'Battery + → M. Then from M, one road through A and one road through B, both ending at the buzzer.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }), P('buz', 'buzzer', 13, 5, 3, { name: 'Alarm buzzer' }),
            P('M', 'switch', 4, 4, 0, { label: 'M', name: 'Master key M' }),
            P('A', 'switch', 9, 3, 0, { label: 'A', name: 'Door sensor A' }), P('B', 'switch', 9, 5, 0, { label: 'B', name: 'Window sensor B' })],
    fixedWires: [['bat.a', 'buz.a']], tray: [], smart: { maxWires: 5 }, parTime: 150, unlocks: [],
    thanks: 'Safe and sound. Thank you!',
    eval(rows, parts) {
      const r = logicEval(rows, parts, ['buz'], st => !!(st.M && (st.A || st.B)), 'the buzzer');
      return { lines: r.lines, nudge: 'Check: with M off the buzzer must stay silent. With M on, A alone or B alone must ring it.' };
    },
    solution: { parts: [], wires: [['bat.b', 'M.a'], ['M.b', 'A.a'], ['M.b', 'B.a'], ['A.b', 'buz.b'], ['B.b', 'buz.b']] }
  },
  {
    id: 18, title: 'Control Room', who: { name: 'Chief Anita', color: '#1f6f8b' },
    story: 'Our little control room has a master switch (M). With M on, the lamp is always on. The fan runs only if A is also on. The buzzer sounds only if B is also on. Can you wire it all?',
    goal: 'M on: lamp on. M and A: fan on. M and B: buzzer on. M off: everything off.',
    coach: 'Big job, small steps. Start with M, since it controls everything. Then give the lamp, the fan and the buzzer each their own road.',
    hints: ['M goes first, right after the battery. Everything else hangs off the other side of M.',
            'After M: lamp directly. Fan through A. Buzzer through B. All three side by side.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }),
            P('M', 'switch', 4, 4, 0, { label: 'M', name: 'Master M' }),
            P('A', 'switch', 8, 3, 0, { label: 'A', name: 'Switch A' }), P('B', 'switch', 8, 7, 0, { label: 'B', name: 'Switch B' }),
            P('fan', 'fan', 12, 3, 0, { name: 'Fan' }), P('lamp', 'bulb', 12, 5, 0, { name: 'Lamp' }), P('buz', 'buzzer', 12, 7, 0, { name: 'Buzzer' })],
    fixedWires: [['fan.b', 'lamp.b'], ['lamp.b', 'buz.b'], ['buz.b', 'bat.a']], tray: [], smart: { maxWires: 6 }, parTime: 240, unlocks: [],
    thanks: 'Everything runs like a dream. You are a true Spark Helper!',
    eval(rows, parts) {
      const a = logicEval(rows, parts, ['lamp'], st => !!st.M, 'lamp');
      const b = logicEval(rows, parts, ['fan'], st => !!(st.M && st.A), 'fan');
      const c = logicEval(rows, parts, ['buz'], st => !!(st.M && st.B), 'buzzer');
      const tag = (t, r) => r.lines.map(l => line(l.ok, t + ': ' + l.text));
      return { lines: [].concat(tag('Lamp', a), tag('Fan', b), tag('Buzzer', c)), nudge: 'Test every case. M off: all quiet. M on: lamp lights. M and A: fan spins. M and B: buzzer sounds.' };
    },
    solution: { parts: [], wires: [['bat.b', 'M.a'], ['M.b', 'A.a'], ['M.b', 'lamp.a'], ['M.b', 'B.a'], ['A.b', 'fan.a'], ['B.b', 'buz.a']] }
  }
,
  /* ================= Chapter 3: The Engineer's Bench ================= */
  {
    id: 19, title: 'Party Lights', who: { name: 'Uncle Vikram', color: '#7a4fb3' },
    story: 'I only have a strong 9 V battery and two 6 V lamps. One lamp on 9 V burns out in a blink. Can you light both of them safely, with one switch?',
    goal: 'Switch on: both lamps glow (at least half bright) and none burns out. Switch off: both dark.',
    coach: 'If two lamps share the battery in one line, each one gets only a part of the 9 V.',
    hints: ['A lamp burns out when it gets far more than 6 V. Make the two lamps split the 9 V between them.',
            'Put the switch and both lamps in one line (series): battery + → switch → lamp 1 → lamp 2 → battery −.'],
    bulbNudge: 'A lamp burned out. The 9 V battery is too strong for a lamp on its own. Let the two lamps share it, one after the other.',
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 9, name: 'Battery' }),
            P('lamp1', 'bulb', 8, 5, 3, { name: 'Lamp 1', label: 'Lamp 1' }), P('lamp2', 'bulb', 13, 5, 3, { name: 'Lamp 2', label: 'Lamp 2' })],
    fixedWires: [['bat.a', 'lamp2.a']], tray: [{ type: 'switch', count: 1, name: 'Switch' }], smart: { maxWires: 3 }, parTime: 90, unlocks: [],
    thanks: 'Two happy lamps. Thank you!',
    eval(rows, parts) {
      const sw = parts.find(p => p.type === 'switch');
      if (!sw) return { lines: [line(false, 'Add the switch')], nudge: 'Pick the Switch from your parts and wire it in.' };
      const on = rows.find(r => r.st[sw.id] === 1), off = rows.find(r => r.st[sw.id] === 0);
      const b1 = brightOf(on, 'lamp1'), b2 = brightOf(on, 'lamp2');
      const lines = [line(b1 >= 0.45, 'Switch on: lamp 1 glows'), line(b2 >= 0.45, 'Switch on: lamp 2 glows'),
                     line(brightOf(off, 'lamp1') < 0.05 && brightOf(off, 'lamp2') < 0.05, 'Switch off: both lamps are dark')];
      return { lines, nudge: 'Both lamps must glow when the switch is on. If they are in one line, each gets about 4.5 V, which is safe.' };
    },
    solution: { parts: [P('s1', 'switch', 5, 4, 0)], wires: [['bat.b', 's1.a'], ['s1.b', 'lamp1.b'], ['lamp1.a', 'lamp2.b']] }
  },
  {
    id: 20, title: 'LED Strip', who: { name: 'Meena', color: '#c2417f' },
    story: 'I built a strip of three LEDs for my bookshelf, with a 9 V battery. They all burn out at once. I only have room for one resistor!',
    goal: 'All three LEDs glow between 4 and 25 mA. None burns out. Use only one resistor.',
    coach: 'Each LED uses about 2 V. Three in a line use about 6 V. Then a resistor can handle what is left of the 9 V.',
    hints: ['LEDs in one line share the same current, so one resistor protects all three.',
            'Battery + → resistor → LED 1 → LED 2 → LED 3 → battery −. Try 100 Ω or 220 Ω.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 9, name: 'Battery' }),
            P('led1', 'led', 9, 3, 0, { label: 'LED 1', name: 'LED 1' }), P('led2', 'led', 9, 5, 0, { label: 'LED 2', name: 'LED 2' }), P('led3', 'led', 9, 7, 0, { label: 'LED 3', name: 'LED 3' })],
    fixedWires: [], tray: [{ type: 'resistor', count: 1, name: 'Resistor', value: 1000 }], smart: { maxParts: 1 }, parTime: 120, unlocks: [],
    thanks: 'My shelf looks amazing. Thank you!',
    eval(rows) {
      const s = rows[0].sim.info, ids = ['led1', 'led2', 'led3'], ok = i => i >= 0.004 && i <= 0.025;
      const lines = ids.map((id, k) => line(ok(s[id].i), 'LED ' + (k + 1) + ': ' + mA(s[id].i) + (ok(s[id].i) ? '' : s[id].i < 0.004 ? ' (too dim)' : ' (too bright)')));
      const mx = Math.max(...ids.map(id => s[id].i)), mn = Math.min(...ids.map(id => s[id].i));
      let nudge = '';
      if (mx < 0.0005) nudge = 'All dark. Make a full loop through the resistor and all three LEDs, with every triangle pointing the same way.';
      else if (mx > 0.025) nudge = 'Too much current. Use a bigger resistor value.';
      else if (mn < 0.004) nudge = 'Too dim, or one LED is not in the loop. Check every LED, and try a smaller resistor.';
      return { lines, nudge };
    },
    solution: { parts: [P('r1', 'resistor', 5, 4, 0, { value: 100 })],
      wires: [['bat.b', 'r1.a'], ['r1.b', 'led1.a'], ['led1.b', 'led2.a'], ['led2.b', 'led3.a'], ['led3.b', 'bat.a']] }
  },
  {
    id: 21, title: 'Emergency Stop', who: { name: 'Foreman Bose', color: '#b3541e' },
    story: 'Our factory fan runs when sensor A or sensor B says so. But the big red STOP switch (E) must always win. Up is normal, down means STOP pressed.',
    goal: 'Fan runs when (A or B) is on and E is up. If E is pressed (down), the fan is off.',
    coach: 'A two-way switch can act as a normal “stop” switch: use only its common dot and its UP dot. Put it where everything must pass through.',
    hints: ['E must sit in the line that feeds everything, so pressing it cuts all power.',
            'Battery + → E common. E up → both A and B. Then A and B → fan. Leave E’s down dot alone.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }), P('fan', 'fan', 13, 5, 3, { name: 'Fan' }),
            P('E', 'spdt', 4, 4, 0, { label: 'E', name: 'STOP switch E' }),
            P('A', 'switch', 8, 3, 0, { label: 'A', name: 'Sensor A' }), P('B', 'switch', 8, 5, 0, { label: 'B', name: 'Sensor B' })],
    fixedWires: [['bat.a', 'fan.a']], tray: [], smart: { maxWires: 5 }, parTime: 150, unlocks: [],
    thanks: 'Safety first. Thank you!',
    eval(rows, parts) {
      const r = logicEval(rows, parts, ['fan'], st => !!((st.A || st.B) && st.E === 0), 'the fan');
      return { lines: r.lines, nudge: 'With E down the fan must stay off, even if A and B are on. With E up, A or B should run the fan.' };
    },
    solution: { parts: [], wires: [['bat.b', 'E.c'], ['E.u', 'A.a'], ['E.u', 'B.a'], ['A.b', 'fan.b'], ['B.b', 'fan.b']] }
  },
  {
    id: 22, title: 'Volume Knob', who: { name: 'Little Zara', color: '#2c9c8c' },
    story: 'My toy buzzer is far too loud at night. I want one switch: up for loud, down for quiet. Not silent, just quiet!',
    goal: 'Switch up: buzzer at full volume. Switch down: quiet (15% to 60%).',
    coach: 'A two-way switch can pick between two roads. Give one road a resistor to make it quieter.',
    hints: ['The loud road goes straight to the buzzer. The quiet road goes through a resistor first.',
            'Battery + → switch common. Up → buzzer. Down → resistor → buzzer. Try 100 Ω or 220 Ω.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }), P('buz', 'buzzer', 13, 5, 3, { name: 'Buzzer' })],
    fixedWires: [['bat.a', 'buz.a']],
    tray: [{ type: 'spdt', count: 1, name: 'Two-way switch' }, { type: 'resistor', count: 1, name: 'Resistor', value: 1000 }],
    smart: { maxWires: 4 }, parTime: 120, unlocks: [],
    thanks: 'Now it is just right. Thank you!',
    eval(rows, parts) {
      const sw = parts.find(p => p.type === 'spdt'), res = parts.find(p => p.type === 'resistor');
      if (!sw || !res) return { lines: [line(false, 'Add the two-way switch and the resistor')], nudge: 'Pick both the Two-way switch and the Resistor from your parts.' };
      const up = rows.find(r => r.st[sw.id] === 0), dn = rows.find(r => r.st[sw.id] === 1);
      const bu = brightOf(up, 'buz'), bd = brightOf(dn, 'buz');
      const lines = [line(bu >= 0.8, 'Switch up: full volume (now ' + Math.round(Math.min(bu, 1.3) * 100) + '%)'),
                     line(bd >= 0.15 && bd <= 0.6, 'Switch down: quiet but not silent (now ' + Math.round(Math.min(bd, 1.3) * 100) + '%)')];
      let nudge = '';
      if (bu < 0.8 && bd >= 0.8) nudge = 'Up and down are swapped. Up must be the loud road.';
      else if (bu < 0.8) nudge = 'The up road should give full volume. It must go straight to the buzzer, without the resistor.';
      else if (bd < 0.15) nudge = 'Down is silent or too quiet. Use a smaller resistor, and check the wires.';
      else if (bd > 0.6) nudge = 'Down is still too loud. The resistor must be in line on the down road.';
      return { lines, nudge };
    },
    solution: { parts: [P('S', 'spdt', 5, 5, 0), P('r1', 'resistor', 9, 7, 0, { value: 100 })],
      wires: [['bat.b', 'S.c'], ['S.u', 'buz.b'], ['S.d', 'r1.a'], ['r1.b', 'buz.b']] }
  },
  {
    id: 23, title: 'Twin Fans', who: { name: 'Professor Iyer', color: '#4a7c59' },
    story: 'I have two fans for my lab and one 6 V battery. Both fans should run at a calm, medium speed, with no resistor, and one switch for both.',
    goal: 'Switch on: both fans run at medium speed (35% to 65%). Switch off: both stopped.',
    coach: 'Each fan wants the full 6 V for top speed. What happens if two fans share the battery in a single line?',
    hints: ['Parts in one line split the battery’s push between them.',
            'Battery + → switch → fan 1 → fan 2 → battery −. Each fan then gets about 3 V.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }),
            P('f1', 'fan', 8, 5, 3, { name: 'Fan 1', label: 'Fan 1' }), P('f2', 'fan', 13, 5, 3, { name: 'Fan 2', label: 'Fan 2' })],
    fixedWires: [['bat.a', 'f2.a']], tray: [{ type: 'switch', count: 1, name: 'Switch' }], smart: { maxWires: 3 }, parTime: 90, unlocks: [],
    thanks: 'A perfect, calm breeze. Thank you!',
    eval(rows, parts) {
      const sw = parts.find(p => p.type === 'switch');
      if (!sw) return { lines: [line(false, 'Add the switch')], nudge: 'Pick the Switch from your parts and wire it in.' };
      const on = rows.find(r => r.st[sw.id] === 1), off = rows.find(r => r.st[sw.id] === 0);
      const a = brightOf(on, 'f1'), b = brightOf(on, 'f2'), ok = x => x >= 0.35 && x <= 0.65;
      const lines = [line(ok(a), 'Switch on: fan 1 at medium speed (now ' + Math.round(Math.min(a, 1.3) * 100) + '%)'), line(ok(b), 'Switch on: fan 2 at medium speed (now ' + Math.round(Math.min(b, 1.3) * 100) + '%)'),
                     line(brightOf(off, 'f1') < 0.05 && brightOf(off, 'f2') < 0.05, 'Switch off: both fans stopped')];
      let nudge = '';
      if (Math.max(a, b) > 0.65) nudge = 'Too fast. Each fan gets the full battery. Put the two fans one after the other so they share it.';
      else if (Math.max(a, b) < 0.05) nudge = 'The fans are not moving. Make a full loop through both fans.';
      return { lines, nudge };
    },
    solution: { parts: [P('s1', 'switch', 5, 4, 0)], wires: [['bat.b', 's1.a'], ['s1.b', 'f1.b'], ['f1.a', 'f2.b']] }
  },
  {
    id: 24, title: 'Vault Code', who: { name: 'Banker Shah', color: '#37474f' },
    story: 'My vault lamp should only turn on for the secret code: A on, C on, and B left UP. Any other combination keeps it dark.',
    goal: 'Lamp on only when A is on, B is up, and C is on.',
    coach: 'All three conditions must be true at once, so they all sit in one line. B is a two-way switch: use only its common dot and its UP dot.',
    hints: ['“A and B and C” means one line (series).',
            'Battery + → A → B common. B up → C → lamp. Leave B’s down dot alone.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }), P('lamp', 'bulb', 14, 5, 3, { name: 'Vault lamp' }),
            P('A', 'switch', 5, 4, 0, { label: 'A', name: 'Switch A' }), P('B', 'spdt', 8, 5, 0, { label: 'B', name: 'Switch B' }), P('C', 'switch', 11, 4, 0, { label: 'C', name: 'Switch C' })],
    fixedWires: [['bat.a', 'lamp.a']], tray: [], smart: { maxWires: 4 }, parTime: 120, unlocks: [],
    thanks: 'The vault is safe. Thank you!',
    eval(rows, parts) {
      const r = logicEval(rows, parts, ['lamp'], st => !!(st.A && st.B === 0 && st.C), 'the lamp');
      return { lines: r.lines, nudge: 'Try every position. Only A on, B up, C on may light the lamp.' };
    },
    solution: { parts: [], wires: [['bat.b', 'A.a'], ['A.b', 'B.c'], ['B.u', 'C.a'], ['C.b', 'lamp.b']] }
  },
  {
    id: 25, title: 'Hallway Pro', who: { name: 'Lakshmi again', color: '#c0713a' },
    story: 'Thanks for my hallway light! Now the night guard needs a key switch (O) that turns the light on for good, even if the two-way switches say off.',
    goal: 'Two-way switches A and B toggle the lamp. Override O on: lamp always on.',
    coach: 'Build the hallway circuit again. Then give the lamp a second road that skips the two-way switches.',
    hints: ['The override is a switch side by side with the whole two-way network.',
            'Hallway: battery + → A common, A up → B down, A down → B up, B common → lamp. Then O from battery + straight to the lamp.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }), P('lamp', 'bulb', 14, 5, 3, { name: 'Lamp' }),
            P('A', 'spdt', 5, 4, 0, { label: 'A', name: 'Switch A' }), P('B', 'spdt', 11, 4, 2, { label: 'B', name: 'Switch B' }),
            P('O', 'switch', 8, 2, 0, { label: 'O', name: 'Override O' })],
    fixedWires: [['bat.a', 'lamp.a']], tray: [], smart: { maxWires: 6 }, parTime: 180, unlocks: [],
    thanks: 'The guard is happy. Thank you!',
    eval(rows, parts) {
      const get = (a, b, o) => rows.find(r => r.st.A === a && r.st.B === b && r.st.O === o);
      const lit = r => { const b = brightOf(r, 'lamp'); return b >= 0.8 ? 1 : b < 0.05 ? 0 : -1; };
      const L = [lit(get(0, 0, 0)), lit(get(0, 1, 0)), lit(get(1, 0, 0)), lit(get(1, 1, 0))];
      const clean = L.every(x => x !== -1);
      const flipA = clean && L[0] !== L[2] && L[1] !== L[3], flipB = clean && L[0] !== L[1] && L[2] !== L[3];
      const ov = [0, 1].every(a => [0, 1].every(b => lit(get(a, b, 1)) === 1));
      return { lines: [line(clean, 'Lamp is fully on or fully off with O off'), line(flipA, 'With O off, flipping A toggles the lamp'), line(flipB, 'With O off, flipping B toggles the lamp'), line(ov, 'With O on, the lamp is always on')],
        nudge: 'First test with O off: each flip of A or B must change the lamp. Then turn O on: the lamp must stay on in every position.' };
    },
    solution: { parts: [], wires: [['bat.b', 'A.c'], ['A.u', 'B.d'], ['A.d', 'B.u'], ['B.c', 'lamp.b'], ['bat.b', 'O.a'], ['O.b', 'lamp.b']] }
  },
  {
    id: 26, title: 'Mission Control', who: { name: 'Director Rao', color: '#16697a' },
    story: 'Final test! Master M switches everything. Lamp: always on with M. Buzzer: with M and B. Fan: with M and A, gentle speed. A speed switch lets the fan go to full power. Build the speed part yourself.',
    goal: 'M off: all off. M on: lamp. M and B: buzzer. M and A: fan slow. M, A and your speed switch: fan fast.',
    coach: 'The fan road needs a resistor to be slow, and a switch that jumps over it for fast. Pick the resistor value that makes the fan slow but not stopped.',
    hints: ['After M: the lamp road, the buzzer road (through B) and the fan road (through A) are side by side.',
            'On the fan road: A → resistor → fan, and your switch side by side with the resistor. Use 100 Ω.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }),
            P('M', 'switch', 4, 4, 0, { label: 'M', name: 'Master M' }),
            P('A', 'switch', 7, 3, 0, { label: 'A', name: 'Switch A' }), P('B', 'switch', 8, 7, 0, { label: 'B', name: 'Switch B' }),
            P('fan', 'fan', 12, 3, 0, { name: 'Fan' }), P('lamp', 'bulb', 12, 5, 0, { name: 'Lamp' }), P('buz', 'buzzer', 12, 7, 0, { name: 'Buzzer' })],
    fixedWires: [['fan.b', 'lamp.b'], ['lamp.b', 'buz.b'], ['buz.b', 'bat.a']],
    tray: [{ type: 'resistor', count: 1, name: 'Resistor', value: 1000 }, { type: 'switch', count: 1, name: 'Speed switch' }],
    smart: { maxWires: 9 }, parTime: 300, unlocks: [],
    thanks: 'Mission accomplished. You are a Spark Helper legend!',
    eval(rows, parts) {
      const sw = parts.find(p => p.type === 'switch' && ['M', 'A', 'B'].indexOf(p.id) < 0), res = parts.find(p => p.type === 'resistor');
      if (!sw || !res) return { lines: [line(false, 'Add the resistor and your speed switch')], nudge: 'Pick the Resistor and the Speed switch from your parts. They go on the fan road.' };
      const a = logicEval(rows, parts, ['lamp'], st => !!st.M, 'the lamp');
      const c = logicEval(rows, parts, ['buz'], st => !!(st.M && st.B), 'the buzzer');
      const b = classEval(rows, parts, 'fan', st => (st.M && st.A ? (st[sw.id] ? 'fast' : 'slow') : 'off'), 'Fan');
      const tag = (t, r) => r.lines.map(l => line(l.ok, t + ': ' + l.text));
      return { lines: [].concat(tag('Lamp', a), tag('Buzzer', c), b.lines),
        nudge: 'Test step by step. M off: all quiet. M on: lamp. Add B: buzzer. Add A: fan slow. Add your speed switch: fan fast.' };
    },
    solution: { parts: [P('r1', 'resistor', 9, 2, 0, { value: 100 }), P('s1', 'switch', 9, 4, 0)],
      wires: [['bat.b', 'M.a'], ['M.b', 'A.a'], ['A.b', 'r1.a'], ['r1.b', 'fan.a'], ['s1.a', 'r1.a'], ['s1.b', 'r1.b'], ['M.b', 'lamp.a'], ['M.b', 'B.a'], ['B.b', 'buz.a']] }
  },

  /* ===== Chapter 4: sensors and logic ===== */
  {
    id: 27, title: 'Daylight Detector', who: { name: 'Mira', color: '#3f9d5a' }, bounds: B4,
    story: 'My plant shed needs a small light that glows only when the sun is out. A light sensor can help. In the dark it blocks the current. In bright light it lets the current through.',
    goal: 'The LED glows when it is bright. The LED is off when it is dark.',
    coach: 'Put the light sensor and a resistor in one loop with the LED. Click the sensor to switch between dark and bright, and watch the LED.',
    hints: ['A sensor is just a resistor that changes. Put it in the loop, in a line with the LED, like a switch you do not touch.',
            'Battery + → resistor → sensor → LED → battery −. This battery is strong and the sensor lets a lot through in the light, so the LED needs a resistor of 100 Ω or 220 Ω.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 9, name: 'Battery 9 V' }), P('led1', 'led', 13, 5, 1, { name: 'LED' })],
    fixedWires: [],
    tray: [{ type: 'resistor', count: 1, name: 'Resistor', value: 1000 }, { type: 'ldr', count: 1, name: 'Light sensor' }],
    smart: { maxWires: 4 }, parTime: 120, unlocks: ['ldr'],
    thanks: 'It glows in the sun and sleeps at night. Thank you!',
    eval(rows, parts) {
      const s = parts.find(p => p.type === 'ldr');
      if (!s) return { lines: [line(false, 'Add the light sensor to the loop')], nudge: 'Pick the Light sensor from your parts and put it in the loop with the LED.' };
      const r = logicEval(rows, parts, ['led1'], st => !!st[s.id], 'the LED');
      return { lines: r.lines, nudge: 'Bright light: the LED should glow fully. Dark: the LED must be off. If the LED burns out, you need a resistor. If it is too dim, try a smaller one.' };
    },
    solution: { parts: [P('r1', 'resistor', 6, 3, 0, { value: 100 }), P('ldr1', 'ldr', 10, 3, 0)],
      wires: [['bat.b', 'r1.a'], ['r1.b', 'ldr1.a'], ['ldr1.b', 'led1.a'], ['led1.b', 'bat.a']] }
  },
  {
    id: 28, title: 'Fire Alarm', who: { name: 'Chef Anand', color: '#d2603a' }, bounds: B4,
    story: 'Our kitchen alarm must beep when it gets hot, but only when the alarm is switched on (S). A heat sensor is the opposite of a cold-lover: when it is hot it lets the current pass.',
    goal: 'The buzzer sounds only when S is on AND it is hot.',
    coach: 'Add the heat sensor to the loop. Click the sensor to make it hot or cold. Try S on and off too.',
    hints: ['Everything must be in one loop: the switch, the heat sensor and the buzzer. All of them have to say yes.',
            'Battery + → S → heat sensor → buzzer → battery −.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }), P('S', 'switch', 5, 3, 0, { label: 'S', name: 'Alarm switch S' }), P('buz', 'buzzer', 13, 5, 1, { name: 'Buzzer' })],
    fixedWires: [],
    tray: [{ type: 'ntc', count: 1, name: 'Heat sensor' }],
    smart: { maxWires: 4 }, parTime: 100, unlocks: ['ntc'],
    thanks: 'Now the kitchen is safe. Thank you!',
    eval(rows, parts) {
      const s = parts.find(p => p.type === 'ntc');
      if (!s) return { lines: [line(false, 'Add the heat sensor to the loop')], nudge: 'Pick the Heat sensor from your parts and put it in the loop.' };
      const r = logicEval(rows, parts, ['buz'], st => !!(st.S && st[s.id]), 'the buzzer');
      return { lines: r.lines, nudge: 'The buzzer should sound only when S is on and the sensor is hot. In every other case it stays quiet.' };
    },
    solution: { parts: [P('h1', 'ntc', 9, 3, 0)], wires: [['bat.b', 'S.a'], ['S.b', 'h1.a'], ['h1.b', 'buz.a'], ['buz.b', 'bat.a']] }
  },
  {
    id: 29, title: 'Night Light', who: { name: 'Baby Neel’s dad', color: '#5a6fb3' }, bounds: B4,
    story: 'I want the nursery lamp to turn on by itself when the room gets dark. A lamp needs a lot of current, but a sensor is weak. A transistor is a switch that a tiny push can close.',
    goal: 'The lamp is on when it is dark. The lamp is off when it is bright.',
    coach: 'A resistor and the light sensor share the battery. The dot between them goes high in the dark. Connect that dot to the transistor’s G. The transistor then switches the lamp.',
    hints: ['Resistor on top, sensor at the bottom. The dot between them is the signal. In the dark the sensor pushes back hard, so the dot goes high.',
            'Battery + → resistor → sensor → battery −. Join the resistor and sensor dot to G. Lamp → D, and S → battery −. Use 470 Ω or bigger.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }), P('lamp', 'bulb', 12, 2, 0, { name: 'Lamp' })],
    fixedWires: [['bat.b', 'lamp.a']],
    tray: [{ type: 'nmos', count: 1, name: 'Transistor' }, { type: 'resistor', count: 1, name: 'Resistor', value: 100 }, { type: 'ldr', count: 1, name: 'Light sensor' }],
    rvals: RV_BIG, smart: { maxWires: 6 }, parTime: 240, unlocks: ['nmos'],
    thanks: 'The lamp now takes care of itself. Thank you!',
    eval(rows, parts) {
      const s = parts.find(p => p.type === 'ldr'), q = parts.find(p => p.type === 'nmos');
      if (!s || !q || !parts.some(p => p.type === 'resistor')) return { lines: [line(false, 'Add the transistor, the resistor and the light sensor')], nudge: 'Pick all three parts from your tray. They work together.' };
      const r = logicEval(rows, parts, ['lamp'], st => !st[s.id], 'the lamp');
      return { lines: r.lines, nudge: 'Dark: the lamp should be on. Bright: off. If the lamp is on in the light, use a bigger resistor. If it is the other way round, swap the resistor and the sensor.' };
    },
    solution: { parts: [P('Q1', 'nmos', 11, 6, 0), P('r1', 'resistor', 6, 4, 3, { value: 1000 }), P('ldr1', 'ldr', 6, 8, 3)],
      wires: [['lamp.b', 'Q1.d'], ['Q1.s', 'bat.a'], ['bat.b', 'r1.b'], ['r1.a', 'ldr1.b'], ['ldr1.a', 'bat.a'], ['r1.a', 'Q1.g']] }
  },
  {
    id: 30, title: 'The Flipper', who: { name: 'Guard Isha', color: '#9b4fa8' }, bounds: B4,
    story: 'My door has a switch A. I want a red LED that is ON when the door is closed (A off) and goes dark when it opens (A on). It is backwards from a normal switch! A NOT gate flips a signal: high becomes low, low becomes high.',
    goal: 'The LED is on when A is off. The LED is off when A is on.',
    coach: 'A logic gate takes its power from the battery by itself. Wire A into the gate, then the gate into a resistor and the LED. Gates are weak, so the resistor still matters.',
    hints: ['Battery + → A → NOT gate. Then NOT gate output → resistor → LED → battery −.',
            'Without A pressed the gate input is low, so its output is high and the LED lights. Use 100 Ω or 220 Ω.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }), P('A', 'switch', 5, 3, 0, { label: 'A', name: 'Door switch A' }), P('led1', 'led', 14, 5, 1, { name: 'LED' })],
    fixedWires: [],
    tray: [{ type: 'not', count: 1, name: 'NOT gate' }, { type: 'resistor', count: 1, name: 'Resistor', value: 1000 }],
    smart: { maxWires: 5 }, parTime: 150, unlocks: ['not'],
    thanks: 'Closed means glowing. Thank you!',
    eval(rows, parts) {
      if (!parts.some(p => p.type === 'not')) return { lines: [line(false, 'Add the NOT gate')], nudge: 'Pick the NOT gate from your parts. It flips the signal from A.' };
      const r = logicEval(rows, parts, ['led1'], st => !st.A, 'the LED');
      return { lines: r.lines, nudge: 'A off: the LED glows. A on: the LED is dark. If the LED is dim, use a smaller resistor.' };
    },
    solution: { parts: [P('n1', 'not', 9, 3, 0), P('r1', 'resistor', 12, 3, 0, { value: 100 })],
      wires: [['bat.b', 'A.a'], ['A.b', 'n1.a'], ['n1.y', 'r1.a'], ['r1.b', 'led1.a'], ['led1.b', 'bat.a']] }
  },
  {
    id: 31, title: 'Gate Keeper', who: { name: 'Vault boss Kabir', color: '#3a6ea5' }, bounds: B4,
    story: 'The vault lamp must light only when both guards press A and B. This time use an AND gate. But a gate is weak and cannot power a lamp. Let the gate close a transistor, and let the transistor run the lamp.',
    goal: 'The lamp is on only when A and B are both on.',
    coach: 'AND gate: output is high only when both inputs are high. Gate output → transistor G. Lamp and transistor are in one loop with the battery.',
    hints: ['A → gate input 1, B → gate input 2. Gate output → G on the transistor.',
            'Lamp → D, and S → battery −. The lamp’s other side is already tied to battery +.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }), P('A', 'switch', 5, 3, 0, { label: 'A', name: 'Guard A' }), P('B', 'switch', 5, 7, 0, { label: 'B', name: 'Guard B' }), P('lamp', 'bulb', 13, 2, 0, { name: 'Lamp' })],
    fixedWires: [['bat.b', 'A.a'], ['bat.b', 'B.a'], ['bat.b', 'lamp.a']],
    tray: [{ type: 'and', count: 1, name: 'AND gate' }, { type: 'nmos', count: 1, name: 'Transistor' }],
    smart: { maxWires: 5 }, parTime: 180, unlocks: ['and'],
    thanks: 'Only together can they open it. Thank you!',
    eval(rows, parts) {
      if (!parts.some(p => p.type === 'and') || !parts.some(p => p.type === 'nmos')) return { lines: [line(false, 'Add the AND gate and the transistor')], nudge: 'Pick both parts from your tray.' };
      const r = logicEval(rows, parts, ['lamp'], st => !!(st.A && st.B), 'the lamp');
      return { lines: r.lines, nudge: 'The lamp is on only when A and B are both on. If it stays dark or dim, remember: the gate cannot power the lamp, the transistor does.' };
    },
    solution: { parts: [P('g1', 'and', 8, 5, 0), P('Q1', 'nmos', 11, 5, 0)],
      wires: [['A.b', 'g1.a'], ['B.b', 'g1.b'], ['g1.y', 'Q1.g'], ['lamp.b', 'Q1.d'], ['Q1.s', 'bat.a']] }
  },
  {
    id: 32, title: 'Smart Porch', who: { name: 'Mrs Fernandes', color: '#c0577a' }, bounds: B4,
    story: 'My porch lamp should turn on only when it is dark AND someone steps on the mat (switch M). In the day it must stay off, even with visitors. Use a sensor signal as one input of an AND gate.',
    goal: 'The lamp is on only when it is dark and M is on.',
    coach: 'Make a “dark signal” like before: resistor on top, sensor at the bottom, and take the dot between them. Send it to one gate input. M goes to the other input.',
    hints: ['Dark signal: battery + → resistor → sensor → battery −. The dot between them goes to the AND gate.',
            'M’s free end goes to the other gate input. Gate output → G on the transistor. The lamp part is already done. Use 470 Ω or more.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }), P('M', 'switch', 5, 8, 0, { label: 'M', name: 'Mat switch M' }), P('lamp', 'bulb', 13, 2, 0, { name: 'Lamp' }), P('Q1', 'nmos', 13, 6, 0, { name: 'Transistor' })],
    fixedWires: [['bat.b', 'lamp.a'], ['lamp.b', 'Q1.d'], ['Q1.s', 'bat.a'], ['bat.b', 'M.a']],
    tray: [{ type: 'resistor', count: 1, name: 'Resistor', value: 100 }, { type: 'ldr', count: 1, name: 'Light sensor' }, { type: 'and', count: 1, name: 'AND gate' }],
    rvals: RV_BIG, smart: { maxWires: 6 }, parTime: 240, unlocks: [],
    thanks: 'Dark and a visitor. Perfect. Thank you!',
    eval(rows, parts) {
      const s = parts.find(p => p.type === 'ldr');
      if (!s || !parts.some(p => p.type === 'and') || !parts.some(p => p.type === 'resistor')) return { lines: [line(false, 'Add the resistor, the light sensor and the AND gate')], nudge: 'Pick all three parts from your tray.' };
      const r = logicEval(rows, parts, ['lamp'], st => !!(!st[s.id] && st.M), 'the lamp');
      return { lines: r.lines, nudge: 'The lamp needs BOTH: dark and M on. If it lights in the daytime, the resistor is too small.' };
    },
    solution: { parts: [P('r1', 'resistor', 6, 3, 3, { value: 1000 }), P('ldr1', 'ldr', 6, 6, 3), P('g1', 'and', 10, 5, 0)],
      wires: [['bat.b', 'r1.b'], ['r1.a', 'ldr1.b'], ['ldr1.a', 'bat.a'], ['r1.a', 'g1.a'], ['M.b', 'g1.b'], ['g1.y', 'Q1.g']] }
  },
  {
    id: 33, title: 'Greenhouse Fan', who: { name: 'Farmer Joseph', color: '#6a8f2a' }, bounds: B4,
    story: 'My greenhouse fan must run when it is too hot OR when the sun is too strong. Two sensors, two signals, and an OR gate: output is high when at least one input is high.',
    goal: 'The fan runs when it is hot, or when it is bright, or both.',
    coach: 'Make two signals. Heat: the heat sensor on top and a resistor at the bottom, so hot makes the middle dot high. Sun: the light sensor on top and a resistor at the bottom, so bright makes the middle dot high.',
    hints: ['For each signal, the sensor is on top (near battery +) and the resistor is at the bottom (near battery −). The dot between them goes into the OR gate.',
            'OR gate output → G on the transistor, which switches the fan. The fan part is already wired. Use 1 kΩ for both resistors.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }), P('fan', 'fan', 13, 2, 0, { name: 'Fan' }), P('Q1', 'nmos', 13, 6, 0, { name: 'Transistor' })],
    fixedWires: [['bat.b', 'fan.a'], ['fan.b', 'Q1.d'], ['Q1.s', 'bat.a']],
    tray: [{ type: 'ntc', count: 1, name: 'Heat sensor' }, { type: 'ldr', count: 1, name: 'Light sensor' }, { type: 'resistor', count: 2, name: 'Resistor', value: 100 }, { type: 'or', count: 1, name: 'OR gate' }],
    rvals: RV_BIG, smart: { maxWires: 9 }, parTime: 360, unlocks: ['or'],
    thanks: 'My tomatoes are happy. Thank you!',
    eval(rows, parts) {
      const h = parts.find(p => p.type === 'ntc'), l = parts.find(p => p.type === 'ldr');
      if (!h || !l || !parts.some(p => p.type === 'or') || parts.filter(p => p.type === 'resistor').length < 2) return { lines: [line(false, 'Add both sensors, both resistors and the OR gate')], nudge: 'Pick every part from your tray. Each signal needs a sensor and a resistor.' };
      const r = logicEval(rows, parts, ['fan'], st => !!(st[h.id] || st[l.id]), 'the fan');
      return { lines: r.lines, nudge: 'Test each sensor alone: hot only, bright only. The fan must run both times. If the sun signal fails, the light resistor may be too small.' };
    },
    solution: { parts: [P('h1', 'ntc', 6, 3, 3), P('r1', 'resistor', 6, 7, 3, { value: 1000 }), P('ldr1', 'ldr', 9, 3, 3), P('r2', 'resistor', 9, 7, 3, { value: 1000 }), P('o1', 'or', 11, 5, 0)],
      wires: [['bat.b', 'h1.b'], ['h1.a', 'r1.b'], ['r1.a', 'bat.a'], ['bat.b', 'ldr1.b'], ['ldr1.a', 'r2.b'], ['r2.a', 'bat.a'], ['h1.a', 'o1.a'], ['ldr1.a', 'o1.b'], ['o1.y', 'Q1.g']] }
  },
  {
    id: 34, title: 'Control Panel', who: { name: 'Engineer Meera', color: '#1d7f8c' }, bounds: B4,
    story: 'Final exam! The hall lamp is ON when it is dark or when manual switch S is on. But when SLEEP (Z) is on, the lamp must stay off, always. Mix a sensor, an OR gate, a NOT gate and an AND gate.',
    goal: 'Lamp = (dark OR S) AND NOT Z. Sleep mode Z always turns it off.',
    coach: 'Build it in small pieces. 1) Dark signal from a resistor and the sensor. 2) OR that with S. 3) Flip Z with a NOT gate. 4) AND the two results. 5) The AND output goes to the transistor.',
    hints: ['OR gate inputs: the dark signal and S. NOT gate input: Z. AND gate inputs: the OR output and the NOT output.',
            'AND output → G on the transistor. The lamp and transistor are already wired. Use 1 kΩ for the resistor.'],
    fixed: [P('bat', 'battery', 2, 5, 3, { value: 6, name: 'Battery' }), P('S', 'switch', 5, 2, 0, { label: 'S', name: 'Manual switch S' }), P('Z', 'switch', 5, 8, 0, { label: 'Z', name: 'Sleep switch Z' }),
            P('lamp', 'bulb', 11, 2, 0, { name: 'Lamp' }), P('Q1', 'nmos', 14, 5, 0, { name: 'Transistor' })],
    fixedWires: [['bat.b', 'lamp.a'], ['lamp.b', 'Q1.d'], ['Q1.s', 'bat.a'], ['bat.b', 'S.a'], ['bat.b', 'Z.a']],
    tray: [{ type: 'resistor', count: 1, name: 'Resistor', value: 100 }, { type: 'ldr', count: 1, name: 'Light sensor' }, { type: 'or', count: 1, name: 'OR gate' }, { type: 'not', count: 1, name: 'NOT gate' }, { type: 'and', count: 1, name: 'AND gate' }],
    rvals: RV_BIG, smart: { maxWires: 9 }, parTime: 480, unlocks: [],
    thanks: 'The whole house is smart now. You are a true engineer!',
    eval(rows, parts) {
      const l = parts.find(p => p.type === 'ldr');
      if (!l || ['or', 'not', 'and', 'resistor'].some(t => !parts.some(p => p.type === t))) return { lines: [line(false, 'Add all five parts from your tray')], nudge: 'You need the resistor, the sensor, and the OR, NOT and AND gates.' };
      const r = logicEval(rows, parts, ['lamp'], st => !!((!st[l.id] || st.S) && !st.Z), 'the lamp');
      return { lines: r.lines, nudge: 'Check Z first: with Z on, the lamp must be off in every case. Then dark alone, then S alone.' };
    },
    solution: { parts: [P('r1', 'resistor', 8, 3, 3, { value: 1000 }), P('ldr1', 'ldr', 8, 6, 3), P('o1', 'or', 11, 4, 0), P('n1', 'not', 9, 8, 0), P('a1', 'and', 12, 7, 0)],
      wires: [['bat.b', 'r1.b'], ['r1.a', 'ldr1.b'], ['ldr1.a', 'bat.a'], ['r1.a', 'o1.a'], ['S.b', 'o1.b'], ['Z.b', 'n1.a'], ['o1.y', 'a1.a'], ['n1.y', 'a1.b'], ['a1.y', 'Q1.g']] }
  }
];

const SANDBOX = { id: 'free', title: 'Free Build', who: { name: 'You', color: '#1f8a70' }, sandbox: true, bounds: { x0: 0, y0: 0, x1: 26, y1: 15 },
  story: 'No rules here. Build anything you like and see what happens. Click a part to change it.',
  goal: 'Play and explore.', coach: '', hints: [], fixed: [], fixedWires: [], tray: [], parTime: 0, unlocks: [] };

function smartText(L) {
  if (!L.smart) return '';
  if (L.smart.maxParts !== undefined) return 'Use at most ' + L.smart.maxParts + (L.smart.maxParts === 1 ? ' part' : ' parts') + ' of your own';
  return 'Use at most ' + L.smart.maxWires + ' wires';
}

function evaluateLevel(L, parts, wires) {
  const rows = allRows(parts, wires);
  const res = L.eval(rows, parts);
  const lines = res.lines.slice();
  let dmg = null;
  for (const r of rows) {
    if (r.sim.short) { dmg = { short: true }; break; }
    for (const p of parts) { const inf = r.sim.info[p.id]; if (inf && inf.burnt) { dmg = { part: p }; break; } }
    if (dmg) break;
  }
  let nudge = res.nudge || '';
  if (dmg) {
    lines.push(line(false, dmg.short ? 'No short circuits' : partName(dmg.part) + ' is overloaded'));
    nudge = dmg.short ? 'Short circuit! The battery is joined straight to itself. Make the current pass through something.'
      : (dmg.part.type === 'bulb' ? (L.bulbNudge || 'The lamp got too much voltage and burned out. Use fewer cells.')
        : parts.some(p => p.type === 'resistor') ? 'Too much current burned out ' + partName(dmg.part) + '. Use a bigger resistor value.'
        : 'Too much current burned out ' + partName(dmg.part) + '. Put a resistor in line with it to protect it.');
  }
  const pass = lines.every(l => l.ok);
  const placedParts = parts.filter(p => !p.fixed).length, placedWires = wires.filter(w => !w.fixed).length;
  let smartOk = false;
  if (pass && L.smart) {
    smartOk = (L.smart.maxParts === undefined || placedParts <= L.smart.maxParts) && (L.smart.maxWires === undefined || placedWires <= L.smart.maxWires);
  }
  return { pass, lines, nudge: pass ? '' : nudge, smartOk, placedParts, placedWires };
}

if (typeof module !== 'undefined') {
  module.exports = { simulate, allRows, LEVELS, evaluateLevel, DEFS, termPos, P, SANDBOX, fitsInside, smartText, BOUNDS };
}
