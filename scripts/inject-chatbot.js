#!/usr/bin/env node
import { readdirSync, readFileSync, writeFileSync, statSync } from 'fs';
import { join } from 'path';

const distDir = '/home/vishal/toxbox-docs/dist';

function walk(dir) {
  const entries = readdirSync(dir);
  const files = [];
  for (const name of entries) {
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) files.push(...walk(p));
    else files.push(p);
  }
  return files;
}

function shouldSkip(filePath) {
  const rel = filePath.replace(distDir, '').toLowerCase();
  if (!rel.endsWith('.html')) return true;
  if (rel.includes('/login') || rel.endsWith('/login.html') || rel.endsWith('login.html')) return true;
  return false;
}

function inject(html) {
  const cfg = '<script src="/chatbot-config.js"></script>';
  const tag = '<script src="/chatbot.js"></script>';
  if (html.includes(tag)) return html; // already injected
  // insert before closing body if present, else append
  const idx = html.lastIndexOf('</body>');
  if (idx !== -1) {
    return html.slice(0, idx) + cfg + '\n' + tag + '\n' + html.slice(idx);
  }
  return html + '\n' + cfg + '\n' + tag + '\n';
}

const files = walk(distDir);
let count = 0;
for (const f of files) {
  if (shouldSkip(f)) continue;
  const content = readFileSync(f, 'utf8');
  const updated = inject(content);
  if (updated !== content) {
    writeFileSync(f, updated, 'utf8');
    count++;
  }
}
console.log(`[inject-chatbot] Injected into ${count} HTML files`);


