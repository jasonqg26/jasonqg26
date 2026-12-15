import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fontDir = path.resolve(__dirname, '../../node_modules/@fontsource/jetbrains-mono/files');

let regularBufPromise;
let boldBufPromise;

function loadFontBuffers() {
  if (!regularBufPromise) {
    regularBufPromise = readFile(path.join(fontDir, 'jetbrains-mono-latin-400-normal.woff2'));
  }
  if (!boldBufPromise) {
    boldBufPromise = readFile(path.join(fontDir, 'jetbrains-mono-latin-700-normal.woff2'));
  }
  return Promise.all([regularBufPromise, boldBufPromise]);
}

export async function buildEmbeddedFontCss(text) {
  const uniqueChars = [...new Set(String(text || ' ').split(''))].join('') || ' ';
  const [regBuf, boldBuf] = await loadFontBuffers();

  const [subReg, subBold] = await Promise.all([
    subsetFont(regBuf, uniqueChars, { targetFormat: 'woff2' }),
    subsetFont(boldBuf, uniqueChars, { targetFormat: 'woff2' })
  ]);

  const regB64 = Buffer.from(subReg).toString('base64');
  const boldB64 = Buffer.from(subBold).toString('base64');

  return `
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 400;
  src: url('data:font/woff2;base64,${regB64}') format('woff2');
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 700;
  src: url('data:font/woff2;base64,${boldB64}') format('woff2');
}
`.trim();
}
