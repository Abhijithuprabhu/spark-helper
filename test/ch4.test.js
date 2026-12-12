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
const bad = x => x.lines.filter(l => !l.ok).map(l => l.text).join(' | ');

console.log('Chapter 4 reference solutions');
for (const L of LEVELS.filter(l => l.id >= 27)) {
  const r = run(L, L.solution.parts, L.solution.wires);
  ok(r.pass && r.smartOk, `L${L.id} ${L.title}: pass=${r.pass} smart=${r.smartOk} (wires ${r.placedWires})`);
  const e = run(L, [], []);
  ok(!e.pass, `L${L.id} empty board fails`);
}

console.log('Chapter 4 wrong attempts');
let r;
// L27
for (const [v, want] of [[100, true], [220, true], [470, false], [1000, false]]) {
  r = run(lv(27), [P('r1', 'resistor', 6, 3, 0, { value: v }), P('ldr1', 'ldr', 10, 3, 0)], [['bat.b', 'r1.a'], ['r1.b', 'ldr1.a'], ['ldr1.b', 'led1.a'], ['led1.b', 'bat.a']]);
  ok(r.pass === want, `L27 resistor ${v} -> ${r.pass} (want ${want}) ${bad(r)}`);
}
r = run(lv(27), [P('ldr1', 'ldr', 10, 3, 0)], [['bat.b', 'ldr1.a'], ['ldr1.b', 'led1.a'], ['led1.b', 'bat.a']]);
ok(!r.pass && /burned|overloaded/i.test(bad(r) + r.nudge), 'L27 no resistor burns the LED: ' + bad(r));
// L28
r = run(lv(28), [P('h1', 'ntc', 9, 3, 0)], [['bat.b', 'h1.a'], ['h1.b', 'buz.a'], ['buz.b', 'bat.a']]);
ok(!r.pass, 'L28 without S in the path fails: ' + bad(r));
r = run(lv(28), [P('h1', 'ntc', 9, 3, 0)], [['bat.b', 'S.a'], ['S.b', 'buz.a'], ['buz.b', 'bat.a']]);
ok(!r.pass, 'L28 sensor not in the loop fails');
// L29
const W29 = [['lamp.b', 'Q1.d'], ['Q1.s', 'bat.a'], ['bat.b', 'r1.b'], ['r1.a', 'ldr1.b'], ['ldr1.a', 'bat.a'], ['r1.a', 'Q1.g']];
for (const [v, want] of [[100, false], [220, false], [470, true], [1000, true], [4700, true], [10000, true]]) {
  r = run(lv(29), [P('Q1', 'nmos', 11, 6, 0), P('r1', 'resistor', 6, 4, 3, { value: v }), P('ldr1', 'ldr', 6, 8, 3)], W29);
  ok(r.pass === want, `L29 resistor ${v} -> ${r.pass} (want ${want}) ${bad(r)}`);
}
r = run(lv(29), [P('Q1', 'nmos', 11, 6, 0), P('r1', 'resistor', 6, 4, 3, { value: 1000 }), P('ldr1', 'ldr', 6, 8, 3)], [['lamp.b', 'Q1.d'], ['Q1.s', 'bat.a'], ['bat.b', 'ldr1.b'], ['ldr1.a', 'r1.b'], ['r1.a', 'bat.a'], ['ldr1.a', 'Q1.g']]);
ok(!r.pass, 'L29 swapped divider fails: ' + bad(r));
r = run(lv(29), [P('r1', 'resistor', 6, 4, 3, { value: 1000 }), P('ldr1', 'ldr', 6, 8, 3), P('Q1', 'nmos', 11, 6, 0)], [['bat.b', 'r1.b'], ['r1.a', 'ldr1.b'], ['ldr1.a', 'bat.a']]);
ok(!r.pass, 'L29 transistor not wired fails');
// L30
for (const [v, want] of [[100, true], [220, true], [470, false], [1000, false]]) {
  r = run(lv(30), [P('n1', 'not', 9, 3, 0), P('r1', 'resistor', 12, 3, 0, { value: v })], [['bat.b', 'A.a'], ['A.b', 'n1.a'], ['n1.y', 'r1.a'], ['r1.b', 'led1.a'], ['led1.b', 'bat.a']]);
  ok(r.pass === want, `L30 resistor ${v} -> ${r.pass} (want ${want}) ${bad(r)}`);
}
r = run(lv(30), [P('n1', 'not', 9, 3, 0)], [['bat.b', 'A.a'], ['A.b', 'n1.a'], ['n1.y', 'led1.a'], ['led1.b', 'bat.a']]);
ok(!r.pass && /burned|overloaded/i.test(bad(r) + r.nudge), 'L30 gate straight into the LED burns it: ' + bad(r));
r = run(lv(30), [P('r1', 'resistor', 12, 3, 0, { value: 100 })], [['bat.b', 'A.a'], ['A.b', 'r1.a'], ['r1.b', 'led1.a'], ['led1.b', 'bat.a']]);
ok(!r.pass, 'L30 no NOT gate fails');
// L31
r = run(lv(31), [P('g1', 'and', 8, 5, 0), P('Q1', 'nmos', 11, 5, 0)], [['A.b', 'g1.a'], ['B.b', 'g1.b'], ['g1.y', 'lamp.b'], ['lamp.a', 'bat.a']]);
ok(!r.pass, 'L31 gate straight into the lamp fails: ' + bad(r));
r = run(lv(31), [P('g1', 'and', 8, 5, 0), P('Q1', 'nmos', 11, 5, 0)], [['A.b', 'g1.a'], ['A.b', 'g1.b'], ['g1.y', 'Q1.g'], ['lamp.b', 'Q1.d'], ['Q1.s', 'bat.a']]);
ok(!r.pass, 'L31 B not connected fails');
// L32
const W32 = [['bat.b', 'r1.b'], ['r1.a', 'ldr1.b'], ['ldr1.a', 'bat.a'], ['r1.a', 'g1.a'], ['M.b', 'g1.b'], ['g1.y', 'Q1.g']];
for (const [v, want] of [[100, false], [220, true], [1000, true], [10000, true]]) {
  r = run(lv(32), [P('r1', 'resistor', 6, 3, 3, { value: v }), P('ldr1', 'ldr', 6, 6, 3), P('g1', 'and', 10, 5, 0)], W32);
  ok(r.pass === want, `L32 resistor ${v} -> ${r.pass} (want ${want}) ${bad(r)}`);
}
r = run(lv(32), [P('r1', 'resistor', 6, 3, 3, { value: 1000 }), P('ldr1', 'ldr', 6, 6, 3), P('g1', 'and', 10, 5, 0)], [['bat.b', 'ldr1.b'], ['ldr1.a', 'r1.b'], ['r1.a', 'bat.a'], ['ldr1.a', 'g1.a'], ['M.b', 'g1.b'], ['g1.y', 'Q1.g']]);
ok(!r.pass, 'L32 swapped divider (works in daylight) fails');
// L33
const S33 = (r1, r2, swap) => run(lv(33), [P('h1', 'ntc', 6, 3, 3), P('r1', 'resistor', 6, 7, 3, { value: r1 }), P('ldr1', 'ldr', 9, 3, 3), P('r2', 'resistor', 9, 7, 3, { value: r2 }), P('o1', 'or', 11, 5, 0)],
  swap ? [['bat.b', 'h1.b'], ['h1.a', 'r1.b'], ['r1.a', 'bat.a'], ['bat.b', 'r2.b'], ['r2.a', 'ldr1.b'], ['ldr1.a', 'bat.a'], ['h1.a', 'o1.a'], ['ldr1.b', 'o1.b'], ['o1.y', 'Q1.g']]
       : [['bat.b', 'h1.b'], ['h1.a', 'r1.b'], ['r1.a', 'bat.a'], ['bat.b', 'ldr1.b'], ['ldr1.a', 'r2.b'], ['r2.a', 'bat.a'], ['h1.a', 'o1.a'], ['ldr1.a', 'o1.b'], ['o1.y', 'Q1.g']]);
ok(S33(1000, 1000).pass, 'L33 1k and 1k pass');
ok(S33(100, 4700).pass, 'L33 heat 100, sun 4.7k pass');
ok(!S33(1000, 100).pass, 'L33 sun resistor 100 fails: ' + bad(S33(1000, 100)));
ok(!S33(1000, 1000, true).pass, 'L33 swapped sun divider fails: ' + bad(S33(1000, 1000, true)));
// L34
const S34 = (rv, skipNot) => run(lv(34), [P('r1', 'resistor', 8, 3, 3, { value: rv }), P('ldr1', 'ldr', 8, 6, 3), P('o1', 'or', 11, 4, 0), P('n1', 'not', 9, 8, 0), P('a1', 'and', 12, 7, 0)],
  skipNot ? [['bat.b', 'r1.b'], ['r1.a', 'ldr1.b'], ['ldr1.a', 'bat.a'], ['r1.a', 'o1.a'], ['S.b', 'o1.b'], ['o1.y', 'a1.a'], ['Z.b', 'a1.b'], ['a1.y', 'Q1.g']]
          : [['bat.b', 'r1.b'], ['r1.a', 'ldr1.b'], ['ldr1.a', 'bat.a'], ['r1.a', 'o1.a'], ['S.b', 'o1.b'], ['Z.b', 'n1.a'], ['o1.y', 'a1.a'], ['n1.y', 'a1.b'], ['a1.y', 'Q1.g']]);
ok(S34(470).pass && S34(1000).pass && S34(10000).pass, 'L34 resistor 470, 1k and 10k pass');
ok(!S34(100).pass, 'L34 resistor 100 fails: ' + bad(S34(100)));
ok(!S34(1000, true).pass, 'L34 without the NOT gate fails: ' + bad(S34(1000, true)));

console.log('Part behaviour');
{
  // transistor needs 2 V; gate pull-down; gate drives LED with resistor
  const bat = { id: 'bat', type: 'battery', x: 2, y: 5, rot: 3, value: 6, state: 0 };
  const sw = { id: 'sw', type: 'switch', x: 5, y: 3, rot: 0, state: 0 };
  const g = { id: 'g', type: 'xor', x: 8, y: 5, rot: 0, state: 0 }, sw2 = { id: 'sw2', type: 'switch', x: 5, y: 7, rot: 0, state: 0 };
  const lamp = { id: 'lamp', type: 'led', x: 12, y: 5, rot: 3, state: 0 }, rr = { id: 'rr', type: 'resistor', x: 12, y: 3, rot: 0, value: 220, state: 0 };
  const wires = [['bat.b', 'sw.a'], ['bat.b', 'sw2.a'], ['sw.b', 'g.a'], ['sw2.b', 'g.b'], ['g.y', 'rr.a'], ['rr.b', 'lamp.a'], ['lamp.b', 'bat.a']].map((w, i) => ({ id: 'w' + i, from: w[0], to: w[1] }));
  const parts = [bat, sw, sw2, g, lamp, rr];
  const out = [];
  for (const a of [0, 1]) for (const b of [0, 1]) { sw.state = a; sw2.state = b; out.push(simulate(parts, wires).info.g.out); }
  ok(JSON.stringify(out) === '[0,1,1,0]', 'XOR truth table: ' + out);
}
console.log(fails ? `\n${fails} FAILED` : '\nAll chapter 4 tests passed');
process.exit(fails ? 1 : 0);
