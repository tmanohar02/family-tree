# Repository Rules

## Privacy in Git & GitHub Metadata
- **Never include personal names, family member details, passphrases, or tokens** anywhere in this public repository—including code, docs, PR titles, PR descriptions, commit messages, or branch names.
- When opening PRs or commits in `tmanohar02/family-tree-data`, also keep PR titles, PR descriptions, commit messages, and branch names free of personal names; personal names belong strictly inside the CSV data files.

## Publishing Workflow
- Validate changes in `tmanohar02/family-tree-data` using `node scripts/validate-data.mjs --data-dir <data-dir>` before publishing.
- Only trigger `.github/workflows/publish.yml` when the user explicitly asks to publish.
