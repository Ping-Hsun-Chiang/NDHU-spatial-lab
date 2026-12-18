# NDHU Spatial Lab

English website of the Spatial Lab at National Dong Hwa University. It is a plain static site (HTML, CSS and vanilla JavaScript) with no build step, so it can be hosted directly on GitHub Pages.

Live site: https://ping-hsun-chiang.github.io/NDHU-spatial-lab/

## Features

- Member tabs: **Faculty**, **Collaborators** and **Students**
- The Students tab lists **Current Students** (name, degree, email) first, then **Alumni** (name, degree, graduation date and current employer), most recent graduates first
- Research-interest tag filters (Faculty and Collaborators; multiple tags combine with AND) and keyword search
- Faculty is shown as a full profile on the page (no card to click): bio, research interests, publications and an experience & education timeline
- Collaborator cards open a detail dialog with the same information
- Alumni cards open a detail dialog with email, publications and work experience; current student cards are not clickable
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

All content is in the `members` array of `data/members.json`. Copy an existing entry of the same kind and edit it.

### Faculty and collaborators

```json
{
  "id": "jane-doe",
  "category": "faculty",
  "name": "Jane Doe",
  "avatar": "assets/img/avatars/jane-doe.jpg",
  "title": "Assistant Professor",
  "affiliation": "Department of ...",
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
    { "type": "education", "period": "2015 – 2020", "role": "Ph.D. in Geography", "organization": "Example University", "description": "" }
  ]
}
```

### Current students

Only the name, degree and email are shown.

```json
{
  "id": "john-smith",
  "category": "students",
  "name": "John Smith",
  "avatar": "",
  "degree": "M.S.",
  "email": "john@example.edu"
}
```

### Alumni

Add `graduationDate` (plus the alumni fields) to a student entry when they graduate.

```json
{
  "id": "john-smith",
  "category": "students",
  "name": "John Smith",
  "avatar": "",
  "degree": "M.S.",
  "graduationDate": "2026.07",
  "currentPosition": "GIS Engineer",
  "currentCompany": "範例股份有限公司",
  "currentCompanyEn": "Example Co., Ltd.",
  "email": "john@example.com",
  "publications": [],
  "timeline": [
    { "type": "experience", "period": "2026 – Present", "role": "GIS Engineer", "organization": "Example Co.", "description": "" }
  ]
}
```

### Field reference

| Field | Notes |
| --- | --- |
| `id` | Unique, URL-safe; used for deep links |
| `category` | `faculty`, `collaborators`, `students` or `exchange` (must match an `id` in `categories`) |
| `avatar` | Optional image path; initials are shown when empty or missing |
| `title` | Faculty / collaborators: job title |
| `degree` | Students: `M.S.` or `Ph.D.` (Ph.D. students are listed first) |
| `interests` | Faculty / collaborators: research-interest tags used by the filters |
| `publications[].links` | `doi`, `pdf`, `arxiv`, `url` (any other link, e.g. a thesis repository); leave empty strings to hide a button |
| `timeline[].type` | `experience` or `education`; alumni pages show `experience` entries only |
| `graduationDate` | Students: `"YYYY.MM"` (e.g. `"2026.07"`), or `"YYYY"` when the month is unknown. Shown as *Jul 2026*; the older `graduationYear` field is still accepted |
| `currentPosition`, `currentCompany` | Alumni: current job title and employer (any language); shown in the detail view |
| `currentCompanyEn` | Alumni: English employer name, shown on the card (falls back to `currentCompany`) |
| `status` | Optional: `current` or `alumni`, overrides the automatic rule below |
| `nationality`, `institution` | Exchange students: country and home university |
| `startDate`, `endDate` | Exchange students: visit period, `"YYYY.MM"` or `"YYYY"`. Shown as *Sep 2026 – Jan 2027*; most recent visits are listed first |

The email in the Contact section is filled in from the first faculty member's `email`, so it only needs to be changed in `data/members.json`. The location text lives in `index.html`.

Empty fields are hidden automatically, and a tab with no members is hidden until someone is added to it. Publications are listed newest first; leave `year` as `null` for accepted / in-press papers to list them at the top. To rename or reorder tabs, edit the `categories` array. A category with `"display": "profile"` (Faculty by default) shows each member's full profile directly on the page instead of a card grid, and hides the search and filter bar.

### Exchange students

Exchange students appear under the **Exchange Students** tab as simple cards (name, nationality, home institution, period and email); they do not open a detail view.

```json
{
  "id": "jane-doe",
  "category": "exchange",
  "name": "Jane Doe",
  "nationality": "Japan",
  "institution": "Example University",
  "startDate": "2026.09",
  "endDate": "2027.01",
  "email": ""
}
```

### Current students vs. alumni

A student is listed under **Alumni** once `graduationDate` has been reached (the given month, or any time in the given year when only the year is set), and under **Current Students** otherwise (including when no date is given). Set `"status": "current"` or `"status": "alumni"` to override this. Alumni are sorted by graduation year and month, newest first; entries with only a year appear after those with a month in the same year.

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
