/* ===== Spark Helper: interface ===== */
(function () {
'use strict';
const $ = (s, r) => (r || document).querySelector(s);
const OFF = 22;
const px = g => OFF + g * G;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- icons ---------- */
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z"/></svg>';
const LOCK = '<svg class="lockic" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V8a5 5 0 0110 0v2h1.5A1.5 1.5 0 0120 11.5v8a1.5 1.5 0 01-1.5 1.5h-13A1.5 1.5 0 014 19.5v-8A1.5 1.5 0 015.5 10zm2 0h6V8a3 3 0 00-6 0z"/></svg>';
const COIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#ffc531" stroke="#a87400" stroke-width="1.5"/><path d="M13.2 5.5L7.6 13h3.7l-.9 5.5 5.9-7.7h-3.8z" fill="#7a5200"/></svg>';
const BOLT = '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#ffc531"/><path d="M18.4 5.5L9 18h6l-1.4 8.5L23 14h-6z" fill="#13241e"/></svg>';

/* ---------- save ---------- */
const SLOTS = [1, 2, 3];
const SLOT_KEY = n => (n === 1 ? 'sparkhelper.v3' : 'sparkhelper.v3.s' + n);   // slot 1 keeps the old key, so old progress carries over
const ACTIVE_KEY = 'sparkhelper.v3.active';
const DEF_SHOP = () => ({ charm: 0, watch: 0, bot: 0, jar: 0, tokens: 0, owned: {}, equip: { theme: 'pcb', wire: 'copper' }, jarCoins: 0, jarT: 0 });
const blank = () => ({ coins: 0, levels: {}, timed: false, reviewer: false, seen: false, sound: true, seenShop: false, bonus: {}, name: '', start: 1, shop: DEF_SHOP() });
let storageOK = true;
try { localStorage.setItem('sparkhelper.t', '1'); localStorage.removeItem('sparkhelper.t'); } catch (e) { storageOK = false; }
function normalize(j) {
  const s = Object.assign(blank(), j);
  s.shop = Object.assign(DEF_SHOP(), j.shop || {});
  s.shop.equip = Object.assign({ theme: 'pcb', wire: 'copper' }, s.shop.equip || {});
  s.shop.owned = s.shop.owned || {}; s.bonus = s.bonus || {};
  if (!s.levels || typeof s.levels !== 'object') s.levels = {};
  if (typeof s.coins !== 'number' || !isFinite(s.coins)) s.coins = 0;
  if (j.placed === undefined) s.placed = !!j.seen;
  s.start = +s.start || 1;
  return s;
}
function load(n) {
  try {
    let raw = localStorage.getItem(SLOT_KEY(n));
    if (!raw && n === 1) raw = localStorage.getItem('sparkhelper.v2') || localStorage.getItem('sparkhelper.v1');   // carry older progress over
    const j = JSON.parse(raw || 'null');
    if (j && typeof j === 'object') return normalize(j);
  } catch (e) {}
  return blank();
}
let slot = 1;
try { const a = +localStorage.getItem(ACTIVE_KEY); if (SLOTS.indexOf(a) >= 0) slot = a; } catch (e) {}
let S = load(slot);
function save() { S.savedAt = Date.now(); try { localStorage.setItem(SLOT_KEY(slot), JSON.stringify(S)); } catch (e) {} }
const rec = id => S.levels[id];
const isDone = id => !!(S.levels[id] && S.levels[id].solved);
const startId = () => S.start || 1;
const levelOpen = i => S.reviewer || i === 0 || LEVELS[i].id <= startId() || isDone(LEVELS[i - 1].id);
const sandboxOpen = () => S.reviewer || startId() > 3 || isDone(3);
const totalStars = () => Object.values(S.levels).reduce((n, r) => n + (r.solved ? 1 : 0) + (r.smart ? 1 : 0) + (r.speed ? 1 : 0), 0);
const RANKS = [[0, 'Rookie'], [3, 'Fixer'], [8, 'Technician'], [14, 'Engineer'], [22, 'Wizard'], [32, 'Master'], [44, 'Legend'], [60, 'Grand Master'], [80, 'Chip Whisperer']];
const CHAPTERS = { 1: ['Chapter 1', 'Home basics'], 11: ['Chapter 2', 'The workshop'], 19: ['Chapter 3', 'The engineer’s bench'], 27: ['Chapter 4', 'Sensors and logic'] };
const chapterOf = id => (id >= 27 ? 4 : id >= 19 ? 3 : id >= 11 ? 2 : 1);
function rankName() { const s = totalStars(); let r = RANKS[0][1]; for (const x of RANKS) if (s >= x[0]) r = x[1]; return r; }
function unlockedKeys() {
  const u = new Set();
  if (S.reviewer) ['switch', 'resistor', 'led', 'cells', 'spdt', 'ldr', 'ntc', 'nmos', 'not', 'and', 'or'].forEach(k => u.add(k));
  LEVELS.forEach(l => { if (isDone(l.id) || l.id < startId()) (l.unlocks || []).forEach(k => u.add(k)); });
  return u;
}
const UNLOCK_NAMES = { switch: 'Switch', resistor: 'Resistor', led: 'LED', cells: '3 V and 9 V batteries', spdt: 'Two-way switch', ldr: 'Light sensor', ntc: 'Heat sensor', nmos: 'Transistor', not: 'NOT gate', and: 'AND and NAND gates', or: 'OR and XOR gates' };
const TEACH = ['Closing a loop', 'Switches', 'Series: both needed', 'Parallel: either one', 'LEDs and resistors', 'Cells in a row', 'Lamps side by side', 'Two-way switching', 'Series and parallel mixed', 'Sharing one resistor', 'The fan', 'Different parts, one battery', 'Slowing a fan down', 'Jumping over a resistor', 'LED indicator', 'Choosing with a two-way switch', 'A master switch', 'Putting it all together', 'Sharing a strong battery', 'LED voltages add up', 'A stop switch that always wins', 'Choosing a road with resistors', 'Series halves the push', 'A code lock', 'Switch networks plus override', 'The final exam', 'A sensor is a changing resistor', 'Hot lets current through', 'A tiny push closes a big switch', 'A gate that flips', 'AND, and a power helper', 'Sensor signals feed a gate', 'OR: either one will do', 'The control panel'];

/* ---------- economy, sound and effects ---------- */
const fanAng = {};
const TOKEN_COST = 8;
const UPG = {
  charm: { name: 'Coin Charm', max: 5, cost: n => Math.round(25 * Math.pow(2, n)), desc: 'Earn more coins from every level you fix.', now: n => '+' + n * 10 + '% level coins' },
  watch: { name: 'Stopwatch', max: 5, cost: n => Math.round(30 * Math.pow(2, n)), desc: 'More time to win the Speed star.', now: n => '+' + n * 10 + '% time' },
  bot:   { name: 'Auto-Solder Bot', max: 8, cost: n => Math.round(20 * Math.pow(1.7, n)), desc: 'Solders coins into a jar, even while you are away.', now: n => n * 3 + ' coins per minute' },
  jar:   { name: 'Bigger Jar', max: 5, cost: n => Math.round(25 * Math.pow(1.8, n)), desc: 'The jar holds more minutes of coins.', now: n => 20 + 10 * n + ' minutes of coins' }
};
const THEMES = {
  pcb:   { name: 'Classic PCB', cost: 0,  bg: '#0b362c', dot: 'rgba(246,236,211,.2)' },
  blue:  { name: 'Blueprint',   cost: 40, bg: '#0e2f5a', dot: 'rgba(200,225,255,.26)' },
  night: { name: 'Midnight',    cost: 40, bg: '#12161b', dot: 'rgba(200,210,225,.2)' },
  wine:  { name: 'Sunset',      cost: 60, bg: '#4a1f2e', dot: 'rgba(255,214,190,.24)' }
};
const WIRES = {
  copper: { name: 'Copper', cost: 0,  base: '#b87035', live: '#f0a64a' },
  silver: { name: 'Silver', cost: 30, base: '#8d9aa1', live: '#e6f0f4' },
  neon:   { name: 'Neon',   cost: 50, base: '#16929c', live: '#63f3ff' },
  gold:   { name: 'Gold',   cost: 50, base: '#b08a1d', live: '#ffe066' }
};
const TOYS = { fan: { name: 'Fan', cost: 80, desc: 'Spins faster with more current.' }, buzzer: { name: 'Buzzer', cost: 60, desc: 'Beeps when current flows. Turn sound on.' } };
const ICONS = {
  charm: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" fill="#ffc531" stroke="#a87400" stroke-width="2"/><path d="M24 9l4.2 9.2 10 1.1-7.5 6.8 2.1 9.9L24 31l-8.8 5 2.1-9.9-7.5-6.8 10-1.1z" fill="#7a5200"/></svg>',
  watch: '<svg viewBox="0 0 48 48"><circle cx="24" cy="27" r="16" fill="#fbfdfb" stroke="#13241e" stroke-width="3.5"/><path d="M24 27V17M19 7h10M24 7v4" stroke="#13241e" stroke-width="3.5" stroke-linecap="round"/><path d="M24 27l7 5" stroke="#ff5a43" stroke-width="3" stroke-linecap="round"/></svg>',
  bot: '<svg viewBox="0 0 48 48"><rect x="9" y="14" width="30" height="24" rx="7" fill="#3a78d4" stroke="#13241e" stroke-width="3"/><circle cx="19" cy="26" r="4" fill="#fff"/><circle cx="29" cy="26" r="4" fill="#fff"/><path d="M24 14V7M20 7h8" stroke="#13241e" stroke-width="3" stroke-linecap="round"/><path d="M17 33h14" stroke="#ffc531" stroke-width="3" stroke-linecap="round"/></svg>',
  jar: '<svg viewBox="0 0 48 48"><path d="M14 9h20v5l3 4v21a4 4 0 01-4 4H15a4 4 0 01-4-4V18l3-4z" fill="#dff3ea" stroke="#13241e" stroke-width="3" stroke-linejoin="round"/><circle cx="19" cy="34" r="4" fill="#ffc531"/><circle cx="29" cy="35" r="4" fill="#ffc531"/><circle cx="24" cy="28" r="4" fill="#ffc531"/></svg>',
  token: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="#fff6d6" stroke="#13241e" stroke-width="3"/><path d="M24 12a8 8 0 00-5 14v3h10v-3a8 8 0 00-5-14z" fill="#ffc531" stroke="#13241e" stroke-width="2.5"/><path d="M20 34h8" stroke="#13241e" stroke-width="3" stroke-linecap="round"/></svg>'
};
const SOUND_ON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/></svg>';
const SOUND_OFF = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';

const parT = L => Math.round(L.parTime * (1 + 0.1 * S.shop.watch));
const botRate = () => S.shop.bot * 0.05;                                   // coins per second
const jarCap = () => Math.floor(botRate() * 60 * (20 + 10 * S.shop.jar));
function tickJar() {
  const sh = S.shop, now = Date.now();
  if (!sh.jarT) sh.jarT = now;
  const dt = Math.max(0, (now - sh.jarT) / 1000); sh.jarT = now;
  if (sh.bot < 1) { sh.jarCoins = 0; return 0; }
  const before = sh.jarCoins; sh.jarCoins = Math.min(jarCap(), sh.jarCoins + dt * botRate());
  return sh.jarCoins - before;
}
function applyLooks() {
  const t = THEMES[S.shop.equip.theme] || THEMES.pcb, w = WIRES[S.shop.equip.wire] || WIRES.copper, r = document.documentElement.style;
  r.setProperty('--pcb', t.bg); r.setProperty('--gridp', t.dot); r.setProperty('--wire', w.base); r.setProperty('--wire-live', w.live);
}
const reduceMotion = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

/* sound: tiny synth, no files */
const AC = { ctx: null, buzz: null };
function audio() {
  try {
    if (!AC.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; AC.ctx = new C(); }
    if (AC.ctx.state === 'suspended') AC.ctx.resume();
    return AC.ctx;
  } catch (e) { return null; }
}
function tone(f, d, type, v, delay, slide) {
  if (!S.sound) return; const c = audio(); if (!c) return;
  try {
    const t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v || 0.07, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + 0.03);
  } catch (e) {}
}
const sfx = {
  place: () => tone(330, .07, 'triangle', .07, 0, 520),
  wire: () => tone(880, .05, 'sine', .05),
  flip: () => tone(240, .05, 'square', .04),
  coin: () => { tone(988, .08, 'square', .04); tone(1319, .16, 'square', .04, .07); },
  buy: () => { tone(523, .09, 'triangle', .07); tone(659, .09, 'triangle', .07, .08); tone(784, .16, 'triangle', .07, .16); },
  win: n => [523, 659, 784, 1047, 1319].slice(0, 3 + Math.min(2, n || 1)).forEach((f, i) => tone(f, .18, 'triangle', .08, i * .1)),
  fail: () => tone(200, .25, 'sawtooth', .05, 0, 120),
  err: () => tone(160, .12, 'square', .05),
  test: () => { tone(190, .04, 'square', .05); tone(120, .07, 'square', .05, .05); },
  on: () => tone(440, .09, 'sine', .045, 0, 660),
  off: () => tone(520, .09, 'sine', .035, 0, 330),
  burn: () => { tone(300, .35, 'sawtooth', .05, 0, 60); tone(90, .3, 'square', .04, .02, 40); },
  tick: i => tone(660 + i * 220, .14, 'triangle', .06),
  chapter: () => [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .24, 'triangle', .08, i * .11))
};
function setBuzzer(on, loud) {
  if (!on || !S.sound) { if (AC.buzz) { try { AC.buzz.o.stop(); } catch (e) {} AC.buzz = null; } return; }
  const c = audio(); if (!c) return;
  if (!AC.buzz) {
    try { const o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = 440; o.connect(g); g.connect(c.destination); g.gain.value = 0.02; o.start(); AC.buzz = { o, g }; } catch (e) { return; }
  }
  AC.buzz.g.gain.value = 0.015 + 0.03 * Math.min(1, loud);
}
function updateBuzzer(sim) {
  let loud = 0;
  for (const p of cur.parts) if (p.type === 'buzzer') { const i = sim.info[p.id]; if (i && !i.burnt) loud = Math.max(loud, i.bright); }
  setBuzzer(loud > 0.15, loud);
}

/* effects */
let toastT = 0;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 3400);
}
function confetti() {
  if (reduceMotion()) return;
  const cols = ['#ffc531', '#ff5a43', '#3a78d4', '#14a374', '#fbfdfb'], host = document.createElement('div'); host.className = 'confetti'; document.body.appendChild(host);
  for (let i = 0; i < 70; i++) {
    const e = document.createElement('i'); e.style.background = cols[i % cols.length];
    e.style.left = innerWidth / 2 + (Math.random() - .5) * 240 + 'px'; e.style.top = innerHeight * 0.38 + 'px'; host.appendChild(e);
    const dx = (Math.random() - .5) * innerWidth * 0.8, dy = Math.random() * innerHeight * 0.55 + 120, rot = Math.random() * 720;
    e.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 },
      { transform: 'translate(' + dx * 0.6 + 'px,' + (-140 - Math.random() * 120) + 'px) rotate(' + rot / 2 + 'deg)', opacity: 1, offset: .35 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + rot + 'deg)', opacity: 0 }], { duration: 1400 + Math.random() * 700, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
  }
  setTimeout(() => host.remove(), 2300);
}
function flyCoins(fromEl, n) {
  if (reduceMotion() || !fromEl) return;
  const a = fromEl.getBoundingClientRect(), tgt = $('#coinIc'); if (!tgt) return; const b = tgt.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const e = document.createElement('span'); e.className = 'coinfly'; e.innerHTML = COIN; document.body.appendChild(e);
    const sx = a.left + a.width / 2 + (Math.random() - .5) * 80, sy = a.top + a.height / 2 + (Math.random() - .5) * 20;
    e.style.left = sx + 'px'; e.style.top = sy + 'px';
    const dx = b.left + b.width / 2 - sx, dy = b.top + b.height / 2 - sy;
    const an = e.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: 'translate(' + dx * 0.3 + 'px,' + (dy * 0.3 - 60) + 'px) scale(1.2)', opacity: 1, offset: .35 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.5)', opacity: .9 }], { duration: 750 + i * 60, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' });
    an.onfinish = () => e.remove();
  }
}
function updateJarUI() {
  const sh = S.shop, cap = jarCap(), c = Math.floor(sh.jarCoins);
  document.querySelectorAll('.jtxt').forEach(e => { e.textContent = c + ' of ' + cap + ' coins · +' + sh.bot * 3 + ' per minute' + (c >= cap ? ' (full!)' : ''); });
  document.querySelectorAll('.jfill').forEach(e => { e.style.width = (cap ? Math.min(100, c / cap * 100) : 0) + '%'; });
  document.querySelectorAll('.jbtn').forEach(e => { e.disabled = c < 1; });
  const sb = $('#shopBtn'); if (sb) sb.classList.toggle('glow', S.coins >= TOKEN_COST);
}
function jarHTML() {
  if (S.shop.bot < 1) return '<div class="jarcard teaser"><div class="jarinfo"><b>Solder Bot jar</b><span>Buy the Auto-Solder Bot and this jar fills with coins while you play, even while you are away.</span></div></div>';
  return '<div class="jarcard"><div class="jarinfo"><b>Solder Bot jar</b><span class="jtxt"></span></div><div class="bar"><div class="jfill"></div></div><button class="btn primary jbtn" data-act="collect">Collect</button></div>';
}
function collectJar(btn) {
  const n = Math.floor(S.shop.jarCoins); if (n < 1) return;
  S.shop.jarCoins -= n; S.coins += n; save();
  sfx.coin(); flyCoins(btn, Math.min(10, n)); toast('+' + n + ' coins from the jar');
  setTimeout(drawHeader, 600); updateJarUI();
}

/* ---------- what each part is: short (hover) and long (glossary) ---------- */
const INFO = {
  battery:  { n: 'Battery', s: 'Pushes current out of + and back into −. More volts push harder.', l: 'The battery is the pump of every circuit. Current leaves the + side, goes round the loop and comes back to the − side. 6 V pushes twice as hard as 3 V. Two batteries in a row add up: 3 V + 3 V = 6 V.' },
  bulb:     { n: 'Lamp', s: 'Glows when current flows through it. Made for 6 V. Too many volts burn it out.', l: 'A lamp turns current into light. It is happiest at 6 V. At 3 V it is dim. At 9 V or more it gets too hot and burns out. Two lamps in a row share the volts, so each one is dimmer.' },
  switch:   { n: 'Switch', s: 'A gate in the wire. On: current passes. Off: the loop is broken. Click it to flip.', l: 'A switch opens or closes a road. When it is on, current can pass. When it is off, the loop has a gap and nothing flows. Switches in a row mean “all must be on” (AND). Switches side by side mean “any one is enough” (OR).' },
  spdt:     { n: 'Two-way switch', s: 'Sends current from the middle dot to the up dot or the down dot. Click it to flip.', l: 'A two-way switch has three dots. The middle dot joins either the up dot or the down dot, never both. Use it to pick one of two roads, like a train track switch. Two of them make a hallway light you can flip from both ends.' },
  resistor: { n: 'Resistor', s: 'Slows the current down. Bigger Ω = less current. Click it to change the value.', l: 'A resistor makes it harder for current to flow. The bigger its number in ohms (Ω), the less current gets through. 1 kΩ means 1000 Ω. Use one to protect an LED, to slow a fan, or to make a signal with a sensor.' },
  led:      { n: 'LED', s: 'A small light that works one way only. Needs a resistor or it burns out.', l: 'An LED (light emitting diode) lights only when current goes in its + side (the flat triangle side) and out its − side (the bar). It needs about 2 V and only a little current. Without a resistor it takes too much current and burns out.' },
  fan:      { n: 'Fan', s: 'Spins with current. More current = faster. Too much burns it out.', l: 'A motor with blades. More current makes it spin faster. A resistor in line slows it down. Two fans in a row share the push, so each one turns slower.' },
  buzzer:   { n: 'Buzzer', s: 'Beeps when current flows. Turn the sound on to hear it.', l: 'A buzzer makes a sound when current passes through it. It needs a little current, about 0.1 A. Too much can burn it out.' },
  ldr:      { n: 'Light sensor', s: 'A resistor that changes with light. Dark: blocks a lot. Bright: lets a lot through. Click to change.', l: 'A light sensor (LDR) is a resistor that depends on light. In the dark it is about 20 kΩ, so very little passes. In bright light it is about 150 Ω, so a lot passes. With a normal resistor it can make a “dark” or “bright” signal.' },
  ntc:      { n: 'Heat sensor', s: 'A resistor that changes with heat. Cold: blocks a lot. Hot: lets a lot through. Click to change.', l: 'A heat sensor (thermistor) is a resistor that depends on heat. Cold, it is about 15 kΩ. Hot, it is almost nothing, about 10 Ω. Put it in a loop and the loop only works when it is hot.' },
  nmos:     { n: 'Transistor', s: 'An electric switch. A small push on G lets a big current flow from D to S.', l: 'A transistor is a switch with no finger. When G (gate) is about 2 V higher than S (source), the road from D (drain) to S opens and a big current can flow. A weak signal from a sensor or a gate can turn on a lamp or a fan this way.' },
  not:      { n: 'NOT gate', s: 'Flips a signal. High in → low out. Low in → high out.', l: 'A NOT gate gives the opposite of its input. Input high (on) → output low (off). Input low → output high. It takes power from the battery by itself. Its output is weak, so use a resistor for an LED or a transistor for a lamp.', tt: [['0', '1'], ['1', '0']] },
  and:      { n: 'AND gate', s: 'Output is high only when both inputs are high.', l: 'An AND gate says yes only if input 1 AND input 2 are both high. It is like two switches in a row, but it uses signals instead of current.', tt: [['0', '0', '0'], ['0', '1', '0'], ['1', '0', '0'], ['1', '1', '1']] },
  or:       { n: 'OR gate', s: 'Output is high when at least one input is high.', l: 'An OR gate says yes if input 1 OR input 2 (or both) is high. It is like two switches side by side.', tt: [['0', '0', '0'], ['0', '1', '1'], ['1', '0', '1'], ['1', '1', '1']] },
  nand:     { n: 'NAND gate', s: 'The opposite of AND. Output is low only when both inputs are high.', l: 'NAND means NOT AND. It is an AND gate with a NOT gate stuck on the end. Fun fact: you can build every other gate from NAND gates alone.', tt: [['0', '0', '1'], ['0', '1', '1'], ['1', '0', '1'], ['1', '1', '0']] },
  xor:      { n: 'XOR gate', s: 'Output is high when the inputs are different.', l: 'XOR means “one or the other, but not both”. Output is high when exactly one input is high. It is how a hallway light with two switches thinks.', tt: [['0', '0', '0'], ['0', '1', '1'], ['1', '0', '1'], ['1', '1', '0']] }
};
const IDEAS = [
  ['Circuit (loop)', 'A full circle for current: out of the battery +, through the parts, and back to −. If there is a gap anywhere, nothing flows.'],
  ['Wire', 'Joins two dots. Everything joined by wires is one point, as if it were one piece of metal.'],
  ['Volts (V)', 'How hard the battery pushes. A 6 V battery pushes twice as hard as a 3 V cell.'],
  ['Current (A, mA)', 'How much electricity flows, like water in a pipe. 1 A = 1000 mA. An LED wants about 15 mA. A lamp wants about 0.5 A.'],
  ['Resistance (Ω, kΩ)', 'How hard it is for current to get through. 1 kΩ = 1000 Ω. More resistance means less current.'],
  ['Ohm’s law', 'Current = volts ÷ resistance. Example: 6 V across 12 Ω gives 0.5 A. Double the resistance and the current halves.'],
  ['Power and burning out', 'Power = volts × current, in watts (W). Every part has a limit. Too much power makes it too hot, and it burns out (OVERLOADED on the board).'],
  ['Short circuit', 'A wire straight from + to − with nothing in the way. A huge current flows and the battery gets too hot. Always put a part in the loop.'],
  ['Series (in a row)', 'Parts one after another on the same road. The same current goes through all of them, and they share the volts. Like switches in a row: all must be on.'],
  ['Parallel (side by side)', 'Parts on separate roads between the same two points. Each one gets the full volts. Like switches side by side: any one is enough.'],
  ['Signal: high and low', 'For gates and transistors, a dot is “high” (1) when it is near the battery + and “low” (0) when it is near −. Above half the battery volts counts as high.'],
  ['Voltage divider', 'Two resistors in a row between + and −. The dot between them sits part way. With a sensor as one of them, that dot goes high or low with light or heat. That is a sensor signal.'],
  ['Truth table', 'A small table that lists every input and the output a gate gives. 1 means high, 0 means low.'],
  ['Hollow dot', 'A dot with no wire on it. When a test fails, hollow dots that need a wire pulse.']
];
const GAMEWORDS = [
  ['Stars', 'Fixed: it works. Smart: you used few parts or wires. Speed: fast enough in Timed mode.'],
  ['Coins', 'You earn coins the first time you get each star. Spend them in the Shop.'],
  ['Hints', 'Every level has hints. Harder levels have 5, ending with the wires one step at a time. The first hint halves that level’s coins, unless you use a hint token.'],
  ['Buy the answer', 'In the Stuck card. The circuit is built for you. The level counts as fixed, but you earn no coins or Smart star for it.'],
  ['Bending wires', 'Click a wire. Drag a + to bend it, drag a bend dot to move it, click a bend dot to remove it. Auto-route takes all bends away.'],
  ['Free Build', 'A big board with every part you have unlocked. Make it bigger, zoom, go full screen, and drag an empty spot to move around. Your build is kept.'],
  ['Show numbers', 'Tick this under the board to see volts and current on each part.'],
  ['Save slots', 'The disk button on top. Three saves, plus a save code or file for backup.']
];
function partTip(p) {
  const I = INFO[p.type]; if (!I) return '';
  let h = '<b>' + esc(partName(p)) + '</b><span>' + esc(I.s) + '</span>';
  const inf = cur && cur.sim && cur.sim.info[p.id];
  if (inf) {
    let now = '';
    if (TOGGLES[p.type]) now = TOGGLES[p.type][p.state ? 1 : 0];
    if (inf.burnt) now = 'burnt out';
    else if (GATES[p.type]) now = 'output ' + (inf.out ? 'high' : 'low');
    else if (p.type === 'nmos') now = inf.on ? 'switched on' : 'switched off';
    else if (p.type === 'bulb' || p.type === 'led' || p.type === 'fan' || p.type === 'buzzer') now = inf.bright < 0.05 ? 'off' : inf.bright < 0.8 ? 'weak' : 'on';
    const num = numLabel(p, inf);
    if (now || num) h += '<small>Now: ' + esc([now, num].filter(Boolean).join(' · ')) + '</small>';
  }
  return h;
}
function termTip(key) {
  const d = key.indexOf('.'), p = getPart(key.slice(0, d)); if (!p) return '';
  const t = key.slice(d + 1), ty = p.type, nm = partName(p);
  let w = { battery: { b: '+ side (current comes out here)', a: '− side (current comes back here)' }, spdt: { c: 'middle dot', u: 'up dot', d: 'down dot' },
    nmos: { g: 'G, the gate: a signal here turns it on', d: 'D, the drain: the load connects here', s: 'S, the source: goes to battery −' },
    led: { a: '+ side (current goes in)', b: '− side (current comes out)' } }[ty];
  let txt = w ? w[t] : GATES[ty] ? (t === 'y' ? 'output' : ty === 'not' ? 'input' : t === 'a' ? 'input 1' : 'input 2') : 'a connection dot';
  const joined = connectedSet().has(key);
  return '<b>' + esc(nm) + '</b><span>' + esc(txt) + '</span><small>' + (joined ? 'Joined.' : 'Not joined yet.') + ' Drag from here to draw a wire.</small>';
}
let tipKey = '';
function moveTip(e) {
  const tip = $('#tip'); if (!tip) return;
  if (e.pointerType !== 'mouse' || ui.drag || ui.pan || (ui.tool && e.target.closest && e.target.closest('#board'))) { tip.hidden = true; tipKey = ''; return; }
  const t = e.target.closest ? e.target.closest('[data-part],[data-term],[data-tray],[data-tip]') : null;
  if (!t) { tip.hidden = true; tipKey = ''; return; }
  let key = '', h = '';
  if (t.dataset.term && cur) { key = 't' + t.dataset.term; h = termTip(t.dataset.term); }
  else if (t.dataset.part && cur) { const p = getPart(t.dataset.part); if (p) { key = 'p' + p.id + JSON.stringify(cur.sim && cur.sim.info[p.id]) + p.state; h = partTip(p); } }
  else if (t.dataset.tray !== undefined && cur) { const it = trayItems()[+t.dataset.tray]; if (it && INFO[it.type]) { key = 'y' + t.dataset.tray; h = '<b>' + esc(it.name) + '</b><span>' + esc(INFO[it.type].s) + '</span><small>Click, then click the board. Or drag it on.</small>'; } }
  else if (t.dataset.tip && INFO[t.dataset.tip]) { key = 'g' + t.dataset.tip; h = '<b>' + esc(INFO[t.dataset.tip].n) + '</b><span>' + esc(INFO[t.dataset.tip].s) + '</span>'; }
  if (!h) { tip.hidden = true; tipKey = ''; return; }
  if (key !== tipKey) { tip.innerHTML = h; tipKey = key; }
  tip.hidden = false;
  const r = tip.getBoundingClientRect(); let x = e.clientX + 16, y = e.clientY + 18;
  if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 12; if (y + r.height > innerHeight - 8) y = e.clientY - r.height - 12;
  tip.style.left = Math.max(8, x) + 'px'; tip.style.top = Math.max(8, y) + 'px';
}
document.addEventListener('pointermove', moveTip);
document.addEventListener('pointerdown', () => { const tip = $('#tip'); if (tip) tip.hidden = true; tipKey = ''; });
document.addEventListener('scroll', () => { const tip = $('#tip'); if (tip) tip.hidden = true; }, true);

/* ---------- glossary ---------- */
const BOOK = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z"/><path d="M4 21V5M8 7h7"/></svg>';
function ttHTML(tt) {
  const two = tt[0].length === 3;
  return '<table class="tt"><tr>' + (two ? '<th>In 1</th><th>In 2</th>' : '<th>In</th>') + '<th>Out</th></tr>' + tt.map(r => '<tr>' + r.map((c, i) => '<td' + (i === r.length - 1 ? ' class="o' + c + '"' : '') + '>' + c + '</td>').join('') + '</tr>').join('') + '</table>';
}
function showGlossary() {
  const ent = (k, body, icon) => '<div class="gent" data-g="' + esc((k + ' ' + body).toLowerCase()) + '">' + (icon || '') + '<div><b>' + esc(k) + '</b><p>' + esc(body) + '</p></div></div>';
  let h = '<h2>Glossary</h2><input id="glossQ" type="search" placeholder="Search, for example: resistor, series, hint" aria-label="Search the glossary">' +
    '<div class="gtabs"><a href="#g-parts" data-gjump="g-parts">Parts</a><a href="#g-ideas" data-gjump="g-ideas">Big ideas</a><a href="#g-game" data-gjump="g-game">The game</a></div><div class="gbody" id="gbody">';
  h += '<h3 class="gsec" id="g-parts">Parts</h3>' + Object.keys(INFO).map(k => {
    const I = INFO[k], icon = '<span class="gic">' + miniIcon(k, k === 'battery' ? 6 : undefined) + '</span>';
    return ent(I.n, I.l, icon).replace('</p></div></div>', '</p>' + (I.tt ? ttHTML(I.tt) : '') + '</div></div>');
  }).join('');
  h += '<h3 class="gsec" id="g-ideas">Big ideas</h3>' + IDEAS.map(x => ent(x[0], x[1])).join('');
  h += '<h3 class="gsec" id="g-game">The game</h3>' + GAMEWORDS.map(x => ent(x[0], x[1])).join('');
  h += '<p class="small gnone" id="gnone" hidden>Nothing found. Try a shorter word.</p></div><div class="acts"><button class="btn primary" data-act="close">Close</button></div>';
  openModal(h, 'wide');
  const q = $('#glossQ'); q.focus();
}
document.addEventListener('input', e => {
  if (e.target.id !== 'glossQ') return;
  const q = e.target.value.trim().toLowerCase(); let n = 0;
  document.querySelectorAll('.gent').forEach(el => { const show = !q || el.dataset.g.indexOf(q) >= 0; el.hidden = !show; if (show) n++; });
  document.querySelectorAll('.gsec').forEach(el => { el.hidden = !!q; });
  $('#gnone').hidden = n > 0;
});
document.addEventListener('click', e => { const j = e.target.closest && e.target.closest('[data-gjump]'); if (j) { e.preventDefault(); const t = document.getElementById(j.dataset.gjump); if (t) t.scrollIntoView({ block: 'start', behavior: 'smooth' }); } });

/* ---------- part drawing ---------- */
function txt(s, x, y, rot, cls, fill) {
  let anchor = 'middle';
  if (rot % 2 === 1 && x === 0 && Math.abs(y) >= 20) anchor = ((rot === 3) === (y > 0)) ? 'start' : 'end';
  return '<text class="' + cls + '" x="' + x + '" y="' + y + '" text-anchor="' + anchor + '"' + (fill ? ' fill="' + fill + '"' : '') +
    ' transform="rotate(' + (-rot * 90) + ' ' + x + ' ' + y + ')">' + esc(s) + '</text>';
}
function symbol(p, info, rot) {
  const t = p.type, b = info ? Math.max(0, Math.min(info.bright || 0, 1.2)) : 0, burnt = !!(info && info.burnt);
  if (t === 'battery') {
    const v = p.value || 6, cell = v <= 3;
    return '<path class="lead" d="M-44 0H-24M24 0H44"/><rect x="-24" y="-17" width="48" height="34" rx="8" fill="' + (cell ? '#e9b949' : '#3f78b8') + '" stroke="#f6ecd3" stroke-width="2.5"/>' +
      txt(v + 'V', 0, 5, rot, 'tag', cell ? '#2b2205' : '#fff') + txt('+', 35, -9, rot, 'pol') + txt('−', -35, -9, rot, 'pol');
  }
  if (t === 'bulb') {
    const g = burnt ? 0 : Math.min(b, 1);
    const tn = p.tint === 'G' ? 'G' : p.tint === 'R' ? 'R' : 'Y', rgb = tn === 'G' ? '110,235,150' : tn === 'R' ? '255,95,85' : '255,214,120';
    return '<circle r="40" fill="url(#g' + tn + ')" opacity="' + g.toFixed(2) + '"/><path class="lead" d="M-44 0H-18M18 0H44"/>' +
      '<circle r="18" fill="' + (burnt ? '#262626' : 'rgba(' + rgb + ',' + (0.1 + 0.65 * g).toFixed(2) + ')') + '" stroke="' + (burnt ? '#8a8a8a' : '#f6ecd3') + '" stroke-width="2.5"/>' +
      '<path d="M-10 9L-6 -3L-2 6L2 -3L6 6L10 -3" fill="none" stroke="' + (g > 0.05 ? '#fff1b8' : '#cdbf9c') + '" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>' +
      (burnt ? '<path d="M-9 -9L9 9M9 -9L-9 9" stroke="#ff6b6b" stroke-width="3" stroke-linecap="round"/>' : '');
  }
  if (t === 'switch') {
    const c = !!p.state;
    return '<path class="lead" d="M-44 0H-18M18 0H44"/><circle cx="-18" r="4.5" fill="#f6ecd3"/><circle cx="18" r="4.5" fill="#f6ecd3"/>' +
      '<path d="' + (c ? 'M-18 0L18 0' : 'M-18 0L11 -17') + '" stroke="' + (c ? '#ffd27a' : '#f6ecd3') + '" stroke-width="4.5" stroke-linecap="round" fill="none"/>';
  }
  if (t === 'spdt') {
    const dn = !!p.state;
    return '<rect x="-24" y="-36" width="64" height="72" rx="10" fill="rgba(246,236,211,.07)" stroke="rgba(246,236,211,.3)" stroke-dasharray="4 4"/>' +
      '<path class="lead" d="M-44 0H-16M44 -44H22V-26M44 44H22V26"/><circle cx="-16" r="4.5" fill="#f6ecd3"/><circle cx="22" cy="-22" r="4.5" fill="#f6ecd3"/><circle cx="22" cy="22" r="4.5" fill="#f6ecd3"/>' +
      '<path d="M-16 0L' + (dn ? '20 20' : '20 -20') + '" stroke="#ffd27a" stroke-width="4.5" stroke-linecap="round" fill="none"/>';
  }
  if (t === 'resistor') {
    return '<path class="lead" d="M-44 0H-24M24 0H44"/><path d="M-24 0L-18 -11L-9 11L0 -11L9 11L18 -11L24 0" fill="none" stroke="#f1c58b" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>' +
      txt(fmtR(p.value || 100), 0, 32, rot, 'val');
  }
  if (t === 'led') {
    const g = burnt ? 0 : Math.min(b, 1);
    return '<circle r="36" fill="url(#gR)" opacity="' + g.toFixed(2) + '"/><path class="lead" d="M-44 0H-14M14 0H44"/>' +
      '<path d="M-14 -15L-14 15L14 0Z" fill="' + (burnt ? '#444' : 'rgba(255,93,93,' + (0.08 + 0.85 * g).toFixed(2) + ')') + '" stroke="#f6ecd3" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<path d="M14 -15V15" stroke="#f6ecd3" stroke-width="3.5" stroke-linecap="round"/>' +
      '<path d="M0 -21L7 -30M9 -18L16 -27" stroke="' + (g > 0.1 ? '#ffb3b3' : '#8fa89d') + '" stroke-width="2.5" stroke-linecap="round"/>';
  }
  if (t === 'fan') {
    const sp = info && !burnt ? (info.bright < 0.05 ? 0 : info.bright) : 0, key = p.id || 'x';
    return '<path class="lead" d="M-44 0H-22M22 0H44"/><circle r="22" fill="rgba(246,236,211,.08)" stroke="#f6ecd3" stroke-width="2.5"/>' +
      '<g data-fan="' + key + '" data-spin="' + sp.toFixed(2) + '" transform="rotate(' + (fanAng[key] || 0).toFixed(1) + ')">' +
      [0, 120, 240].map(a => '<path d="M0 0C7 -3 11 -14 3 -19C-5 -19 -3 -8 0 0Z" fill="#9fe0c7" transform="rotate(' + a + ')"/>').join('') + '</g><circle r="4" fill="#f6ecd3"/>' +
      (sp >= 0.3 ? '<g class="breeze" stroke="#9fe0c7" stroke-width="2.2" stroke-linecap="round" fill="none" opacity="' + Math.min(0.9, sp).toFixed(2) + '"><path d="M30 -10H42"/><path d="M33 0H48"/><path d="M30 10H42"/></g>' : '') +
      (burnt ? '<path d="M-12 -12L12 12M12 -12L-12 12" stroke="#ff6b6b" stroke-width="3" stroke-linecap="round"/>' : '');
  }
  if (t === 'buzzer') {
    const lo = info && !burnt ? Math.min(info.bright, 1) : 0;
    return '<path class="lead" d="M-44 0H-20M20 0H44"/><circle r="20" fill="#2a3a35" stroke="#f6ecd3" stroke-width="2.5"/><circle r="7" fill="' + (lo > 0.1 ? '#ffd27a' : '#f6ecd3') + '"/>' +
      (lo > 0.1 ? '<path class="wave" d="M-10 -25Q0 -33 10 -25M-16 -31Q0 -45 16 -31" fill="none" stroke="#ffd27a" stroke-width="2.5" stroke-linecap="round"/>' : '');
  }
  if (t === 'ldr' || t === 'ntc') {
    const st = !!p.state, ldr = t === 'ldr';
    const tint = ldr ? (st ? 'rgba(255,214,120,.6)' : 'rgba(34,52,98,.85)') : (st ? 'rgba(255,110,80,.6)' : 'rgba(110,170,255,.3)');
    const word = ldr ? (st ? 'Bright' : 'Dark') : (st ? 'Hot' : 'Cold');
    const icon = ldr
      ? '<g stroke="' + (st ? '#ffd27a' : '#8fa89d') + '" stroke-width="2" stroke-linecap="round" fill="none"><path d="M-36 -24L-26 -14M-26 -14V-21M-26 -14H-33"/><path d="M-27 -34L-17 -24M-17 -24V-31M-17 -24H-24"/></g>'
      : '<rect x="-3.5" y="-46" width="7" height="17" rx="3.5" fill="none" stroke="#f6ecd3" stroke-width="2"/><circle cy="-28" r="4.6" fill="' + (st ? '#ff6b4a' : '#6fb3ff') + '" stroke="#f6ecd3" stroke-width="1.5"/>';
    return '<path class="lead" d="M-44 0H-22M22 0H44"/><circle r="22" fill="' + tint + '" stroke="#f6ecd3" stroke-width="2.5"/>' +
      '<path d="M-14 0L-9 -8L-3 8L3 -8L9 8L14 0" fill="none" stroke="#f1c58b" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/>' + icon +
      txt(word, 0, 36, rot, 'val');
  }
  if (t === 'nmos') {
    const on = !!(info && info.on);
    return '<rect x="-24" y="-36" width="64" height="72" rx="10" fill="rgba(246,236,211,.07)" stroke="rgba(246,236,211,.3)" stroke-dasharray="4 4"/>' +
      (on ? '<circle cx="8" r="34" fill="url(#gY)" opacity=".55"/>' : '') +
      '<path class="lead" d="M-44 0H-14M-6 -14H22V-44H44M-6 14H22V44H44"/>' +
      '<path d="M-14 -17V17" stroke="#f6ecd3" stroke-width="3.5" stroke-linecap="round"/>' +
      '<path d="M-6 -19V19" stroke="' + (on ? '#ffd27a' : '#f6ecd3') + '" stroke-width="3.5" stroke-linecap="round"/>' +
      '<path d="M2 14L-5 11M2 14L-5 17" stroke="#f6ecd3" stroke-width="2" stroke-linecap="round" fill="none"/>' +
      txt('G', -32, -9, rot, 'pin') + txt('D', 34, -33, rot, 'pin') + txt('S', 34, 38, rot, 'pin');
  }
  if (GATES[t]) {
    const hi = !!(info && info.out), ins = (info && info.ins) || [], two = t !== 'not';
    const sk = '#f6ecd3', fl = 'rgba(246,236,211,.1)';
    let body, ex, bub = t === 'not' || t === 'nand', ix = -22;
    if (t === 'not') { body = '<path d="M-18 -20L-18 20L16 0Z" fill="' + fl + '" stroke="' + sk + '" stroke-width="2.5" stroke-linejoin="round"/>'; ex = 16; }
    else if (t === 'and' || t === 'nand') { body = '<path d="M-22 -30H-2A30 30 0 0 1 -2 30H-22Z" fill="' + fl + '" stroke="' + sk + '" stroke-width="2.5" stroke-linejoin="round"/>'; ex = 28; }
    else { body = '<path d="M-24 -30Q-2 -30 28 0Q-2 30 -24 30Q-10 0 -24 -30Z" fill="' + fl + '" stroke="' + sk + '" stroke-width="2.5" stroke-linejoin="round"/>' + (t === 'xor' ? '<path d="M-31 -30Q-17 0 -31 30" fill="none" stroke="' + sk + '" stroke-width="2.5" stroke-linecap="round"/>' : ''); ex = 28; ix = t === 'xor' ? -27 : -20; }
    const ox = bub ? ex + 10 : ex;
    const bead = (x, y, on) => '<circle cx="' + x + '" cy="' + y + '" r="3.8" fill="' + (on ? '#ffd27a' : '#26352f') + '" stroke="#f6ecd3" stroke-width="1.5"/>';
    const nm = { not: 'NOT', and: 'AND', nand: 'NAND', or: 'OR', xor: 'XOR' }[t];
    return body + (bub ? '<circle cx="' + (ex + 5) + '" cy="0" r="5" fill="' + fl + '" stroke="' + sk + '" stroke-width="2.5"/>' : '') +
      '<path class="lead" d="' + (two ? 'M-44 -44H-33V-15H' + ix + 'M-44 44H-33V15H' + ix : 'M-44 0H-18') + '"/>' +
      '<path class="lead" d="M' + ox + ' 0H44"' + (hi ? ' style="stroke:#ffd27a"' : '') + '/>' +
      (two ? bead(-38, -44, ins[0]) + bead(-38, 44, ins[1]) : bead(-36, 0, ins[0])) + bead(37, 0, hi) +
      txt(nm, t === 'not' ? -2 : -3, t === 'not' ? -30 : 4, rot, 'gtag');
  }
  return '';
}
function numLabel(p, info) {
  if (!info || p.type === 'spdt') return '';
  const i = Math.abs(info.i);
  if (p.type === 'battery') return i.toFixed(2) + ' A';
  if (p.type === 'bulb') return Math.abs(info.v).toFixed(1) + ' V · ' + i.toFixed(2) + ' A';
  if (p.type === 'resistor' || p.type === 'led' || p.type === 'buzzer' || p.type === 'ldr' || p.type === 'ntc' || p.type === 'nmos') return (i * 1000).toFixed(1) + ' mA';
  if (p.type === 'fan') return i.toFixed(2) + ' A';
  return '';
}
function partSVG(p, info, o) {
  o = o || {};
  const big = !!BIG[p.type], odd = p.rot % 2 === 1;
  const sel = o.sel ? '<rect class="selbox" x="-34" y="' + (big ? -42 : -30) + '" width="' + (big ? 82 : 68) + '" height="' + (big ? 84 : 60) + '" rx="10"/>' : '';
  const hit = o.ghost ? '' : '<rect class="hit" x="-30" y="' + (big ? -48 : -26) + '" width="' + (big ? 72 : 60) + '" height="' + (big ? 96 : 52) + '" data-part="' + p.id + '"/>';
  // name, numbers and warnings sit in a fixed spot next to the part, upright, whatever its rotation
  let lab = '';
  if (p.label) lab += txt(p.label, big ? 4 : 0, big ? -58 : odd ? -58 : -30, 0, 'tag');
  if (o.nums && !o.ghost) {
    const n = numLabel(p, info);
    if (n) n.split(' \u00B7 ').forEach((s, i) => {
      if (odd) lab += '<text class="num" x="30" y="' + (i ? 12 : -2) + '" text-anchor="start">' + esc(s) + '</text>';
      else lab += '<text class="num" x="0" y="' + (46 + i * 13) + '" text-anchor="middle">' + esc(s) + '</text>';
    });
  }
  if (info && info.burnt && !o.ghost) lab += txt(p.type === 'battery' ? 'TOO HOT!' : 'OVERLOADED', 0, odd ? -72 : -46, 0, 'warn');
  const cls = 'part' + (p.fixed ? ' fx' : '') + (o.ghost ? ' ghost' : '') + (o.bad ? ' bad' : '') + (isToggle(p) ? ' clicky' : '');
  let sparks = '';
  if (info && info.burnt && !o.ghost) for (let i = 0; i < 6; i++) {
    const a = i / 6 * 6.283 + 0.4, r = 26 + (i % 3) * 7;
    sparks += '<circle class="spark" r="2.6" style="--dx:' + (Math.cos(a) * r).toFixed(0) + 'px;--dy:' + (Math.sin(a) * r).toFixed(0) + 'px;animation-delay:' + (i * 0.13).toFixed(2) + 's"/>';
  }
  return '<g class="' + cls + '" transform="translate(' + px(p.x) + ' ' + px(p.y) + ') rotate(' + p.rot * 90 + ')">' + sel + '<g class="' + (o.pop ? 'popin' : '') + '">' + symbol(p, info, p.rot) + '</g>' + hit + '</g>' +
    (lab || sparks ? '<g transform="translate(' + px(p.x) + ' ' + px(p.y) + ')">' + lab + sparks + '</g>' : '');
}
function miniIcon(type, value) {
  if (type === 'wire') return '<svg class="mini" viewBox="-52 -52 104 104"><path d="M-36 20H0V-20H36" fill="none" stroke="#b87035" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="-36" cy="20" r="6" fill="#ffc531"/><circle cx="36" cy="-20" r="6" fill="#ffc531"/></svg>';
  return '<svg class="mini" viewBox="-52 -52 104 104">' + symbol({ type, value, state: 0, rot: 0 }, null, 0) + '</svg>';
}

/* ---------- game state ---------- */
let cur = null;
const ui = { tool: null, sel: null, drag: null, ptr: null, trayDrag: null, showNums: false, flash: '', zoom: 1.6, full: false };
const SB_SIZES = [[26, 15], [36, 21], [48, 28], [60, 36]];
const sbSize = () => SB_SIZES[Math.max(0, Math.min(SB_SIZES.length - 1, S.sbSize || 0))];
const zoomMax = () => Math.max(2.6, sbSize()[0] / 8);
const BIG = { spdt: 1, nmos: 1, and: 1, or: 1, nand: 1, xor: 1 };      // parts with a tall body
const boardRect = () => { const w = $('#bw') || $('#board'); return w.getBoundingClientRect(); };
const getPart = id => cur.parts.find(p => p.id === id);

function startLevel(id) {
  const L = id === 'free' ? SANDBOX : LEVELS.find(l => l.id === id);
  cur = { L, parts: [], wires: [], nextP: 1, nextW: 1, t0: performance.now(), hintsShown: 0, usedHint: false, coachDone: false, bought: false };
  Object.assign(BOUNDS, L.sandbox ? { x0: 0, y0: 0, x1: sbSize()[0], y1: sbSize()[1] } : (L.bounds || { x0: 1, y0: 2, x1: 15, y1: 8 }));
  resetBoard();
  if (L.sandbox) {
    ui.zoom = sbSize()[0] / 16;
    if (S.sb && S.sb.parts) {   // bring back the last Free Build
      try { cur.parts = JSON.parse(JSON.stringify(S.sb.parts)).filter(fitsInside); const ids = new Set(cur.parts.map(q => q.id));
        cur.wires = JSON.parse(JSON.stringify(S.sb.wires || [])).filter(w => ids.has(w.from.split('.')[0]) && ids.has(w.to.split('.')[0]));
        cur.nextP = S.sb.nextP || 1; cur.nextW = S.sb.nextW || 1; } catch (e) {}
    }
  }
  ui.tool = null; ui.sel = null; ui.drag = null; ui.ptr = null; ui.flash = '';
  buildLevelShell();
  show('level');
  { const sc = $('#screenLevel'); sc.classList.remove('enter'); void sc.offsetWidth; sc.classList.add('enter'); }
  refresh();
}
function resetBoard() {
  cur.parts = cur.L.fixed.map(p => Object.assign({ state: 0, fixed: true }, p));
  cur.wires = cur.L.fixedWires.map((w, i) => ({ id: 'f' + i, from: w[0], to: w[1], fixed: true }));
  cur.nextP = 1; cur.nextW = 1;
}
function show(which) {
  if (which !== 'level' && ui.full) { ui.full = false; const sc = $('#screenLevel'); if (sc) sc.classList.remove('full'); }
  $('#screenMap').hidden = which !== 'map';
  $('#screenLevel').hidden = which !== 'level';
  $('#screenShop').hidden = which !== 'shop';
  if (which === 'map') { cur = null; setBuzzer(false); renderMap(); }
  if (which === 'shop') { if (cur) cur.pausedAt = performance.now(); setBuzzer(false); renderShop(); }
  if (which === 'level' && cur) { if (cur.pausedAt) { cur.t0 += performance.now() - cur.pausedAt; cur.pausedAt = 0; } refresh(); }
  window.scrollTo(0, 0);
  drawHeader();
}
let shownCoins = null, tweenId = 0;
function drawHeader() {
  const el = $('#coins'), chip = el.parentElement;
  if (shownCoins === null) { shownCoins = S.coins; el.textContent = S.coins; }
  else if (shownCoins !== S.coins) {
    const from = shownCoins, to = S.coins, t0 = performance.now(), d = Math.min(900, 250 + Math.abs(to - from) * 20), id = ++tweenId;
    const step = now => { if (id !== tweenId) return; const k = Math.min(1, (now - t0) / d); shownCoins = Math.round(from + (to - from) * k); el.textContent = shownCoins; if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
    chip.classList.remove('bump'); void chip.offsetWidth; chip.classList.add('bump');
  }
  $('#starsN').textContent = totalStars();
  $('#rank').textContent = rankName();
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.mode === 'timed') === S.timed)));
  const sb = $('#soundBtn'); if (sb) { sb.setAttribute('aria-pressed', String(S.sound)); sb.innerHTML = S.sound ? SOUND_ON : SOUND_OFF; }
  updateJarUI();
}

/* ---------- map ---------- */
function stars3(r) {
  return [r && r.solved, r && r.smart, r && r.speed].map(on => STAR.replace('<svg', '<svg class="' + (on ? 'on' : '') + '"')).join('');
}
function avatar(w, big) { return '<span class="avatar' + (big ? ' big' : '') + '" style="--c:' + w.color + '">' + esc(w.name[0]) + '</span>'; }
function renderMap() {
  const done = LEVELS.filter(l => isDone(l.id)).length;
  let h = '<div class="hero"><div><h1>Someone needs your help</h1><p>Wire up circuits to fix their problems. You earn a star for solving, a star for a smart build, and in Timed mode a star for speed.</p></div>' +
    '<div class="heroR"><div class="progress"><b>' + done + '</b> of ' + LEVELS.length + ' fixed</div><button class="btn" data-act="shop">Open the shop</button></div></div>' + (S.shop.bot >= 1 ? jarHTML() : '') + '<div class="grid">';
  const nextIdx = LEVELS.findIndex(l => !isDone(l.id) && l.id >= startId());
  LEVELS.forEach((l, i) => {
    const open = levelOpen(i), r = rec(l.id);
    if (CHAPTERS[l.id]) {
      const ids = LEVELS.filter(x => chapterOf(x.id) === chapterOf(l.id)), n = ids.filter(x => isDone(x.id)).length;
      h += '<h2 class="chap"><span>' + CHAPTERS[l.id][0] + '</span>' + CHAPTERS[l.id][1] + '<small>' + n + ' of ' + ids.length + ' fixed</small></h2>';
    }
    h += '<button class="lcard' + (r && r.solved ? ' done' : '') + (i === nextIdx && open ? ' next' : '') + (ui.justOpened === l.id ? ' fresh' : '') + '" style="--i:' + i + '" data-level="' + l.id + '"' + (open ? '' : ' disabled') + '>' +
      '<span class="lnum">' + (i + 1) + '</span><span class="ltitle">' + esc(l.title) + '</span>' +
      '<span class="lwho">' + avatar(l.who) + esc(l.who.name) + ' needs help</span>' +
      '<span class="lteach">' + (open ? 'Teaches: ' + TEACH[i] : 'Fix level ' + i + ' first') + '</span>' +
      '<span></span><span class="lstars">' + (open ? stars3(r) : LOCK) + '</span>' + (i === nextIdx && open && ui.justOpened !== l.id ? '<em class="nexttag">Next</em>' : '') + (ui.justOpened === l.id ? '<em class="nexttag new">New!</em>' : '') + '</button>';
  });
  ui.justOpened = null;
  const fo = sandboxOpen();
  h += '<button class="lcard" data-level="free"' + (fo ? '' : ' disabled') + '><span class="lnum">∞</span><span class="ltitle">Free Build</span>' +
    '<span class="lwho">' + avatar(SANDBOX.who) + 'Just you and the board</span><span class="lteach">' + (fo ? 'Every part you have unlocked' : 'Fix level 3 first') + '</span><span></span><span class="lstars">' + (fo ? '' : LOCK) + '</span></button></div>';

  const u = unlockedKeys();
  const shelf = [['wire', 'Wire', 'wire', 0], ['battery', 'Battery 6 V', 'battery', 0], ['bulb', 'Lamp', 'bulb', 0],
    ['switch', 'Switch', 'switch', 1], ['resistor', 'Resistor', 'resistor', 1], ['led', 'LED', 'led', 1], ['cells', 'Cells 3 V / 9 V', 'battery', 1], ['spdt', 'Two-way switch', 'spdt', 1], ['ldr', 'Light sensor', 'ldr', 1], ['ntc', 'Heat sensor', 'ntc', 1], ['nmos', 'Transistor', 'nmos', 1], ['not', 'NOT gate', 'not', 1], ['and', 'AND and NAND gates', 'and', 1], ['or', 'OR and XOR gates', 'or', 1], ['fan', 'Fan', 'fan', 2], ['buzzer', 'Buzzer', 'buzzer', 2]];
  h += '<section class="shelf"><h2>Your parts</h2><div class="shelf-row">' + shelf.map(s => {
    if (s[3] === 2) { const own = !!S.shop.owned[s[0]]; return '<div class="pchip' + (own ? '' : ' locked') + '" data-tip="' + s[2] + '">' + miniIcon(s[2], 6) + '<span>' + s[1] + '<small>' + (own ? 'Owned, in Free Build' : 'Lent in some levels. Buy in the shop') + '</small></span></div>'; }
    const ok = !s[3] || u.has(s[0]);
    const lv = LEVELS.find(l => (l.unlocks || []).indexOf(s[0]) >= 0);
    return '<div class="pchip' + (ok ? '' : ' locked') + '" data-tip="' + s[2] + '">' + miniIcon(s[2], s[0] === 'cells' ? 3 : 6) + '<span>' + s[1] + '<small>' + (ok ? 'Unlocked' : 'Fix level ' + lv.id + ' to unlock') + '</small></span></div>';
  }).join('') + '</div></section>';
  h += '<div class="foot"><span>Saves by itself in this browser. Use the disk icon on top for slots and backups.</span><button class="linkbtn" data-act="reviewer">' + (S.reviewer ? 'Lock levels again' : 'Reviewer: unlock all levels') + '</button><button class="linkbtn" data-act="wipe">Reset this save</button>' + (S.reviewer ? '<button class="linkbtn" data-act="cheat">Reviewer: +100 coins</button>' : '') + '</div>';
  $('#screenMap').innerHTML = h;
}

/* ---------- level shell ---------- */
function zoomBar() {
  const sz = sbSize(), i = S.sbSize || 0;
  return '<div class="zoombar"><span>Zoom</span><button class="btn small" data-act="zoomout" aria-label="Zoom out">−</button><b id="zoomVal">' + Math.round(ui.zoom * 100) + '%</b>' +
    '<button class="btn small" data-act="zoomin" aria-label="Zoom in">+</button><button class="btn small" data-act="zoomfit">See all</button>' +
    '<span class="zsep"></span><span>Board</span><button class="btn small" data-act="sbsmaller"' + (i <= 0 ? ' disabled' : '') + ' aria-label="Smaller board">−</button><b>' + sz[0] + ' × ' + sz[1] + '</b>' +
    '<button class="btn small" data-act="sbbigger"' + (i >= SB_SIZES.length - 1 ? ' disabled' : '') + ' aria-label="Bigger board">+</button>' +
    '<span class="zsep"></span><button class="btn small" data-act="full">' + (ui.full ? 'Exit full screen' : 'Full screen') + '</button>' +
    '<span class="zhint">Drag an empty spot to move around. Ctrl + wheel zooms.</span></div>';
}
function setZoom(z) {
  const bw = $('#bw'), b = $('#board'), v = $('#zoomVal');
  const cx = bw && bw.scrollWidth ? (bw.scrollLeft + bw.clientWidth / 2) / bw.scrollWidth : 0.5, cy = bw && bw.scrollHeight ? (bw.scrollTop + bw.clientHeight / 2) / bw.scrollHeight : 0.5;
  ui.zoom = Math.max(1, Math.min(zoomMax(), Math.round(z * 10) / 10));
  if (b) b.style.width = Math.round(ui.zoom * 100) + '%'; if (v) v.textContent = Math.round(ui.zoom * 100) + '%';
  if (bw) { bw.scrollLeft = cx * bw.scrollWidth - bw.clientWidth / 2; bw.scrollTop = cy * bw.scrollHeight - bw.clientHeight / 2; }
}
function setSbSize(i) {
  i = Math.max(0, Math.min(SB_SIZES.length - 1, i)); const sz = SB_SIZES[i], old = Object.assign({}, BOUNDS);
  Object.assign(BOUNDS, { x0: 0, y0: 0, x1: sz[0], y1: sz[1] });
  if (!cur.parts.every(fitsInside)) { Object.assign(BOUNDS, old); flash('Some parts sit outside the smaller board. Move them in first.'); return; }
  cur.wires.forEach(w => { if (w.via) { w.via = w.via.filter(v => v[0] <= sz[0] && v[1] <= sz[1]); if (!w.via.length) delete w.via; } });
  S.sbSize = i; save(); ui.zoom = sz[0] / 16; buildLevelShell(); refresh(); toast('Board is now ' + sz[0] + ' × ' + sz[1] + '.');
}
function setFull(on) { ui.full = on; const sc = $('#screenLevel'); if (sc) sc.classList.toggle('full', on); buildLevelShell(); refresh(); }
function buildLevelShell() {
  const L = cur.L;
  const n = L.sandbox ? '' : 'Level ' + L.id;
  let grid = '';
  const B = BOUNDS, vb = [B.x0 * G, B.y0 * G, (B.x1 - B.x0) * G + 2 * OFF, (B.y1 - B.y0) * G + 2 * OFF].join(' ');
  for (let x = B.x0; x <= B.x1; x++) for (let y = B.y0; y <= B.y1; y++) grid += '<circle class="gridp" cx="' + px(x) + '" cy="' + px(y) + '" r="1.8"/>';
  $('#screenLevel').innerHTML =
    '<div class="lvlbar"><button class="btn ghost" data-act="map">← Levels</button><div class="lvltitle"><span class="lvlnum">' + n + '</span><h2>' + esc(L.title) + '</h2></div><span class="spacer"></span>' +
    '<div class="timer" id="timer" hidden></div><button class="btn" data-act="reset">' + (L.sandbox ? 'Clear board' : 'Start over') + '</button>' +
    (L.sandbox ? '' : '<button class="btn primary" data-act="test">Test it</button>') + '</div>' +
    '<div class="level"><aside class="side">' +
    '<div class="card request">' + avatar(L.who, true) + '<div><div class="who">' + esc(L.who.name) + '</div><p>' + esc(L.story) + '</p></div></div>' +
    '<div class="card" id="goals"></div>' +
    '<div class="card traycard"><h3>Your parts</h3><div class="tray" id="tray"></div></div>' +
    (L.sandbox ? '' : '<div class="card"><h3>Stuck?</h3><div class="hints" id="hints"></div><button class="btn" id="hintBtn" data-act="hint" style="margin-top:8px">Show a hint</button><button class="btn ghost solbtn" id="solBtn" data-act="buysol">Buy the answer</button></div>') +
    '</aside><div class="stage">' + (L.sandbox ? zoomBar() : '') + '<div class="boardwrap' + (L.sandbox ? ' sb' : '') + '" id="bw"><svg id="board"' + (L.sandbox ? ' style="width:' + Math.round(ui.zoom * 100) + '%"' : '') + ' viewBox="' + vb + '" role="img" aria-label="Circuit board. Drag from one dot to another to draw a wire.">' +
    '<defs><radialGradient id="gG"><stop offset="0" stop-color="#8dffb0" stop-opacity=".95"/><stop offset="1" stop-color="#14c46a" stop-opacity="0"/></radialGradient><radialGradient id="gR"><stop offset="0" stop-color="#ff8a80" stop-opacity=".95"/><stop offset="1" stop-color="#ff3b30" stop-opacity="0"/></radialGradient><radialGradient id="gY"><stop offset="0" stop-color="#ffe08a" stop-opacity=".95"/><stop offset="1" stop-color="#ffb703" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="gR"><stop offset="0" stop-color="#ff7a7a" stop-opacity=".95"/><stop offset="1" stop-color="#ff3b3b" stop-opacity="0"/></radialGradient></defs>' +
    '<g>' + grid + '</g><g id="layer"></g></svg></div>' +
    '<div class="status" id="status" aria-live="polite"><i></i><span></span></div><div class="insp" id="insp"></div></div></div>';
  bindBoard();
}

/* ---------- geometry ---------- */
function svgPt(e) {
  const svg = $('#board'), m = svg.getScreenCTM(); if (!m) return { x: 0, y: 0, gx: 0, gy: 0 };
  const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  const q = pt.matrixTransform(m.inverse());
  return { x: q.x, y: q.y, gx: (q.x - OFF) / G, gy: (q.y - OFF) / G };
}
function termPx(key) {
  const d = key.indexOf('.'), p = getPart(key.slice(0, d)); if (!p) return null;
  const q = termPos(p, key.slice(d + 1)); return [px(q[0]), px(q[1])];
}
function allTerms() {
  const out = [];
  for (const p of cur.parts) for (const t in DEFS[p.type].terms) { const q = termPos(p, t); out.push({ key: p.id + '.' + t, x: px(q[0]), y: px(q[1]) }); }
  return out;
}
function nearestTerm(pt, r) {
  let best = null, bd = r || 22;
  for (const t of allTerms()) { const d = Math.hypot(t.x - pt.x, t.y - pt.y); if (d < bd) { bd = d; best = t.key; } }
  return best;
}
/* ---------- wire router: tidy right-angle wires on a half-grid ---------- */
function bodyCells(p) {   // half-grid cells that a part's body blocks
  const out = [], mark = (dx, dy) => { const o = rotOff([dx / 2, dy / 2], p.rot); out.push([Math.round((p.x + o[0]) * 2), Math.round((p.y + o[1]) * 2)]); };
  if (p.type === 'spdt' || p.type === 'nmos') { for (let dx = -1; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) mark(dx, dy); }
  else if (BIG[p.type]) { for (let dx = -1; dx <= 1; dx++) for (let dy = -2; dy <= 2; dy++) mark(dx, dy); }
  else for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) mark(dx, dy);
  return out;
}
function viaOK(x2, y2) {   // can a custom bend sit here? (half-grid numbers)
  const B = BOUNDS; if (x2 < B.x0 * 2 || x2 > B.x1 * 2 || y2 < B.y0 * 2 || y2 > B.y1 * 2) return false;
  for (const p of cur.parts) {
    for (const c of bodyCells(p)) if (c[0] === x2 && c[1] === y2) return false;
    for (const t in DEFS[p.type].terms) { const q = termPos(p, t); if (Math.round(q[0] * 2) === x2 && Math.round(q[1] * 2) === y2) return false; }
  }
  return true;
}
let routeCache = { sig: '', res: null };
function routeWires() {
  const B = BOUNDS;
  const sig = [B.x0, B.y0, B.x1, B.y1].join(',') + '|' + cur.parts.map(p => p.id + p.type + p.x + ',' + p.y + ',' + p.rot).join(';') + '|' + cur.wires.map(w => w.id + w.from + w.to + (w.via ? w.via.join('/') : '')).join(';');
  if (routeCache.sig !== sig) routeCache = { sig, res: doRoute() };
  return routeCache.res;
}
function pathD(pts) {
  const f = n => Math.round(n * 10) / 10, r = 9;
  let d = 'M' + f(pts[0][0]) + ' ' + f(pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1];
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.min(r, l1 / 2, l2 / 2);
    d += 'L' + f(b[0] + (a[0] - b[0]) / l1 * k) + ' ' + f(b[1] + (a[1] - b[1]) / l1 * k) + 'Q' + f(b[0]) + ' ' + f(b[1]) + ' ' + f(b[0] + (c[0] - b[0]) / l2 * k) + ' ' + f(b[1] + (c[1] - b[1]) / l2 * k);
  }
  const z = pts[pts.length - 1]; return d + 'L' + f(z[0]) + ' ' + f(z[1]);
}
function doRoute() {
  const B = BOUNDS, X0 = B.x0 * 2, X1 = B.x1 * 2, Y0 = B.y0 * 2, Y1 = B.y1 * 2, W = X1 - X0 + 1, H = Y1 - Y0 + 1, N = W * H;
  const inb = (x, y) => x >= X0 && x <= X1 && y >= Y0 && y <= Y1;
  const nid = (x, y) => (y - Y0) * W + (x - X0), nxx = i => (i % W) + X0, nyy = i => Math.floor(i / W) + Y0;
  const blocked = new Uint8Array(N), termNet = new Int32Array(N).fill(-1);
  const par = {}, tpos = {}, atPoint = {};
  const find = k => { while (par[k] !== k) { par[k] = par[par[k]]; k = par[k]; } return k; };
  const uni = (a, b) => { a = find(a); b = find(b); if (a !== b) par[a] = b; };
  for (const p of cur.parts) {
    for (const t in DEFS[p.type].terms) {
      const k = p.id + '.' + t, q = termPos(p, t), x = Math.round(q[0] * 2), y = Math.round(q[1] * 2);
      par[k] = k; tpos[k] = [x, y]; const pk = x + ',' + y; if (atPoint[pk]) uni(k, atPoint[pk]); else atPoint[pk] = k;
    }
    for (const c of bodyCells(p)) if (inb(c[0], c[1])) blocked[nid(c[0], c[1])] = 1;
  }
  for (const w of cur.wires) if (par[w.from] !== undefined && par[w.to] !== undefined) uni(w.from, w.to);
  const netIds = {}; let nn = 0; const netOf = k => { const r = find(k); if (netIds[r] === undefined) netIds[r] = nn++; return netIds[r]; };
  for (const k in tpos) { const [x, y] = tpos[k]; if (inb(x, y)) { blocked[nid(x, y)] = 0; termNet[nid(x, y)] = netOf(k); } }

  const edgeNet = new Map(), nodeNets = new Map(), ek = (a, b) => (a < b ? a * N + b : b * N + a);
  const foreignAt = (i, net) => { const s = nodeNets.get(i); if (!s) return false; for (const n of s) if (n !== net) return true; return false; };
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];

  function astar(s, e, net, dir0) {
    const dist = new Float64Array(N * 5).fill(Infinity), prev = new Int32Array(N * 5).fill(-1), heap = [];
    const push = (f, st) => { heap.push([f, st]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; const t = heap[p]; heap[p] = heap[i]; heap[i] = t; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; const t = heap[m]; heap[m] = heap[i]; heap[i] = t; i = m; } } return top; };
    const ex = nxx(e), ey = nyy(e), h = i => Math.abs(nxx(i) - ex) + Math.abs(nyy(i) - ey);
    const d0 = dir0 === undefined ? 4 : dir0; dist[s * 5 + d0] = 0; push(h(s), s * 5 + d0);
    while (heap.length) {
      const [f, st] = pop(), u = (st / 5) | 0, din = st % 5, du = dist[st];
      if (f > du + h(u) + 1e-9) continue;
      if (u === e) { const out = []; let c = st; while (c !== -1) { out.push((c / 5) | 0); c = prev[c]; } return out.reverse(); }
      const ux = nxx(u), uy = nyy(u);
      for (let d = 0; d < 4; d++) {
        if (din !== 4 && d === (din + 2) % 4) continue;
        const vx = ux + DX[d], vy = uy + DY[d]; if (!inb(vx, vy)) continue;
        const v = nid(vx, vy); if (blocked[v]) continue;
        if (termNet[v] !== -1 && termNet[v] !== net) continue;
        let c = 2; const en = edgeNet.get(ek(u, v));
        if (en !== undefined) c = en === net ? 1 : c + 50;
        if (din !== 4) { const fo = foreignAt(u, net); if (d !== din) c += 4 + (fo ? 80 : 0); else if (fo) c += 12; }
        const horiz = d % 2 === 0;
        for (const sgn of [-1, 1]) {
          const ax = ux + (horiz ? 0 : sgn), ay = uy + (horiz ? sgn : 0), bx = vx + (horiz ? 0 : sgn), by = vy + (horiz ? sgn : 0);
          if (inb(ax, ay) && inb(bx, by)) { const e2 = edgeNet.get(ek(nid(ax, ay), nid(bx, by))); if (e2 !== undefined && e2 !== net) c += 3; }
        }
        if (v !== e) for (let k = 0; k < 4; k++) { const wx = vx + DX[k], wy = vy + DY[k]; if (inb(wx, wy)) { const tn = termNet[nid(wx, wy)]; if (tn !== -1 && tn !== net) { c += 8; break; } } }
        const ns = v * 5 + d, nd = du + c;
        if (nd < dist[ns]) { dist[ns] = nd; prev[ns] = st; push(nd + h(v), ns); }
      }
    }
    return null;
  }

  const jobs = [];
  cur.wires.forEach((w, i) => {
    if (par[w.from] === undefined || par[w.to] === undefined) return;
    const a = tpos[w.from], b = tpos[w.to];
    if (!inb(a[0], a[1]) || !inb(b[0], b[1])) return;
    jobs.push({ w, i, a, b, len: Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]), net: netOf(w.from) });
  });
  jobs.sort((p, q) => p.len - q.len || p.i - q.i);
  const paths = {}, fallbacks = [], arms = new Map();
  let overlaps = 0;
  for (const j of jobs) {
    // custom bends: the wire is routed a → bend 1 → bend 2 → b, each part the cheapest tidy way
    const wp = [{ p: j.a, vi: -1 }];
    (j.w.via || []).forEach((v, vi) => { const x = Math.round(v[0] * 2), y = Math.round(v[1] * 2); if (inb(x, y) && !blocked[nid(x, y)] && termNet[nid(x, y)] === -1) wp.push({ p: [x, y], vi }); });
    wp.push({ p: j.b, vi: -1 });
    const nodes = [], legs = []; let dir0 = 4, failed = false;
    for (let q = 0; q + 1 < wp.length; q++) {
      const s = nid(wp[q].p[0], wp[q].p[1]), e = nid(wp[q + 1].p[0], wp[q + 1].p[1]);
      if (s === e) continue;
      const seg = astar(s, e, j.net, dir0);
      if (!seg) { failed = true; break; }
      const start = nodes.length ? nodes.length - 1 : 0;
      for (let k = nodes.length ? 1 : 0; k < seg.length; k++) nodes.push(seg[k]);
      legs.push({ a: start, b: nodes.length - 1, ins: wp[q + 1].vi >= 0 ? wp[q + 1].vi : (j.w.via || []).length });
      const n2 = seg.length; if (n2 >= 2) { const dx = nxx(seg[n2 - 1]) - nxx(seg[n2 - 2]), dy = nyy(seg[n2 - 1]) - nyy(seg[n2 - 2]); dir0 = dx > 0 ? 0 : dy > 0 ? 1 : dx < 0 ? 2 : 3; }
    }
    if (failed) { fallbacks.push(j.w.id); continue; }
    if (nodes.length < 2) continue;
    for (let k = 0; k < nodes.length; k++) {
      const n = nodes[k]; let set = nodeNets.get(n); if (!set) nodeNets.set(n, set = new Set()); set.add(j.net);
      if (k) {
        const key = ek(nodes[k - 1], n), en = edgeNet.get(key);
        if (en === undefined) edgeNet.set(key, j.net); else if (en !== j.net) overlaps++;
        for (const [p, q] of [[nodes[k - 1], n], [n, nodes[k - 1]]]) { const ak = j.net + ':' + p; let s2 = arms.get(ak); if (!s2) arms.set(ak, s2 = new Set()); s2.add(q); }
      }
    }
    const pts = [];
    nodes.forEach((n, k) => {
      const x = nxx(n), y = nyy(n);
      if (k > 0 && k < nodes.length - 1) { const p = nodes[k - 1], q = nodes[k + 1]; if ((nxx(p) === x && nxx(q) === x) || (nyy(p) === y && nyy(q) === y)) return; }
      pts.push([px(x / 2), px(y / 2)]);
    });
    const mids = [];
    legs.forEach(l => { if (l.b - l.a >= 2) { const n = nodes[(l.a + l.b) >> 1]; mids.push([px(nxx(n) / 2), px(nyy(n) / 2), l.ins, nxx(n) / 2, nyy(n) / 2]); } });
    paths[j.w.id] = { d: pathD(pts), dr: pathD(pts.slice().reverse()), mids };
  }
  const junc = [];
  for (const [ak, set] of arms) { if (set.size >= 3) { const n = +ak.split(':')[1]; if (termNet[n] === -1) junc.push([px(nxx(n) / 2), px(nyy(n) / 2)]); } }
  return { paths, junc, fallbacks, overlaps };
}
function looseInfo() {
  const conn = connectedSet(), names = [], keys = [];
  for (const p of cur.parts) {
    const miss = Object.keys(DEFS[p.type].terms).filter(t => !conn.has(p.id + '.' + t));
    let flag = [];
    if (p.type === 'spdt') { if (miss.indexOf('c') >= 0) flag.push('c'); if (miss.indexOf('u') >= 0 && miss.indexOf('d') >= 0) flag.push('u', 'd'); }
    else flag = miss;
    if (flag.length) { names.push(partName(p)); flag.forEach(t => keys.push(p.id + '.' + t)); }
  }
  return { names, keys };
}
function wirePath(a, b, avoid) {
  const x1 = a[0], y1 = a[1], x2 = b[0], y2 = b[1];
  if (Math.abs(x1 - x2) < 1 || Math.abs(y1 - y2) < 1) return 'M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2;
  const g1 = (x1 - OFF) / G, g2 = (x2 - OFF) / G, lo = Math.min(g1, g2), hi = Math.max(g1, g2), mid = (lo + hi) / 2;
  const ya = (Math.min(y1, y2) - OFF) / G, yb = (Math.max(y1, y2) - OFF) / G;
  let best = mid;
  if (avoid) {
    // bend the wire between grid columns, away from part bodies, so it never looks like it touches a terminal
    let bs = 1e9;
    for (let k = Math.ceil(lo - 0.5); k + 0.5 <= hi + 1e-9; k++) {
      const m = k + 0.5; let pen = 0;
      for (const p of cur.parts) {
        const sp = p.type === 'spdt', odd = p.rot % 2 === 1;
        const hw = sp ? 1 : odd ? 0.4 : 0.6, hh = sp ? 1 : odd ? 0.6 : 0.4;
        if (Math.abs(p.x - m) <= hw && p.y + hh >= ya && p.y - hh <= yb) pen++;
      }
      const s = pen * 100 + Math.abs(m - mid);
      if (s < bs) { bs = s; best = m; }
    }
  }
  return 'M' + x1 + ' ' + y1 + 'H' + (OFF + best * G) + 'V' + y2 + 'H' + x2;
}
function clampPart(p) {
  for (let n = 0; n < 4; n++) {
    let dx = 0, dy = 0;
    for (const t in DEFS[p.type].terms) {
      const q = termPos(p, t);
      if (q[0] < BOUNDS.x0) dx = Math.max(dx, BOUNDS.x0 - q[0]); if (q[0] > BOUNDS.x1) dx = Math.min(dx, BOUNDS.x1 - q[0]);
      if (q[1] < BOUNDS.y0) dy = Math.max(dy, BOUNDS.y0 - q[1]); if (q[1] > BOUNDS.y1) dy = Math.min(dy, BOUNDS.y1 - q[1]);
    }
    if (!dx && !dy) break; p.x += dx; p.y += dy;
  }
  return fitsInside(p);
}
const collides = (c, ignore) => cur.parts.some(q => q.id !== ignore && Math.abs(q.x - c.x) + Math.abs(q.y - c.y) < 2);
function connectedSet() {
  const set = new Set(); cur.wires.forEach(w => { set.add(w.from); set.add(w.to); });
  const pm = {};
  cur.parts.forEach(p => { for (const t in DEFS[p.type].terms) { const k = termPos(p, t).join(','); (pm[k] = pm[k] || []).push(p.id + '.' + t); } });
  for (const k in pm) if (pm[k].length > 1) pm[k].forEach(x => set.add(x));
  return set;
}

/* ---------- drawing ---------- */
function refresh() {
  if (!cur) return;
  const sim = simulate(cur.parts, cur.wires);
  cur.sim = sim;
  updateBuzzer(sim);
  { // soft sounds when something starts or stops working, or burns out
    let lit = false, burnt = 0;
    for (const p of cur.parts) { const i = sim.info[p.id]; if (!i) continue; if (i.burnt) burnt++; else if (i.bright > 0.3 && p.type !== 'buzzer') lit = true; }
    if (cur.lit !== undefined) { if (burnt > (cur.burntN || 0)) sfx.burn(); else if (lit !== cur.lit) (lit ? sfx.on : sfx.off)(); }
    cur.lit = lit; cur.burntN = burnt;
  }
  if (cur.L.sandbox) S.sb = { parts: cur.parts, wires: cur.wires, nextP: cur.nextP, nextW: cur.nextW };
  drawBoard(sim); drawTray(); drawInspector(); drawStatus(sim); drawGoals(); drawHints(); drawTimer();
}
function drawBoard(sim) {
  const conn = connectedSet();
  let w = '', parts = '', terms = '', over = '', hand = '';
  const R = routeWires();
  for (const wi of cur.wires) {
    const a = termPx(wi.from), b = termPx(wi.to); if (!a || !b) continue;
    const iP = sim.termI[wi.from] || 0, iQ = sim.termI[wi.to] || 0;
    const flowing = Math.abs(iP) > 5e-4 && Math.abs(iQ) > 5e-4;
    const sel = ui.sel && ui.sel.kind === 'wire' && ui.sel.id === wi.id;
    const rt = R.paths[wi.id], d = rt ? rt.d : wirePath(a, b, true);
    const isNew = ui.newWire && ui.newWire.id === wi.id && Date.now() - ui.newWire.t < 500;
    w += '<path class="wire' + (wi.fixed ? ' fixed' : '') + (flowing ? ' live' : '') + (sel ? ' sel' : '') + (isNew ? ' draw" pathLength="100' : '') + '" d="' + d + '"/>';
    if (flowing) w += '<path class="flow" d="' + (iP - iQ >= 0 ? d : (rt ? rt.dr : wirePath(b, a, true))) + '"/>';
    if (!wi.fixed) w += '<path class="whit" d="' + d + '" data-wire="' + wi.id + '"/>';
    if (sel && !wi.fixed && rt) {
      rt.mids.forEach(m => { hand += '<circle class="bh add" cx="' + m[0] + '" cy="' + m[1] + '" r="8" data-lh="' + wi.id + ':' + m[2] + ':' + m[3] + ':' + m[4] + '"/><path class="bhp" d="M' + (m[0] - 3.5) + ' ' + m[1] + 'H' + (m[0] + 3.5) + 'M' + m[0] + ' ' + (m[1] - 3.5) + 'V' + (m[1] + 3.5) + '"/>'; });
      (wi.via || []).forEach((v, i) => { hand += '<circle class="bh via" cx="' + px(v[0]) + '" cy="' + px(v[1]) + '" r="9" data-vh="' + wi.id + ':' + i + '"/>'; });
    }
  }
  for (const j of R.junc) w += '<circle class="junc" cx="' + j[0] + '" cy="' + j[1] + '" r="4.6"/>';
  for (const p of cur.parts) parts += partSVG(p, sim.info[p.id], { sel: ui.sel && ui.sel.kind === 'part' && ui.sel.id === p.id, nums: ui.showNums, pop: ui.pop && ui.pop.id === p.id && Date.now() - ui.pop.t < 450 });
  const pulse = cur.L.id === 1 && !cur.coachDone;
  const near = ui.drag && ui.drag.type === 'wire' && ui.ptr ? nearestTerm(ui.ptr) : null;
  for (const t of allTerms()) {
    terms += '<circle class="term' + (conn.has(t.key) ? ' on' : '') + (pulse || (ui.loose && ui.loose.has(t.key)) ? ' pulse' : '') + (near === t.key ? ' near' : '') + '" cx="' + t.x + '" cy="' + t.y + '" r="6.5"/><circle class="thit" cx="' + t.x + '" cy="' + t.y + '" r="15" data-term="' + t.key + '"/>';
  }
  if (ui.drag && ui.drag.type === 'wire' && ui.ptr) {
    const a = termPx(ui.drag.from), nt = near ? termPx(near) : null;
    if (a) over += '<path class="preview" d="' + wirePath(a, nt || [ui.ptr.x, ui.ptr.y]) + '"/>';
  }
  if (ui.tool && ui.ptr) {
    const g = { id: 'ghost', type: ui.tool.type, x: Math.round(ui.ptr.gx), y: Math.round(ui.ptr.gy), rot: ui.tool.rot, value: ui.tool.value, state: 0 };
    clampPart(g);
    over += partSVG(g, null, { ghost: true, bad: collides(g) });
  }
  $('#layer').innerHTML = w + parts + terms + hand + over;
}
function trayItems() {
  const L = cur.L;
  if (!L.sandbox) return L.tray;
  const u = unlockedKeys(), it = [{ type: 'battery', value: 6, count: Infinity, name: 'Battery 6 V' }, { type: 'bulb', count: Infinity, name: 'Lamp' }];
  if (u.has('cells')) { it.push({ type: 'battery', value: 3, count: Infinity, name: 'Cell 3 V' }); it.push({ type: 'battery', value: 9, count: Infinity, name: 'Battery 9 V' }); }
  if (u.has('switch')) it.push({ type: 'switch', count: Infinity, name: 'Switch' });
  if (u.has('resistor')) it.push({ type: 'resistor', value: 220, count: Infinity, name: 'Resistor' });
  if (u.has('led')) it.push({ type: 'led', count: Infinity, name: 'LED' });
  if (u.has('spdt')) it.push({ type: 'spdt', count: Infinity, name: 'Two-way switch' });
  if (u.has('ldr')) it.push({ type: 'ldr', count: Infinity, name: 'Light sensor' });
  if (u.has('ntc')) it.push({ type: 'ntc', count: Infinity, name: 'Heat sensor' });
  if (u.has('nmos')) it.push({ type: 'nmos', count: Infinity, name: 'Transistor' });
  if (u.has('not')) it.push({ type: 'not', count: Infinity, name: 'NOT gate' });
  if (u.has('and')) { it.push({ type: 'and', count: Infinity, name: 'AND gate' }); it.push({ type: 'nand', count: Infinity, name: 'NAND gate' }); }
  if (u.has('or')) { it.push({ type: 'or', count: Infinity, name: 'OR gate' }); it.push({ type: 'xor', count: Infinity, name: 'XOR gate' }); }
  if (S.shop.owned.fan) it.push({ type: 'fan', count: Infinity, name: 'Fan' });
  if (S.shop.owned.buzzer) it.push({ type: 'buzzer', count: Infinity, name: 'Buzzer' });
  return it;
}
function drawTray() {
  const items = trayItems(); let h = '';
  items.forEach((t, i) => {
    const rem = t.count === Infinity ? Infinity : t.count - cur.parts.filter(p => p.src === i).length;
    h += '<button class="titem' + (ui.tool && ui.tool.src === i ? ' active' : '') + '" data-tray="' + i + '"' + (rem <= 0 ? ' disabled' : '') + '>' + miniIcon(t.type, t.value) +
      '<b>' + esc(t.name) + '</b><span class="cnt">' + (rem === Infinity ? '∞' : '×' + rem) + '</span></button>';
  });
  if (!items.length) h = '<p class="empty">No parts needed here. Wires only!</p>';
  else h += '<p class="empty">Click a part, then click the board. Or drag it onto the board.</p>';
  $('#tray').innerHTML = h;
}
function drawInspector() {
  let h = '';
  const sel = ui.sel;
  if (ui.tool) {
    h = '<span class="inspt">Placing <b>' + esc(ui.tool.name) + '</b>. Click on the board to drop it.</span><button data-act="rot">Rotate (R)</button><button data-act="cancel">Cancel (Esc)</button>';
  } else if (sel && sel.kind === 'part' && getPart(sel.id)) {
    const p = getPart(sel.id);
    h = '<span class="inspt"><b>' + esc(partName(p)) + '</b>' + (p.fixed ? ' <span class="muted">(fixed in place)</span>' : '') + '</span>';
    if (isToggle(p)) h += '<button data-act="flip">' + ({ ldr: p.state ? 'Make it dark' : 'Make it bright', ntc: p.state ? 'Make it cold' : 'Make it hot' }[p.type] || 'Flip it') + '</button>';
    if (p.type === 'resistor') (cur.L.rvals || (cur.L.sandbox && unlockedKeys().has('ldr') ? RV_BIG : [100, 220, 470, 1000])).forEach(v => { h += '<button data-val="' + v + '" class="' + (p.value === v ? 'sel' : '') + '">' + fmtR(v) + '</button>'; });
    if (p.type === 'battery' && cur.L.sandbox) [3, 6, 9].forEach(v => { h += '<button data-volt="' + v + '" class="' + (p.value === v ? 'sel' : '') + '">' + v + ' V</button>'; });
    if (!p.fixed) h += '<button data-act="rot">Rotate (R)</button><button class="danger" data-act="del">Delete</button>';
  } else if (sel && sel.kind === 'wire') {
    const sw = cur.wires.find(x => x.id === sel.id);
    h = '<span class="inspt"><b>Wire</b> <span class="muted">Drag a + to bend it. Drag a dot to move the bend. Click a dot to remove it.</span></span>' +
      (sw && sw.via && sw.via.length ? '<button data-act="unbend">Auto-route</button>' : '') + '<button class="danger" data-act="del">Delete wire</button>';
  } else {
    h = '<span class="inspt muted">Drag from a dot to another dot to draw a wire. Click a switch to flip it. Click a part to change it.</span>';
  }
  h += '<label class="shownum"><input type="checkbox" id="shownum"' + (ui.showNums ? ' checked' : '') + '> Show numbers</label>';
  $('#insp').innerHTML = h;
}
function liveStatus(sim) {
  if (ui.flash) return { k: 'bad', t: ui.flash };
  if (sim.short) return { k: 'bad', t: 'Short circuit! Current rushes straight back to the battery. Put something, like a lamp, in the way.' };
  const burnt = cur.parts.find(p => sim.info[p.id] && sim.info[p.id].burnt);
  if (burnt) return { k: 'bad', t: partName(burnt) + ' is overloaded, too much ' + (burnt.type === 'bulb' ? 'voltage.' : 'current.') };
  if (cur.L.coach && !cur.coachDone) return { k: 'info', t: cur.L.coach };
  const bats = cur.parts.filter(p => p.type === 'battery');
  if (bats.length && !bats.some(b => sim.info[b.id].i > 1e-4)) return { k: 'info', t: 'No current is flowing yet. Make a full loop from + back to −.' };
  return { k: 'ok', t: cur.L.sandbox ? 'The circuit is running.' : 'The circuit is running. Press “Test it” when you think it is right.' };
}
function drawStatus(sim) {
  const s = liveStatus(sim), el = $('#status');
  el.className = 'status ' + s.k; el.querySelector('span').textContent = s.t;
}
function drawGoals() {
  const L = cur.L, el = $('#goals'); if (!el) return;
  if (L.sandbox) { el.innerHTML = '<h3>What to do</h3><p class="goal" style="margin:0">' + esc(L.goal) + '</p>'; return; }
  const r = rec(L.id) || {};
  el.innerHTML = '<h3>Goal</h3><p class="goal">' + esc(L.goal) + '</p><ul class="stars">' +
    '<li class="' + (r.solved ? 'on' : '') + '">' + STAR + '<span>Fix it<small>Make it work</small></span></li>' +
    '<li class="' + (r.smart ? 'on' : '') + '">' + STAR + '<span>Smart build<small>' + esc(smartText(L)) + '</small></span></li>' +
    '<li class="' + (r.speed ? 'on' : S.timed ? '' : 'off') + '">' + STAR + '<span>Speed<small>' + (S.timed ? 'Under ' + parT(L) + ' seconds' : 'Switch to Timed mode to earn this') + '</small></span></li></ul>';
}
function drawHints() {
  const el = $('#hints'); if (!el) return;
  const L = cur.L;
  const H = hintsFor(L);
  el.innerHTML = H.slice(0, cur.hintsShown).map((h, i) => '<div class="hint"><b>Hint ' + (i + 1) + '</b> ' + esc(h) + '</div>').join('');
  const b = $('#hintBtn'); if (!b) return;
  const tk = S.shop.tokens, more = (cur.hintsShown ? 'Show hint ' : 'Show a hint, ') + (cur.hintsShown + 1) + ' of ' + H.length;
  b.hidden = cur.hintsShown >= H.length;
  b.textContent = tk > 0 ? more + ' (token, ' + tk + ' left)' : more + (cur.usedHint ? '' : ' (halves coins)');
  const sb = $('#solBtn'); if (sb) { const c = solCost(L); sb.textContent = cur.bought ? 'Answer shown' : 'Buy the answer (' + c + ' coins)'; sb.disabled = !!cur.bought; }
}
const fmtT = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
function drawTimer() {
  const el = $('#timer'); if (!el || !cur) return;
  if (!S.timed || cur.L.sandbox) { el.hidden = true; return; }
  const e = (performance.now() - cur.t0) / 1000, late = e > parT(cur.L);
  el.hidden = false; el.className = 'timer' + (late ? ' late' : '');
  el.innerHTML = fmtT(e) + '<small>' + (late ? 'speed star missed' : 'speed star under ' + fmtT(parT(cur.L))) + '</small>';
}
setInterval(drawTimer, 250);

/* ---------- hints: written hints, then step-by-step hints made from the answer ---------- */
const VAL = p => (p.type === 'resistor' ? ' set to ' + fmtR(p.value || 100) : p.type === 'battery' ? ' (' + (p.value || 6) + ' V)' : '');
function solNames(L) {
  const names = {}, count = {}, seen = {};
  L.solution.parts.forEach(p => { count[p.type] = (count[p.type] || 0) + 1; });
  L.fixed.forEach(p => { names[p.id] = p.name || partName(p); });
  L.solution.parts.forEach(p => { seen[p.type] = (seen[p.type] || 0) + 1; names[p.id] = 'your ' + DEFS[p.type].name + (count[p.type] > 1 ? ' ' + seen[p.type] : ''); });
  return names;
}
const SYMM = { bulb: 1, switch: 1, resistor: 1, fan: 1, buzzer: 1, ldr: 1, ntc: 1 };
function termWord(L, names, key, seen) {
  const d = key.indexOf('.'), id = key.slice(0, d), t = key.slice(d + 1);
  const p = L.fixed.concat(L.solution.parts).find(q => q.id === id); if (!p) return key;
  const n = names[id], ty = p.type;
  if (ty === 'battery') return n + (t === 'b' ? ' +' : ' −');
  if (ty === 'spdt') return n + ' ' + ({ c: 'middle dot', u: 'up dot', d: 'down dot' }[t]);
  if (ty === 'nmos') return n + ' ' + t.toUpperCase();
  if (ty === 'led') return n + (t === 'a' ? ' + side' : ' − side');
  if (GATES[ty]) return n + ' ' + (t === 'y' ? 'output' : ty === 'not' ? 'input' : t === 'a' ? 'input 1' : 'input 2');
  if (SYMM[ty] && seen) {   // a part with two plain ends: say which end
    const other = id + '.' + (t === 'a' ? 'b' : 'a');
    if (seen[key]) return n + ' (the end at ' + seen[key].partner + ')';
    if (seen[other]) return n + (seen[other].fixed ? ' (free end)' : ' (other end)');
  }
  return n;
}
function hintsFor(L) {
  if (L._hints) return L._hints;
  const out = L.hints.slice(), sol = L.solution;
  if (!sol) return (L._hints = out);
  const complex = sol.wires.length >= 4 || sol.parts.length >= 2, target = complex ? 5 : 3;
  const names = solNames(L), seen = {};
  const plain = k => names[k.slice(0, k.indexOf('.'))] || k;
  const note = (a, b, fixed) => { if (!seen[a]) seen[a] = { partner: plain(b), fixed }; if (!seen[b]) seen[b] = { partner: plain(a), fixed }; };
  L.fixedWires.forEach(w => note(w[0], w[1], true));
  const words = sol.wires.map(w => { const s2 = termWord(L, names, w[0], seen) + ' → ' + termWord(L, names, w[1], seen); note(w[0], w[1], false); return s2; });
  if (complex && sol.parts.length && out.length < target - 1) out.push('Parts to use: ' + sol.parts.map(p => DEFS[p.type].name + VAL(p)).join(', ') + '.');
  const k = Math.max(1, target - out.length), per = Math.ceil(words.length / k), steps = Math.ceil(words.length / per);
  for (let i = 0; i < steps; i++) {
    const chunk = words.slice(i * per, (i + 1) * per), last = i === steps - 1;
    out.push((steps > 1 ? 'Wires, step ' + (i + 1) + ' of ' + steps + ': ' : 'All the wires: ') + chunk.join('; ') + '.' + (last ? ' That completes it.' : ''));
  }
  return (L._hints = out);
}
const solCost = L => [20, 30, 40, 50][chapterOf(L.id) - 1] || 40;
function askBuySolution() {
  const L = cur.L, c = solCost(L);
  if (S.coins < c) { openModal('<h2>Not enough coins</h2><p>The answer costs <b>' + c + ' coins</b>. You have ' + Math.floor(S.coins) + '.</p><p class="small">Fix an easier level, replay one for stars, or collect your Solder Bot jar.</p><div class="acts"><button class="btn primary" data-act="close">OK</button></div>'); return; }
  openModal('<h2>Buy the answer?</h2><p>For <b>' + c + ' coins</b> the circuit is built for you. Press Test it to watch it work.</p><p class="small" style="margin-top:0">The level counts as fixed and the next one opens. You will not earn coins or the Smart star for it. Replay it later on your own to earn those.</p><div class="acts"><button class="btn" data-act="close">No thanks</button><button class="btn primary" data-act="buysol2">Buy for ' + c + ' coins</button></div>');
}
function buySolution() {
  const L = cur.L, c = solCost(L); if (S.coins < c) return;
  S.coins -= c; save(); sfx.buy(); closeModal();
  resetBoard(); const items = trayItems(), used = items.map(() => 0);
  L.solution.parts.forEach(sp => {
    const i = items.findIndex((t, k) => t.type === sp.type && used[k] < t.count); if (i >= 0) used[i]++;
    cur.parts.push(Object.assign({ state: 0, fixed: false }, sp, { src: i }));
  });
  L.solution.wires.forEach(w => cur.wires.push({ id: 'w' + (cur.nextW++), from: w[0], to: w[1], fixed: false }));
  cur.bought = true; cur.coachDone = true; ui.sel = null; refresh(); drawHeader();
  toast('Here is one answer. Click the switches to see how it works, then press Test it.');
}

/* ---------- actions ---------- */
function flash(msg) { ui.flash = msg; refresh(); setTimeout(() => { if (ui.flash === msg) { ui.flash = ''; if (cur) refresh(); } }, 2200); }
function placeAt(pt) {
  const t = ui.tool; if (!t) return;
  const p = { id: 'p' + (cur.nextP++), type: t.type, x: Math.round(pt.gx), y: Math.round(pt.gy), rot: t.rot, value: t.value != null ? t.value : (t.type === 'resistor' ? 220 : t.type === 'battery' ? 6 : null), state: 0, fixed: false, src: t.src };
  if (!clampPart(p)) return;
  if (collides(p)) { cur.nextP--; flash('That spot is taken. Try a spot with more room.'); return; }
  cur.parts.push(p); ui.tool = null; ui.sel = { kind: 'part', id: p.id }; cur.coachDone = true; ui.pop = { id: p.id, t: Date.now() }; sfx.place(); refresh();
}
function addWire(a, b) {
  if (a === b) return;
  if (cur.wires.some(w => (w.from === a && w.to === b) || (w.from === b && w.to === a))) return;
  const nid = 'w' + (cur.nextW++);
  cur.wires.push({ id: nid, from: a, to: b, fixed: false });
  ui.newWire = { id: nid, t: Date.now() }; sfx.wire();
  cur.coachDone = true;
}
function deleteSel() {
  const s = ui.sel; if (!s) return;
  if (s.kind === 'part') { const p = getPart(s.id); if (!p || p.fixed) return; cur.parts = cur.parts.filter(q => q.id !== p.id); cur.wires = cur.wires.filter(w => w.from.split('.')[0] !== p.id && w.to.split('.')[0] !== p.id); }
  else { cur.wires = cur.wires.filter(w => w.id !== s.id || w.fixed); }
  ui.sel = null; refresh();
}
function rotateSel() {
  if (ui.tool) { ui.tool.rot = (ui.tool.rot + 1) % 4; refresh(); return; }
  const s = ui.sel; if (!s || s.kind !== 'part') return;
  const p = getPart(s.id); if (!p || p.fixed) return;
  const old = { x: p.x, y: p.y, rot: p.rot };
  p.rot = (p.rot + 1) % 4;
  if (!clampPart(p)) { p.x = old.x; p.y = old.y; p.rot = old.rot; }
  refresh();
}
function doTest() {
  const L = cur.L; if (L.sandbox) return;
  sfx.test();
  const ev = evaluateLevel(L, cur.parts, cur.wires);
  if (!ev.pass) { showFail(ev); return; }
  const elapsed = (performance.now() - cur.t0) / 1000;
  showWin(ev, award(L, ev, elapsed), elapsed);
}
function award(L, ev, elapsed) {
  const r = S.levels[L.id] || (S.levels[L.id] = { solved: false, smart: false, speed: false, best: null });
  const timed = S.timed;
  const bought = !!cur.bought;
  const earn = { solved: true, smart: ev.smartOk && !bought, speed: timed && elapsed <= parT(L) && !bought };
  let coins = 0; const items = [];
  if (bought && !r.solved) items.push(['Answer bought, no coins this time', 0]);
  else if (!r.solved) { let c = timed ? 15 : 10; if (cur.usedHint) c = Math.round(c / 2); coins += c; items.push(['Level fixed' + (cur.usedHint ? ' (hint used, half coins)' : ''), c]); }
  if (earn.smart && !r.smart) { coins += 5; items.push(['Smart build', 5]); }
  if (earn.speed && !r.speed) { coins += 10; items.push(['Speed bonus', 10]); }
  const bonus = Math.round(coins * 0.1 * S.shop.charm);
  if (bonus > 0) { coins += bonus; items.push(['Coin Charm bonus', bonus]); }
  const first = !r.solved;
  r.solved = true; r.smart = r.smart || earn.smart; r.speed = r.speed || earn.speed;
  if (timed && (r.best == null || elapsed < r.best)) r.best = Math.round(elapsed);
  { const ch = chapterOf(L.id);
    if (!S.bonus[ch] && LEVELS.filter(x => chapterOf(x.id) === ch).every(x => isDone(x.id))) { S.bonus[ch] = true; coins += 25; items.push(['Chapter ' + ch + ' complete bonus', 25]); cur.chapterDone = ch; }
  }
  S.coins += coins; save();
  return { earn, coins, items, newly: first ? (L.unlocks || []) : [] };
}

/* ---------- shop ---------- */
function pips(n, max) { let s = ''; for (let i = 0; i < max; i++) s += '<i class="' + (i < n ? 'on' : '') + '"></i>'; return '<span class="pips" aria-label="level ' + n + ' of ' + max + '">' + s + '</span>'; }
const price = c => '<span class="price">' + COIN + c + '</span>';
function swatch(bg, wire) {
  return '<svg viewBox="0 0 80 44" class="swsvg" aria-hidden="true"><rect width="80" height="44" rx="8" fill="' + bg + '"/><path d="M10 32H34V12H70" fill="none" stroke="' + wire + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="10" cy="32" r="4" fill="#ffc531"/><circle cx="70" cy="12" r="4" fill="#ffc531"/></svg>';
}
function upgCard(id) {
  const u = UPG[id], n = S.shop[id], maxed = n >= u.max, cost = u.cost(n);
  return '<div class="scard" data-card="' + id + '"><div class="sic">' + ICONS[id] + '</div><div class="sbody"><b>' + u.name + '</b><p>' + u.desc + '</p>' + pips(n, u.max) +
    '<small>' + (n ? 'Now: ' + u.now(n) : 'Not bought yet') + (maxed ? '' : ' · Next: ' + u.now(n + 1)) + '</small></div>' +
    '<button class="buy" data-buy="' + id + '"' + (maxed || S.coins < cost ? ' disabled' : '') + '>' + (maxed ? 'Maxed' : 'Buy' + price(cost)) + '</button></div>';
}
function lookCard(kind, k) {
  const sh = S.shop, d = kind === 'theme' ? THEMES[k] : WIRES[k], id = kind + '_' + k, own = d.cost === 0 || sh.owned[id], eq = sh.equip[kind] === k;
  const th = THEMES[sh.equip.theme] || THEMES.pcb, wi = WIRES[sh.equip.wire] || WIRES.copper;
  return '<div class="look" data-card="' + id + '">' + (kind === 'theme' ? swatch(d.bg, wi.live) : swatch(th.bg, d.live)) + '<b>' + d.name + '</b>' +
    (own ? '<button class="buy" data-equip="' + kind + ':' + k + '"' + (eq ? ' disabled' : '') + '>' + (eq ? 'In use' : 'Use') + '</button>'
         : '<button class="buy" data-buy="' + id + '"' + (S.coins < d.cost ? ' disabled' : '') + '>Buy' + price(d.cost) + '</button>') + '</div>';
}
function renderShop() {
  const sh = S.shop;
  let h = '<div class="lvlbar"><button class="btn ghost" data-act="shopback">← Back</button><div class="lvltitle"><h2>Workshop shop</h2></div><span class="spacer"></span></div>' + jarHTML();
  h += '<h3 class="sh">Upgrades</h3><div class="shopgrid">' + ['charm', 'watch', 'bot', 'jar'].map(upgCard).join('') + '</div>';
  h += '<h3 class="sh">Supplies</h3><div class="shopgrid"><div class="scard" data-card="token"><div class="sic">' + ICONS.token + '</div><div class="sbody"><b>Hint token</b><p>Shows a hint with no coin penalty.</p><small>You have ' + sh.tokens + '</small></div>' +
    '<button class="buy" data-buy="token"' + (S.coins < TOKEN_COST ? ' disabled' : '') + '>Buy' + price(TOKEN_COST) + '</button></div></div>';
  h += '<h3 class="sh">Looks</h3><p class="shnote">Board colour</p><div class="looks">' + Object.keys(THEMES).map(k => lookCard('theme', k)).join('') + '</div>' +
    '<p class="shnote">Wire colour</p><div class="looks">' + Object.keys(WIRES).map(k => lookCard('wire', k)).join('') + '</div>';
  h += '<h3 class="sh">Toys for Free Build</h3><div class="shopgrid">' + Object.keys(TOYS).map(k => {
    const t = TOYS[k], own = sh.owned[k];
    return '<div class="scard" data-card="' + k + '"><div class="sic">' + miniIcon(k) + '</div><div class="sbody"><b>' + t.name + '</b><p>' + t.desc + '</p></div>' +
      (own ? '<button class="buy" disabled>Owned</button>' : '<button class="buy" data-buy="' + k + '"' + (S.coins < t.cost ? ' disabled' : '') + '>Buy' + price(t.cost) + '</button>') + '</div>';
  }).join('') + '</div>' + (sandboxOpen() ? '<p class="shnote">Toys appear in Free Build.</p>' : '<p class="shnote">Free Build opens after you fix level 3.</p>');
  $('#screenShop').innerHTML = h; updateJarUI();
}
function buy(id) {
  const sh = S.shop; let cost = 0;
  if (UPG[id]) { const n = sh[id]; if (n >= UPG[id].max) return; cost = UPG[id].cost(n); if (S.coins < cost) return sfx.err(); sh[id]++; if (id === 'bot' && sh.bot === 1) { sh.jarT = Date.now(); sh.jarCoins = 0; } }
  else if (id === 'token') { cost = TOKEN_COST; if (S.coins < cost) return sfx.err(); sh.tokens++; }
  else if (id.indexOf('theme_') === 0 || id.indexOf('wire_') === 0) {
    const kind = id.split('_')[0], k = id.slice(kind.length + 1), d = kind === 'theme' ? THEMES[k] : WIRES[k];
    if (!d || sh.owned[id]) return; cost = d.cost; if (S.coins < cost) return sfx.err(); sh.owned[id] = true; sh.equip[kind] = k;
  } else if (TOYS[id]) { if (sh.owned[id]) return; cost = TOYS[id].cost; if (S.coins < cost) return sfx.err(); sh.owned[id] = true; }
  else return;
  S.coins -= cost; save(); sfx.buy(); applyLooks(); renderShop(); drawHeader();
  const c = document.querySelector('[data-card="' + id + '"]'); if (c) c.classList.add('bought');
}
function equip(spec) { const a = spec.split(':'); S.shop.equip[a[0]] = a[1]; save(); applyLooks(); sfx.wire(); renderShop(); }

/* ---------- modals ---------- *//* ---------- modals ---------- */
/* ---------- save menu, slots, backup ---------- */
const SAVE_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h11l4 4v12a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2z"/><path d="M7 3v6h8V3M7 21v-7h10v7"/></svg>';
const PLACE = [
  { name: 'Beginner', sub: 'I have never wired a circuit.', start: 1 },
  { name: 'Regular', sub: 'I know batteries, switches, series and parallel.', start: 5 },
  { name: 'Pro', sub: 'I know resistors, LEDs and how switches make logic.', start: 11 },
  { name: 'Advanced', sub: 'I design circuits myself. Give me a challenge.', start: 19 },
  { name: 'Expert', sub: 'I use transistors and logic gates. Show me sensors.', start: 27 }
];
const levelName = () => { const s = startId(); return s >= 27 ? 'Expert' : s >= 19 ? 'Advanced' : s >= 11 ? 'Pro' : s >= 5 ? 'Regular' : 'Beginner'; };
const slotName = n => (n === slot ? S.name : (peek(n) || {}).name) || 'Player ' + n;
function statsOf(j) {
  const lv = Object.values(j.levels || {});
  return { fixed: lv.filter(r => r.solved).length, stars: lv.reduce((n, r) => n + (r.solved ? 1 : 0) + (r.smart ? 1 : 0) + (r.speed ? 1 : 0), 0), coins: Math.floor(j.coins || 0) };
}
function peek(n) {
  let j = null;
  if (n === slot) j = S; else { try { const raw = localStorage.getItem(SLOT_KEY(n)); if (raw) j = normalize(JSON.parse(raw)); } catch (e) {} }
  if (!j) return null;
  return Object.assign({ name: j.name || 'Player ' + n }, statsOf(j));
}
function timeAgo(t) { if (!t) return 'just now'; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }
const enc = o => 'SPARK1.' + btoa(unescape(encodeURIComponent(JSON.stringify(o))));
function dec(txt) {
  txt = String(txt || '').trim(); let j;
  if (txt.charAt(0) === '{') j = JSON.parse(txt);
  else { if (txt.indexOf('SPARK1.') === 0) txt = txt.slice(7); j = JSON.parse(decodeURIComponent(escape(atob(txt.replace(/\s+/g, ''))))); }
  if (!j || typeof j !== 'object' || typeof j.coins !== 'number' || !j.levels || typeof j.levels !== 'object') throw new Error('bad save');
  return j;
}
function renderSave(view) {
  view = view || 'main'; ui.saveView = view;
  let h = '';
  if (view === 'main') {
    h = '<h2>Save games</h2><p class="small">' + (storageOK ? 'Your game saves by itself in this browser. Last saved: ' + timeAgo(S.savedAt) + '.' : 'This browser blocks saving. Use a save code below to keep your progress.') + '</p><div class="slots3">';
    SLOTS.forEach(n => {
      const pk = peek(n), me = n === slot;
      h += '<div class="slotc' + (me ? ' me' : '') + '">';
      if (!pk) h += '<div class="sinfo"><b>Empty slot ' + n + '</b><small>A fresh game for another player</small></div><button class="btn primary" data-act="slotplay" data-n="' + n + '">New game</button>';
      else {
        h += '<div class="sinfo">' + (me ? '<input id="slotName" maxlength="16" value="' + esc(S.name || 'Player ' + n) + '" aria-label="Save name">' : '<b>' + esc(pk.name) + '</b>') +
          '<small>' + pk.fixed + ' of ' + LEVELS.length + ' fixed · ' + pk.stars + ' stars · ' + pk.coins + ' coins</small></div>' +
          (me ? '<span class="tagc">Playing now</span>' : '<div class="srow"><button class="btn primary" data-act="slotplay" data-n="' + n + '">Play</button><button class="btn ghost" data-act="sloterase" data-n="' + n + '">Erase</button></div>');
      }
      h += '</div>';
    });
    h += '</div><h3 class="sh2">Backup</h3><p class="small">Keep a copy of this save, or move it to another browser.</p><div class="acts left"><button class="btn" data-act="savedownload">Download save file</button><button class="btn" data-act="savecode">Show save code</button><button class="btn" data-act="saveload">Load a save</button></div>' +
      '<h3 class="sh2">Your level: ' + levelName() + '</h3><p class="small">This decides where a new game starts. Skipped levels stay open to play.</p><div class="acts left"><button class="btn" data-act="changelevel">Change my level</button></div>' +
      '<div class="acts"><button class="btn primary" data-act="close">Close</button></div>';
  } else if (view === 'code') {
    h = '<h2>Save code</h2><p class="small">Copy this and keep it somewhere safe. Use “Load a save” to bring it back.</p><textarea id="codeBox" readonly rows="5">' + esc(enc(S)) + '</textarea><div class="acts"><button class="btn" data-act="savemain">Back</button><button class="btn primary" data-act="savecopy">Copy</button></div>';
  } else if (view === 'load') {
    h = '<h2>Load a save</h2><p class="small">Paste a save code, or pick a save file. This replaces the progress in <b>' + esc(S.name || 'Player ' + slot) + '</b>.</p><textarea id="codeBox" rows="4" placeholder="Paste your save code here"></textarea><div class="acts left"><label class="btn filebtn">Choose a file<input type="file" id="saveFile" accept=".json,.txt,application/json,text/plain" hidden></label></div><p class="small err" id="loadErr" hidden></p><div class="acts"><button class="btn" data-act="savemain">Back</button><button class="btn primary" data-act="saveapply">Load it</button></div>';
  } else if (view.indexOf('erase') === 0) {
    const n = +view.slice(5);
    h = '<h2>Erase ' + esc(slotName(n)) + '?</h2><p>This deletes that save for good. It cannot be undone.</p><div class="acts"><button class="btn" data-act="savemain">Keep it</button><button class="btn danger" data-act="sloterase2" data-n="' + n + '">Erase</button></div>';
  } else if (view === 'wipe') {
    h = '<h2>Reset this save?</h2><p>Coins, stars, shop items and progress in <b>' + esc(S.name || 'Player ' + slot) + '</b> will be erased. It cannot be undone. Tip: download a backup first.</p><div class="acts"><button class="btn" data-act="close">Keep playing</button><button class="btn danger" data-act="wipe2">Reset</button></div>';
  }
  openModal(h);
}
function applySaved(j) { S = normalize(j); S.timed = !!S.timed; save(); shownCoins = null; applyLooks(); show('map'); drawHeader(); }
function switchSlot(n) {
  save(); slot = n; try { localStorage.setItem(ACTIVE_KEY, String(n)); } catch (e) {}
  S = load(n); shownCoins = null; applyLooks(); setBuzzer(false); closeModal(); show('map'); drawHeader();
  if (!S.placed) showPlacement(); else toast('Playing: ' + (S.name || 'Player ' + n));
}
async function downloadSave() {
  const text = JSON.stringify(S, null, 1);
  try {   // inside the published page, the viewer hands out files through the downloads capability
    const d = window.claude && claude.use ? await claude.use('downloads') : null;
    if (d) { await d.save({ filename: 'spark-helper-save.json', data: text }); toast('Save file ready.'); return; }
  } catch (e) { if (e && e.code === 'declined') return; }
  try {   // plain file opened from disk: normal browser download
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = 'spark-helper-save.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 600);
    toast('Save file downloaded.');
  } catch (e) { toast('Downloads are blocked here. Use the save code instead.'); }
}
function showPlacement() {
  openModal('<h2>Welcome, helper!</h2><p style="margin:0 0 12px">How much do you know about electronics? This only decides where you start.</p><div class="place">' +
    PLACE.map((o, i) => '<button class="pcard" data-place="' + i + '"><b>' + o.name + '</b><span>' + o.sub + '</span></button>').join('') +
    '</div><p class="small">No wrong answer. You can change it later in the Save menu.</p>');
}
function confirmPlacement(i) {
  const o = PLACE[i];
  if (o.start === 1) { applyPlacement(1); return; }
  const L = LEVELS.find(l => l.id === o.start);
  openModal('<h2>Skip ahead?</h2><p>At the <b>' + o.name + '</b> level, you could jump straight to <b>Level ' + L.id + ': ' + esc(L.title) + '</b>.</p><p class="small" style="margin-top:0">The easier levels stay open, so you can play them any time for stars and coins. Parts from the skipped levels are unlocked for you.</p>' +
    '<div class="acts"><button class="btn" data-act="changelevel">Back</button><button class="btn" data-place-go="1">Start from level 1</button><button class="btn primary" data-place-go="' + o.start + '">Skip to level ' + L.id + '</button></div>');
}
function applyPlacement(start) {
  S.start = start; S.placed = true; save(); closeModal(); show('map'); drawHeader();
  if (start === 1) { if (!S.seen) showIntro(); }
  else { S.seen = true; save(); const L = LEVELS.find(l => l.id === start); toast('Starting at level ' + L.id + ': ' + L.title + '. Earlier levels stay open.'); }
}

function openModal(html, cls) {
  const m = $('#modal'); $('#sheet').innerHTML = html; $('#sheet').className = 'sheet' + (cls ? ' ' + cls : ''); m.hidden = false;
  const b = $('#sheet').querySelector('button'); if (b) b.focus();
}
function closeModal() { $('#modal').hidden = true; }
function showFail(ev) {
  sfx.fail();
  { const lo = looseInfo();
    if (lo.names.length) { ev = Object.assign({}, ev, { nudge: (ev.nudge ? ev.nudge + ' ' : '') + 'Not joined yet: ' + lo.names.join(', ') + '. Look for the hollow dots on the board, they have no wire.' });
      ui.loose = new Set(lo.keys); setTimeout(() => { ui.loose = null; if (cur) refresh(); }, 9000); if (cur) refresh(); } }
  { const b = $('#board'); if (b) { b.classList.remove('shake'); void b.getBoundingClientRect(); b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 600); } }
  openModal('<h2>Not quite yet</h2><ul class="checks">' + ev.lines.map(l => '<li class="' + (l.ok ? 'y' : 'n') + '"><i>' + (l.ok ? '✓' : '✕') + '</i><span>' + esc(l.text) + '</span></li>').join('') + '</ul>' +
    (ev.nudge ? '<p class="nudge">' + esc(ev.nudge) + '</p>' : '') + '<div class="acts"><button class="btn primary" data-act="close">Keep building</button></div>');
}
function showWin(ev, a, elapsed) {
  const L = cur.L, idx = LEVELS.indexOf(L), next = LEVELS[idx + 1];
  let si = 0;
  const slot = (on, name, sub) => '<div class="slot' + (on ? ' on' : '') + '" style="--d:' + (0.25 + 0.3 * si++).toFixed(2) + 's">' + STAR + name + '<small>' + sub + '</small></div>';
  let h = (cur.chapterDone ? '<div class="chapdone">Chapter ' + cur.chapterDone + ' complete!</div>' : '') + '<h2>Fixed it!</h2><div class="quote">' + avatar(L.who, true) + '<span><b>' + esc(L.who.name) + ':</b> “' + esc(L.thanks) + '”</span></div><div class="slots">' +
    slot(true, 'Fixed', 'it works') +
    slot(a.earn.smart, 'Smart', a.earn.smart ? esc(ev.placedParts + ' parts, ' + ev.placedWires + ' wires') : esc(smartText(L))) +
    slot(a.earn.speed, 'Speed', S.timed ? fmtT(elapsed) + ' (goal ' + fmtT(parT(L)) + ')' : 'Timed mode only') + '</div>';
  if (a.items.length) h += '<ul class="rew">' + a.items.map(i => '<li><span>' + esc(i[0]) + '</span><b>+' + i[1] + ' coins</b></li>').join('') + '</ul>';
  else h += '<ul class="rew"><li><span>Already earned, no new coins</span><b>+0</b></li></ul>';
  if (a.newly.length) h += '<div class="unl"><b>New part unlocked:</b> ' + a.newly.map(k => UNLOCK_NAMES[k]).join(', ') + '</div>';
  if (next && !isDone(next.id) && a.newly.length === 0) h += '';
  h += '<div class="acts"><button class="btn" data-act="map">Level map</button><button class="btn" data-act="again">Replay</button>' +
    (next ? '<button class="btn primary" data-act="next" data-id="' + next.id + '">Next level</button>' : '<button class="btn primary" data-act="map">All done. Level map</button>') + '</div>';
  openModal(h);
  const nStars = 1 + (a.earn.smart ? 1 : 0) + (a.earn.speed ? 1 : 0);
  if (cur.chapterDone) { sfx.chapter(); confetti(); setTimeout(confetti, 500); cur.chapterDone = 0; } else { sfx.win(nStars); confetti(); }
  for (let k = 0; k < nStars; k++) setTimeout(() => sfx.tick(k), 450 + k * 300);
  if (next && a.items.length) ui.justOpened = next.id;
  flyCoins($('#sheet .rew'), Math.min(10, Math.ceil(a.coins / 3)));
  setTimeout(drawHeader, 650);
  if (!S.seenShop && S.coins >= TOKEN_COST) { S.seenShop = true; save(); setTimeout(() => toast('You have coins to spend. Open the Shop at the top.'), 1800); }
}
function showIntro() {
  openModal('<h2>Welcome, helper!</h2><p style="margin:0">Every level, someone is stuck. Fix their circuit to help them.</p><ol class="steps"><li>Read the request on the left.</li><li>Place parts from your tray. Draw wires by dragging from one dot to another.</li><li>Press <b>Test it</b>. Earn stars for solving, smart builds and speed.</li></ol><p style="margin:0 0 14px;color:var(--muted);font-size:14px">Tip: choose Relaxed or Timed mode at the top. Timed mode adds a speed star and more coins. Spend your coins in the Shop.</p><div class="acts"><button class="btn primary" data-act="close">Let’s go</button></div>');
  S.seen = true; save();
}

/* ---------- events ---------- */
function bindBoard() {
  const svg = $('#board');
  svg.addEventListener('contextmenu', e => { e.preventDefault(); ui.tool = null; refresh(); });
  svg.addEventListener('pointerleave', () => { if (ui.tool && !ui.drag) { ui.ptr = null; refresh(); } });
  svg.addEventListener('pointerdown', e => {
    if (!cur || e.button === 2) return;
    const pt = svgPt(e);
    if (ui.tool) { placeAt(pt); e.preventDefault(); return; }
    const t = e.target;
    const term = t.closest && t.closest('[data-term]');
    if (term) { ui.drag = { type: 'wire', from: term.dataset.term }; ui.ptr = pt; ui.sel = null; refresh(); e.preventDefault(); return; }
    const lh = t.closest && t.closest('[data-lh]');
    if (lh) { const a = lh.dataset.lh.split(':'), w = cur.wires.find(x => x.id === a[0]);
      if (w && (w.via || []).length < 4) { w.via = w.via || []; w.via.splice(+a[1], 0, [+a[2], +a[3]]); ui.drag = { type: 'bend', wid: w.id, idx: +a[1], created: true, moved: false, px: pt.x, py: pt.y }; refresh(); }
      else flash('That wire already has four bends. Click a bend dot to remove one.');
      e.preventDefault(); return; }
    const vh = t.closest && t.closest('[data-vh]');
    if (vh) { const a = vh.dataset.vh.split(':'); ui.drag = { type: 'bend', wid: a[0], idx: +a[1], created: false, moved: false, px: pt.x, py: pt.y }; e.preventDefault(); return; }
    const pe = t.closest && t.closest('[data-part]');
    if (pe) { const p = getPart(pe.dataset.part); if (p) { ui.sel = { kind: 'part', id: p.id }; ui.drag = { type: 'part', id: p.id, px: pt.x, py: pt.y, ox: p.x, oy: p.y, sx: pt.gx, sy: pt.gy, moved: false }; refresh(); e.preventDefault(); return; } }
    const we = t.closest && t.closest('[data-wire]');
    if (we) { ui.sel = { kind: 'wire', id: we.dataset.wire }; refresh(); return; }
    ui.sel = null;
    if (cur.L.sandbox) { const bw = $('#bw'); ui.pan = { x: e.clientX, y: e.clientY, sl: bw.scrollLeft, st: bw.scrollTop }; bw.classList.add('panning'); e.preventDefault(); }
    refresh();
  });
  if (cur.L.sandbox) $('#bw').addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); setZoom(ui.zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12)); } }, { passive: false });
}
let raf = 0;
function schedule() { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; if (cur) refresh(); }); }
window.addEventListener('pointermove', e => {
  if (!cur) return;
  if (ui.pan) { const bw = $('#bw'); if (bw) { bw.scrollLeft = ui.pan.sl - (e.clientX - ui.pan.x); bw.scrollTop = ui.pan.st - (e.clientY - ui.pan.y); } return; }
  const svg = $('#board'); if (!svg) return;
  const r = boardRect();
  const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  const d = ui.drag;
  if (d || (ui.tool && inside)) {
    ui.ptr = svgPt(e);
    if (d && d.type === 'bend') {
      if (!d.moved && Math.hypot(ui.ptr.x - d.px, ui.ptr.y - d.py) > 6) d.moved = true;
      const w = cur.wires.find(x => x.id === d.wid);
      if (d.moved && w && w.via && w.via[d.idx]) { const gx = Math.round(ui.ptr.gx * 2) / 2, gy = Math.round(ui.ptr.gy * 2) / 2; if (viaOK(gx * 2, gy * 2)) w.via[d.idx] = [gx, gy]; }
    }
    if (d && d.type === 'part') {
      if (!d.moved && Math.hypot(ui.ptr.x - d.px, ui.ptr.y - d.py) > 6) d.moved = true;
      const p = getPart(d.id);
      if (d.moved && p && !p.fixed) {
        const c = { id: p.id, type: p.type, rot: p.rot, x: Math.round(d.ox + (ui.ptr.gx - d.sx)), y: Math.round(d.oy + (ui.ptr.gy - d.sy)) };
        if (fitsInside(c) && !collides(c, p.id)) { p.x = c.x; p.y = c.y; }
      }
    }
    schedule();
  } else if (ui.tool && !inside && ui.ptr) { ui.ptr = null; schedule(); }
});
function endPointer(e, cancelled) {
  if (!cur) return;
  if (ui.pan) { ui.pan = null; const bw = $('#bw'); if (bw) bw.classList.remove('panning'); }
  const d = ui.drag;
  if (d) {
    if (!cancelled) {
      if (d.type === 'wire') { const k = nearestTerm(svgPt(e)); if (k && k !== d.from) addWire(d.from, k); }
      else if (d.type === 'part' && !d.moved) { const p = getPart(d.id); if (p && isToggle(p)) { p.state = p.state ? 0 : 1; sfx.flip(); } }
      else if (d.type === 'bend') {
        const w = cur.wires.find(x => x.id === d.wid);
        if (w && w.via) { if (!d.moved) { w.via.splice(d.idx, 1); if (!w.via.length) delete w.via; sfx.flip(); } else sfx.wire(); }
      }
    }
    ui.drag = null; ui.ptr = null; refresh();
  }
  if (ui.trayDrag) {
    const moved = Math.hypot(e.clientX - ui.trayDrag.x, e.clientY - ui.trayDrag.y); ui.trayDrag = null;
    if (!cancelled && moved > 14 && ui.tool) {
      const r = boardRect();
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) placeAt(svgPt(e)); else { ui.tool = null; refresh(); }
    }
  }
}
window.addEventListener('pointerup', e => endPointer(e, false));
window.addEventListener('pointercancel', e => endPointer(e, true));

document.addEventListener('pointerdown', e => {
  const ti = e.target.closest && e.target.closest('[data-tray]');
  if (!ti || !cur || ti.disabled) return;
  const i = +ti.dataset.tray, t = trayItems()[i];
  if (ui.tool && ui.tool.src === i) { ui.tool = null; refresh(); return; }
  ui.tool = { type: t.type, value: t.value, rot: 0, src: i, name: t.name }; ui.sel = null; ui.ptr = null;
  ui.trayDrag = { x: e.clientX, y: e.clientY }; e.preventDefault(); refresh();
});

function act(a, el) {
  switch (a) {
    case 'map': closeModal(); show('map'); break;
    case 'close': closeModal(); break;
    case 'reset': if (cur) { if (cur.L.sandbox && cur.parts.length > 2 && !el.dataset.sure) { openModal('<h2>Clear the whole board?</h2><p>Every part and wire in Free Build will be removed.</p><div class="acts"><button class="btn" data-act="close">Keep it</button><button class="btn danger" data-act="reset" data-sure="1">Clear</button></div>'); break; } closeModal(); resetBoard(); ui.sel = null; ui.tool = null; cur.coachDone = false; refresh(); } break;
    case 'test': doTest(); break;
    case 'again': closeModal(); if (cur) { resetBoard(); ui.sel = null; cur.t0 = performance.now(); cur.hintsShown = 0; cur.usedHint = false; cur.bought = false; refresh(); } break;
    case 'next': closeModal(); startLevel(+el.dataset.id); break;
    case 'buysol': if (cur && !cur.bought) askBuySolution(); break;
    case 'buysol2': if (cur) buySolution(); break;
    case 'hint': if (cur && cur.hintsShown < hintsFor(cur.L).length) { if (S.shop.tokens > 0) { S.shop.tokens--; save(); } else cur.usedHint = true; cur.hintsShown++; drawHints(); } break;
    case 'rot': rotateSel(); break;
    case 'del': deleteSel(); break;
    case 'cancel': ui.tool = null; refresh(); break;
    case 'unbend': { const w = ui.sel && cur.wires.find(x => x.id === ui.sel.id); if (w) { delete w.via; refresh(); } break; }
    case 'zoomin': setZoom(ui.zoom + 0.2); break;
    case 'zoomout': setZoom(ui.zoom - 0.2); break;
    case 'zoomfit': setZoom(1); break;
    case 'sbbigger': setSbSize((S.sbSize || 0) + 1); break;
    case 'sbsmaller': setSbSize((S.sbSize || 0) - 1); break;
    case 'full': setFull(!ui.full); break;
    case 'flip': { const p = ui.sel && getPart(ui.sel.id); if (p) { p.state = p.state ? 0 : 1; refresh(); } break; }
    case 'reviewer': S.reviewer = !S.reviewer; save(); renderMap(); break;
    case 'wipe': renderSave('wipe'); break;
    case 'wipe2': S = Object.assign(blank(), { timed: S.timed, reviewer: S.reviewer, seen: true, sound: S.sound, name: S.name, placed: false }); save(); shownCoins = null; applyLooks(); closeModal(); renderMap(); drawHeader(); showPlacement(); break;
    case 'help': showIntro(); break;
    case 'glossary': showGlossary(); break;
    case 'savemenu': renderSave('main'); break;
    case 'savemain': renderSave('main'); break;
    case 'slotplay': switchSlot(+el.dataset.n); break;
    case 'sloterase': renderSave('erase' + el.dataset.n); break;
    case 'sloterase2': { const n = +el.dataset.n; try { localStorage.removeItem(SLOT_KEY(n)); } catch (e) {} renderSave('main'); break; }
    case 'savecode': renderSave('code'); break;
    case 'saveload': renderSave('load'); break;
    case 'savedownload': downloadSave(); break;
    case 'savecopy': { const b = $('#codeBox'); b.select(); let done = false; try { done = document.execCommand('copy'); } catch (e) {} if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(b.value).then(() => toast('Copied.'), () => {}); else toast(done ? 'Copied.' : 'Select the code and copy it by hand.'); break; }
    case 'saveapply': { const e = $('#loadErr'); try { applySaved(dec($('#codeBox').value)); closeModal(); toast('Save loaded.'); } catch (err) { e.hidden = false; e.textContent = 'That does not look like a Spark Helper save. Check the code and try again.'; sfx.err(); } break; }
    case 'changelevel': showPlacement(); break;
    case 'shop': closeModal(); show('shop'); break;
    case 'shopback': if (cur) show('level'); else show('map'); break;
    case 'collect': collectJar(el); break;
    case 'sound': S.sound = !S.sound; save(); if (!S.sound) setBuzzer(false); else sfx.wire(); drawHeader(); break;
    case 'cheat': S.coins += 100; save(); drawHeader(); if (!$('#screenMap').hidden) renderMap(); break;
  }
}
document.addEventListener('click', e => {
  const t = e.target;
  const lv = t.closest && t.closest('[data-level]');
  if (lv && !lv.disabled) { startLevel(lv.dataset.level === 'free' ? 'free' : +lv.dataset.level); return; }
  const md = t.closest && t.closest('[data-mode]');
  if (md) { S.timed = md.dataset.mode === 'timed'; save(); drawHeader(); if (cur) { cur.t0 = performance.now(); refresh(); } return; }
  const v = t.closest && t.closest('[data-val]');
  if (v && cur && ui.sel) { const p = getPart(ui.sel.id); if (p) { p.value = +v.dataset.val; refresh(); } return; }
  const vv = t.closest && t.closest('[data-volt]');
  if (vv && cur && ui.sel) { const p = getPart(ui.sel.id); if (p) { p.value = +vv.dataset.volt; refresh(); } return; }
  const pl = t.closest && t.closest('[data-place]');
  if (pl) { confirmPlacement(+pl.dataset.place); return; }
  const pg = t.closest && t.closest('[data-place-go]');
  if (pg) { applyPlacement(+pg.dataset.placeGo); return; }
  const by = t.closest && t.closest('[data-buy]');
  if (by && !by.disabled) { buy(by.dataset.buy); return; }
  const eq = t.closest && t.closest('[data-equip]');
  if (eq && !eq.disabled) { equip(eq.dataset.equip); return; }
  const a = t.closest && t.closest('[data-act]');
  if (a) act(a.dataset.act, a);
  else if (t.id === 'modal') closeModal();
});
document.addEventListener('change', e => { if (e.target.id === 'shownum') { ui.showNums = e.target.checked; refresh(); } });
window.addEventListener('keydown', e => {
  if (!cur || !$('#modal').hidden || !$('#screenShop').hidden) { if (e.key === 'Escape') closeModal(); return; }
  if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName) && e.key !== 'Escape') return;
  if (e.key === 'r' || e.key === 'R') rotateSel();
  else if (cur.L.sandbox && (e.key === '+' || e.key === '=')) setZoom(ui.zoom + 0.2);
  else if (cur.L.sandbox && (e.key === '-' || e.key === '_')) setZoom(ui.zoom - 0.2);
  else if (e.key === 'Delete' || e.key === 'Backspace') { deleteSel(); e.preventDefault(); }
  else if (e.key === 'Escape') { ui.tool = null; ui.sel = null; refresh(); }
});

document.addEventListener('change', e => {
  const t = e.target; if (!t) return;
  if (t.id === 'slotName') { S.name = t.value.trim().slice(0, 16); save(); }
  if (t.id === 'saveFile' && t.files && t.files[0]) {
    const fr = new FileReader();
    fr.onload = () => { try { applySaved(dec(fr.result)); closeModal(); toast('Save loaded.'); } catch (err) { const el = $('#loadErr'); if (el) { el.hidden = false; el.textContent = 'That file is not a Spark Helper save.'; } } };
    fr.readAsText(t.files[0]);
  }
});

/* ---------- boot ---------- */
$('#brandBtn').innerHTML = BOLT + '<span>Spark Helper</span><span class="ver">v0.6</span>';
$('#saveBtn').innerHTML = SAVE_ICON; $('#glossBtn').innerHTML = BOOK;
$('#coinIc').innerHTML = COIN; $('#starIc').innerHTML = STAR.replace('<svg', '<svg style="fill:#ffb703"');
applyLooks();
const away = tickJar();
show('map');
if (!S.placed) showPlacement();
else if (away >= 1) setTimeout(() => toast('Your Solder Bot made ' + Math.floor(away) + ' coins while you were away. Collect them from the jar.'), 600);
setInterval(() => { tickJar(); updateJarUI(); }, 1000);
setInterval(save, 8000);
document.addEventListener('visibilitychange', () => { if (document.hidden) { setBuzzer(false); save(); } else if (cur && $('#screenLevel') && !$('#screenLevel').hidden) refresh(); });
let lastT = performance.now();
requestAnimationFrame(function spin(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  document.querySelectorAll('[data-fan]').forEach(g => {
    const id = g.dataset.fan, sp = parseFloat(g.dataset.spin) || 0;
    fanAng[id] = ((fanAng[id] || 0) + sp * 600 * dt) % 360; g.setAttribute('transform', 'rotate(' + fanAng[id].toFixed(1) + ')');
  });
  requestAnimationFrame(spin);
});
window.__spark = { get cur() { return cur; }, hintsFor, solCost, viaOK, setZoom, ui, startLevel, S: () => S, refresh, tickJar, buy, UPG, route: () => routeWires(), loose: () => looseInfo() };
})();
