import fs from 'node:fs';
const pre = JSON.parse(fs.readFileSync(process.argv[2] + '/calib_app.json'));
const live = JSON.parse(fs.readFileSync(process.argv[2] + '/live.json'))['Sunday evening (1 pm ET games final)'].cal;
const W = 680, H = 520, L = 72, R = 24, T = 92, B = 68;
const x = v => L + (v - 50) / 50 * (W - L - R), y = v => H - B - (v - 40) / 60 * (H - T - B);
const BLUE = '#257de0', ORANGE = '#f47230', INK = '#191919', INK2 = '#666666', GRID = '#e6e6e6';
let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="system-ui, -apple-system, Segoe UI, Roboto, sans-serif" role="img" aria-labelledby="t d">
<title id="t">Matchup Simulator calibration, 2026 weeks 2-12</title>
<desc id="d">For 803 head-to-head games in 13 Sleeper leagues, the favourite's simulated win chance (grouped in 10-point bins) against how often the favourite won. Points on the diagonal mean the chances were right.</desc>
<rect width="${W}" height="${H}" fill="#ffffff"/>
<text x="${L}" y="30" font-size="17" font-weight="600" fill="${INK}">When the Simulator said X%, did X% win?</text>
<text x="${L}" y="52" font-size="13" fill="${INK2}">803 matchups, 13 Sleeper leagues, 2026 weeks 2-12. Whiskers: 95% range for the kickoff run.</text>\n`;
for (let v = 50; v <= 100; v += 10) s += `<line x1="${x(v)}" y1="${T}" x2="${x(v)}" y2="${H - B}" stroke="${GRID}"/><text x="${x(v)}" y="${H - B + 20}" font-size="12" fill="${INK2}" text-anchor="middle">${v}%</text>\n`;
for (let v = 40; v <= 100; v += 10) s += `<line x1="${L}" y1="${y(v)}" x2="${W - R}" y2="${y(v)}" stroke="${GRID}"/><text x="${L - 8}" y="${y(v) + 4}" font-size="12" fill="${INK2}" text-anchor="end">${v}%</text>\n`;
s += `<line x1="${x(50)}" y1="${y(50)}" x2="${x(100)}" y2="${y(100)}" stroke="${INK2}" stroke-width="1.5" stroke-dasharray="5 4"/>
<text x="${x(91)}" y="${y(96.5)}" font-size="12" fill="${INK2}" text-anchor="end">perfect</text>
<text x="${(L + W - R) / 2}" y="${H - 22}" font-size="13" fill="${INK}" text-anchor="middle">Simulator's chance for the favourite</text>
<text transform="translate(20 ${(T + H - B) / 2}) rotate(-90)" font-size="13" fill="${INK}" text-anchor="middle">How often the favourite won</text>\n`;
// pre-game whiskers + dots
for (const b of pre) { const p = b.won / 100, se = Math.sqrt(p * (1 - p) / b.n) * 100; s += `<line x1="${x(b.said)}" y1="${y(Math.min(100, b.won + 1.96 * se))}" x2="${x(b.said)}" y2="${y(b.won - 1.96 * se)}" stroke="${BLUE}" stroke-width="2" stroke-linecap="round" opacity="0.55"/>\n`; }
const line = (arr, c) => `<polyline points="${arr.map(b => `${x(b.said)},${y(b.won)}`).join(' ')}" fill="none" stroke="${c}" stroke-width="2"/>\n` + arr.map(b => `<circle cx="${x(b.said)}" cy="${y(b.won)}" r="5.5" fill="${c}" stroke="#ffffff" stroke-width="2"><title>said ${b.said}%, won ${b.won}% (${b.n} games)</title></circle>`).join('\n') + '\n';
s += line(live, ORANGE) + line(pre, BLUE);
// legend
s += `<circle cx="${L + 6}" cy="72" r="5.5" fill="${BLUE}"/><text x="${L + 18}" y="76" font-size="13" fill="${INK}">At kickoff (Brier 0.184)</text>
<circle cx="${L + 214}" cy="72" r="5.5" fill="${ORANGE}"/><text x="${L + 226}" y="76" font-size="13" fill="${INK}">Sunday evening, early games final (Brier 0.105)</text>\n</svg>\n`;
fs.writeFileSync(new URL('../simulator-calibration.svg', import.meta.url), s);
