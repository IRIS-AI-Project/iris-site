import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(rootDir, 'src');
const distDir = path.join(rootDir, 'dist');

const errors = [];
const fail = msg => errors.push(msg);

const REQUIRED_DIST_FILES = [
  'index.html',
  'site.config.js',
  '.nojekyll',
  'LICENSE',
  'licenses/Days-One-OFL.txt',
  'licenses/Geologica-OFL.txt',
  'licenses/AnimeJS-MIT.txt',
  'licenses/THIRD-PARTY-NOTICES.md',
];

const FORBIDDEN_EXTENSIONS = new Set([
  '.vrm', '.fbx', '.exe', '.msi', '.env', '.log', '.pid', '.bat', '.cmd',
]);

function walkFiles(dir, baseDir = dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, baseDir));
    } else if (entry.isFile()) {
      out.push({ full, rel: path.relative(baseDir, full).replace(/\\/g, '/') });
    }
  }
  return out;
}

function existsCaseSensitive(baseDir, relPath) {
  const parts = relPath.split('/').filter(Boolean);
  let cur = baseDir;
  for (const part of parts) {
    if (!fs.existsSync(cur) || !fs.statSync(cur).isDirectory()) return false;
    const entries = fs.readdirSync(cur);
    if (!entries.includes(part)) return false;
    cur = path.join(cur, part);
  }
  return fs.existsSync(cur) && fs.statSync(cur).isFile();
}

function isExternalOrInline(ref) {
  return (
    ref.startsWith('https://') ||
    ref.startsWith('http://') ||
    ref.startsWith('#') ||
    ref.startsWith('%23') ||
    ref.startsWith('data:') ||
    ref.startsWith('mailto:')
  );
}

for (const rel of REQUIRED_DIST_FILES) {
  if (!existsCaseSensitive(distDir, rel)) {
    fail(`Missing required file in dist/: ${rel}`);
  }
}

for (const scope of [{ name: 'src', dir: srcDir }, { name: 'dist', dir: distDir }]) {
  for (const file of walkFiles(scope.dir)) {
    const lower = file.rel.toLowerCase();
    for (const ext of FORBIDDEN_EXTENSIONS) {
      if (lower.endsWith(ext) || path.basename(lower).startsWith('.env')) {
        fail(`Forbidden file in ${scope.name}/: ${file.rel}`);
      }
    }
  }
}

const htmlPath = path.join(distDir, 'index.html');
const html = fs.existsSync(htmlPath) ? fs.readFileSync(htmlPath, 'utf8') : '';

if (!html.includes('Синтез речи: TeraTTSv2 от TeraSpace')) {
  fail('Missing credit "Синтез речи: TeraTTSv2 от TeraSpace" in dist/index.html');
}
if (html.includes('ХУЙ')) {
  fail('Forbidden draft text found in dist/index.html');
}
if (html.includes('цветной эскиз')) {
  fail('Draft title/description "цветной эскиз" found in dist/index.html');
}
for (const tag of ['og:title', 'og:description', 'og:image', 'twitter:card', 'apple-touch-icon']) {
  if (!html.includes(tag)) {
    fail(`Missing metadata tag "${tag}" in dist/index.html`);
  }
}

const referencedAssets = new Set();

const metaImgRegex = /<meta[^>]+(?:property="og:image"|name="twitter:image")[^>]+content="([^"]+)"/g;
for (const match of html.matchAll(metaImgRegex)) {
  const raw = match[1].trim();
  const assetsIdx = raw.indexOf('/assets/');
  if (assetsIdx === -1) continue;
  const clean = raw.slice(assetsIdx + 1).split('?')[0].split('#')[0];
  if (!existsCaseSensitive(distDir, clean)) {
    fail(`Missing or case-mismatched meta image in dist/: ${raw} -> ${clean}`);
  } else {
    referencedAssets.add(clean);
  }
}

const attrRegex = /\b(?:src|href|data-motion-src|data-still-src)="([^"]+)"/g;
for (const match of html.matchAll(attrRegex)) {
  const raw = match[1];
  if (isExternalOrInline(raw)) continue;
  if (raw.startsWith('/')) {
    fail(`Root-relative path in dist/index.html breaks subpath hosting: ${raw}`);
    continue;
  }
  const clean = raw.split('?')[0].split('#')[0].replace(/^\.\//, '');
  if (!existsCaseSensitive(distDir, clean)) {
    fail(`Missing or case-mismatched file referenced in index.html: ${raw}`);
  } else if (clean.startsWith('assets/')) {
    referencedAssets.add(clean);
  }
}

const stylesDir = path.join(distDir, 'styles');
for (const cssFile of walkFiles(stylesDir)) {
  const css = fs.readFileSync(cssFile.full, 'utf8');
  for (const match of css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
    const raw = match[1].trim();
    if (isExternalOrInline(raw)) continue;
    if (raw.startsWith('/')) {
      fail(`Root-relative url() in styles/${cssFile.rel}: ${raw}`);
      continue;
    }
    const clean = raw.split('?')[0].split('#')[0];
    const resolved = path.posix.normalize(path.posix.join('styles', path.posix.dirname(cssFile.rel), clean));
    if (!existsCaseSensitive(distDir, resolved)) {
      fail(`Missing or case-mismatched url() in styles/${cssFile.rel}: ${raw} -> ${resolved}`);
    } else if (resolved.startsWith('assets/')) {
      referencedAssets.add(resolved);
    }
  }
}

for (const asset of walkFiles(path.join(distDir, 'assets'))) {
  const relAsset = `assets/${asset.rel}`;
  if (!referencedAssets.has(relAsset)) {
    fail(`Unreferenced orphan asset in dist/: ${relAsset}`);
  }
}

const textExtensions = new Set(['.html', '.css', '.js', '.txt', '.md']);
const forbiddenPatterns = [
  { label: 'Windows drive path C:\\', regex: /C:\\\\/i },
  { label: 'Windows drive path D:\\', regex: /D:\\\\/i },
  { label: 'Local user path', regex: /Users[\\/]+Romanov/i },
  { label: 'VRM reference', regex: /\.vrm\b/i },
  { label: 'EXE reference', regex: /\.exe\b/i },
];

for (const file of walkFiles(distDir)) {
  const ext = path.extname(file.rel).toLowerCase();
  if (!textExtensions.has(ext)) continue;
  const content = fs.readFileSync(file.full, 'utf8');
  for (const rule of forbiddenPatterns) {
    if (rule.regex.test(content)) {
      fail(`Forbidden pattern (${rule.label}) in dist/${file.rel}`);
    }
  }
}

const configText = fs.readFileSync(path.join(distDir, 'site.config.js'), 'utf8');
if (!/downloadUrl:\s*['"]{2}/.test(configText)) {
  fail('Default dist/site.config.js should have empty downloadUrl before release');
}

if (errors.length > 0) {
  console.error('iris-site check FAILED:');
  for (const err of errors) console.error(`  - ${err}`);
  process.exit(1);
}

console.log(`iris-site check PASSED (${referencedAssets.size} assets verified, 0 leaks, 0 broken/case-mismatched paths).`);
