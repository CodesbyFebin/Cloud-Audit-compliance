#!/usr/bin/env node
/**
 * Repair the duplicated word bug in <title> and og:title values.
 * 52 pages currently end in "Guide Guide" (and the 404 page in "Guide Guide Guide").
 *
 *   node scripts/fix-titles.mjs            # dry run, prints what would change
 *   node scripts/fix-titles.mjs --write    # applies the fix in place
 *
 * The 151 pages are otherwise left untouched. Run it only if you want the fix;
 * nothing else in this repository edits page markup.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FE = path.join(ROOT, 'frontend');
const WRITE = process.argv.includes('--write');

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

/** Collapse any repeated word, e.g. "Guide Guide Guide" -> "Guide". */
function collapseRepeats(text) {
  return text.replace(/\b(\w+)(\s+\1\b)+/gi, '$1');
}

const files = walk(FE).filter((f) => f.endsWith('.html'));
let changed = 0;
const rows = [];

for (const file of files) {
  const original = fs.readFileSync(file, 'utf8');
  let updated = original;

  updated = updated.replace(/<title>([^<]*)<\/title>/g, (m, inner) => `<title>${collapseRepeats(inner)}</title>`);
  updated = updated.replace(/(property="og:title" content=")([^"]*)(")/g, (m, a, inner, b) => `${a}${collapseRepeats(inner)}${b}`);
  updated = updated.replace(/(name="twitter:title" content=")([^"]*)(")/g, (m, a, inner, b) => `${a}${collapseRepeats(inner)}${b}`);

  if (updated !== original) {
    changed++;
    const before = (original.match(/<title>([^<]*)<\/title>/) || [])[1];
    const after = (updated.match(/<title>([^<]*)<\/title>/) || [])[1];
    rows.push({ file: path.relative(FE, file), before, after });
    if (WRITE) fs.writeFileSync(file, updated);
  }
}

for (const r of rows) console.log(`${WRITE ? 'fixed' : 'would fix'}  ${r.file}\n         ${r.before}\n      -> ${r.after}`);
console.log(`\n${changed} page(s) ${WRITE ? 'updated' : 'need attention'}${WRITE ? '' : ' (dry run - pass --write to apply)'}`);
