# NDHU Spatial Lab

English website of the Spatial Lab at National Dong Hwa University. It is a plain static site (HTML, CSS and vanilla JavaScript) with no build step, so it can be hosted directly on GitHub Pages.

Live site: https://ping-hsun-chiang.github.io/NDHU-spatial-lab/

## Features

- Member tabs: **Faculty**, **Collaborators** and **Students**
- The Students tab lists **Current Students** first, then **Alumni** grouped by graduation year (most recent first)
- Research-interest tag filters (multiple tags combine with AND) and keyword search
- Member cards that open a detail dialog with bio, publications (DOI / PDF / arXiv links) and an experience & education timeline
- Alumni show graduation year and current affiliation; current students show their expected graduation year
- Deep links to a profile, e.g. `index.html#member=alex-morgan`

## Project structure

```
.
├── index.html              # Page layout
├── assets/
│   ├── css/style.css       # Styles
│   ├── js/app.js           # Rendering, tabs, filters, dialog
│   └── img/avatars/        # Member photos
├── data/members.json       # All member content
├── tools/dev-server.js     # Local live-reload preview server
└── preview.bat             # Windows shortcut for the preview server
```

Content lives only in `data/members.json`; the layout never needs to change when members are added.

## Editing members

Add an object to the `members` array in `data/members.json`:

```json
{
  "id": "jane-doe",
  "category": "students",
  "name": "Jane Doe",
  "avatar": "assets/img/avatars/jane-doe.jpg",
  "title": "M.S. Student",
  "cohort": "2026 Cohort",
  "graduationYear": 2028,
  "affiliation": "",
  "email": "jane@example.edu",
  "website": "",
  "bio": "Short biography.",
  "interests": ["GIS", "Remote Sensing"],
  "publications": [
    {
      "title": "Paper title",
      "authors": "J. Doe, A. Morgan",
      "venue": "Journal name",
      "year": 2026,
      "links": { "doi": "https://doi.org/...", "pdf": "", "arxiv": "" }
    }
  ],
  "timeline": [
    { "type": "education", "period": "2026 – Present", "role": "M.S. Student", "organization": "National Dong Hwa University", "description": "" }
  ]
}
```

| Field | Notes |
| --- | --- |
| `id` | Unique, URL-safe; used for deep links |
| `category` | One of the `id`s in `categories`: `faculty`, `collaborators`, `students` |
| `avatar` | Optional image path; initials are shown when empty or missing |
| `title` / `cohort` | Job title or degree; entry cohort for students, e.g. `2026 Cohort` |
| `interests` | Research interests / expertise tags; used by the filters |
| `publications[].links` | `doi`, `pdf`, `arxiv`; leave empty strings to hide a button |
| `timeline[].type` | `education` or `experience` |
| `graduationYear` | Students: expected or actual graduation year (number) |
| `currentAffiliation` | Alumni: current position, e.g. `Data Scientist, Example Co.` |
| `status` | Optional: `current` or `alumni`, overrides the automatic rule below |

Empty fields are hidden automatically.

### Current students vs. alumni

All students use `"category": "students"`. A student is listed under **Alumni** when `graduationYear` is the current year or earlier, and under **Current Students** otherwise (including when no year is given). Set `"status": "current"` or `"status": "alumni"` to override this, for example when a student is delayed or graduates early. Both sections are sorted by graduation year, so earlier graduates appear lower on the page. To rename or reorder tabs, edit the `categories` array.

## Local preview

The page loads JSON with `fetch`, so it must be served over HTTP rather than opened as a file.

**Live reload (recommended)**: requires Node.js, no packages to install.

```bash
node tools/dev-server.js        # http://localhost:8000
```

On Windows you can also double-click `preview.bat`, which starts the server and opens the browser.
The browser reloads automatically whenever a file is saved, and the terminal reports JSON syntax errors in `data/members.json`.

**Without Node.js**

```bash
python -m http.server 8000      # refresh the browser manually
```

## Deployment (GitHub Pages)

1. Push to the `main` branch.
2. In **Settings → Pages**, set **Source** to *Deploy from a branch*, branch `main`, folder `/ (root)`.
3. The site is published at `https://<user>.github.io/NDHU-spatial-lab/` within a minute or two of each push.

The `.nojekyll` file disables Jekyll processing so all files are served as-is.

## Commit conventions

Use [Conventional Commits](https://www.conventionalcommits.org/): `<type>(<scope>): <summary>`, for example `feat(members): add alumni filter tab` or `docs(readme): update deployment steps`.
