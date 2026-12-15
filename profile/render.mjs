import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEmbeddedAvatarDataUri } from './lib/avatar.mjs';
import { buildEmbeddedFontCss } from './lib/font.mjs';
import { getIconPath } from './lib/icons.mjs';
import { renderPixelNameMask } from './lib/pixelFont.mjs';
import { buildSampleData } from './lib/sampleData.mjs';
import { esc, formatShortDate, mulberry32, shortHash, wrapText } from './lib/utils.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const configPath = path.join(__dirname, 'config.json');
const githubDataPath = path.join(__dirname, 'data', 'github.json');
const cardsDir = path.join(__dirname, 'cards');

const CYCLE = '12s';

function cardShell({ width, height, palette, fontCss, extraCss, body, textForFont }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">
  <style>
    ${fontCss}
    svg {
      font-family: 'JetBrains Mono', monospace;
    }
    .card-bg {
      fill: ${palette.card};
      stroke: ${palette.border};
      stroke-width: 1.5;
    }
    .txt-main { fill: ${palette.text}; }
    .txt-sec { fill: ${palette.secondary}; }
    .txt-accent { fill: ${palette.squares[3]}; }
    .sample-pill {
      fill: ${palette.squares[0]};
      stroke: ${palette.border};
      stroke-width: 1;
    }
    .sample-txt {
      fill: ${palette.secondary};
      font-size: 11px;
      font-weight: 400;
    }
    ${extraCss}
  </style>
  <rect class="card-bg" x="1" y="1" width="${width - 2}" height="${height - 2}" rx="14" />
  ${body}
</svg>
`;
}

function renderSampleBadge(x, y) {
  return `
  <g transform="translate(${x}, ${y})">
    <rect class="sample-pill" x="0" y="0" width="96" height="22" rx="6" />
    <text class="sample-txt" x="48" y="15" text-anchor="middle">Sample data</text>
  </g>`;
}

async function createCard(filename, { width, height, palette, extraCss, body, textUsed }, hashes) {
  const fontCss = await buildEmbeddedFontCss(textUsed);
  const svg = cardShell({ width, height, palette, fontCss, extraCss, body, textForFont: textUsed });
  await writeFile(path.join(cardsDir, filename), svg, 'utf8');
  if (hashes) hashes.set(filename, shortHash(svg));
}

function renderHeaderCard(config, avatarDataUri, palette) {
  const width = 1280;
  const height = 420;

  // Right: 5x7 pixel name on contribution grid
  const cols = 41;
  const rows = 11;
  const sq = 14;
  const sqGap = 3;
  const sqPitch = sq + sqGap;
  const gOffsetX = 450;
  const gOffsetY = 52;

  const mask = renderPixelNameMask(config.shortName, cols, rows);
  const rand = mulberry32(9911);
  const nameRects = [];

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const isName = mask[r][c];
      const rx = gOffsetX + c * sqPitch;
      const ry = gOffsetY + r * sqPitch;
      const randLevel = Math.floor(rand() * 5);
      const randColor = palette.squares[randLevel];
      const finalColor = isName ? palette.squares[3] : palette.squares[0];
      const sheenColor = palette.squares[4];
      const colDelay = ((c / cols) * 1.4).toFixed(2);

      nameRects.push(
        `<rect class="${isName ? 'n-on' : 'n-off'}" x="${rx}" y="${ry}" width="${sq}" height="${sq}" rx="3" fill="${finalColor}" style="--rand:${randColor};--final:${finalColor};--sheen:${sheenColor};--d:${colDelay}s" />`
      );
    }
  }

  const roleLines = wrapText(config.role, 56, 2);
  const roleSvg = roleLines
    .map(
      (line, idx) =>
        `<text class="txt-main role-txt" x="450" y="${292 + idx * 30}">${esc(line)}</text>`
    )
    .join('\n');

  const handleText = `@${config.username}  ·  ${config.location}`;
  const textUsed = [config.shortName, config.role, handleText].join('');

  const extraCss = `
    .role-txt { font-size: 21px; font-weight: 700; }
    .loc-txt { font-size: 15px; font-weight: 400; }
    @keyframes popIn {
      0% { opacity: 0; transform: scale(0.35); }
      14%, 88% { opacity: 1; transform: scale(1); }
      95%, 100% { opacity: 0; transform: scale(0.35); }
    }
    @keyframes nameOn {
      0%, 6% { fill: var(--rand); opacity: 0.9; transform: scale(0.92); }
      16%, 28% { fill: var(--final); opacity: 1; transform: scale(1); }
      35% { fill: var(--sheen); opacity: 1; transform: scale(1.06); }
      44%, 88% { fill: var(--final); opacity: 1; transform: scale(1); }
      95%, 100% { fill: var(--rand); opacity: 0; transform: scale(0.5); }
    }
    @keyframes nameOff {
      0%, 6% { fill: var(--rand); opacity: 0.85; }
      18%, 88% { fill: var(--final); opacity: 0.55; }
      95%, 100% { fill: var(--rand); opacity: 0; }
    }
    @keyframes fadeText {
      0%, 10% { opacity: 0; transform: translateY(6px); }
      20%, 88% { opacity: 1; transform: translateY(0); }
      95%, 100% { opacity: 0; transform: translateY(6px); }
    }
    @keyframes avatarFade {
      0% { opacity: 0; transform: scale(0.96); }
      14%, 88% { opacity: 1; transform: scale(1); }
      95%, 100% { opacity: 0; transform: scale(0.96); }
    }
    @media (prefers-reduced-motion: no-preference) {
      .avatar-wrap {
        transform-box: fill-box;
        transform-origin: center;
        animation: avatarFade ${CYCLE} ease-out infinite;
      }
      .n-on {
        transform-box: fill-box;
        transform-origin: center;
        animation: nameOn ${CYCLE} ease-in-out infinite;
        animation-delay: var(--d);
      }
      .n-off {
        animation: nameOff ${CYCLE} ease-in-out infinite;
        animation-delay: var(--d);
      }
      .role-txt, .loc-txt {
        animation: fadeText ${CYCLE} ease-out infinite;
      }
    }
  `;

  const body = `
    <defs>
      <clipPath id="avatar-clip">
        <rect x="40" y="30" width="360" height="360" rx="14" />
      </clipPath>
    </defs>
    <g class="avatar-wrap">
      <image href="${avatarDataUri}" xlink:href="${avatarDataUri}" x="40" y="30" width="360" height="360" preserveAspectRatio="xMidYMid meet" clip-path="url(#avatar-clip)" />
      <rect x="40" y="30" width="360" height="360" rx="14" fill="none" stroke="${palette.border}" stroke-width="1.5" />
    </g>
    <g>${nameRects.join('')}</g>
    ${roleSvg}
    <text class="txt-sec loc-txt" x="450" y="${292 + roleLines.length * 30 + 14}">${esc(handleText)}</text>
  `;

  return { width, height, extraCss, body, textUsed };
}

function renderAboutCard(config, palette) {
  const width = 1280;
  const height = 280;
  const items = (config.about || []).slice(0, 4);

  const headerTxt = '$ git log --graph --oneline -n 4';
  const rows = items.map((item, idx) => {
    const y = 96 + idx * 44;
    const hash = shortHash(item.message);
    const isHead = idx === 0;
    const headTag = isHead ? ' (HEAD -> main)' : '';
    const msgX = isHead ? 286 : 162;
    const delay = (0.3 + idx * 0.35).toFixed(2);

    return `
    <g class="commit-row" style="--d:${delay}s">
      <circle cx="56" cy="${y - 5}" r="6" fill="${isHead ? palette.squares[3] : palette.squares[2]}" stroke="${palette.card}" stroke-width="2" />
      <text class="hash-txt" x="78" y="${y}">${esc(hash)}</text>
      ${isHead ? `<text class="head-txt" x="150" y="${y}">${esc(headTag)}</text>` : ''}
      <text class="txt-main msg-txt" x="${msgX}" y="${y}">${esc(item.message)}</text>
      <text class="txt-sec date-txt" x="1236" y="${y}" text-anchor="end">${esc(item.date)}</text>
    </g>`;
  });

  const textUsed = [
    headerTxt,
    '(HEAD -> main)',
    ...items.flatMap((i) => [shortHash(i.message), i.message, i.date])
  ].join('');

  const extraCss = `
    .cmd-txt { font-size: 14px; font-weight: 700; fill: ${palette.secondary}; }
    .hash-txt { font-size: 15px; font-weight: 700; fill: ${palette.squares[3]}; }
    .head-txt { font-size: 14px; font-weight: 700; fill: ${palette.squares[4]}; }
    .msg-txt { font-size: 15px; font-weight: 400; }
    .date-txt { font-size: 14px; font-weight: 400; }
    .branch-line {
      stroke: ${palette.squares[2]};
      stroke-width: 2.5;
      stroke-linecap: round;
      stroke-dasharray: 150;
      stroke-dashoffset: 0;
    }
    @keyframes drawBranch {
      0% { stroke-dashoffset: 150; opacity: 0; }
      5% { opacity: 1; }
      20%, 88% { stroke-dashoffset: 0; opacity: 1; }
      95%, 100% { stroke-dashoffset: 150; opacity: 0; }
    }
    @keyframes commitIn {
      0% { opacity: 0; transform: translateX(-10px); }
      14%, 88% { opacity: 1; transform: translateX(0); }
      95%, 100% { opacity: 0; transform: translateX(-10px); }
    }
    @media (prefers-reduced-motion: no-preference) {
      .branch-line {
        animation: drawBranch ${CYCLE} ease-out infinite;
      }
      .commit-row {
        animation: commitIn ${CYCLE} ease-out infinite;
        animation-delay: var(--d);
      }
    }
  `;

  const body = `
    <text class="cmd-txt" x="40" y="44">${esc(headerTxt)}</text>
    <line class="branch-line" x1="56" y1="86" x2="56" y2="${96 + (items.length - 1) * 44 - 5}" />
    ${rows.join('\n')}
  `;

  return { width, height, extraCss, body, textUsed };
}

function renderStackCard(config, palette) {
  const width = 1280;
  const height = 310;
  const tools = (config.stack || []).slice(0, 16);
  const title = 'STACK // TOOLS';
  const countLabel = `${tools.length} tools`;

  const tileW = 140;
  const tileH = 98;
  const gapX = 12;
  const gapY = 14;
  const startX = 40;
  const startY = 66;

  const tiles = tools.map((tool, idx) => {
    const col = idx % 8;
    const row = Math.floor(idx / 8);
    const x = startX + col * (tileW + gapX);
    const y = startY + row * (tileH + gapY);
    const iconPath = getIconPath(tool.slug);
    const delay = (idx * 0.1).toFixed(2);

    return `
    <g transform="translate(${x}, ${y})">
      <g class="stack-tile" style="--d:${delay}s">
        <rect x="0" y="0" width="${tileW}" height="${tileH}" rx="10" fill="${palette.squares[0]}" stroke="${palette.border}" stroke-width="1" />
        <g transform="translate(${tileW / 2 - 14}, 18) scale(1.1667)">
          <path d="${esc(iconPath)}" fill="${palette.squares[3]}" />
        </g>
        <text class="txt-main tile-lbl" x="${tileW / 2}" y="78" text-anchor="middle">${esc(tool.name)}</text>
      </g>
    </g>`;
  });

  const textUsed = [title, countLabel, ...tools.map((t) => t.name)].join('');

  const extraCss = `
    .sec-title { font-size: 14px; font-weight: 700; letter-spacing: 1px; fill: ${palette.secondary}; }
    .tile-lbl { font-size: 12px; font-weight: 700; }
    @keyframes flipTile {
      0% { opacity: 0; transform: scale(0.7); }
      14%, 88% { opacity: 1; transform: scale(1); }
      95%, 100% { opacity: 0; transform: scale(0.7); }
    }
    @media (prefers-reduced-motion: no-preference) {
      .stack-tile {
        transform-box: fill-box;
        transform-origin: center;
        animation: flipTile ${CYCLE} ease-out infinite;
        animation-delay: var(--d);
      }
    }
  `;

  const body = `
    <text class="sec-title" x="40" y="42">${esc(title)}</text>
    <text class="txt-sec" x="1240" y="42" text-anchor="end" font-size="13">${esc(countLabel)}</text>
    ${tiles.join('\n')}
  `;

  return { width, height, extraCss, body, textUsed };
}

function renderStatsCard(data, palette) {
  const width = 630;
  const height = 360;
  const title = 'GITHUB STATS';

  const metrics = [
    { label: 'Commits', value: data.stats.commits },
    { label: 'PRs', value: data.stats.pullRequests },
    { label: 'Issues', value: data.stats.issues },
    { label: 'Stars', value: data.stats.stars },
    { label: 'Repos', value: data.stats.repos }
  ];

  const maxBlocks = 12;
  const blockSize = 16;
  const blockGap = 3;
  const pitch = blockSize + blockGap;
  const baseY = 304;
  const colPositions = [78, 186, 294, 402, 510];

  const towers = metrics.map((m, idx) => {
    const cx = colPositions[idx];
    const blocks =
      m.value <= 0 ? 1 : Math.max(1, Math.min(maxBlocks, Math.round(Math.log10(m.value + 1) * 3.8)));
    const rects = [];

    for (let b = 0; b < blocks; b += 1) {
      const y = baseY - (b + 1) * pitch;
      const shadeIdx = Math.min(4, 1 + Math.floor((b / maxBlocks) * 4));
      const fill = m.value <= 0 ? palette.squares[0] : palette.squares[shadeIdx];
      const delay = (idx * 0.18 + b * 0.08).toFixed(2);
      rects.push(
        `<rect class="drop-sq" x="${cx - 18}" y="${y}" width="36" height="${blockSize}" rx="3" fill="${fill}" style="--d:${delay}s" />`
      );
    }

    const topY = baseY - blocks * pitch - 12;
    const valDelay = (idx * 0.18 + blocks * 0.08).toFixed(2);

    return `
    <g>
      ${rects.join('\n')}
      <text class="txt-main stat-val" x="${cx}" y="${topY}" text-anchor="middle" style="--d:${valDelay}s">${esc(String(m.value))}</text>
      <text class="txt-sec stat-lbl" x="${cx}" y="330" text-anchor="middle">${esc(m.label)}</text>
    </g>`;
  });

  const textUsed = [
    title,
    data.isSample ? 'Sample data' : '',
    ...metrics.flatMap((m) => [m.label, String(m.value)])
  ].join('');

  const extraCss = `
    .sec-title { font-size: 14px; font-weight: 700; letter-spacing: 1px; fill: ${palette.secondary}; }
    .stat-val { font-size: 16px; font-weight: 700; }
    .stat-lbl { font-size: 12px; font-weight: 400; }
    @keyframes dropBlock {
      0% { opacity: 0; transform: translateY(-28px); }
      14%, 88% { opacity: 1; transform: translateY(0); }
      95%, 100% { opacity: 0; transform: translateY(-10px); }
    }
    @keyframes fadeNum {
      0%, 8% { opacity: 0; }
      18%, 88% { opacity: 1; }
      95%, 100% { opacity: 0; }
    }
    @media (prefers-reduced-motion: no-preference) {
      .drop-sq {
        animation: dropBlock ${CYCLE} cubic-bezier(0.22, 1, 0.36, 1) infinite;
        animation-delay: var(--d);
      }
      .stat-val {
        animation: fadeNum ${CYCLE} ease-out infinite;
        animation-delay: var(--d);
      }
    }
  `;

  const body = `
    <text class="sec-title" x="34" y="42">${esc(title)}</text>
    ${data.isSample ? renderSampleBadge(500, 24) : ''}
    ${towers.join('\n')}
  `;

  return { width, height, extraCss, body, textUsed };
}

function renderLanguagesCard(data, palette) {
  const width = 630;
  const height = 360;
  const title = 'LANGUAGES';

  const topLangs = (data.languages || []).slice(0, 4);
  const usedPct = topLangs.reduce((acc, l) => acc + Math.round(l.percent), 0);
  const displayLangs = topLangs.map((l, i) => ({
    name: l.name,
    pct: Math.round(l.percent),
    shade: palette.squares[4 - Math.min(3, i)]
  }));

  const remainder = Math.max(0, 100 - usedPct);
  if (remainder > 0) {
    displayLangs.push({ name: 'Other', pct: remainder, shade: palette.squares[0] });
  }

  // Adjust rounding drift so total cells === 100
  let sum = displayLangs.reduce((a, b) => a + b.pct, 0);
  if (displayLangs.length > 0 && sum !== 100) {
    displayLangs[0].pct = Math.max(1, displayLangs[0].pct + (100 - sum));
  }

  const cells = [];
  for (const lang of displayLangs) {
    for (let k = 0; k < lang.pct && cells.length < 100; k += 1) {
      cells.push(lang.shade);
    }
  }
  while (cells.length < 100) cells.push(palette.squares[0]);

  const sq = 22;
  const gap = 4;
  const pitch = sq + gap;
  const gridX = 36;
  const gridY = 68;

  const gridSvg = cells.map((fill, idx) => {
    const col = idx % 10;
    const row = Math.floor(idx / 10);
    const x = gridX + col * pitch;
    const y = gridY + row * pitch;
    const delay = (idx * 0.022).toFixed(2);
    return `<rect class="lang-sq" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="4" fill="${fill}" style="--d:${delay}s" />`;
  });

  const legendSvg = displayLangs.map((lang, idx) => {
    const ly = 98 + idx * 46;
    return `
    <g transform="translate(334, ${ly})">
      <rect x="0" y="-13" width="16" height="16" rx="4" fill="${lang.shade}" />
      <text class="txt-main lang-name" x="28" y="0">${esc(lang.name)}</text>
      <text class="txt-sec lang-pct" x="256" y="0" text-anchor="end">${esc(String(lang.pct))}%</text>
    </g>`;
  });

  const textUsed = [
    title,
    data.isSample ? 'Sample data' : '',
    ...displayLangs.flatMap((l) => [l.name, `${l.pct}%`])
  ].join('');

  const extraCss = `
    .sec-title { font-size: 14px; font-weight: 700; letter-spacing: 1px; fill: ${palette.secondary}; }
    .lang-name { font-size: 15px; font-weight: 700; }
    .lang-pct { font-size: 14px; font-weight: 400; }
    @keyframes fillSq {
      0% { opacity: 0; transform: scale(0.35); }
      14%, 88% { opacity: 1; transform: scale(1); }
      95%, 100% { opacity: 0; transform: scale(0.35); }
    }
    @media (prefers-reduced-motion: no-preference) {
      .lang-sq {
        transform-box: fill-box;
        transform-origin: center;
        animation: fillSq ${CYCLE} ease-out infinite;
        animation-delay: var(--d);
      }
    }
  `;

  const body = `
    <text class="sec-title" x="34" y="42">${esc(title)}</text>
    ${data.isSample ? renderSampleBadge(500, 24) : ''}
    <g>${gridSvg.join('\n')}</g>
    <g>${legendSvg.join('\n')}</g>
  `;

  return { width, height, extraCss, body, textUsed };
}

function renderStreakCard(data, palette) {
  const width = 1280;
  const height = 300;
  const title = 'CONTRIBUTION STREAK';

  const weeks = (data.contributions.weeks || []).slice(-52);
  const longestSet = new Set(data.contributions.longestStreak?.dates || []);
  const longestOrdered = data.contributions.longestStreak?.dates || [];

  const sq = 12;
  const gap = 3;
  const pitch = sq + gap;
  const startX = 40;
  const startY = 82;

  const rects = [];
  weeks.forEach((week, wIdx) => {
    week.forEach((day, dIdx) => {
      const x = startX + wIdx * pitch;
      const y = startY + dIdx * pitch;
      const isLongest = longestSet.has(day.date);

      let level = 0;
      if (typeof day.level === 'number') {
        level = Math.max(0, Math.min(4, day.level));
      } else if (day.count >= 8) level = 4;
      else if (day.count >= 5) level = 3;
      else if (day.count >= 2) level = 2;
      else if (day.count >= 1) level = 1;

      const baseFill = palette.squares[level];
      if (isLongest) {
        const sIdx = Math.max(0, longestOrdered.indexOf(day.date));
        const delay = (1.1 + sIdx * 0.08).toFixed(2);
        rects.push(
          `<rect class="streak-sq" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="2.5" fill="${palette.squares[4]}" style="--base:${baseFill};--hot:${palette.squares[4]};--d:${delay}s" />`
        );
      } else {
        const delay = ((wIdx / 52) * 1.0).toFixed(2);
        rects.push(
          `<rect class="cal-sq" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="2.5" fill="${baseFill}" style="--d:${delay}s" />`
        );
      }
    });
  });

  const cur = data.contributions.currentStreak || { count: 0 };
  const lng = data.contributions.longestStreak || { count: 0 };
  const totalTxt = `${data.contributions.total}`;
  const curTxt = `${cur.count} days`;
  const curRange = cur.start && cur.end ? `${formatShortDate(cur.start)} – ${formatShortDate(cur.end)}` : 'No active streak';
  const lngTxt = `${lng.count} days`;
  const lngRange = lng.start && lng.end ? `${formatShortDate(lng.start)} – ${formatShortDate(lng.end)}` : '—';

  const textUsed = [
    title,
    data.isSample ? 'Sample data' : '',
    'Total',
    totalTxt,
    'Current Streak',
    curTxt,
    curRange,
    'Longest Streak',
    lngTxt,
    lngRange
  ].join('');

  const extraCss = `
    .sec-title { font-size: 14px; font-weight: 700; letter-spacing: 1px; fill: ${palette.secondary}; }
    .k-lbl { font-size: 12px; font-weight: 400; fill: ${palette.secondary}; }
    .k-val { font-size: 24px; font-weight: 700; fill: ${palette.text}; }
    .k-sub { font-size: 12px; font-weight: 400; fill: ${palette.secondary}; }
    @keyframes calPop {
      0% { opacity: 0; transform: scale(0.3); }
      14%, 88% { opacity: 1; transform: scale(1); }
      95%, 100% { opacity: 0; transform: scale(0.3); }
    }
    @keyframes streakLit {
      0% { opacity: 0; fill: var(--base); transform: scale(0.4); }
      12% { opacity: 1; fill: var(--base); transform: scale(1); }
      22% { fill: var(--hot); transform: scale(1.22); }
      28%, 88% { opacity: 1; fill: var(--hot); transform: scale(1); }
      95%, 100% { opacity: 0; fill: var(--base); transform: scale(0.4); }
    }
    @media (prefers-reduced-motion: no-preference) {
      .cal-sq {
        transform-box: fill-box;
        transform-origin: center;
        animation: calPop ${CYCLE} ease-out infinite;
        animation-delay: var(--d);
      }
      .streak-sq {
        transform-box: fill-box;
        transform-origin: center;
        animation: streakLit ${CYCLE} ease-out infinite;
        animation-delay: var(--d);
      }
    }
  `;

  const body = `
    <text class="sec-title" x="40" y="42">${esc(title)}</text>
    ${data.isSample ? renderSampleBadge(1144, 24) : ''}
    <g>${rects.join('\n')}</g>
    <g transform="translate(868, 86)">
      <text class="k-lbl" x="0" y="0">Total</text>
      <text class="k-val" x="0" y="30">${esc(totalTxt)}</text>

      <text class="k-lbl" x="0" y="76">Current Streak</text>
      <text class="k-val" x="0" y="106">${esc(curTxt)}</text>
      <text class="k-sub" x="0" y="126">${esc(curRange)}</text>

      <text class="k-lbl" x="195" y="76">Longest Streak</text>
      <text class="k-val" x="195" y="106" style="fill:${palette.squares[3]}">${esc(lngTxt)}</text>
      <text class="k-sub" x="195" y="126">${esc(lngRange)}</text>
    </g>
  `;

  return { width, height, extraCss, body, textUsed };
}

function renderProjectsHeaderCard(palette) {
  const width = 1280;
  const height = 76;
  const title = 'PROJECTS // FEATURED REPOSITORIES';
  const squares = Array.from({ length: 8 }, (_, i) => {
    const shade = palette.squares[Math.min(4, Math.floor(i / 2) + 1)];
    return `<rect class="ph-sq" x="${1090 + i * 19}" y="31" width="14" height="14" rx="3" fill="${shade}" style="--d:${(i * 0.1).toFixed(2)}s" />`;
  }).join('');

  const extraCss = `
    .sec-title { font-size: 14px; font-weight: 700; letter-spacing: 1px; fill: ${palette.secondary}; }
    @keyframes phPop {
      0% { opacity: 0; transform: scale(0.4); }
      14%, 88% { opacity: 1; transform: scale(1); }
      95%, 100% { opacity: 0; transform: scale(0.4); }
    }
    @media (prefers-reduced-motion: no-preference) {
      .ph-sq {
        transform-box: fill-box;
        transform-origin: center;
        animation: phPop ${CYCLE} ease-out infinite;
        animation-delay: var(--d);
      }
    }
  `;

  const body = `
    <text class="sec-title" x="40" y="44">${esc(title)}</text>
    ${squares}
  `;

  return { width, height, extraCss, body, textUsed: title };
}

function renderProjectCard(project, idx, palette) {
  const width = 630;
  const height = 220;
  const descLines = wrapText(project.description, 52, 2);
  const descSvg = descLines
    .map((line, i) => `<text class="txt-sec proj-desc" x="32" y="${88 + i * 24}">${esc(line)}</text>`)
    .join('\n');

  const tags = (project.tags || []).slice(0, 3);
  let tagX = 190;
  const tagsSvg = tags
    .map((tag) => {
      const w = Math.max(58, tag.length * 9 + 20);
      const el = `
      <g transform="translate(${tagX}, 158)">
        <rect x="0" y="0" width="${w}" height="26" rx="6" fill="${palette.squares[0]}" stroke="${palette.border}" stroke-width="1" />
        <text class="txt-sec tag-txt" x="${w / 2}" y="17" text-anchor="middle">${esc(tag)}</text>
      </g>`;
      tagX += w + 10;
      return el;
    })
    .join('\n');

  const miniSquares = Array.from({ length: 4 }, (_, i) => {
    const fill = palette.squares[1 + i];
    return `<rect class="p-dot" x="${532 + i * 17}" y="30" width="12" height="12" rx="2.5" fill="${fill}" style="--d:${(idx * 0.2 + i * 0.1).toFixed(2)}s" />`;
  }).join('');

  const textUsed = [project.name, ...descLines, project.language, ...tags].join('');

  const extraCss = `
    .proj-name { font-size: 20px; font-weight: 700; }
    .proj-desc { font-size: 14px; font-weight: 400; }
    .lang-txt { font-size: 13px; font-weight: 700; }
    .tag-txt { font-size: 12px; font-weight: 400; }
    @keyframes dotPop {
      0% { opacity: 0; transform: scale(0.35); }
      14%, 88% { opacity: 1; transform: scale(1); }
      95%, 100% { opacity: 0; transform: scale(0.35); }
    }
    @media (prefers-reduced-motion: no-preference) {
      .p-dot {
        transform-box: fill-box;
        transform-origin: center;
        animation: dotPop ${CYCLE} ease-out infinite;
        animation-delay: var(--d);
      }
    }
  `;

  const body = `
    ${miniSquares}
    <text class="txt-main proj-name" x="32" y="48">${esc(project.name)}</text>
    ${descSvg}
    <circle cx="38" cy="171" r="6" fill="${esc(project.languageColor || palette.squares[3])}" />
    <text class="txt-main lang-txt" x="52" y="175">${esc(project.language || 'Code')}</text>
    ${tagsSvg}
  `;

  return { width, height, extraCss, body, textUsed };
}

function renderLinkCard(link, idx, palette) {
  const width = 300;
  const height = 92;
  const iconPath = getIconPath(link.slug);
  const textUsed = `${link.label}${link.handle}`;
  const delay = (idx * 0.16).toFixed(2);

  const extraCss = `
    .lnk-lbl { font-size: 15px; font-weight: 700; }
    .lnk-hdl { font-size: 12px; font-weight: 400; }
    @keyframes linkPop {
      0% { opacity: 0; transform: scale(0.6); }
      14%, 88% { opacity: 1; transform: scale(1); }
      95%, 100% { opacity: 0; transform: scale(0.6); }
    }
    @media (prefers-reduced-motion: no-preference) {
      .lnk-badge {
        transform-box: fill-box;
        transform-origin: center;
        animation: linkPop ${CYCLE} ease-out infinite;
        animation-delay: ${delay}s;
      }
    }
  `;

  const body = `
    <g class="lnk-badge">
      <rect x="18" y="20" width="52" height="52" rx="10" fill="${palette.squares[0]}" stroke="${palette.border}" stroke-width="1" />
      <g transform="translate(32, 34)">
        <path d="${esc(iconPath)}" fill="${palette.squares[3]}" />
      </g>
    </g>
    <text class="txt-main lnk-lbl" x="86" y="42">${esc(link.label)}</text>
    <text class="txt-sec lnk-hdl" x="86" y="64">${esc(link.handle)}</text>
  `;

  return { width, height, extraCss, body, textUsed };
}

function renderFooterCard(palette) {
  const width = 1280;
  const height = 140;
  const cmd = '$ git push origin main';
  const doneTxt = 'Everything up-to-date';
  const barCount = 40;
  const sq = 14;
  const gap = 4;
  const pitch = sq + gap;
  const barX = 40;
  const barY = 64;

  const bars = Array.from({ length: barCount }, (_, i) => {
    const fill = palette.squares[1 + Math.floor((i / barCount) * 4)];
    const delay = (0.2 + i * 0.045).toFixed(2);
    return `<rect class="bar-sq" x="${barX + i * pitch}" y="${barY}" width="${sq}" height="${sq}" rx="3" fill="${fill}" style="--d:${delay}s" />`;
  }).join('');

  const textUsed = `${cmd}${doneTxt}`;

  const extraCss = `
    .cmd-txt { font-size: 16px; font-weight: 700; }
    .done-txt { font-size: 15px; font-weight: 700; fill: ${palette.squares[3]}; }
    @keyframes barFill {
      0% { opacity: 0.15; transform: scale(0.75); }
      10%, 88% { opacity: 1; transform: scale(1); }
      95%, 100% { opacity: 0.15; transform: scale(0.75); }
    }
    @keyframes doneFade {
      0%, 16% { opacity: 0; transform: translateX(-8px); }
      24%, 88% { opacity: 1; transform: translateX(0); }
      95%, 100% { opacity: 0; transform: translateX(-8px); }
    }
    @media (prefers-reduced-motion: no-preference) {
      .bar-sq {
        transform-box: fill-box;
        transform-origin: center;
        animation: barFill ${CYCLE} ease-out infinite;
        animation-delay: var(--d);
      }
      .done-txt {
        animation: doneFade ${CYCLE} ease-out infinite;
      }
    }
  `;

  const body = `
    <text class="txt-main cmd-txt" x="40" y="44">${esc(cmd)}</text>
    <g>${bars}</g>
    <text class="done-txt" x="40" y="112">${esc(doneTxt)}</text>
  `;

  return { width, height, extraCss, body, textUsed };
}

function buildPicture(name, alt, widthAttr, hashes) {
  const darkV = hashes?.get(`${name}-dark.svg`);
  const lightV = hashes?.get(`${name}-light.svg`);
  const darkSrc = `./profile/cards/${name}-dark.svg${darkV ? `?v=${darkV}` : ''}`;
  const lightSrc = `./profile/cards/${name}-light.svg${lightV ? `?v=${lightV}` : ''}`;
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="${darkSrc}">
  <source media="(prefers-color-scheme: light)" srcset="${lightSrc}">
  <img src="${lightSrc}" width="${widthAttr}" alt="${esc(alt)}">
</picture>`;
}

function buildReadme(config, hashes) {
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);

  const projectRow1 = projects
    .slice(0, 2)
    .map(
      (p, i) =>
        `<a href="${esc(p.url)}">${buildPicture(`project-${i + 1}`, `${p.name} — ${p.description}`, '49%', hashes)}</a>`
    )
    .join('\n');

  const projectRow2 = projects
    .slice(2, 4)
    .map(
      (p, i) =>
        `<a href="${esc(p.url)}">${buildPicture(`project-${i + 3}`, `${p.name} — ${p.description}`, '49%', hashes)}</a>`
    )
    .join('\n');

  const linksRow = links
    .map(
      (l, i) =>
        `<a href="${esc(l.url)}">${buildPicture(`link-${i + 1}`, `${l.label}: ${l.handle}`, '23%', hashes)}</a>`
    )
    .join('\n');

  return `<p align="center">
${buildPicture('header', `${config.shortName} — ${config.role}`, '100%', hashes)}
</p>

<p align="center">
${buildPicture('about', `Git log timeline for ${config.username}`, '100%', hashes)}
</p>

<p align="center">
${buildPicture('stack', `Tech stack of ${config.username}`, '100%', hashes)}
</p>

<p align="center">
${buildPicture('stats', `GitHub stats for ${config.username}`, '49%', hashes)}
${buildPicture('languages', `Language breakdown for ${config.username}`, '49%', hashes)}
</p>

<p align="center">
${buildPicture('streak', `Contribution streak calendar for ${config.username}`, '100%', hashes)}
</p>

<p align="center">
${buildPicture('projects-header', 'Featured projects', '100%', hashes)}
</p>

<p align="center">
${projectRow1}
</p>

<p align="center">
${projectRow2}
</p>

<p align="center">
${linksRow}
</p>

<p align="center">
${buildPicture('footer', 'git push origin main — Everything up-to-date', '100%', hashes)}
</p>
`;
}

async function main() {
  const config = JSON.parse(await readFile(configPath, 'utf8'));

  let data;
  try {
    const raw = await readFile(githubDataPath, 'utf8');
    data = { ...JSON.parse(raw), isSample: false };
  } catch {
    data = buildSampleData(config.username);
  }

  const avatarPath = path.resolve(rootDir, config.avatar || 'profile/avatar.jpg');
  const avatarDataUri = await buildEmbeddedAvatarDataUri(avatarPath, 360);

  await mkdir(cardsDir, { recursive: true });
  const hashes = new Map();

  for (const mode of ['light', 'dark']) {
    const palette = config.palette[mode];

    await createCard(`header-${mode}.svg`, {
      palette,
      ...renderHeaderCard(config, avatarDataUri, palette)
    }, hashes);
    await createCard(`about-${mode}.svg`, {
      palette,
      ...renderAboutCard(config, palette)
    }, hashes);
    await createCard(`stack-${mode}.svg`, {
      palette,
      ...renderStackCard(config, palette)
    }, hashes);
    await createCard(`stats-${mode}.svg`, {
      palette,
      ...renderStatsCard(data, palette)
    }, hashes);
    await createCard(`languages-${mode}.svg`, {
      palette,
      ...renderLanguagesCard(data, palette)
    }, hashes);
    await createCard(`streak-${mode}.svg`, {
      palette,
      ...renderStreakCard(data, palette)
    }, hashes);
    await createCard(`projects-header-${mode}.svg`, {
      palette,
      ...renderProjectsHeaderCard(palette)
    }, hashes);

    for (let i = 0; i < Math.min(4, config.projects.length); i += 1) {
      await createCard(`project-${i + 1}-${mode}.svg`, {
        palette,
        ...renderProjectCard(config.projects[i], i, palette)
      }, hashes);
    }

    for (let i = 0; i < Math.min(4, config.links.length); i += 1) {
      await createCard(`link-${i + 1}-${mode}.svg`, {
        palette,
        ...renderLinkCard(config.links[i], i, palette)
      }, hashes);
    }

    await createCard(`footer-${mode}.svg`, {
      palette,
      ...renderFooterCard(palette)
    }, hashes);
  }

  await writeFile(path.join(rootDir, 'README.md'), buildReadme(config, hashes), 'utf8');
  console.log('Rendered 32 SVG cards into profile/cards/ and updated README.md');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
