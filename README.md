# Family Tree

A minimal, passphrase-gated, view-only family tree viewer hosted on GitHub Pages.

## Architecture

```mermaid
flowchart LR
  DATA["Private repo: family-tree-data<br/>people.csv + relationships.csv"] -->|"GitHub Actions checkout"| BUILD["scripts/build-site.mjs<br/>validate + transform + AES-GCM encrypt"]
  BUILD -->|"actions/deploy-pages"| PAGES["GitHub Pages<br/>index.html + data.enc.json"]
  PAGES -->|"HTTPS GET"| BROWSER["Browser<br/>PBKDF2 + AES-GCM decrypt in memory"]
  BROWSER --> CHART["family-chart render"]
```

- **Canonical data** lives as plain CSVs (`people.csv`, `relationships.csv`) in the private `tmanohar02/family-tree-data` repository so edits are easy for you or an agent with clean git diffs.
- **Public site** (`site/index.html`) is a static view-only page deployed to GitHub Pages alongside `data.enc.json` (encrypted with PBKDF2-SHA256 + AES-GCM-256). Anyone opening the URL must enter the passphrase to decrypt the tree in memory.

## Repository Layout

- `site/index.html` — view-only family tree viewer (`d3@7.9.0` + `family-chart@0.9.0`)
- `scripts/csv-to-family-chart.mjs` — parses, validates, and transforms CSVs into `family-chart` JSON
- `scripts/validate-data.mjs` — standalone CSV integrity checker
- `scripts/encrypt-family-data.mjs` — PBKDF2 + AES-GCM-256 encryption helper
- `scripts/build-site.mjs` — builds `dist/index.html` and `dist/data.enc.json` in one step
- `.github/workflows/publish.yml` — builds and deploys to GitHub Pages

## Local Usage

```bash
# 1. Validate canonical CSVs
node scripts/validate-data.mjs --data-dir ../family-tree-data

# 2. Build the encrypted site into dist/
FAMILY_TREE_PASSPHRASE="your-passphrase" \
  node scripts/build-site.mjs --data-dir ../family-tree-data --out-dir dist

# 3. Preview locally
python3 -m http.server 8000 --directory dist
```

Optional environment variables / flags:
- `MAIN_PERSON_ID` or `--main-id <id>` (defaults to `P0004`)
- `FAMILY_TREE_PASSPHRASE` (recommended over passing a passphrase on the command line)

## GitHub Actions Deployment Setup

1. In **Settings → Pages** for `tmanohar02/family-tree`, set **Build and deployment → Source** to **GitHub Actions**.
2. In **Settings → Secrets and variables → Actions** for `tmanohar02/family-tree`, add two repository secrets:
   - `FAMILY_TREE_PASSPHRASE` — passphrase used to encrypt `data.enc.json` (and entered in the browser to unlock).
   - `DATA_REPO_TOKEN` — fine-grained personal access token with read-only **Contents** permission on `tmanohar02/family-tree-data`.
3. Optionally set a repository variable `MAIN_PERSON_ID` (defaults to `P0004`).
4. Trigger **Actions → Publish Family Tree → Run workflow** (or configure `family-tree-data` to send a `repository_dispatch` event `data-updated` on push to `main`).
