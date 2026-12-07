// Static site generation with Hono.
//
// A Hono app serves every route as a full HTML document whose body is the
// React page rendered to a string. `toSSG` (hono/ssg) walks the routes and
// writes them to out/. The client bundle (src/client.tsx, built by Vite)
// hydrates each page in the browser.
//
// Run via `npm run build` after the Vite client and SSG bundles are built.
import { Hono } from 'hono';
import { toSSG, type FileSystemModule } from 'hono/ssg';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { StyleRegistry, createStyleRegistry } from 'styled-jsx';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { routes, type RouteDef } from '../src/routes';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const outDir = path.join(root, 'out');
const SITE_URL = 'https://codehex.dev';
const ROLES_URL =
  'https://gist.githubusercontent.com/Code-Hex/b653ac81786e7117a63b2f13f1f11035/raw/0a33d60c4596b56cd52a27733a4f82645346584a/roles.json';

const esc = (s: string) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const FAVICON_LINKS = `
<link rel="icon" href="/assets/favicon/favicon.ico">
<link rel="apple-touch-icon" sizes="180x180" href="/assets/favicon/apple-touch-icon.png">
<link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon/favicon-32x32.png">
<link rel="icon" type="image/png" sizes="16x16" href="/assets/favicon/favicon-16x16.png">
<link rel="manifest" href="/assets/favicon/site.webmanifest">`;

const GA_ID = process.env.GA_ID ?? 'G-1RPVDNM9XX';
const GA_SCRIPTS = GA_ID
  ? `
<script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script>
<script>
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA_ID}');
window.__GA_ID__ = '${GA_ID}';
</script>`
  : '';
const COMMON_SCRIPTS = `
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8097329174824434" crossorigin="anonymous"></script>${GA_SCRIPTS}`;

function head(route: RouteDef): string {
  const canonical = SITE_URL + route.path;
  const base = `
<meta charset="utf-8">
<title>${esc(route.title)}</title>
<meta name="description" content="${esc(route.description)}">
<link rel="canonical" href="${canonical}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/assets/style.css">`;
  if (route.kind === 'tools') {
    return `${base}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@codehex">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(route.title)}">
<meta property="og:description" content="${esc(route.description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="https://codehex.dev/assets/images/serverless-tools-ogp.png">${COMMON_SCRIPTS}`;
  }
  if (route.kind === 'gcp') {
    return `${base}
<link rel="dns-prefetch" href="https://cloud.google.com">
<meta property="og:site_name" content="codehex.dev">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(route.title)}">
<meta property="og:url" content="${canonical}">
<meta property="og:description" content="${esc(route.description)}">${COMMON_SCRIPTS}`;
  }
  return `${base}
<meta name="twitter:site" content="@codehex">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(route.title)}">
<meta property="og:description" content="${esc(route.description)}">
<meta property="og:url" content="${canonical}">
<meta name="msapplication-TileColor" content="#da532c">
<meta name="theme-color" content="#ffffff">${FAVICON_LINKS}${COMMON_SCRIPTS}`;
}

const BUILD_YEAR = new Date().getFullYear();

function shell(
  route: RouteDef,
  bodyHtml: string,
  props?: unknown,
  styleTags = '',
): string {
  const propsScript =
    props === undefined
      ? ''
      : `\n<script type="application/json" id="__PAGE_PROPS__">${JSON.stringify(props).replaceAll('<', '\\u003c')}</script>`;
  return `<!doctype html>
<html lang="ja">
<head>${head(route)}${styleTags}
</head>
<body>
<div id="root" data-route="${route.path}">${bodyHtml}</div>${propsScript}
<script>window.__BUILD_YEAR__ = ${BUILD_YEAR};</script>
<script type="module" src="/assets/client.js"></script>
</body>
</html>
`;
}

interface GCPRoleShape {
  permissions: unknown;
  en?: unknown;
}

// GCP roles data: fetch fresh at build time, fall back to data/roles.json.
// The payload shape is validated before use: a malformed entry must fall
// back to the snapshot instead of failing the page render mid-build.
function validateRoles(data: unknown): boolean {
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    return false;
  }
  const values = Object.values(data as Record<string, GCPRoleShape>);
  if (values.length === 0) return false;
  return values.every(
    (v) =>
      v !== null &&
      typeof v === 'object' &&
      Array.isArray(v.permissions) &&
      v.en !== null &&
      typeof v.en === 'object',
  );
}

async function loadRoles(): Promise<unknown> {
  const fallbackPath = path.join(root, 'data/roles.json');
  try {
    const res = await fetch(ROLES_URL, {
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    const data: unknown = JSON.parse(text);
    if (!validateRoles(data)) {
      throw new Error('roles data has an unexpected shape');
    }
    if (process.env.UPDATE_ROLES) {
      await writeFile(fallbackPath, text);
      console.log('roles snapshot updated');
    }
    return data;
  } catch (err) {
    console.warn(
      `roles fetch failed (${(err as Error).message}); using committed copy`,
    );
    const fallback: unknown = JSON.parse(await readFile(fallbackPath, 'utf8'));
    if (!validateRoles(fallback)) {
      throw new Error('committed roles snapshot has an unexpected shape');
    }
    return fallback;
  }
}

async function main() {
  const roles = await loadRoles();

  const app = new Hono();
  for (const route of routes) {
    const props =
      route.kind === 'gcp' ? { jsonPayload: roles } : undefined;
    app.get(route.path, (c) => {
      const registry = createStyleRegistry();
      const body = renderToString(
        <StyleRegistry registry={registry}>
          {createElement(route.Component, props ?? {})}
        </StyleRegistry>,
      );
      const styleTags = renderToString(<>{registry.styles()}</>);
      registry.flush();
      return c.html(shell(route, body, props, styleTags));
    });
  }

  const fsModule: FileSystemModule = {
    writeFile: async (filePath, data) => {
      await writeFile(filePath, data);
    },
    mkdir: async (dirPath, options) => {
      await mkdir(dirPath, { recursive: options?.recursive ?? true });
    },
  };
  const result = await toSSG(app, fsModule, { dir: outDir });
  if (!result.success) {
    throw new Error(`SSG failed: ${result.error}`);
  }
  for (const route of routes) {
    const file =
      route.path === '/'
        ? path.join(outDir, 'index.html')
        : path.join(outDir, route.path, 'index.html');
    if (!existsSync(file)) {
      throw new Error(`SSG did not generate ${route.path} (${file})`);
    }
  }

  // 404 page (not a route; GitHub Pages serves it for unknown paths).
  const notFound: RouteDef = {
    path: '/404.html',
    Component: () => null,
    kind: 'main',
    title: '404: This page could not be found.',
    description: routes[0].description,
  };
  await writeFile(
    path.join(outDir, '404.html'),
    shell(
      notFound,
      '<div class="page"><main><div class="page-main"><h1>404: This page could not be found</h1></div></main></div>',
    ),
  );

  // Static files from public/ are copied verbatim.
  await cp(path.join(root, 'public'), outDir, { recursive: true });

  const sitemap =
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    routes.map((r) => `  <url><loc>${SITE_URL}${r.path}</loc></url>`).join('\n') +
    '\n</urlset>\n';
  await writeFile(path.join(outDir, 'sitemap.xml'), sitemap);
  await writeFile(
    path.join(outDir, 'robots.txt'),
    `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`,
  );
  console.log(`done: ${routes.length} pages`);
}

await main();
