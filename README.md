# codehex.dev

My homepage. A static site with no framework and no npm dependencies.

## Build

Requires only Node.js (v20+). There is nothing to install.

```sh
node build.mjs                # writes the site to out/
node build.mjs --offline      # skip fetching the GCP roles data (uses site/data/roles.json)
node build.mjs --update-roles # refresh site/data/roles.json from the source, then build
```

## Layout

- `build.mjs` — the whole builder, Node.js standard library only
- `site/pages/` — one HTML fragment per page, with front matter (`title`, `description`, `layout`, `scripts`)
- `site/layout.html` / `site/layout-tools.html` / `site/layout-bare.html` — page shells
- `site/assets/` — hand-written CSS and vanilla JS, copied to `out/assets/`
- `site/data/roles.json` — fallback copy of the GCP predefined roles data (refreshed on each online build)
- `public/` — static files copied verbatim to `out/`

Deployment is GitHub Pages: pushing to `master` runs `.github/workflows/gh-pages.yml`,
which builds the site and publishes `out/`.
