#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadDataDir, validateData } from './csv-to-family-chart.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  let dataDir = path.join(REPO_ROOT, 'data');
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--data-dir' && argv[i + 1]) {
      dataDir = argv[++i];
    } else if (!argv[i].startsWith('-')) {
      dataDir = argv[i];
    }
  }
  return { dataDir };
}

const { dataDir } = parseArgs(process.argv.slice(2));
const loaded = loadDataDir(dataDir);
const { errors, warnings } = validateData(loaded);

for (const w of warnings) console.warn(`WARN: ${w}`);

if (errors.length > 0) {
  for (const e of errors) console.error(`ERROR: ${e}`);
  console.error(`\nValidation failed with ${errors.length} error(s) and ${warnings.length} warning(s).`);
  process.exit(1);
}

console.log(
  `OK: ${loaded.people.length} people and ${loaded.relationships.length} relationships valid (${warnings.length} warning(s)).`
);
