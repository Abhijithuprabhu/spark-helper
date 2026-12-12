// Builds dist/index.html (one file you can open in any browser) from the files in src/.
// Run: npm run build
const fs = require('fs'), path = require('path');
const r = __dirname, rd = f => fs.readFileSync(path.join(r, 'src', f), 'utf8');
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Spark Helper v0.6</title>
<meta name="description" content="A free circuit puzzle game. Each level, someone is stuck and you wire batteries, lamps, switches, LEDs, sensors, transistors and logic gates to help them. 34 levels, plays in your browser.">
<meta property="og:type" content="website">
<meta property="og:title" content="Spark Helper: a circuit puzzle game">
<meta property="og:description" content="Wire real circuits to help people out. 34 levels, from your first lamp to sensors, transistors and logic gates. Free and open source.">
<meta property="og:url" content="https://abhijithuprabhu.github.io/spark-helper/">
<meta property="og:image" content="https://abhijithuprabhu.github.io/spark-helper/preview.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="claude:search" content="A circuit puzzle game prototype with 34 levels in four chapters, save slots and a skill-level start. Each level, a person is stuck and you wire up batteries, lamps, switches, resistors, LEDs, fans and buzzers, then light and heat sensors, transistors and logic gates to fix their problem. Bend your wires by hand, build in a big zoomable playground, look things up in a glossary, buy an answer when stuck, earn stars and coins, and spend them in a workshop shop. Like a friendly electronics sandbox with levels.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Fredoka:wght@500;600&display=swap" rel="stylesheet">
<style>
${rd('style.css')}
</style>
</head>
<body>
${rd('body.html')}
<script>
${rd('engine.js')}
</script>
<script>
${rd('ui.js')}
</script>
</body>
</html>
`;
fs.mkdirSync(path.join(r, 'dist'), { recursive: true });
fs.writeFileSync(path.join(r, 'dist', 'index.html'), html);
// The picture LinkedIn and other sites show when someone shares the link.
fs.copyFileSync(path.join(r, 'media', 'preview.png'), path.join(r, 'dist', 'preview.png'));
console.log('built dist/index.html,', html.length, 'bytes');
