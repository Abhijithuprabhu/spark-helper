# ⚡ Spark Helper

**A circuit puzzle game. In each level someone is stuck, and you wire a circuit to help them.**

### ▶ [Play it free in your browser](https://abhijithuprabhu.github.io/spark-helper/)

No install, no sign-up. Works on any laptop or desktop browser.

![A solved level: a light sensor and a transistor switch a nursery lamp on when it gets dark](media/night-light.png)

---

## What is it?

Mina's room is dark. Raj wants a switch. Chef Anand needs a fire alarm. Every level is a small story with a real electronics problem. You drag wires between parts, press **Test it**, and the game checks your circuit against every switch position.

The circuits are **really simulated**. Under the hood is a nodal-analysis solver, the same method used in circuit theory classes. Lamps glow brighter with more current. LEDs burn out if you forget the resistor. A short circuit is a short circuit.

## What's inside

- **34 levels in 4 chapters**: Home basics → The workshop → The engineer's bench → Sensors and logic
- **Real parts**: batteries, lamps, switches, two-way switches, resistors, LEDs, fans, buzzers, light and heat sensors, transistors, and NOT / AND / OR / NAND / XOR gates
- **Three stars per level**: one for fixing it, one for a *smart* build with few wires, one for speed in Timed mode
- **Pick your level**: from "I have never wired a circuit" to "Show me sensors"
- **Help when stuck**: step-by-step hints, a glossary of every part, or spend coins to see one answer
- **Free Build**: a big zoomable sandbox to try your own circuits
- **Workshop shop**: spend your coins on board themes, wire colours and helpers
- **3 save slots**, saved in your browser

| Level map | Logic with switches |
|---|---|
| ![Level map](media/level-map.png) | ![Control Room level](media/control-room.png) |

## Who is it for?

- **Curious beginners** who want to know how a switch, a lamp and a battery really work together
- **Students** learning series and parallel circuits, Ohm's law, transistors or logic gates
- **Teachers** looking for a free, hands-on extra for an electronics class
- **Engineers** who enjoy a relaxing puzzle

## Run it on your own computer

You need [Node.js](https://nodejs.org) (the LTS version). There are no other dependencies.

```
git clone https://github.com/Abhijithuprabhu/spark-helper.git
cd spark-helper
npm test          # checks every level's circuit logic
npm run build     # makes dist/index.html, the whole game in one file
```

Then open `dist/index.html` in your browser.

## How the code is organised

Plain HTML, CSS and JavaScript. No framework.

| File | What is inside |
|---|---|
| `src/engine.js` | The circuit solver, every part, and all the levels. Pure logic with no screen code, so it also runs in Node for the tests. |
| `src/ui.js` | Everything you see and click: board, wire routing, shop, saves, hints, glossary |
| `src/style.css` | Colours and layout |
| `src/body.html` | The page skeleton |
| `build.js` | Joins the four files above into `dist/index.html` |
| `test/` | Checks that every level's answer works *and* that common wrong answers fail |

Every push to `main` runs the tests and publishes the game to GitHub Pages automatically (`.github/workflows/pages.yml`).

## Ideas and feedback

This is an early version (v0.6), and playtesting is the most useful help right now.

- Found a bug, or a level that felt unfair? [Open an issue](https://github.com/Abhijithuprabhu/spark-helper/issues).
- Have an idea for a level? Open an issue and describe the story and the circuit.
- Want to add a level yourself? Each level in `src/engine.js` has a story, a goal, the parts you're given, and a working `solution`. Add a test in `test/` that checks a wrong answer fails, and make sure `npm test` passes.

**Coming later:** sensors that give numbers you can program, chips and a breadboard, a phone layout, a level editor and a daily puzzle.

## License

[MIT](LICENSE) © 2026 Abhijithuprabhu
