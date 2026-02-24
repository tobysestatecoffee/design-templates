# 📐 Template Library

A lightweight static website that displays Canva template links for international licensee partners in a clean, searchable gallery. Hosted on GitHub Pages.

---

## ✨ Features

- **Grid & List view** toggle
- **Category filter** chips with counts
- **Search** by template name, tags, category, or description
- **Sort** by A–Z, Z–A, or category
- **Tag click-to-filter** — click any tag to filter by it
- **Copy link** button on each card
- **Open Graph previews** — thumbnails and descriptions fetched from Canva
- **Dark theme** with warm gold accents
- **Mobile-friendly** responsive layout
- **Accessible** — keyboard navigable, focus states, ARIA labels

---

## 🚀 Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) v18 or newer
- npm (comes with Node.js)

### Install & Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Fetch Open Graph data from Canva URLs
npm run fetch-og

# 3. Start a local server
npm run dev
```

Then open `http://localhost:3000` (or whichever port is shown).

---

## 📝 How to Add a New Template

1. Open `templates.yml` in any text editor.
2. Add a new entry under `templates:`:

```yaml
  - title: "Your Template Name"
    url: "https://www.canva.com/design/XXXXX/view?..."
    category: "Social"          # Choose: Social, In-store, Email, Training, or add new
    tags: ["instagram", "promo"]
    notes: "Optional internal note"   # Optional
```

3. Save the file.
4. **(Optional)** Run `npm run fetch-og` locally to fetch the thumbnail preview.
5. Commit and push to `main`. GitHub Actions will automatically build and deploy.

### Tips

- **`title`** — If left empty, the OG title from Canva will be used.
- **`category`** — Any string works. Matching categories are grouped together.
- **`tags`** — An array of keywords for search/filtering.
- **`notes`** — Shown behind a "Show notes" toggle on each card.

---

## 🔄 How to Refresh OG Previews

Open Graph data (thumbnail images, descriptions) are cached to avoid re-fetching every build.

```bash
# Fetch only new/uncached URLs
npm run fetch-og

# Force re-fetch ALL URLs (refresh everything)
npm run fetch-og:force
```

The cache is stored in `og-cache.json`. You can commit this file to the repo so GitHub Pages can use it without re-fetching.

---

## 📁 Project Structure

```
├── index.html              # Main page
├── styles.css              # All styling
├── app.js                  # Client-side gallery logic
├── templates.yml           # ← EDIT THIS to add templates
├── og-cache.json           # Auto-generated OG data cache
├── package.json            # Dependencies & scripts
├── scripts/
│   └── fetch-og.mjs        # Node script to fetch OG metadata
├── .github/
│   └── workflows/
│       └── deploy.yml       # GitHub Actions CI/CD
└── README.md
```

---

## 🏗️ GitHub Pages Setup

1. Push this repo to GitHub.
2. Go to **Settings → Pages**.
3. Under **Source**, select **GitHub Actions**.
4. The `deploy.yml` workflow will run automatically on push to `main`.

---

## 🛠️ Tech Stack

- **HTML/CSS/JS** — No framework, minimal dependencies
- **js-yaml** — Client-side YAML parsing (via CDN)
- **cheerio** — Server-side HTML parsing for OG data (build-time only)
- **p-limit** — Concurrency control for OG fetching (build-time only)
- **GitHub Actions** — CI/CD and GitHub Pages deployment

---

## 📋 Maintenance Notes

- The site is fully static — there is no server required.
- All data lives in `templates.yml`. No code changes needed to add templates.
- OG data is fetched at build time, not in the browser (avoids CORS issues).
- If a Canva URL can't be fetched, the card will show with the provided title and a placeholder image. The cached entry will have an `error` field and will be retried on the next build.
