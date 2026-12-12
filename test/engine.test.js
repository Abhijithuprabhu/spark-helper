const E = require('../src/engine.js');
const { LEVELS, evaluateLevel, simulate, P } = E;
let fails = 0;
const ok = (c, msg) => { if (!c) { fails++; console.log('  FAIL:', msg); } else console.log('  ok  :', msg); };

function build(L, extraParts, wires) {
  const parts = L.fixed.map(p => Object.assign({ state: 0, fixed: true }, p))
    .concat(extraParts.map(p => Object.assign({ state: 0, fixed: false }, p)));
  const ws = L.fixedWires.map((w, i) => ({ id: 'f' + i, from: w[0], to: w[1], fixed: true }))
    .concat(wires.map((w, i) => ({ id: 'w' + i, from: w[0], to: w[1], fixed: false })));
  return { parts, wires: ws };
}
function run(L, parts, wires) { const b = build(L, parts, wires); return evaluateLevel(L, b.parts, b.wires); }
const lv = id => LEVELS.find(l => l.id === id);

console.log('Reference solutions');
for (const L of LEVELS) {
  const r = run(L, L.solution.parts, L.solution.wires);
  ok(r.pass && r.smartOk, `L${L.id} ${L.title}: pass=${r.pass} smart=${r.smartOk} (parts ${r.placedParts}, wires ${r.placedWires})`);
  if (!r.pass) console.log(r.lines, r.nudge);
}

console.log('Empty boards must not pass');
for (const L of LEVELS) {
  const r = run(L, [], []);
  ok(!r.pass, `L${L.id} empty board fails`);
}

console.log('Wrong attempts');
{ // L5 resistor values
  const L = lv(5);
  for (const [v, want] of [[100, false], [220, true], [470, false], [1000, false]]) {
    const r = run(L, [P('d1', 'led', 10, 4, 0), P('r1', 'resistor', 6, 4, 0, { value: v })],
      [['bat.b', 'r1.a'], ['r1.b', 'd1.a'], ['d1.b', 'bat.a']]);
    ok(r.pass === want, `L5 resistor ${v}: pass=${r.pass} (${r.lines.map(l => l.text).join(' | ')})`);
  }
  // reversed LED (rot 2)
  const r = run(L, [P('d1', 'led', 10, 4, 2), P('r1', 'resistor', 6, 4, 0, { value: 220 })],
    [['bat.b', 'r1.a'], ['r1.b', 'd1.b'], ['d1.a', 'bat.a']]);
  ok(!r.pass, 'L5 reversed LED fails: ' + r.nudge);
  // no resistor => burn
  const r2 = run(L, [P('d1', 'led', 6, 4, 0)], [['bat.b', 'd1.a'], ['d1.b', 'bat.a']]);
  ok(!r2.pass, 'L5 LED without resistor fails: ' + r2.nudge);
}
{ // L6: 3 cells series burns lamp; 2 cells parallel too dim; 1 cell dim
  const L = lv(6);
  let r = run(L, [P('c1', 'battery', 4, 7, 3, { value: 3 }), P('c2', 'battery', 4, 5, 3, { value: 3 }), P('c3', 'battery', 4, 3, 3, { value: 3 })],
    [['c3.b', 'lamp.b'], ['lamp.a', 'c1.a']]);
  ok(!r.pass, 'L6 three cells in series fails: ' + r.nudge);
  r = run(L, [P('c1', 'battery', 4, 6, 3, { value: 3 }), P('c2', 'battery', 7, 6, 3, { value: 3 })],
    [['c1.b', 'c2.b'], ['c1.a', 'c2.a'], ['c1.b', 'lamp.b'], ['c1.a', 'lamp.a']]);
  ok(!r.pass, 'L6 two cells in parallel fails (too dim): ' + r.nudge);
  r = run(L, [P('c1', 'battery', 4, 5, 3, { value: 3 })], [['c1.b', 'lamp.b'], ['lamp.a', 'c1.a']]);
  ok(!r.pass, 'L6 one cell fails');
  // wired chain (no coincident terminals)
  r = run(L, [P('c1', 'battery', 3, 7, 3, { value: 3 }), P('c2', 'battery', 6, 7, 3, { value: 3 })],
    [['c1.b', 'c2.a'], ['c2.b', 'lamp.b'], ['lamp.a', 'c1.a']]);
  ok(r.pass, 'L6 two cells chained with a wire passes');
}
{ // L7: series lamps dim
  const L = lv(7);
  const r = run(L, [P('s1', 'switch', 6, 4, 0)], [['bat.b', 's1.a'], ['s1.b', 'lamp1.b'], ['lamp1.a', 'lamp2.b'], ['lamp2.a', 'bat.a']]);
  ok(!r.pass, 'L7 lamps in series fail: ' + r.lines.map(l => l.text).join(' | ') + ' // ' + r.nudge);
}
{ // L3: parallel instead of series
  const L = lv(3);
  const r = run(L, [], [['bat.b', 'A.a'], ['bat.b', 'B.a'], ['A.b', 'lamp.b'], ['B.b', 'lamp.b']]);
  ok(!r.pass, 'L3 parallel wiring fails (OR instead of AND)');
}
{ // L4: series instead of parallel
  const L = lv(4);
  const r = run(L, [], [['bat.b', 'A.a'], ['A.b', 'B.a'], ['B.b', 'lamp.b']]);
  ok(!r.pass, 'L4 series wiring fails (AND instead of OR)');
}
{ // L8 miswires
  const L = lv(8);
  let r = run(L, [], [['bat.b', 'A.c'], ['A.u', 'B.d'], ['B.c', 'lamp.b']]);
  ok(!r.pass, 'L8 only one traveller wire fails');
  r = run(L, [], [['bat.b', 'A.c'], ['A.u', 'B.u'], ['A.d', 'B.d'], ['B.c', 'lamp.b']]);
  ok(r.pass, 'L8 straight (u-u, d-d) travellers also pass');
  r = run(L, [], [['bat.b', 'A.u'], ['A.c', 'B.c'], ['B.u', 'lamp.b']]);
  ok(!r.pass, 'L8 bad wiring fails');
}
{ // L9 miswire: all in series
  const L = lv(9);
  const r = run(L, [], [['bat.b', 'A.a'], ['A.b', 'B.a'], ['B.b', 'C.a'], ['C.b', 'lamp.b']]);
  ok(!r.pass, 'L9 all-series fails');
}
{ // L10 variants
  const L = lv(10);
  let r = run(L, [P('r1', 'resistor', 6, 4, 0, { value: 100 })], [['bat.b', 'r1.a'], ['r1.b', 'led1.a'], ['led1.b', 'led2.a'], ['led2.b', 'bat.a']]);
  ok(!r.pass, 'L10 series with 100 ohm too bright: ' + r.lines.map(l => l.text).join(' | '));
  r = run(L, [P('r1', 'resistor', 6, 3, 0, { value: 470 }), P('r2', 'resistor', 6, 7, 0, { value: 470 })],
    [['bat.b', 'r1.a'], ['bat.b', 'r2.a'], ['r1.b', 'led1.a'], ['r2.b', 'led2.a'], ['led1.b', 'bat.a'], ['led2.b', 'bat.a']]);
  ok(r.pass && !r.smartOk, `L10 two resistors passes but not smart (smart=${r.smartOk})`);
  r = run(L, [], [['bat.b', 'led1.a'], ['led1.b', 'bat.a']]);
  ok(!r.pass, 'L10 no resistor fails');
}
{ // short circuit
  const L = lv(1);
  const b = build(L, [], [['bat.b', 'bat.a']]);
  const s = simulate(b.parts, b.wires);
  ok(s.short, 'Direct short flagged');
}
{ // physics sanity
  const L = lv(1); const b = build(L, [], lv(1).solution.wires);
  const s = simulate(b.parts, b.wires);
  ok(Math.abs(Math.abs(s.info.lamp.i) - 0.4918) < 0.01, 'L1 lamp current ~0.49 A, got ' + Math.abs(s.info.lamp.i).toFixed(4));
  const L5 = lv(5); const b5 = build(L5, L5.solution.parts, L5.solution.wires);
  const s5 = simulate(b5.parts, b5.wires);
  ok(Math.abs(s5.info.d1.i - 0.01304) < 0.0005, 'L5 LED ~13 mA, got ' + (s5.info.d1.i * 1000).toFixed(2));
}
{ // shop toys
  const L = lv(1);
  const mk = (type, volts) => {
    const parts = [{ id: 'bat', type: 'battery', x: 2, y: 5, rot: 3, value: volts, state: 0 }, { id: 't', type: type, x: 8, y: 5, rot: 3, state: 0 }];
    return simulate(parts, [{ from: 'bat.b', to: 't.b' }, { from: 't.a', to: 'bat.a' }]).info.t;
  };
  let f = mk('fan', 6);  ok(Math.abs(Math.abs(f.i) - 0.3984) < 0.01 && f.bright > 0.9 && !f.burnt, 'Fan on 6 V draws ~0.4 A and spins (bright ' + f.bright.toFixed(2) + ')');
  f = mk('fan', 3); ok(f.bright > 0.4 && f.bright < 0.6, 'Fan on 3 V spins slower (' + f.bright.toFixed(2) + ')');
  f = mk('buzzer', 6); ok(f.bright > 0.9 && !f.burnt, 'Buzzer on 6 V is loud (' + f.bright.toFixed(2) + ')');
  f = mk('buzzer', 3); ok(f.bright > 0.4 && f.bright < 0.6, 'Buzzer on 3 V is quieter');
}

console.log('Chapter 2 wrong attempts');
{
  let r;
  // L11: fan with no switch, wrong order
  r = run(lv(11), [P('f1','fan',9,5,3)], [['bat.b','f1.b'],['f1.a','bat.a']]);
  ok(!r.pass, 'L11 fan without switch fails (needs a switch): ' + r.lines.map(l=>l.text).join(' | '));
  // L12: lamp and buzzer in series (one line) is weak
  r = run(lv(12), [], [['bat.b','A.a'],['bat.b','B.a'],['A.b','lamp.b'],['B.b','lamp.b'],['lamp.a','buz.b']]);
  ok(!r.pass, 'L12 lamp and buzzer in series fails: ' + r.lines.map(l=>l.text).join(' | '));
  // L12: only A wired
  r = run(lv(12), [], [['bat.b','A.a'],['A.b','lamp.b'],['lamp.b','buz.b']]);
  ok(!r.pass, 'L12 only A wired fails');
  // L13: values
  for (const [v, want] of [[100, true], [220, false], [470, false], [1000, false]]) {
    r = run(lv(13), [P('r1','resistor',7,4,0,{value:v})], [['bat.b','r1.a'],['r1.b','fan.b']]);
    ok(r.pass === want, `L13 resistor ${v} -> pass=${r.pass} (want ${want})`);
  }
  r = run(lv(13), [], [['bat.b','fan.b']]);
  ok(!r.pass && /fast/i.test(r.nudge), 'L13 no resistor is too fast: ' + r.nudge);
  // L14: switch in series instead of bypass
  r = run(lv(14), [P('r1','resistor',7,4,0,{value:100}),P('s1','switch',9,4,0)], [['bat.b','r1.a'],['r1.b','s1.a'],['s1.b','fan.b']]);
  ok(!r.pass, 'L14 switch in series with the resistor fails: ' + r.lines.map(l=>l.text).join(' | '));
  r = run(lv(14), [P('r1','resistor',7,4,0,{value:1000}),P('s1','switch',7,6,0)], [['bat.b','r1.a'],['r1.b','fan.b'],['s1.a','r1.a'],['s1.b','r1.b']]);
  ok(!r.pass, 'L14 1k resistor is too slow when off: ' + r.lines.map(l=>l.text).join(' | '));
  // L15: LED resistor values and no resistor
  for (const [v, want] of [[100, false], [220, true], [470, true], [1000, false]]) {
    r = run(lv(15), [P('s1','switch',6,4,0),P('r1','resistor',9,3,0,{value:v}),P('d1','led',11,3,0)], [['bat.b','s1.a'],['s1.b','lamp.b'],['s1.b','r1.a'],['r1.b','d1.a'],['d1.b','lamp.a']]);
    ok(r.pass === want, `L15 resistor ${v} -> pass=${r.pass} (want ${want}) ${r.lines.filter(l=>!l.ok).map(l=>l.text).join(' | ')}`);
  }
  r = run(lv(15), [P('s1','switch',6,4,0),P('d1','led',11,3,0)], [['bat.b','s1.a'],['s1.b','lamp.b'],['s1.b','d1.a'],['d1.b','lamp.a']]);
  ok(!r.pass, 'L15 LED with no resistor burns: ' + r.nudge);
  r = run(lv(15), [P('s1','switch',6,4,0),P('r1','resistor',9,3,0,{value:220}),P('d1','led',11,3,0)], [['bat.b','s1.a'],['s1.b','lamp.b'],['bat.b','r1.a'],['r1.b','d1.a'],['d1.b','lamp.a']]);
  ok(!r.pass, 'L15 LED not behind the switch fails (LED stays on): ' + r.nudge);
  // L16: swapped colours, and one lamp only
  r = run(lv(16), [P('S','spdt',6,5,0)], [['bat.b','S.c'],['S.u','R.a'],['S.d','G.a']]);
  ok(!r.pass && /swapped/i.test(r.nudge), 'L16 swapped colours fail: ' + r.nudge);
  r = run(lv(16), [P('S','spdt',6,5,0)], [['bat.b','S.c'],['S.u','G.a']]);
  ok(!r.pass, 'L16 only green wired fails');
  // L17: M bypassed, A and B in series
  r = run(lv(17), [], [['bat.b','A.a'],['bat.b','B.a'],['A.b','buz.b'],['B.b','buz.b'],['bat.b','M.a']]);
  ok(!r.pass, 'L17 M not in the path fails: ' + r.lines.filter(l=>!l.ok).map(l=>l.text).join(' | '));
  r = run(lv(17), [], [['bat.b','M.a'],['M.b','A.a'],['A.b','B.a'],['B.b','buz.b']]);
  ok(!r.pass, 'L17 A and B in series fails');
  // L18: fan always on with M (A skipped)
  r = run(lv(18), [], [['bat.b','M.a'],['M.b','A.a'],['M.b','lamp.a'],['M.b','B.a'],['M.b','fan.a'],['B.b','buz.a']]);
  ok(!r.pass, 'L18 fan wired straight to M fails: ' + r.lines.filter(l=>!l.ok).map(l=>l.text).join(' | '));
  r = run(lv(18), [], [['bat.b','lamp.a'],['bat.b','A.a'],['bat.b','B.a'],['A.b','fan.a'],['B.b','buz.a'],['bat.b','M.a']]);
  ok(!r.pass, 'L18 M controlling nothing fails');
  // brownout check: all three loads at once stay bright
  const L18 = lv(18); const b = build(L18, [], L18.solution.wires);
  const all = simulate(b.parts.map(p => (p.type === 'switch' ? Object.assign(p, { state: 1 }) : p)), b.wires);
  ok(all.info.lamp.bright > 0.85 && all.info.fan.bright > 0.9 && all.info.buz.bright > 0.9, `L18 all three at once stay strong (lamp ${all.info.lamp.bright.toFixed(2)}, fan ${all.info.fan.bright.toFixed(2)}, buzzer ${all.info.buz.bright.toFixed(2)})`);
}

console.log('Chapter 3 wrong attempts');
{
  let r; const bad = x => x.lines.filter(l=>!l.ok).map(l=>l.text).join(' | ');
  // L19 parallel lamps burn on 9 V; one lamp alone burns
  r = run(lv(19), [P('s1','switch',5,4,0)], [['bat.b','s1.a'],['s1.b','lamp1.b'],['s1.b','lamp2.b'],['lamp1.a','lamp2.a']]);
  ok(!r.pass && /burned|overloaded/i.test(bad(r) + r.nudge), 'L19 parallel lamps burn: ' + bad(r) + ' / ' + r.nudge);
  r = run(lv(19), [P('s1','switch',5,4,0)], [['bat.b','s1.a'],['s1.b','lamp1.b'],['lamp1.a','lamp2.a']]);
  ok(!r.pass, 'L19 lamp 2 wrongly wired fails');
  // L20: resistor values + parallel LEDs
  for (const [v, want] of [[100, true], [220, true], [470, true], [1000, false]]) {
    r = run(lv(20), [P('r1','resistor',5,4,0,{value:v})], [['bat.b','r1.a'],['r1.b','led1.a'],['led1.b','led2.a'],['led2.b','led3.a'],['led3.b','bat.a']]);
    ok(r.pass === want, `L20 series resistor ${v} -> ${r.pass} (want ${want}) ${bad(r)}`);
  }
  r = run(lv(20), [], [['bat.b','led1.a'],['led1.b','led2.a'],['led2.b','led3.a'],['led3.b','bat.a']]);
  ok(!r.pass, 'L20 no resistor burns: ' + r.nudge);
  r = run(lv(20), [P('r1','resistor',5,4,0,{value:100})], [['bat.b','r1.a'],['r1.b','led1.a'],['led1.b','led2.a'],['led2.b','bat.a']]);
  ok(!r.pass, 'L20 only two LEDs in the loop fails (third is dark)');
  // L21: E ignored, E on the wrong dot
  r = run(lv(21), [], [['bat.b','A.a'],['bat.b','B.a'],['A.b','fan.b'],['B.b','fan.b'],['E.c','E.u']]);
  ok(!r.pass, 'L21 E not in the path fails: ' + bad(r));
  r = run(lv(21), [], [['bat.b','E.c'],['E.d','A.a'],['E.d','B.a'],['A.b','fan.b'],['B.b','fan.b']]);
  ok(!r.pass, 'L21 using the down dot (stop runs the fan) fails');
  // L22
  for (const [v, want] of [[100, true], [220, true], [470, false], [1000, false]]) {
    r = run(lv(22), [P('S','spdt',5,5,0),P('r1','resistor',9,7,0,{value:v})], [['bat.b','S.c'],['S.u','buz.b'],['S.d','r1.a'],['r1.b','buz.b']]);
    ok(r.pass === want, `L22 resistor ${v} -> ${r.pass} (want ${want}) ${bad(r)}`);
  }
  r = run(lv(22), [P('S','spdt',5,5,0),P('r1','resistor',9,7,0,{value:100})], [['bat.b','S.c'],['S.d','buz.b'],['S.u','r1.a'],['r1.b','buz.b']]);
  ok(!r.pass && /swapped/i.test(r.nudge), 'L22 up and down swapped: ' + r.nudge);
  // L23: parallel is too fast
  r = run(lv(23), [P('s1','switch',5,4,0)], [['bat.b','s1.a'],['s1.b','f1.b'],['s1.b','f2.b'],['f1.a','f2.a']]);
  ok(!r.pass && /fast/i.test(r.nudge), 'L23 parallel fans are too fast: ' + r.nudge);
  // L24
  r = run(lv(24), [], [['bat.b','A.a'],['A.b','B.c'],['B.d','C.a'],['C.b','lamp.b']]);
  ok(!r.pass, 'L24 using B down dot fails: ' + bad(r));
  r = run(lv(24), [], [['bat.b','A.a'],['A.b','C.a'],['C.b','lamp.b'],['B.c','B.u']]);
  ok(!r.pass, 'L24 B not in the line fails');
  // L25: no override; override only wired to nothing
  r = run(lv(25), [], [['bat.b','A.c'],['A.u','B.d'],['A.d','B.u'],['B.c','lamp.b']]);
  ok(!r.pass && /always on/.test(bad(r)), 'L25 hallway without override fails: ' + bad(r));
  r = run(lv(25), [], [['bat.b','O.a'],['O.b','lamp.b']]);
  ok(!r.pass, 'L25 override only fails');
  // L26: speed switch in series, resistor 1000 (fan stops), missing buzzer
  const sol = lv(26).solution.wires;
  r = run(lv(26), [P('r1','resistor',9,2,0,{value:1000}), P('s1','switch',9,4,0)], sol);
  ok(!r.pass && /slow|between|off/.test(bad(r)), 'L26 1k resistor makes the fan stop: ' + bad(r));
  r = run(lv(26), [P('r1','resistor',9,2,0,{value:100}), P('s1','switch',9,4,0)], sol.filter(w => w[0] !== 'B.b'));
  ok(!r.pass, 'L26 buzzer not wired fails: ' + bad(r));
  r = run(lv(26), [P('r1','resistor',9,2,0,{value:100}), P('s1','switch',9,4,0)], sol.filter(w => w[0] !== 's1.a' && w[0] !== 's1.b'));
  ok(!r.pass, 'L26 speed switch not wired (fan never fast) fails: ' + bad(r));
  // all loads on together stay strong
  const L26 = lv(26); const b = build(L26, L26.solution.parts, L26.solution.wires);
  const all = simulate(b.parts.map(p => (p.type === 'switch' ? Object.assign(p, { state: 1 }) : p)), b.wires);
  ok(all.info.lamp.bright > 0.85 && all.info.fan.bright > 0.9 && all.info.buz.bright > 0.9, `L26 all on together stay strong (lamp ${all.info.lamp.bright.toFixed(2)}, fan ${all.info.fan.bright.toFixed(2)}, buzzer ${all.info.buz.bright.toFixed(2)})`);
}
console.log(fails ? `\n${fails} FAILED` : '\nAll tests passed');
process.exit(fails ? 1 : 0);
