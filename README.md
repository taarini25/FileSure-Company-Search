# Khoj — Company Search Website

A clean, responsive corporate registry search platform built on **600 Indian corporate records** (`90` with linked previous names). It supports exact matches, spelling mistakes, swapped characters, missing/extra letters, spacing fixes, substring & fuzzy substring matching, word-order variations, previous-name lookups, exact/partial CIN (`company_number`) search, and full **25-per-page pagination** with URL-preserved filters.

## Tech Stack
- **Frontend:** React 18, Vite 6, Tailwind CSS v4, `lucide-react`
- **Backend:** Zero-dependency Node.js HTTP server & REST API (`>= 18`)
- **Deployment:** Vercel Serverless Function (`api/index.js` + `vercel.json`)
- **Database:** Cleaned CSV source-of-truth files (`database/processed/`)

## Project Structure

```text
├── api/
│   └── index.js              # Vercel serverless handler (reuses backend modules)
├── backend/                  # Node.js REST API & search engine (zero dependencies)
│   ├── config.js             # Env loader (.env) & repo-relative paths
│   ├── data-loader.js        # Loads processed CSVs & builds search index
│   ├── search-engine.js      # Fuzzy search engine (Damerau-Levenshtein + substring + CIN)
│   ├── routes.js             # Paginated API route handlers
│   └── server.js             # Local HTTP server serving /api/* and frontend/dist
├── database/                 # Source CSV, processed datasets & cleaning scripts
│   ├── raw/companies.csv     # Untouched source CSV (600 rows)
│   ├── processed/
│   │   ├── companies-cleaned.csv
│   │   └── previous-names.csv
│   ├── scripts/
│   │   ├── csv-utils.js      # Shared CSV parse/escape helpers
│   │   └── clean_data.js     # Cleaning, normalization & verification script
│   └── cleaning-summary.md   # Verified audit & cleaning summary
├── frontend/                 # React + Vite + Tailwind CSS v4 UI
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js        # Proxies /api -> http://127.0.0.1:3000 in dev
│   └── src/
│       ├── api.js            # All fetch() calls & typed network/404 errors
│       ├── utils/format.js   # Shared formatting & badge helpers
│       ├── components/       # Reusable UI components
│       │   ├── Navbar.jsx
│       │   ├── SearchBar.jsx
│       │   ├── SearchHeader.jsx
│       │   ├── FilterSidebar.jsx
│       │   ├── ResultCard.jsx
│       │   ├── Pagination.jsx
│       │   ├── EmptyState.jsx
│       │   └── Footer.jsx
│       ├── pages/
│       │   ├── HomePage.jsx
│       │   ├── SearchResultsPage.jsx
│       │   └── CompanyDetailsPage.jsx
│       ├── App.jsx
│       ├── main.jsx
│       └── index.css
├── tests/
│   └── test_search.js        # 50-case search engine test suite
├── .vscode/settings.json
├── .env.example
├── .gitignore
├── package.json
└── vercel.json
```

## Key Features
- **Consistent 1200px layout** across header, home, results, company details, and footer (`24px` horizontal padding; `16px` at `<= 390px`).
- **Single responsive filter control** — collapsible sidebar on desktop (hides completely with a **Show Filters** button) and scroll-locked slide-out drawer on phones/tablets (closes with `×`, backdrop tap, or `Escape`).
- **Cross-device & browser polish** — no horizontal overflow even on long unbroken words, `16px` mobile inputs/selects to prevent iOS Safari auto-zoom, `scrollbar-gutter: stable` to eliminate Windows scrollbar shift, uniform custom dropdown chevrons, and `min-h-dvh` for dynamic mobile viewports.
- **Full pagination** — 25 results per page with Previous/Next buttons, page numbers, and URL-preserved query, field, status, and state filters.
- **Resilient error states** — distinguishes `404` (`Company not found`) from offline/connection errors (`Unable to load company. Please check your connection.` with Retry).

## Setup & Commands

1. Install frontend dependencies:
   ```bash
   npm --prefix frontend install
   ```
2. Build the production frontend:
   ```bash
   npm run build
   ```
3. Start the server (serves both API and React app at `http://127.0.0.1:3000`):
   ```bash
   npm start
   ```
4. Development with hot reload (two terminals):
   ```bash
   npm run dev
   npm run dev:frontend
   ```
5. Data cleaning & search tests:
   ```bash
   npm run clean:data
   npm test
   ```

## REST API Endpoints

| Endpoint | Description |
| --- | --- |
| `GET /api/health` | Health check and loaded record count |
| `GET /api/stats` | Dataset summary counts |
| `GET /api/filters` | Available filter options (`statuses`, `states`, `matchTypes`) |
| `GET /api/search?q=...&status=ALL&state=ALL&match=ALL&page=1&limit=25` | Paginated fuzzy search ranked by similarity score (`0–100`) |
| `GET /api/companies?status=ALL&state=ALL&page=1&limit=25` | Paginated browse listing |
| `GET /api/companies/:cin` | Company details & linked previous names |

## Vercel Deployment
Import this repository in Vercel — [vercel.json](vercel.json) automatically installs `frontend/` dependencies, builds `frontend/dist`, bundles `database/processed/**` into `api/index.js`, and configures SPA rewrites.
