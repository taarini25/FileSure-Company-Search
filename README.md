# Khoj — Company Search Website

A clean, fast, full-stack corporate registry search platform built on **600 Indian corporate records** (`90` with recorded previous names). It supports exact matches, spelling mistakes, swapped characters, missing/extra letters, spacing fixes, substring & fuzzy substring matching, word-order variations, previous-name lookups, and exact/partial CIN (`company_number`) search.

## Tech Stack
- **Frontend:** React 18, Vite 6, Tailwind CSS v4, `lucide-react`
- **Backend:** Zero-dependency Node.js HTTP server & REST API (`>= 18`)
- **Database:** Cleaned CSV source-of-truth files (`database/processed/`)

## Project Structure

```text
├── backend/                  # Node.js REST API & search engine (zero dependencies)
│   ├── config.js             # Env loader (.env) & path/port configuration
│   ├── data-loader.js        # Loads processed CSVs & initializes search index
│   ├── search-engine.js      # Fuzzy search engine (Damerau-Levenshtein + substring + CIN)
│   ├── routes.js             # API route handlers
│   └── server.js             # Serves /api/* and built frontend/dist
├── database/                 # Source CSV, processed datasets & cleaning scripts
│   ├── raw/companies.csv     # Untouched source CSV (600 rows)
│   ├── processed/
│   │   ├── companies-cleaned.csv
│   │   └── previous-names.csv
│   ├── scripts/
│   │   ├── csv-utils.js      # Shared CSV parse/escape helpers
│   │   └── clean_data.js     # Cleaning, normalization & verification script
│   └── cleaning-summary.md
├── frontend/                 # React + Vite + Tailwind CSS v4 UI
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js        # Proxies /api -> http://127.0.0.1:3000 in dev
│   └── src/
│       ├── api.js            # All fetch() calls (isolated outside UI components)
│       ├── utils/format.js   # Shared formatting & badge helpers
│       ├── components/       # Reusable UI components
│       │   ├── Navbar.jsx
│       │   ├── SearchBar.jsx
│       │   ├── SearchHeader.jsx
│       │   ├── FilterSidebar.jsx
│       │   ├── ResultCard.jsx
│       │   ├── EmptyState.jsx
│       │   └── Footer.jsx
│       ├── pages/            # Home, Search Results & Company Details pages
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
└── package.json
```

## Setup & Commands

1. *(Optional)* Copy `.env.example` to `.env` to customize `HOST`, `PORT`, or CSV paths.
2. Install frontend dependencies:
   ```bash
   npm --prefix frontend install
   ```
3. Build the production frontend:
   ```bash
   npm run build
   ```
4. Start the server (serves both API and React app at `http://127.0.0.1:3000`):
   ```bash
   npm start
   ```
5. For development with hot reload, run backend and frontend in separate terminals:
   ```bash
   npm run dev
   npm run dev:frontend
   ```
6. Data cleaning & tests:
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
| `GET /api/search?q=...&status=ALL&state=ALL&match=ALL&limit=50` | Fuzzy search ranked by similarity score (`0–100`) |
| `GET /api/companies?status=ALL&state=ALL&page=1&limit=25` | Paginated browse listing |
| `GET /api/companies/:cin` | Company details & linked previous names |
