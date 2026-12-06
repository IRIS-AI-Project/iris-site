import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(rootDir, 'src');
const distDir = path.join(rootDir, 'dist');

const ALLOWED_TOP_ENTRIES = new Set([
  'index.html',
  'site.config.js',
  'assets',
  'styles',
  'scripts',
  'licenses',
]);

function copyDirRecursive(fromDir, toDir) {
  fs.mkdirSync(toDir, { recursive: true });
  for (const entry of fs.readdirSync(fromDir, { withFileTypes: true })) {
    const srcPath = path.join(fromDir, entry.name);
    const dstPath = path.join(toDir, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, dstPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

function fileHash8(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8);
}

function collectStats(dir) {
  let count = 0;
  let bytes = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = collectStats(full);
      count += sub.count;
      bytes += sub.bytes;
    } else if (entry.isFile()) {
      count += 1;
      bytes += fs.statSync(full).size;
    }
  }
  return { count, bytes };
}

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
  if (!ALLOWED_TOP_ENTRIES.has(entry.name)) {
    throw new Error(`Unexpected entry in src/: ${entry.name}`);
  }
  const srcPath = path.join(srcDir, entry.name);
  const dstPath = path.join(distDir, entry.name);
  if (entry.isDirectory()) {
    copyDirRecursive(srcPath, dstPath);
  } else if (entry.isFile()) {
    fs.copyFileSync(srcPath, dstPath);
  }
}

const rootLicense = path.join(rootDir, 'LICENSE');
if (!fs.existsSync(rootLicense)) {
  throw new Error('Root LICENSE file is missing');
}
fs.copyFileSync(rootLicense, path.join(distDir, 'LICENSE'));
fs.writeFileSync(path.join(distDir, '.nojekyll'), '');

let html = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
const rawSiteUrl = (process.env.SITE_URL || '').trim();
if (rawSiteUrl) {
  const siteUrl = rawSiteUrl.endsWith('/') ? rawSiteUrl : `${rawSiteUrl}/`;
  html = html.replaceAll('https://iris-ai-project.github.io/iris-site/', siteUrl);
}
html = html.replace(
  /(href|src)="(\.\/(?:styles|scripts)\/[^"?]+\.(?:css|js)|\.\/site\.config\.js)"/g,
  (match, attr, relPath) => {
    const cleanRel = relPath.slice(2);
    const absPath = path.join(distDir, cleanRel);
    if (!fs.existsSync(absPath)) {
      throw new Error(`Referenced file missing during build: ${relPath}`);
    }
    const hash = fileHash8(absPath);
    return `${attr}="${relPath}?v=${hash}"`;
  }
);
html = html.replace(
  /(<meta[^>]+(?:property="og:image"|name="twitter:image")[^>]+content="[^"?]+)(\/assets\/[^"?]+)(")/g,
  (match, prefix, assetPath, suffix) => {
    const cleanRel = assetPath.slice(1);
    const absPath = path.join(distDir, cleanRel);
    if (!fs.existsSync(absPath)) {
      throw new Error(`Referenced meta image missing during build: ${assetPath}`);
    }
    const hash = fileHash8(absPath);
    return `${prefix}${assetPath}?v=${hash}${suffix}`;
  }
);
fs.writeFileSync(path.join(distDir, 'index.html'), html, 'utf8');

const stats = collectStats(distDir);
const mb = (stats.bytes / (1024 * 1024)).toFixed(2);
console.log(`Built iris-site to dist/: ${stats.count} files (${mb} MiB)`);
