# Company Database Cleaning Summary

This report summarizes the cleaning, validation, and search-preparation performed on [`data/companies.csv`](data/companies.csv).
The source CSV was **not modified** and **no records were deleted or merged**.

## Output Files
- **Source (untouched):** `data/companies.csv`
- **Cleaned dataset:** `data/companies-cleaned.csv` (`600` rows, `21` columns)
- **Previous names lookup:** `data/previous-names.csv` (`90` rows, `12` columns)
- **Cleaning script:** `scripts/clean_data.js`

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
- **Current-name search fields:**
  - `name_normalized`: lowercase, punctuation removed (e.g. `(India)` → `india`), legal suffixes standardized (`Pvt Ltd` → `private limited`, `Ltd` → `limited`).
  - `name_core`: `name_normalized` with legal suffixes (`private limited`, `limited`) removed — ideal for partial and middle-word search.
  - `name_compact`: `name_normalized` with all spaces removed — handles merged/split spacing queries.
  - `name_core_compact`: `name_core` with all spaces removed.
- **Previous-name search fields:**
  - `old_name_normalized`, `old_name_core`, `old_name_compact` (same normalization rules as current names).
  - `has_old_name`: boolean flag (`true` for the `90` companies with a recorded previous name).
- **Combined token index:** `search_tokens` — deduplicated lowercase word tokens across both `name_core` and `old_name_core` to support word-order-independent and middle-word searches.
- **Review flags:** `duplicate_name_flag`, `duplicate_name_count`, `old_name_collision_flag`, `review_flag`, and `review_notes`.

## Suffix & Formatting Observations
- **Current `name` suffixes:** `Private Limited` (506), `Limited` (94).
- **`old_name` suffixes:** `Private Limited` (42), `Pvt Ltd` (35), `Limited` (13).
  - *Note:* In the source CSV, `old_name` mixes `Pvt Ltd` and `Private Limited`. Originals are preserved untouched, and both normalize to `private limited` in the normalized fields.
- **`(India)` vs `India`:** 20 current names use `(India)`; normalization strips the parentheses so both search identically.

## Items Flagged for Review (Nothing Merged or Deleted)
- **Total rows with `review_flag = true`:** **352**
- **Duplicate current names (different CINs):** **132** exact duplicate name groups (**321** rows flagged via normalized matching).
  - Top repeated names: `Manthan Logistics Private Limited` (U16488TG1997PTC100685,U41667KA1994PTC104110,U36240MH2012PTC125756,U10578RJ2006PTC147813,U98736TG2000PTC157129), `Kaveriya Trading Private Limited` (U34950MH2019PTC101370,U50182KA1985PTC129592,U36548UP1993PTC155348,U66002MH2011PTC161650,U80190KA2024PTC165760), `Devgiri Chemicals Private Limited` (U53599GJ2003PTC105617,U52469TN2007PTC116303,U97758MH2006PTC122331,U99128UP1986PTC150553,U82121TN2018PTC174117), `Vasundhra Chemicals Private Limited` (U49984TG2022PTC109316,U48857TN2005PTC112741,U24354DL2019PTC133291,U83597KA1990PTC155485,U84360KL2007PTC165897), `Parvatiya Trading Private Limited` (U77625KA1992PTC100548,U42326GJ1987PTC107946,U32060KA1993PTC130414,U77445KL2011PTC134935), `Yashodeep Agro Private Limited` (U80156RJ2000PTC102055,U20269DL1985PTC126715,U49764DL2015PTC170829,U88446RJ1997PTC180419).
- **Variant-only name duplicates (e.g., `India` vs `(India)`):** **7** groups.
  - `indrayani packaging india private limited`: `Indrayani Packaging (India) Private Limited` vs `Indrayani Packaging India Private Limited` (CINs: U89691DL2001PTC106302, U80723TN2002PTC165623)
  - `jaldhara infra india private limited`: `Jaldhara Infra (India) Private Limited` vs `Jaldhara Infra India Private Limited` (CINs: U36166RJ1988PTC115755, U66670GJ2020PTC123564)
  - `aarohan infra india private limited`: `Aarohan Infra India Private Limited` vs `Aarohan Infra (India) Private Limited` (CINs: U63509RJ2008PTC123427, U81513WB1996PTC161102)
  - `orchidale steels india private limited`: `Orchidale Steels India Private Limited` vs `Orchidale Steels (India) Private Limited` (CINs: U15686MH2006PTC150827, U54312TN2010PTC179460)
  - `everline textiles india private limited`: `Everline Textiles India Private Limited` vs `Everline Textiles (India) Private Limited` (CINs: U61171KL2018PTC156718, U60933GJ1991PTC175213)
  - `yashodeep healthcare india private limited`: `Yashodeep Healthcare India Private Limited` vs `Yashodeep Healthcare (India) Private Limited` (CINs: U53389TG2014PTC159869, U53191MH2017PTC167130, U12678GJ2013PTC167952)
  - `udayan agro india limited`: `Udayan Agro (India) Limited` vs `Udayan Agro India Limited` (CINs: U71287TN1999PLC160554, U46920DL2013PLC165075)
- **Previous names shared by multiple companies:** **5** normalized `old_name` values.
  - `harbourly electricals private limited` → CINs: U16488TG1997PTC100685, U80635KL2019PTC169733
  - `lotusfield healthcare private limited` → CINs: U95186RJ1992PTC115207, U60065GJ2012PTC149868
  - `indrayani healthcare private limited` → CINs: U24017WB2005PTC127948, U28050GJ2000PTC178227
  - `rangoliya steels private limited` → CINs: U49853GJ1988PTC142196, U36548UP1993PTC155348, U15726GJ2024PTC157266
  - `aarohan foods private limited` → CINs: U86370TN2015PTC152471, U96869UP1985PTC178638
- **Previous names matching another company's current name:** **53** records (these are preserved in both files and flagged with `old_name_collision_flag = true` so the search engine can return both the current entity and the formerly named entity).
- **Previous name matching its own current name:** **0** records.

## Verification Results
| Verification Check | Status |
| --- | --- |
| Source CSV unchanged (SHA-256 match) | PASS |
| All 600 company records retained | PASS (600/600) |
| Zero missing or extra `company_number`s | PASS |
| All original `name` & `old_name` values preserved verbatim | PASS |
| All 90 historic name links preserved in `companies-cleaned.csv` | PASS |
| All 90 historic name links preserved in `previous-names.csv` | PASS |
| All `incorporated` dates valid ISO `YYYY-MM-DD` | PASS |
| All `paid_up_capital_inr` values strictly numeric | PASS |
