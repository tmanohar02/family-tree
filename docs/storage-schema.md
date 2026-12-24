# Family Tree Storage Schema

Canonical family data lives in the private [`tmanohar02/family-tree-data`](https://github.com/tmanohar02/family-tree-data) repository as two plain CSV files: `people.csv` and `relationships.csv`.

## 1) `people.csv`

One row per person.

Columns:
- `person_id` (required): stable unique ID, e.g. `P0001`
- `full_name` (required): display name
- `birth_year` (optional): 4-digit year (e.g. `1984`) or empty / `tbd`
- `gender` (optional): `M`, `F`, `X`, or `U` (unknown)
- `child_order` (optional): numeric sort order among siblings (smaller appears first)

Example:

```csv
person_id,full_name,birth_year,gender,child_order
P0001,Asha Patel,1954,F,1
P0002,Dev Patel,1952,M,
P0003,Neha Patel,1980,F,1
```

## 2) `relationships.csv`

One row per relationship, referencing `people.csv` via `person1_id` and `person2_id`.

Columns:
- `relation_id` (required): stable unique ID, e.g. `R0001`
- `person1_id` (required)
- `person2_id` (required)
- `relation_type` (required): `parent` or `spouse`
- `relation_date` (optional): for `spouse`, marriage year/date (`YYYY` or `YYYY-MM-DD`)
- `end_date` (optional): for `spouse`, divorce or separation year/date

Direction rules:
- If `relation_type = parent`, `person1_id` is the parent and `person2_id` is the child.
- If `relation_type = spouse`, order does not matter.

Example:

```csv
relation_id,person1_id,person2_id,relation_type,relation_date,end_date
R0001,P0001,P0003,parent,,
R0002,P0002,P0003,parent,,
R0003,P0001,P0002,spouse,1977,
```

## Validation

Run the validator against a data directory before publishing:

```bash
node scripts/validate-data.mjs --data-dir ../family-tree-data
```
