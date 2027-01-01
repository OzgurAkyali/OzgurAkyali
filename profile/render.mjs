import fs from 'node:fs';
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

// Cards are static: every element is drawn in its final state.
let css = [];
const anim = () => '';
const pop = () => '';
const fade = () => '';

async function svg(file, w, h, bg, edge, body, text, defs = '', head = '', slice = null) {
  const extra = head ? await face('B', bold, head) + await face('A', arch, head) : '';
  const data = (await subsetFont(font, text, { targetFormat: 'woff2' })).toString('base64');
  const out = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<style>${extra}@font-face{font-family:M;src:url(data:font/woff2;base64,${data}) format('woff2')}text{font-family:M,monospace}rect,circle{transform-box:fill-box;transform-origin:center}${css.join('')}</style>${defs}
<rect x="${1 - (slice?.x || 0)}" y="${1 - (slice?.y || 0)}" width="${(slice ? 1280 : w) - 2}" height="${(slice?.H || h) - 2}" rx="18" fill="${bg}" stroke="${edge}" stroke-width="2"/>${body}</svg>`;
  fs.writeFileSync(here('../cards/' + file), out);
  css = [];
}
const T = (x, y, s, size, fill, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${extra}>${esc(s)}</text>`;
const squares = (x, y, c) => [1, 2, 3, 4].map((i, k) => `<rect x="${x + k * 20}" y="${y}" width="14" height="14" rx="3" fill="${c.sq[i]}"/>`).join('');

async function about(mode) {
  const c = SQ[mode], L = 12, rows = aboutRows, h = 130 + rows.length * 52;
  let b = `<rect class="${pop(L, 0.1)}" x="44" y="36" width="14" height="14" rx="3" fill="${c.sq[3]}"/>` + T(70, 50, 'about', 22, c.text, 'style="font-family:B"') + T(148, 50, 'git log --graph', 18, c.dim), all = 'git log --graph(HEAD -> main)';
  const y0 = 112, y1 = y0 + (rows.length - 1) * 52;
  const line = anim(L, 0.3, 0.3 + rows.length * 0.5, 'stroke-dashoffset:1', 'stroke-dashoffset:0');
  b += `<path class="${line}" d="M55 ${y0}V${y1}" stroke="${c.sq[3]}" stroke-width="3" fill="none" pathLength="1" stroke-dasharray="1 1"/>`;
  rows.forEach(([date, msg, , hash], i) => {
    const y = y0 + i * 52, at = 0.3 + i * 0.5;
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

// Projects come from GitHub: the most recently pushed public repos.
// An entry in config.json with the same name overrides what GitHub says.
async function api(path) {
  const headers = { accept: 'application/vnd.github+json', 'user-agent': cfg.username };
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch('https://api.github.com' + path, { headers });
  if (res.status === 409) return []; // a repo with no commits yet
  if (!res.ok) throw new Error(`GitHub API ${path}: ${res.status} ${await res.text()}`);
  return res.json();
}
async function fetchRepos() {
  const list = await api(`/users/${cfg.username}/repos?type=owner&sort=pushed&per_page=100`);
  const hidden = new Set([cfg.username, ...(cfg.hide || [])].map(s => s.toLowerCase()));
  return list
    .filter(r => !r.private && !r.fork && !r.archived && !hidden.has(r.name.toLowerCase()))
    .map(r => {
      const own = cfg.projects.find(p => p.name === r.name) || {};
      return { name: r.name, title: own.title, desc: own.desc || r.description || '', lang: own.lang || r.language || '', tags: own.tags || r.topics || [], created: r.created_at };
    });
}
const repos = await fetchRepos();
const projectList = repos.slice(0, cfg.maxProjects || 4);
const clip = (s, max) => s.length > max ? s.slice(0, max - 1) + '…' : s;

// About: "now" rows stay on top, repos created since aboutSince get their own row,
// then the hand-written history. The oldest row ("first repo") is always kept.
const monthYear = d => new Date(d).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const fresh = repos.filter(r => r.created >= cfg.aboutSince)
  .sort((a, b) => b.created.localeCompare(a.created))
  .map(r => [monthYear(r.created), r.desc || `new repo: ${r.name}`, r.name]);
const now = cfg.about.filter(a => a[0] === 'now');
const history = [...fresh, ...cfg.about.filter(a => a[0] !== 'now')];
const room = (cfg.maxAbout || 7) - now.length;
const aboutRows = [...now, ...(history.length > room ? [...history.slice(0, room - 1), history.at(-1)] : history)]
  .map(([date, msg, repo]) => [date, clip(msg, 66), repo]);

// The code in front of each row is the real latest commit of that row's repo.
// "now" rows follow the most recently pushed repo. No matching repo, no code.
for (const row of aboutRows) {
  const name = row[0] === 'now' ? repos[0]?.name : repos.find(r => r.name.toLowerCase() === row[2]?.toLowerCase())?.name;
  const [commit] = name ? await api(`/repos/${cfg.username}/${name}/commits?per_page=1`) : [];
  row[3] = commit ? commit.sha.slice(0, 7) : '';
}

// The projects panel is cut into a header and one tile per project, so each tile can link to its repo.
const HEAD = 84, ROW = 206, FOOT = 16;
const rowCount = Math.ceil(projectList.length / 2);
const panelH = HEAD + rowCount * ROW + FOOT;

async function projects(mode) {
  const c = SQ[mode];
  const head = `<rect x="44" y="38" width="14" height="14" rx="3" fill="${c.sq[3]}"/>` + T(70, 52, 'projects', 22, c.text, 'style="font-family:B"') + T(188, 52, 'gh repo list', 18, c.dim);
  await svg(`projects-head-${mode}.svg`, 1280, HEAD, c.card, c.edge, head, 'gh repo list', '', 'projects', { H: panelH });
  for (let i = 0; i < rowCount * 2; i++) {
    const p = projectList[i], row = Math.floor(i / 2), col = i % 2;
    const h = ROW + (row === rowCount - 1 ? FOOT : 0);
    let b = '', all = ' ';
    if (p) {
      const title = clip(p.title || p.name, 32);
      let lines = wrap(p.desc, 46).map(l => clip(l, 46));
      if (lines.length > 2) lines = [lines[0], clip(lines[1] + '…', 46)];
      b += `<g transform="translate(${col ? 10 : 32} 0)"><rect width="598" height="190" rx="14" fill="none" stroke="${c.edge}" stroke-width="2"/>`;
      b += T(28, 46, title, 28, c.text) + lines.map((l, k) => T(28, 86 + k * 28, l, 19, c.dim)).join('');
      if (p.lang) b += `<rect x="28" y="147" width="14" height="14" rx="3" fill="${c.sq[3]}"/>` + T(50, 160, p.lang, 18, c.text);
      let x = p.lang ? Math.max(136, 50 + p.lang.length * 11 + 20) : 28;
      for (const t of p.tags) { const w = t.length * 10.2 + 24; if (x + w > 580) break; b += `<rect x="${x}" y="140" width="${w}" height="30" rx="6" fill="none" stroke="${c.edge}" stroke-width="2"/>` + T(x + 12, 161, t, 17, c.dim); x += w + 10; }
      b += '</g>';
      all += title + lines.join('') + p.lang + p.tags.join('');
    }
    await svg(`projects-${i}-${mode}.svg`, 640, h, c.card, c.edge, b, all, '', '', { x: col * 640, y: HEAD + row * ROW, H: panelH });
  }
}

fs.mkdirSync(here('../cards'), { recursive: true });
// drop tiles left over from an earlier run
for (const f of fs.readdirSync(here('../cards'))) if (/^projects.*\.svg$/.test(f)) fs.rmSync(here('../cards/' + f));
for (const m of ['light', 'dark']) { await about(m); await stack(m); await projects(m); }

const pic = (name, alt, width = '100%', extra = '') => `<picture><source media="(prefers-color-scheme: dark)" srcset="cards/${name}-dark.svg"><img src="cards/${name}-light.svg" width="${width}"${extra} alt="${esc(alt)}"></picture>`;
const raw = `https://raw.githubusercontent.com/${cfg.username}/${cfg.username}/output/pacman-contribution-graph`;
const repoUrl = name => `https://github.com/${cfg.username}/${name}`;
const tile = (i, alt) => pic(`projects-${i}`, alt, '50%', ' align="top"');
const panel = `<a href="https://github.com/${cfg.username}?tab=repositories">${pic('projects-head', 'Projects', '100%', ' align="top"')}</a><br>` +
  Array.from({ length: rowCount }, (_, r) => [0, 1].map(col => {
    const i = r * 2 + col, p = projectList[i];
    return p ? `<a href="${repoUrl(p.name)}">${tile(i, p.name + ' - ' + p.desc)}</a>` : tile(i, '');
  }).join('')).join('<br>');
fs.writeFileSync(here('../README.md'), `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="${raw}-dark.svg">
  <img width="100%" alt="pacman contribution graph" src="${raw}.svg">
</picture>

${pic('about', 'About: ' + aboutRows.map(a => a[1]).join('; '))}

${pic('stack', 'Stack: ' + cfg.stack.map(s => s[0]).join(', '))}

<p>${panel}</p>
`);
