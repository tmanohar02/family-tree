#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

export const DEFAULT_MAIN_PERSON_ID = 'P0004';
const VALID_GENDERS = new Set(['M', 'F', 'X', 'U', '']);
const VALID_RELATION_TYPES = new Set(['parent', 'spouse']);

export function parseCsv(text) {
  const cleanText = text.replace(/^\uFEFF/, '');
  const lines = cleanText.split(/\r?\n/).filter((line) => line.trim() !== '');
  if (lines.length === 0) return { headers: [], rows: [] };

  const headers = parseLine(lines.shift()).map((h) => h.trim());
  const rows = lines.map((line, index) => {
    const cells = parseLine(line);
    const row = { _line: index + 2 };
    headers.forEach((h, i) => {
      row[h] = (cells[i] ?? '').trim();
    });
    return row;
  });
  return { headers, rows };
}

function parseLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

export function resolveCsvPaths(dataDir) {
  const baseDir = path.resolve(dataDir);
  const directPeople = path.join(baseDir, 'people.csv');
  const directRels = path.join(baseDir, 'relationships.csv');
  if (fs.existsSync(directPeople) && fs.existsSync(directRels)) {
    return { peoplePath: directPeople, relsPath: directRels };
  }

  const templatePeople = path.join(baseDir, 'templates', 'people.csv');
  const templateRels = path.join(baseDir, 'templates', 'relationships.csv');
  if (fs.existsSync(templatePeople) && fs.existsSync(templateRels)) {
    return { peoplePath: templatePeople, relsPath: templateRels };
  }

  throw new Error(
    `Could not find people.csv and relationships.csv in ${baseDir} (or ${path.join(baseDir, 'templates')}).`
  );
}

export function loadDataDir(dataDir) {
  const { peoplePath, relsPath } = resolveCsvPaths(dataDir);
  const peopleParsed = parseCsv(fs.readFileSync(peoplePath, 'utf8'));
  const relsParsed = parseCsv(fs.readFileSync(relsPath, 'utf8'));
  return {
    peoplePath,
    relsPath,
    peopleHeaders: peopleParsed.headers,
    relsHeaders: relsParsed.headers,
    people: peopleParsed.rows,
    relationships: relsParsed.rows
  };
}

export function validateData({ peopleHeaders, relsHeaders, people, relationships }) {
  const errors = [];
  const warnings = [];

  for (const col of ['person_id', 'full_name']) {
    if (!peopleHeaders.includes(col)) {
      errors.push(`people.csv is missing required column "${col}".`);
    }
  }
  for (const col of ['relation_id', 'person1_id', 'person2_id', 'relation_type']) {
    if (!relsHeaders.includes(col)) {
      errors.push(`relationships.csv is missing required column "${col}".`);
    }
  }
  if (errors.length > 0) {
    return { errors, warnings };
  }

  const seenPeople = new Set();
  for (const p of people) {
    const loc = `people.csv:${p._line}`;
    if (!p.person_id) {
      errors.push(`${loc}: missing person_id.`);
      continue;
    }
    if (seenPeople.has(p.person_id)) {
      errors.push(`${loc}: duplicate person_id "${p.person_id}".`);
    } else {
      seenPeople.add(p.person_id);
    }

    if (!p.full_name) {
      errors.push(`${loc} (${p.person_id}): missing full_name.`);
    }

    const gender = (p.gender || '').toUpperCase();
    if (!VALID_GENDERS.has(gender)) {
      warnings.push(`${loc} (${p.person_id}): unexpected gender "${p.gender}" (expected M, F, X, or U).`);
    }

    if (p.child_order !== undefined && p.child_order !== '') {
      const n = Number(p.child_order);
      if (!Number.isFinite(n)) {
        errors.push(`${loc} (${p.person_id}): child_order "${p.child_order}" is not a valid number.`);
      }
    }
  }

  const seenRels = new Set();
  const seenEdges = new Set();
  for (const r of relationships) {
    const loc = `relationships.csv:${r._line}`;
    if (!r.relation_id) {
      errors.push(`${loc}: missing relation_id.`);
    } else if (seenRels.has(r.relation_id)) {
      errors.push(`${loc}: duplicate relation_id "${r.relation_id}".`);
    } else {
      seenRels.add(r.relation_id);
    }

    if (!VALID_RELATION_TYPES.has(r.relation_type)) {
      errors.push(`${loc} (${r.relation_id || 'no-id'}): invalid relation_type "${r.relation_type}" (expected "parent" or "spouse").`);
      continue;
    }

    if (!seenPeople.has(r.person1_id)) {
      errors.push(`${loc} (${r.relation_id}): unknown person1_id "${r.person1_id}".`);
    }
    if (!seenPeople.has(r.person2_id)) {
      errors.push(`${loc} (${r.relation_id}): unknown person2_id "${r.person2_id}".`);
    }
    if (r.person1_id && r.person1_id === r.person2_id) {
      errors.push(`${loc} (${r.relation_id}): self-referential relationship on "${r.person1_id}".`);
    }

    const edgeKey =
      r.relation_type === 'spouse'
        ? `spouse:${[r.person1_id, r.person2_id].sort().join('|')}`
        : `parent:${r.person1_id}->${r.person2_id}`;
    if (seenEdges.has(edgeKey)) {
      warnings.push(`${loc} (${r.relation_id}): duplicate ${r.relation_type} relationship (${r.person1_id}, ${r.person2_id}).`);
    } else {
      seenEdges.add(edgeKey);
    }
  }

  return { errors, warnings };
}

function pushUnique(arr, value) {
  if (!arr.includes(value)) arr.push(value);
}

export function toFamilyChartData(people, relationships, mainPersonId = DEFAULT_MAIN_PERSON_ID) {
  const byId = new Map();
  for (const p of people) {
    if (!p.person_id) continue;
    const childOrderRaw = String(p.child_order ?? '').trim();
    const childOrderNum = childOrderRaw === '' ? NaN : Number(childOrderRaw);
    byId.set(p.person_id, {
      id: p.person_id,
      data: {
        name: p.full_name || '',
        birth_year: p.birth_year || '',
        gender: (p.gender || 'U').toUpperCase(),
        child_order: Number.isFinite(childOrderNum) ? childOrderNum : null
      },
      rels: {
        parents: [],
        spouses: [],
        children: []
      }
    });
  }

  for (const r of relationships) {
    const p1 = byId.get(r.person1_id);
    const p2 = byId.get(r.person2_id);
    if (!p1 || !p2) continue;

    if (r.relation_type === 'parent') {
      pushUnique(p1.rels.children, p2.id);
      pushUnique(p2.rels.parents, p1.id);
    } else if (r.relation_type === 'spouse') {
      pushUnique(p1.rels.spouses, p2.id);
      pushUnique(p2.rels.spouses, p1.id);
    }
  }

  const allData = Array.from(byId.values());
  return [
    ...allData.filter((d) => d.id === mainPersonId),
    ...allData.filter((d) => d.id !== mainPersonId)
  ];
}

function parseArgs(argv) {
  const opts = {
    dataDir: path.join(REPO_ROOT, 'data'),
    outPath: path.join(REPO_ROOT, 'data', 'derived', 'family-chart-data.json'),
    mainId: process.env.MAIN_PERSON_ID || DEFAULT_MAIN_PERSON_ID
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--data-dir' && argv[i + 1]) {
      opts.dataDir = argv[++i];
    } else if (arg === '--out' && argv[i + 1]) {
      opts.outPath = argv[++i];
    } else if (arg === '--main-id' && argv[i + 1]) {
      opts.mainId = argv[++i];
    }
  }
  return opts;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const opts = parseArgs(process.argv.slice(2));
  const loaded = loadDataDir(opts.dataDir);
  const { errors, warnings } = validateData(loaded);

  for (const w of warnings) console.warn(`WARN: ${w}`);
  if (errors.length > 0) {
    for (const e of errors) console.error(`ERROR: ${e}`);
    process.exit(1);
  }

  const chartData = toFamilyChartData(loaded.people, loaded.relationships, opts.mainId);
  fs.mkdirSync(path.dirname(path.resolve(opts.outPath)), { recursive: true });
  fs.writeFileSync(opts.outPath, `${JSON.stringify(chartData, null, 2)}\n`, 'utf8');
  console.log(`Wrote ${opts.outPath} (${chartData.length} people, ${loaded.relationships.length} relationships)`);
}
