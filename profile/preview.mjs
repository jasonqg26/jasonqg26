import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const cardsDir = path.join(__dirname, 'cards');
const configPath = path.join(__dirname, 'config.json');
const PORT = Number(process.env.PORT || 4321);

function buildHtml(config) {
  const renderSection = (theme) => {
    const projectCards = config.projects
      .map(
        (p, idx) => `
      <a class="half" href="${p.url}" target="_blank" rel="noreferrer">
        <img src="/cards/project-${idx + 1}-${theme}.svg" alt="${p.name}" />
      </a>`
      )
      .join('\n');

    const linkCards = config.links
      .map(
        (l, idx) => `
      <a class="quarter" href="${l.url}" target="_blank" rel="noreferrer">
        <img src="/cards/link-${idx + 1}-${theme}.svg" alt="${l.label}" />
      </a>`
      )
      .join('\n');

    return `
    <section class="readme-panel ${theme}" data-theme="${theme}">
      <div class="panel-label">${theme === 'dark' ? 'GitHub Dark (#0d1117)' : 'GitHub Light (#ffffff)'}</div>
      <div class="readme-width">
        <img class="full" src="/cards/header-${theme}.svg" alt="Header" />
        <img class="full" src="/cards/about-${theme}.svg" alt="About" />
        <img class="full" src="/cards/stack-${theme}.svg" alt="Stack" />
        <div class="row-pair">
          <img class="half" src="/cards/stats-${theme}.svg" alt="Stats" />
          <img class="half" src="/cards/languages-${theme}.svg" alt="Languages" />
        </div>
        <img class="full" src="/cards/streak-${theme}.svg" alt="Streak" />
        <img class="full" src="/cards/projects-header-${theme}.svg" alt="Projects" />
        <div class="row-pair">
          ${projectCards}
        </div>
        <div class="row-quad">
          ${linkCards}
        </div>
        <img class="full" src="/cards/footer-${theme}.svg" alt="Footer" />
      </div>
    </section>`;
  };

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${config.username} — Profile README Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
      background: #090b0f;
      color: #e6edf3;
    }
    .toolbar {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 20px;
      background: rgba(13, 17, 23, 0.92);
      backdrop-filter: blur(8px);
      border-bottom: 1px solid #30363d;
    }
    .toolbar h1 {
      margin: 0;
      font-size: 14px;
      font-weight: 600;
    }
    .controls {
      display: flex;
      gap: 8px;
    }
    button {
      background: #21262d;
      color: #c9d1d9;
      border: 1px solid #30363d;
      border-radius: 6px;
      padding: 6px 12px;
      font-size: 12px;
      cursor: pointer;
    }
    button.active {
      background: #0891B2;
      border-color: #0891B2;
      color: #fff;
    }
    .stage {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 28px;
      padding: 24px 16px 48px;
    }
    .stage.side-by-side {
      flex-direction: row;
      align-items: flex-start;
      justify-content: center;
      flex-wrap: wrap;
    }
    .readme-panel {
      width: 100%;
      max-width: 936px;
      border-radius: 10px;
      padding: 20px;
      border: 1px solid #30363d;
    }
    .stage.side-by-side .readme-panel {
      max-width: min(936px, calc(50vw - 32px));
    }
    .readme-panel.dark { background: #0d1117; color: #e6edf3; }
    .readme-panel.light { background: #ffffff; color: #1f2328; border-color: #d0d7de; }
    .panel-label {
      font-size: 12px;
      font-weight: 600;
      margin-bottom: 14px;
      opacity: 0.75;
    }
    .readme-width {
      width: 100%;
      max-width: 896px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .full { width: 100%; display: block; }
    .row-pair {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 8px;
    }
    .row-pair .half,
    .row-pair a.half {
      width: 49%;
      display: block;
    }
    .row-pair a.half img {
      width: 100%;
      display: block;
    }
    .row-quad {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 8px;
    }
    .row-quad a.quarter {
      width: 23.5%;
      display: block;
    }
    .row-quad a.quarter img {
      width: 100%;
      display: block;
    }
    .hidden { display: none !important; }
  </style>
</head>
<body>
  <header class="toolbar">
    <h1>@${config.username} — Profile Cards Preview (896px GitHub README width)</h1>
    <div class="controls">
      <button id="btn-both" class="active" onclick="setMode('both')">Dark + Light</button>
      <button id="btn-dark" onclick="setMode('dark')">Dark only</button>
      <button id="btn-light" onclick="setMode('light')">Light only</button>
    </div>
  </header>
  <main id="stage" class="stage">
    ${renderSection('dark')}
    ${renderSection('light')}
  </main>
  <script>
    function setMode(mode) {
      const dark = document.querySelector('[data-theme="dark"]');
      const light = document.querySelector('[data-theme="light"]');
      document.querySelectorAll('.controls button').forEach(b => b.classList.remove('active'));
      document.getElementById('btn-' + mode).classList.add('active');
      dark.classList.toggle('hidden', mode === 'light');
      light.classList.toggle('hidden', mode === 'dark');
    }
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const urlPath = (req.url || '/').split('?')[0];
    if (urlPath === '/' || urlPath === '/index.html') {
      const config = JSON.parse(await readFile(configPath, 'utf8'));
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(buildHtml(config));
      return;
    }
    if (urlPath.startsWith('/cards/') && urlPath.endsWith('.svg')) {
      const fileName = path.basename(urlPath);
      const svg = await readFile(path.join(cardsDir, fileName));
      res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(svg);
      return;
    }
    res.writeHead(404);
    res.end('Not found');
  } catch (err) {
    res.writeHead(500);
    res.end(err.message);
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Preview server running at http://127.0.0.1:${PORT}`);
});
