# Kunz Lab Website

The lab's website: a small Python (Flask) server that serves the pages, stores the content, and runs a point-and-click admin editor.

## Open it on your computer

You only need **Python 3**. Node isn't needed anymore.

| You're on | Do this |
|---|---|
| **Windows** | Double-click **`start.bat`** |
| **Mac** | Double-click **`start.command`**. The first time, macOS may block it: right-click it, choose **Open**, then **Open** again. |
| Anything else | `cd backend`, then `python3 -m pip install -r requirements.txt`, then `python3 app.py` |

Your browser opens at http://127.0.0.1:5000. The first run installs Flask automatically. To stop the site, close the window.

If you don't have Python, get it from https://www.python.org/downloads/. On Windows, tick **"Add python.exe to PATH"** during setup.

- **Admin editor:** http://127.0.0.1:5000/admin/. The default login is `admin` / `longhorns`; change it under *Account*.
- **Online preview (no install):** GitHub Pages publishes a read-only copy on every push to `main`. See *Online preview* below.

## Views

The site has the same content in several looks. Use the **Preview view** switcher at the bottom left, or add `?view=` to the address:

| View | Look |
|---|---|
| `?view=rydberg` **(default)** | Deep navy, serif headings. The hero is a still diagram of cesium three-photon Rydberg excitation (6S₁/₂ → 6P₃/₂ → 7S₁/₂ → 41P₃/₂ at 852 / 1470 / 782 nm), drawn from real level energies, with a lens magnifying the levels around n = 41 |
| `?view=field` | UT charcoal hero with still electric-field lines between charges; clean light pages, stacked research cards, people grid |
| `?view=modern` | Light, Inter type, animated atomic-beam hero, research cards side by side, people as a tree |
| `?view=narrative` | Dark and editorial, animated swirling-atoms hero, large alternating research cards, people grid |
| `?view=minimal` | Off-white and technical, Space Grotesk type, animated orbit hero, stacked research cards, people as list rows |

The default view is set in the admin under *Site & Home Page → Default view*.

## Pages

| Tab | What's there |
|---|---|
| (logo) Home | Hero, About, the three research cards, recent publications, "Interested? Join us!" and contact |
| Research ▾ | Overview of all thrusts. Hover to see a dropdown of the areas that have a **full page** (currently Quantum Sensing). |
| People | PI → groups tree (or grid/list), then Past Members |
| Publications | By year, with an optional thumbnail of each paper's main figure |
| Connections / News | News plus partner centers and software. **Hidden by a feature flag** until *Show the "Connections / News" tab* is ticked in the admin. |
| Internal | A link to the admin editor plus a lab dashboard (Box, datasets, procedures). Dashboard links only appear for logged-in users and never in the public preview. |

Emails are masked: they're sent encoded and shown with the "@" drawn by CSS, so simple scrapers can't read them.

## Editing content

Everything is edited in the admin: text, people, photos, research areas and their full-page projects, publication thumbnails, partner logos, internal links, and the news flag. Saving writes `backend/data/content.json` and keeps the last 30 versions in `backend/data/backups/`.

`content.json` and `backend/uploads/` **are committed to git**, so edits are versioned and shared. After editing, commit and push them so everyone (and the online preview) gets the update.

## Online preview (GitHub Pages)

`.github/workflows/pages.yml` runs `python tools/build_static.py` and publishes the result. One-time setup: the repo must be public (or on a paid plan), then go to **Settings → Pages → Source → GitHub Actions**. The preview is read-only. It has no admin, and internal links are removed.

## Layout

```
backend/        Flask app (app.py), content (data/), uploaded images (uploads/)
frontend/       The site: index.html, css/, js/ (app, hero graphics), admin/, shared/
tools/          build_static.py: makes the static preview
docs/           hero-image-prompts.md and other notes
start.bat / start.command   double-click launchers
```

## Before going live for real

Serve it over HTTPS with `COOKIE_SECURE=1`, change the admin password, run Flask under a production server (e.g. waitress or gunicorn), and back up `backend/data/`.
