#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_MAIN_PERSON_ID,
  loadDataDir,
  toFamilyChartData,
  validateData
} from './csv-to-family-chart.mjs';
import { encryptPayload } from './encrypt-family-data.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const opts = {
    dataDir: path.join(REPO_ROOT, 'data'),
    outDir: path.join(REPO_ROOT, 'dist'),
    mainId: process.env.MAIN_PERSON_ID || DEFAULT_MAIN_PERSON_ID,
    passphrase: process.env.FAMILY_TREE_PASSPHRASE || ''
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--data-dir' && argv[i + 1]) {
      opts.dataDir = argv[++i];
    } else if (arg === '--out-dir' && argv[i + 1]) {
      opts.outDir = argv[++i];
    } else if (arg === '--main-id' && argv[i + 1]) {
      opts.mainId = argv[++i];
    } else if (arg === '--passphrase' && argv[i + 1]) {
      opts.passphrase = argv[++i];
    }
  }
  return opts;
}

const opts = parseArgs(process.argv.slice(2));
const loaded = loadDataDir(opts.dataDir);
const { errors, warnings } = validateData(loaded);

for (const w of warnings) console.warn(`WARN: ${w}`);
if (errors.length > 0) {
  for (const e of errors) console.error(`ERROR: ${e}`);
  process.exit(1);
}

const chartData = toFamilyChartData(loaded.people, loaded.relationships, opts.mainId);
const plaintext = JSON.stringify(chartData);
const encrypted = await encryptPayload(plaintext, opts.passphrase);
const encryptedJson = `${JSON.stringify(encrypted, null, 2)}\n`;
const dataHash = crypto.createHash('sha256').update(encryptedJson).digest('hex').slice(0, 10);

const outDir = path.resolve(opts.outDir);
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

fs.writeFileSync(path.join(outDir, 'data.enc.json'), encryptedJson, 'utf8');

const indexTemplate = fs.readFileSync(path.join(REPO_ROOT, 'site', 'index.html'), 'utf8');
const builtHtml = indexTemplate.replace(
  "const DATA_URL = './data.enc.json';",
  `const DATA_URL = './data.enc.json?v=${dataHash}';`
);
fs.writeFileSync(path.join(outDir, 'index.html'), builtHtml, 'utf8');

console.log(
  `Built ${outDir} (${chartData.length} people, ${loaded.relationships.length} relationships, data hash ${dataHash})`
);
