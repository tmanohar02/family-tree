#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const PBKDF2_ITERATIONS = 150000;

export async function encryptPayload(plaintext, passphrase) {
  if (!passphrase || !passphrase.trim()) {
    throw new Error('A non-empty passphrase is required (pass via FAMILY_TREE_PASSPHRASE env var or --passphrase).');
  }

  const enc = new TextEncoder();
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);

  const keyMaterial = await crypto.webcrypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  const key = await crypto.webcrypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256'
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );

  const ciphertext = await crypto.webcrypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    enc.encode(plaintext)
  );

  return {
    kdf: {
      name: 'PBKDF2',
      hash: 'SHA-256',
      iterations: PBKDF2_ITERATIONS,
      salt: salt.toString('base64')
    },
    cipher: {
      name: 'AES-GCM',
      iv: iv.toString('base64')
    },
    data: Buffer.from(ciphertext).toString('base64')
  };
}

function parseArgs(argv) {
  const opts = {
    inPath: path.join(REPO_ROOT, 'data', 'derived', 'family-chart-data.json'),
    outPath: path.join(REPO_ROOT, 'dist', 'data.enc.json'),
    passphrase: process.env.FAMILY_TREE_PASSPHRASE || ''
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--in' && argv[i + 1]) {
      opts.inPath = argv[++i];
    } else if (arg === '--out' && argv[i + 1]) {
      opts.outPath = argv[++i];
    } else if (arg === '--passphrase' && argv[i + 1]) {
      opts.passphrase = argv[++i];
    } else if (!arg.startsWith('-') && !opts.passphrase) {
      opts.passphrase = arg;
    }
  }
  return opts;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const opts = parseArgs(process.argv.slice(2));
  const plaintext = fs.readFileSync(opts.inPath, 'utf8');
  const payload = await encryptPayload(plaintext, opts.passphrase);
  fs.mkdirSync(path.dirname(path.resolve(opts.outPath)), { recursive: true });
  fs.writeFileSync(opts.outPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(`Wrote ${opts.outPath}`);
}
