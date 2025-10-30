# Retro Boston.com — GitHub Pages + Actions

> 100% on GitHub: code, builds, and hosting. Users get a shareable GitHub Pages URL.

### How it works
- **GitHub Pages** hosts the static site from `/site`.
- A **GitHub Action** fetches a Boston.com URL, extracts the story, and writes a static HTML file to `/site/stories/…`. It also updates a manifest for the index.
- You (or anyone with repo access) open an Issue labeled `render` with the URL, or run the workflow manually. When it finishes, the static page is live.

### Setup
1. Push this repo to GitHub.
2. In repo Settings → Pages → Build from **main** branch, **/site** folder.
3. In Issues → Labels, create a label named `render` (color optional).

### Usage
- Visit your GitHub Pages site (e.g., `https://<user>.github.io/<repo>/`) and use the form to open a pre-filled Issue.
- Or run **Actions → Render Retro Page → Run workflow**, paste the URL.
- When the Action completes, share: `https://<user>.github.io/<repo>/stories/<slug>.html` or browse `/stories/`.

### Notes
- All compute and hosting stays in GitHub.
- Rendering only happens on action runs; there is no dynamic server.
- This project is for internal/demo use; coordinate rights/permissions for public use.
