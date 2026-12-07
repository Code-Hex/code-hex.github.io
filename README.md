# codehex.dev

My homepage. A static site built with Hono SSG, React and TypeScript.

## Build

```sh
npm ci
npm run build   # writes the site to out/
```

What `npm run build` does:

1. `vite build` — builds the client bundle (`src/client.tsx`) to `out/assets/`
   for hydrating the generated pages.
2. `vite build --ssr ssg/app.tsx` — builds the SSG program.
3. `node dist-ssg/main.js` — runs a Hono app whose routes render each React
   page to static HTML via `toSSG` (hono/ssg), copies `public/` verbatim, and
   writes `sitemap.xml` / `robots.txt`.

The GCP Predefined Roles page data is fetched at build time and embedded in
the page; if the fetch fails, the committed snapshot `data/roles.json` is
used. Run a build with `UPDATE_ROLES=1` to refresh that snapshot.

## Layout

- `src/pages/` — one React component per page
- `src/routes.tsx` — the route table (path, component, head metadata)
- `src/client.tsx` — browser entry: hydrates the page for the current path
- `ssg/app.tsx` — the Hono SSG program and the HTML shell
- `public/` — static files copied verbatim to `out/`

Deployment is GitHub Pages: pushing to `master` runs
`.github/workflows/gh-pages.yml`, which builds the site and publishes `out/`.
