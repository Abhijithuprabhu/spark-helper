# Spark Helper: notes for Claude Code

## The person
- Electronics background, not a game designer or a web developer.
- Explain in simple, plain words and short sentences, with small examples.
- Make targeted changes. Do not add features that were not asked for.
- The plan: make it fun, playtest, improve, then sell.

## How the project is built
- No framework, no dependencies. Plain HTML, CSS and JavaScript.
- `npm run build` (build.js) joins `src/style.css`, `src/body.html`, `src/engine.js` and `src/ui.js` into one file, `dist/index.html`.
- `src/engine.js` is pure logic with no DOM: parts (`DEFS`), the nodal circuit solver (`simulate`), level helpers, `LEVELS`, `evaluateLevel`. It also runs in Node for the tests.
- `src/ui.js` is one IIFE: saves, map, level screen, wire router, shop, save menu, hints, glossary, tooltips, events. `window.__spark` exposes hooks for tests.

## Circuit model (engine.js)
- Grid points; a part has a centre (x, y), rotation 0-3 and named terminals (`DEFS[type].terms`).
- Nodal analysis with battery internal resistance 0.1 Ω. Battery terminal `a` is minus, `b` is plus.
- Lamp 6 V / 12 Ω, burns above 1.8× rated power. LED Vf 2 V, 10 Ω, burns above 30 mA. Resistor burns above 0.5 W.
- Fan 15 Ω, buzzer 60 Ω. Light sensor 20 kΩ dark / 150 Ω bright. Heat sensor 15 kΩ cold / 10 Ω hot.
- Transistor: on when G is 2 V above S, then 0.5 Ω from D to S.
- Gates (NOT, AND, OR, NAND, XOR) are powered from the battery automatically, have a 50 Ω output, read an input as high above half the battery voltage, and pull an unconnected input low.
- Clickable parts (switch, two-way switch, sensors) are "toggles". `allRows` tests every combination, up to 6 toggles.

## Levels
- Each level: `id, title, who, story, goal, coach, hints, fixed, fixedWires, tray, smart, parTime, unlocks, thanks, eval(rows, parts), solution`.
- Optional: `bounds`, `rvals` (resistor values offered), `bulbNudge`.
- Every level needs a `solution` that passes with the Smart star. Add wrong-answer tests in `test/` for new levels.
- Hints: the written `hints` come first. The UI then adds step-by-step hints made from the solution, up to 5 for harder levels (`hintsFor` in ui.js).
- Chapters: 1-10, 11-18, 19-26, 27-34 (`CHAPTERS` and `chapterOf` in ui.js).

## Saves
- localStorage keys `sparkhelper.v3` (slot 1), `.s2`, `.s3`, active slot in `sparkhelper.v3.active`. Keep old saves loading.
- Free Build keeps its board in `S.sb` and its size in `S.sbSize`.

## Before finishing a change
1. `npm test` must pass.
2. `npm run build`, then open `dist/index.html` and try the change.
3. For level or routing changes, the browser tests in `test/browser/` are worth running.

## Roadmap
- Stage 2: block-level and code-level sensors (a sensor gives a number or HIGH/LOW; blocks or small code decide what happens).
- Stage 3: ICs and boards (chips with pins and real power pins, breadboard-style board).
- Later: art pass, phone layout, level editor, daily puzzle.
