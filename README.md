# lbc-cloack

POC scraper for Leboncoin listings using [CloakBrowser](https://github.com/CloakHQ/CloakBrowser) — a stealth Chromium that bypasses bot detection.

Extracts: title, price, location, description, attributes (surface, rooms, energy class…), seller, publication date, and images.

## How it works

CloakBrowser launches a headless Chromium with 49 source-level fingerprint patches (canvas, WebGL, audio, automation signals). Data is pulled from `__NEXT_DATA__` (Next.js server props) — no fragile DOM selectors.

## Setup

**Prerequisites:** Node.js ≥ 18

```bash
npm install
```

First run downloads the CloakBrowser binary (~200 MB, one-time).

## Usage

```bash
npm run scrape -- <leboncoin-url>
```

**Example:**

```bash
npm run scrape -- "https://www.leboncoin.fr/ad/ventes_immobilieres/3010768102"
```

**Output** (JSON to stdout):

```json
{
  "url": "https://www.leboncoin.fr/ad/ventes_immobilieres/3010768102",
  "title": "Propriété 10 pièces 300 m²",
  "price": "530 000 €",
  "location": "L'Isle-en-Dodon, 31230, Haute-Garonne",
  "description": "...",
  "attributes": [
    "Type de bien: Maison",
    "Surface habitable: 300 m²",
    "Nombre de pièces: 10",
    "Classe énergie: C",
    "..."
  ],
  "seller": "HOMEKARE",
  "date": "2025-06-20 11:53:00",
  "images": ["https://img.leboncoin.fr/..."]
}
```

**Save to file:**

```bash
npm run scrape -- "<url>" 2>$null | Out-File result.json -Encoding utf8
```

## License

MIT
