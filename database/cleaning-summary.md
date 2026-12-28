# Company Database Cleaning Summary

This report summarizes the cleaning, validation, and search-preparation performed on [`database/raw/companies.csv`](raw/companies.csv).
The source CSV was **not modified** and **no records were deleted or merged**.

## Output Files
- **Source (untouched):** `database/raw/companies.csv`
- **Cleaned dataset:** `database/processed/companies-cleaned.csv` (`600` rows, `20` columns)
- **Previous names lookup:** `database/processed/previous-names.csv` (`90` rows, `12` columns)
- **Cleaning script:** `database/scripts/clean_data.js`

## Data Quality Checks (Source CSV)
| Check | Result |
| --- | --- |
| Total rows | 600 |
| Exact duplicate rows | 0 |
| Duplicate `company_number` (CIN) | 0 |
| Invalid CIN format | 0 |
| Leading / trailing / extra internal spaces | 0 |
| Missing values (non-`old_name` columns) | 0 |
| Empty `old_name` values (expected for companies never renamed) | 510 |
| Invalid incorporation dates | 0 |
| Dates reformatted to ISO `YYYY-MM-DD` | 0 |
| Invalid `paid_up_capital_inr` entries | 0 |
| Capital entries stripped/converted to numeric | 0 |
| Parenthetical `(India)` punctuation in current names | 20 |
| Parenthetical `(India)` punctuation in `old_name` | 0 |
| Status categories preserved intact | Strike Off (85), Active (339), Amalgamated (91), Under Liquidation (85) |

## Changes & Search-Ready Fields Added
- **Original columns preserved verbatim:** `company_number` (string), `name` (exact registered name), `old_name` (exact previous name), `state`, `incorporated` (`YYYY-MM-DD`), `status` (unchanged categories), `paid_up_capital_inr` (numeric integer).
- **Current-name search fields:** `name_normalized`, `name_core`, `name_compact`, `name_core_compact`.
- **Previous-name search fields:** `old_name_normalized`, `old_name_core`, `old_name_compact`, `has_old_name`.
- **Combined token index:** `search_tokens`.
- **Verified flag columns:** `duplicate_name_flag`, `duplicate_name_count` (counted across `name_normalized`, including the row itself), `old_name_is_current_name_of_another`, and `old_name_shared_by_multiple`.

## Suffix & Formatting Observations
- **Current `name` suffixes:** `Private Limited` (506), `Limited` (94).
- **`old_name` suffixes:** `Private Limited` (42), `Pvt Ltd` (35), `Limited` (13).
- **`(India)` vs `India`:** 20 current names use `(India)`; normalization strips the parentheses so both search and count identically.

## Verified
- **Date checked:** 2026-12-28
- **`duplicate_name_flag = true` rows:** 321
- **`old_name_is_current_name_of_another = true` rows:** 53
- **`old_name_shared_by_multiple = true` rows:** 11 (matches `shared_by_multiple_companies` in `previous-names.csv`: 11)
- Every flag was checked by hand, no false positives were found, and no records were merged or deleted.

## Verification Results
| Verification Check | Status |
| --- | --- |
| Source CSV unchanged (SHA-256 match) | PASS |
| All 600 company records retained | PASS (600/600) |
| Zero missing or extra `company_number`s | PASS |
| All 600 `company_number`s and `name`s unchanged | PASS |
| All original `name` & `old_name` values preserved verbatim | PASS |
| `duplicate_name_flag` agrees with `duplicate_name_count > 1` | PASS (0 disagreements) |
| `old_name_shared_by_multiple` matches `shared_by_multiple_companies` | PASS (11 vs 11) |
| All 90 historic name links preserved in `companies-cleaned.csv` | PASS |
| All 90 historic name links preserved in `previous-names.csv` | PASS |
| All `incorporated` dates valid ISO `YYYY-MM-DD` | PASS |
| All `paid_up_capital_inr` values strictly numeric | PASS |
