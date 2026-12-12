# Spark Helper

A circuit puzzle game. In each level someone is stuck, and you wire a circuit to help them.

## What you need (one time)

1. **VS Code**: code.visualstudio.com
2. **Node.js** (the LTS version): nodejs.org
3. **Git**: git-scm.com
4. **The Claude Code extension** in VS Code. Open Extensions, search "Claude Code", install it and sign in.

## Open the project

1. Unzip this folder somewhere easy, for example `Documents/spark-helper`.
2. In VS Code: **File → Open Folder** → pick `spark-helper`.
3. Open the terminal: **View → Terminal**.

## Everyday commands

| Command | What it does |
|---|---|
| `npm run build` | Makes `dist/index.html`, the game in one file |
| `npm test` | Checks every level's circuit logic (takes a second) |

To play, open `dist/index.html` in your browser. Run `npm run build` again after every change.

## Where things are

| File | What is inside |
|---|---|
| `src/engine.js` | The circuit maths, every part, and **all the levels** |
| `src/ui.js` | Everything you see and click: board, shop, saves, hints, glossary |
| `src/style.css` | Colours and layout |
| `src/body.html` | The page skeleton |
| `test/` | Checks that each level's answer works and wrong answers fail |
| `CLAUDE.md` | Notes for Claude Code about how this project works |

## Saving versions with git

The folder already has git with one saved version ("v0.6"). After a good change:

```
git add .
git commit -m "Short note about what changed"
```

To see the history: `git log --oneline`.

## Working with Claude Code

Just ask in plain words, for example:

- "Add a level 35 that teaches a buzzer alarm with a heat sensor."
- "The tray is too tall on my laptop. Make it scroll."
- "Run the tests and fix anything that fails."

Claude reads `CLAUDE.md` first, so it knows the rules of the project.

## Optional: browser tests

These click through the real game in a hidden browser. They need Python and Playwright:

```
pip install playwright
python -m playwright install chromium
npm run test:browser
```
