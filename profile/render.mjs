import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';
import * as icons from 'simple-icons';

const here = p => fileURLToPath(new URL(p, import.meta.url));
const cfg = JSON.parse(fs.readFileSync(here('config.json'), 'utf8'));
const font = fs.readFileSync(here('node_modules/jetbrains-mono/fonts/webfonts/JetBrainsMono-Regular.woff2'));
const bold = fs.readFileSync(here('node_modules/jetbrains-mono/fonts/webfonts/JetBrainsMono-Bold.woff2'));
const arch = fs.readFileSync(here('node_modules/@fontsource/archivo/files/archivo-latin-700-normal.woff2'));
const face = async (name, src, text) => `@font-face{font-family:${name};src:url(data:font/woff2;base64,${(await subsetFont(src, text, { targetFormat: 'woff2' })).toString('base64')}) format('woff2')}`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const SQ = {
  light: { card: '#FBF3EC', edge: '#EAD3CC', text: '#1E0B0C', dim: '#7A5E5A', sq: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'] },
  dark: { card: '#140A0B', edge: '#2E1A1C', text: '#FBF3EC', dim: '#A98F8B', sq: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'] },
};
const NEON = {
  dark: { card: '#140A0B', edge: '#2E1A1C', tube: '#E1141A', core: '#FFD9D6', text: '#FBF3EC', dim: '#A98F8B' },
  light: { card: '#FBF3EC', edge: '#EAD3CC', tube: '#E1141A', core: null, text: '#1E0B0C', dim: '#7A5E5A' },
};

// One keyframe set per element, so every card builds, holds and clears together.
let css = [], n = 0;
function anim(loop, from, to, hidden, shown, off = 90) {
  const id = 'a' + n++, pc = s => (s / loop * 100).toFixed(2) + '%';
  css.push(`@keyframes ${id}{0%,${pc(from)}{${hidden}}${pc(to)},${off}%{${shown}}${off + 5}%,100%{${hidden}}}.${id}{animation:${id} ${loop}s linear infinite}`);
  return id;
}
const pop = (loop, at) => anim(loop, at, at + 0.35, 'opacity:0;transform:scale(.3)', 'opacity:1;transform:scale(1)');
const fade = (loop, at, off) => anim(loop, at, at + 0.4, 'opacity:0', 'opacity:1', off);

async function svg(file, w, h, bg, edge, body, text, defs = '', head = '') {
  const extra = head ? await face('B', bold, head) + await face('A', arch, head) : '';
  const data = (await subsetFont(font, text, { targetFormat: 'woff2' })).toString('base64');
  const out = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h + 20}" viewBox="0 0 ${w} ${h + 20}">
<style>${extra}@font-face{font-family:M;src:url(data:font/woff2;base64,${data}) format('woff2')}text{font-family:M,monospace}rect,circle{transform-box:fill-box;transform-origin:center}${css.join('')}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>${defs}
<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="18" fill="${bg}" stroke="${edge}" stroke-width="2"/>${body}</svg>`;
  fs.writeFileSync(here('../cards/' + file), out);
  css = []; n = 0;
}
const T = (x, y, s, size, fill, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${extra}>${esc(s)}</text>`;
const squares = (x, y, c) => [1, 2, 3, 4].map((i, k) => `<rect x="${x + k * 20}" y="${y}" width="14" height="14" rx="3" fill="${c.sq[i]}"/>`).join('');

async function about(mode) {
  const c = SQ[mode], L = 12, rows = cfg.about, h = 130 + rows.length * 52;
  let b = `<rect class="${pop(L, 0.1)}" x="44" y="36" width="14" height="14" rx="3" fill="${c.sq[3]}"/>` + T(70, 50, 'about', 22, c.text, 'style="font-family:B"') + T(148, 50, 'git log --graph', 18, c.dim), all = 'git log --graph(HEAD -> main)';
  const y0 = 112, y1 = y0 + (rows.length - 1) * 52;
  const line = anim(L, 0.3, 0.3 + rows.length * 0.5, 'stroke-dashoffset:1', 'stroke-dashoffset:0');
  b += `<path class="${line}" d="M55 ${y0}V${y1}" stroke="${c.sq[3]}" stroke-width="3" fill="none" pathLength="1" stroke-dasharray="1 1"/>`;
  rows.forEach(([date, msg], i) => {
    const y = y0 + i * 52, at = 0.3 + i * 0.5, hash = createHash('sha1').update(msg).digest('hex').slice(0, 7);
    const head = i ? '' : '(HEAD -> main) ';
    b += `<rect class="${pop(L, at)}" x="46" y="${y - 9}" width="18" height="18" rx="5" fill="${i ? c.sq[3] : c.card}" ${i ? '' : `stroke="${c.sq[3]}" stroke-width="3"`}/>`;
    b += `<g class="${fade(L, at + 0.1)}">${T(90, y + 7, hash, 20, c.dim)}<text x="200" y="${y + 7}" font-size="21" fill="${c.text}"><tspan fill="${c.sq[3]}">${esc(head)}</tspan>${esc(msg)}</text>${T(1236, y + 7, date, 18, c.dim, 'text-anchor="end"')}</g>`;
    all += hash + msg + date;
  });
  await svg(`about-${mode}.svg`, 1280, h, c.card, c.edge, b, all, '', 'about');
}

async function stack(mode) {
  const c = NEON[mode], L = 13, off = 86, W = 140, gap = 16, per = 8;
  const rows = Math.ceil(cfg.stack.length / per), h = 112 + rows * (W + gap) + 20;
  const note = `ls ~/stack | wc -l   ${cfg.stack.length}`;
  let tubes = '', labels = `<rect x="44" y="38" width="14" height="14" rx="3" fill="#E1141A"/>` + T(70, 52, 'stack', 22, c.text, 'style="font-family:B"') + T(148, 52, note, 18, c.dim, 'xml:space="preserve"'), all = 'stack' + note;
  const draw = (d, at, dur, width, tf = '', scale = 1) => {
    const id = anim(L, at, at + dur, 'stroke-dashoffset:1;opacity:0', 'stroke-dashoffset:0;opacity:1', off);
    // the first hidden-to-visible step is made instant so the tube draws at full brightness
    css[css.length - 1] = css[css.length - 1].replace(`{0%,`, `{0%,`).replace(/\}([\d.]+%),(\d+)%\{/, `}${((at + 0.02) / L * 100).toFixed(2)}%{opacity:1}$1,$2%{`);
    const col0 = tf ? c.tube : c.edge;
    const path = (col, sw) => `<path class="${id}" d="${d}" ${tf} fill="none" stroke="${col}" stroke-width="${sw / scale}" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1 1"/>`;
    return path(col0, width) + '';
  };
  cfg.stack.forEach(([name, key], i) => {
    const r = Math.floor(i / per), count = Math.min(per, cfg.stack.length - r * per);
    const x = 44 + (i % per) * (W + gap), y = 100 + r * (W + gap), at = 0.3 + i * 0.45;
    tubes += draw(`M${x + 20} ${y}h${W - 40}a20 20 0 0 1 20 20v${W - 40}a20 20 0 0 1-20 20h-${W - 40}a20 20 0 0 1-20-20v-${W - 40}a20 20 0 0 1 20-20z`, at, 1.1, 3);
    tubes += draw(icons[key].path, at + 0.6, 1.8, 2.2, `transform="translate(${x + 38} ${y + 24}) scale(2.67)"`, 2.67);
    labels += `<g class="${fade(L, at + 2, off)}">${T(x + W / 2, y + W - 18, name, 18, c.text, 'text-anchor="middle"')}</g>`;
    all += name;
  });
  const defs = false ? `<defs><filter id="g" filterUnits="userSpaceOnUse" x="0" y="0" width="1280" height="${h}"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>` : '';
  await svg(`stack-${mode}.svg`, 1280, h, c.card, c.edge, `<g${defs ? ' filter="url(#g)"' : ''}>${tubes}</g>${labels}`, all, defs, 'stack');
}

const wrap = (s, max) => s.split(' ').reduce((a, w) => {
  if (a.length && (a.at(-1) + ' ' + w).length <= max) a[a.length - 1] += ' ' + w; else a.push(w);
  return a;
}, []);

async function projects(mode) {
  const c = SQ[mode];
  let b = `<rect class="${pop(10, 0.2)}" x="44" y="38" width="14" height="14" rx="3" fill="${c.sq[3]}"/>` + T(70, 52, 'projects', 22, c.text, 'style="font-family:B"') + T(188, 52, 'gh repo list', 18, c.dim);
  let all = 'gh repo list';
  for (const [i, p] of cfg.projects.entries()) {
    const title = p.title || p.name, lines = wrap(p.desc, 46);
    b += `<g transform="translate(${32 + (i % 2) * 618} ${84 + Math.floor(i / 2) * 206})"><rect width="598" height="190" rx="14" fill="none" stroke="${c.edge}" stroke-width="2"/>`;
    b += `<g class="${fade(10, 0.8)}">${T(28, 46, title, 28, c.text)}${lines.map((l, k) => T(28, 86 + k * 28, l, 19, c.dim)).join('')}</g>`;
    b += `<g class="${fade(10, 1.3)}"><rect x="28" y="147" width="14" height="14" rx="3" fill="${c.sq[3]}"/>${T(50, 160, p.lang, 18, c.text)}`;
    let x = 136;
    for (const t of p.tags) { const w = t.length * 10.2 + 24; b += `<rect x="${x}" y="140" width="${w}" height="30" rx="6" fill="none" stroke="${c.edge}" stroke-width="2"/>` + T(x + 12, 161, t, 17, c.dim); x += w + 10; }
    b += '</g></g>';
    all += title + p.desc + p.lang + p.tags.join('');
  }
  const h = 84 + Math.ceil(cfg.projects.length / 2) * 206 + 16;
  await svg(`projects-${mode}.svg`, 1280, h, c.card, c.edge, b, all, '', 'projects');
}

fs.mkdirSync(here('../cards'), { recursive: true });
for (const m of ['light', 'dark']) { await about(m); await stack(m); await projects(m); }

const pic = (name, alt, width = '100%') => `<picture><source media="(prefers-color-scheme: dark)" srcset="cards/${name}-dark.svg"><img src="cards/${name}-light.svg" width="${width}" alt="${esc(alt)}"></picture>`;
const raw = `https://raw.githubusercontent.com/${cfg.username}/${cfg.username}/output/pacman-contribution-graph`;
fs.writeFileSync(here('../README.md'), `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="${raw}-dark.svg">
  <img width="100%" alt="pacman contribution graph" src="${raw}.svg">
</picture>

${pic('about', 'About: ' + cfg.about.map(a => a[1]).join('; '))}

${pic('stack', 'Stack: ' + cfg.stack.map(s => s[0]).join(', '))}

<a href="https://github.com/${cfg.username}?tab=repositories">${pic('projects', 'Projects: ' + cfg.projects.map(p => p.name + ' - ' + p.desc).join('; '))}</a>

<p align="center">
${cfg.projects.map(p => `<a href="https://github.com/${cfg.username}/${p.name}">${p.title || p.name}</a>`).join(' · ')}
</p>
`);
