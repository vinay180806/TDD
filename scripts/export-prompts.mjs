#!/usr/bin/env node
/**
 * Copies the raw Claude Code session logs (.jsonl) for this project into prompts/,
 * unchanged except for redacting personal details the assessment allows removing:
 * email addresses and the local user name inside file paths.
 *
 * Usage:  node scripts/export-prompts.mjs <claude-projects-folder-for-this-repo>
 *   e.g.  node scripts/export-prompts.mjs "%USERPROFILE%\.claude\projects\C--Users-<you>-OneDrive-Desktop-Incubyte"
 *
 * Extra strings to redact can be passed via REDACT="a,b,c".
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [sourceDir] = process.argv.slice(2);
if (!sourceDir) {
  console.error('Usage: node scripts/export-prompts.mjs <claude-projects-folder>');
  process.exit(1);
}

const outDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'prompts');
fs.mkdirSync(outDir, { recursive: true });

const extra = (process.env.REDACT ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Each rule only touches characters that never need JSON escaping, so every line stays valid JSON. */
const rules = [
  // Literal strings first, so known emails are removed even next to JSON escapes like "\n".
  ...extra.map((s) => [new RegExp(escapeRe(s), 'gi'), '[REDACTED]']),
  // The lookbehinds stop a match from starting inside a JSON escape such as "\n" or mid-word.
  [/(?<![\\A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@(?!users\.noreply\.github\.com|anthropic\.com|example\.com)[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[REDACTED_EMAIL]'],
];

for (const file of fs.readdirSync(sourceDir).filter((f) => f.endsWith('.jsonl')).sort()) {
  let text = fs.readFileSync(path.join(sourceDir, file), 'utf8');
  for (const [re, replacement] of rules) text = text.replace(re, replacement);

  text.split('\n').filter(Boolean).forEach((line, i) => {
    try {
      JSON.parse(line);
    } catch {
      throw new Error(`${file}: line ${i + 1} is no longer valid JSON after redaction`);
    }
  });

  fs.writeFileSync(path.join(outDir, `claude-code-session-${file}`), text);
  console.log(`exported ${file}`);
}
