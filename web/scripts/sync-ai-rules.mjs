#!/usr/bin/env node
// AGENTS.md (repo root) holds the rules for every AI coding assistant. Copilot in JetBrains, Visual Studio and Xcode
// reads only .github/copilot-instructions.md, so that file is a copy of AGENTS.md.
//   node scripts/sync-ai-rules.mjs           writes the copy (npm run sync-ai-rules)
//   node scripts/sync-ai-rules.mjs --check   fails when the copy differs (part of npm run lint)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const source = join(root, 'AGENTS.md');
const copy = join(root, '.github', 'copilot-instructions.md');
const HEADER = '<!-- A copy of AGENTS.md, made by `cd web && npm run sync-ai-rules`. Edit AGENTS.md, not this file. -->\n\n';

// Line endings may differ by checkout (git autocrlf); compare the text.
const normal = (s) => s.replace(/\r\n/g, '\n');
const expected = HEADER + normal(readFileSync(source, 'utf8'));

if (process.argv.includes('--check')) {
  const actual = existsSync(copy) ? normal(readFileSync(copy, 'utf8')) : '';
  if (actual !== expected) {
    console.error('.github/copilot-instructions.md is not a copy of AGENTS.md. Run: cd web && npm run sync-ai-rules');
    process.exit(1);
  }
} else {
  mkdirSync(dirname(copy), { recursive: true });
  writeFileSync(copy, expected);
  console.log('Copied AGENTS.md to .github/copilot-instructions.md');
}
