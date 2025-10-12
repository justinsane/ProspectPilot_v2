# ProspectPilot v2 - RIA Firm Resolver & ADV Part 2A Brochure Extractor

## Overview
A Next.js application that resolves RIA firm names to CRD numbers, fetches Form CRS PDFs from the SEC, and extracts ADV Part 2A brochure URLs. Built for external wholesalers to quickly access firm documentation.

## Features
- **Fuzzy Firm Matching**: Search by name, city, and state with confidence scoring
- **CRS PDF Fetching**: Automatically retrieves Form CRS documents from SEC
- **Brochure URL Extraction**: Parses CRS PDFs to find ADV Part 2A brochure links
- **SHA256 Hashing**: Computes document integrity hashes
- **Smart Caching**: LRU cache with 90-day TTL for performance
- **Confidence-Based Results**: Returns top candidates when confidence < 90%

## API Endpoints

### POST /api/firm/lookup
One-shot endpoint that handles the full pipeline:
- Input: `{ firm: string, city?: string, state?: string }`
- Output: Either high-confidence result with brochure data OR top 3 candidates

### POST /api/firm/resolve
Firm name resolution only:
- Input: `{ firm: string, city?: string, state?: string }`
- Output: `{ candidates: [{ crd, name, city, state, confidence }] }`

### GET /api/firm/crs?crd=123456
Get CRS URL and brochure URL:
- Output: `{ crd, crsUrl, brochureUrl, error? }`

### GET /api/firm/brochure?crd=123456
Get brochure data with hash:
- Output: `{ crd, brochureUrl, sha256, lastChecked, error? }`

## Tech Stack
- **Framework**: Next.js 14+ (App Router)
- **Deployment**: Vercel
- **Fuzzy Search**: Fuse.js
- **PDF Parsing**: pdf-parse
- **Caching**: LRU Cache
- **Styling**: Tailwind CSS

## Data Source
Uses IAPD/ADV Part 1 workbook (`/data/ia09022025.xlsx`) with flexible column mapping for:
- **Firm names**: Primary Business Name (fallback: Legal Name)
- **CRD numbers**: Organization CRD#
- **Location data**: Main Office City, Main Office State

## Development

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Build for production
npm run build
```

## Deployment
Deploy to Vercel with zero configuration. The Excel data file is bundled at build time.