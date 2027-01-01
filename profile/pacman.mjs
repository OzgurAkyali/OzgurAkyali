// Recolors the Pac-Man graph and puts it inside a panel like the other cards.
import fs from 'node:fs';
import subsetFont from 'subset-font';

const read = p => fs.readFileSync(new URL(p, import.meta.url));
const font = async (name, file, text) => `@font-face{font-family:${name};src:url(data:font/woff2;base64,${(await subsetFont(read('node_modules/jetbrains-mono/fonts/webfonts/' + file), text, { targetFormat: 'woff2' })).toString('base64')}) format('woff2')}`;
const bold = await font('B', 'JetBrainsMono-Bold.woff2', 'contributionsJanFebMarAprMayJunJulAugSepOctNovDec');
const regular = await font('M', 'JetBrainsMono-Regular.woff2', './pacman');

const themes = [
  { file: 'pacman-contribution-graph-dark.svg', card: '#140A0B', edge: '#2E1A1C', text: '#FBF3EC', dim: '#A98F8B',
    map: { '#161b22': '#24100F', '#0e4429': '#5A0D12', '#006d32': '#9A1218', '#26a641': '#E1141A', '#39d353': '#FF5A5E', '#8b949e': '#A98F8B', '#ffffff': '#A98F8B' } },
  { file: 'pacman-contribution-graph.svg', card: '#FBF3EC', edge: '#EAD3CC', text: '#1E0B0C', dim: '#7A5E5A',
    map: { '#ebedf0': '#F1E2DD', '#9be9a8': '#F7C6BF', '#40c463': '#F08A80', '#30a14e': '#E1141A', '#216e39': '#9A0B10', '#57606a': '#7A5E5A', '#000000': '#7A5E5A' } },
];

for (const t of themes) {
  const path = 'dist/' + t.file;
  let svg = fs.readFileSync(path, 'utf8')
    .replace(/<rect width="100%" height="100%" fill="[^"]*"\s*\/>/, '')
    .replace(/#[0-9a-f]{6}\b/gi, c => t.map[c.toLowerCase()] ?? c);
  const [, w, h] = svg.match(/<svg width="([\d.]+)" height="([\d.]+)"/);
  const inner = Math.round(1216 * h / w), H = 76 + inner + 20;
  svg = svg.replace(/^[\s\S]*?<svg width="[\d.]+" height="[\d.]+"/, `<svg class="g" x="32" y="76" width="1216" height="${inner}" viewBox="0 0 ${w} ${h}"`);
  fs.writeFileSync(path, `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="${H + 20}" viewBox="0 0 1280 ${H + 20}">
<style>${bold}${regular}.g text{font-family:B,monospace;font-size:14px}.g text[x="10"]{display:none}</style>
<rect x="1" y="1" width="1278" height="${H - 2}" rx="18" fill="${t.card}" stroke="${t.edge}" stroke-width="2"/>
<rect x="44" y="38" width="14" height="14" rx="3" fill="#E1141A"/>
<text x="70" y="52" style="font-family:B,monospace;font-size:22px" fill="${t.text}">contributions</text>
<text x="256" y="52" style="font-family:M,monospace;font-size:18px" fill="${t.dim}">./pacman</text>
${svg}
</svg>`);
}
