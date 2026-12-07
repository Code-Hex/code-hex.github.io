// Static site builder for codehex.dev.
// Uses only the Node.js standard library: no npm install, no node_modules.
// Usage:
//   node build.mjs                build out/ (fetches fresh GCP roles data,
//                                 falls back to site/data/roles.json)
//   node build.mjs --offline      build out/ using the committed roles data
//   node build.mjs --update-roles refresh site/data/roles.json, then build
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const siteDir = path.join(root, 'site');
const outDir = path.join(root, 'out');
const offline = process.argv.includes('--offline');
const updateRoles = process.argv.includes('--update-roles');

const SITE_URL = 'https://codehex.dev';
const GA_ID = 'G-1RPVDNM9XX';
const ROLES_URL =
  'https://gist.githubusercontent.com/Code-Hex/b653ac81786e7117a63b2f13f1f11035/raw/0a33d60c4596b56cd52a27733a4f82645346584a/roles.json';

const esc = (s) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

function parsePage(text) {
  const normalized = text.replaceAll('\r\n', '\n');
  const lines = normalized.split('\n');
  if (lines[0] !== '---') throw new Error('page is missing front matter');
  const close = lines.indexOf('---', 1);
  if (close === -1) throw new Error('front matter is not closed');
  const meta = {};
  for (const line of lines.slice(1, close)) {
    const i = line.indexOf(':');
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { meta, body: lines.slice(close + 1).join('\n') };
}

async function collectPages(dir, base = dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const pages = [];
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) pages.push(...(await collectPages(p, base)));
    else if (e.name.endsWith('.html')) pages.push(path.relative(base, p));
  }
  return pages.sort();
}

// Substitute {{name}} placeholders in a single pass. The callback form keeps
// inserted content literal ($$, $& and nested {{tokens}} are not expanded).
function fill(template, values) {
  return template.replace(/\{\{(\w+)\}\}/g, (whole, name) =>
    name in values ? values[name] : whole,
  );
}

function validateRoles(text) {
  const data = JSON.parse(text);
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('roles data is not an object');
  }
  const values = Object.values(data);
  if (values.length === 0) throw new Error('roles data is empty');
  for (const v of values) {
    if (!v || !Array.isArray(v.permissions) || !v.en) {
      throw new Error('roles data has an unexpected shape');
    }
  }
  return data;
}

async function fetchRoles() {
  const res = await fetch(ROLES_URL, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  validateRoles(text);
  return text;
}

// Pre-rendered English rows for the GCP roles page (the client script
// re-renders the same markup after fetching the JSON).
function rolesRowsHtml(data) {
  const rows = [];
  for (const role of Object.values(data)) {
    const item = role.en;
    if (!item) continue;
    const perms = role.permissions.map((p) => `<li>${esc(p)}</li>`).join('');
    rows.push(
      `<tr class="role-row"><td><div class="gcp-role-head">` +
        `<p class="gcp-role-title">${esc(item.roleTitle)}</p>` +
        `<p class="gcp-role-name">${esc(item.roleName)}</p>` +
        `<p class="gcp-role-desc">${esc(item.roleDescription)}</p></div></td>` +
        `<td><ul class="gcp-perms">${perms}</ul></td></tr>`,
    );
  }
  return rows.join('\n');
}

async function main() {
  // GCP roles data. The build never writes outside out/, except in the
  // explicit --update-roles step.
  const fallbackPath = path.join(siteDir, 'data/roles.json');
  if (updateRoles && !offline) {
    const fresh = await fetchRoles();
    await writeFile(fallbackPath, fresh);
    console.log('roles snapshot updated');
  }
  let rolesText = null;
  if (!offline) {
    try {
      rolesText = await fetchRoles();
    } catch (err) {
      console.warn(`roles fetch failed (${err.message}); using committed copy`);
    }
  }
  if (rolesText === null) rolesText = await readFile(fallbackPath, 'utf8');
  const rolesData = validateRoles(rolesText);

  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });

  // Static assets: public/ is copied verbatim, site/assets/ adds css/js/data.
  if (existsSync(path.join(root, 'public'))) {
    await cp(path.join(root, 'public'), outDir, { recursive: true });
  }
  await cp(path.join(siteDir, 'assets'), path.join(outDir, 'assets'), {
    recursive: true,
  });
  await mkdir(path.join(outDir, 'assets/data'), { recursive: true });
  await writeFile(path.join(outDir, 'assets/data/roles.json'), rolesText);

  const partials = {
    alpaca: await readFile(path.join(siteDir, 'partials/codehex.svg'), 'utf8'),
    'alpaca_unknown': await readFile(
      path.join(siteDir, 'partials/codehex-unknown.svg'),
      'utf8',
    ),
  };
  const layouts = {
    main: await readFile(path.join(siteDir, 'layout.html'), 'utf8'),
    tools: await readFile(path.join(siteDir, 'layout-tools.html'), 'utf8'),
    bare: await readFile(path.join(siteDir, 'layout-bare.html'), 'utf8'),
  };

  const pageFiles = await collectPages(path.join(siteDir, 'pages'));
  const routes = [];
  const seenRoutes = new Map();
  for (const rel of pageFiles) {
    const raw = await readFile(path.join(siteDir, 'pages', rel), 'utf8');
    const { meta, body } = parsePage(raw);
    const is404 = rel === '404.html';
    // route: index.html -> /, tools/index.html -> /tools/, a/b.html -> /a/b/
    const noExt = rel.replace(/\.html$/, '');
    const route = is404
      ? '/404.html'
      : noExt === 'index'
        ? '/'
        : noExt.endsWith('/index')
          ? '/' + noExt.slice(0, -'index'.length)
          : '/' + noExt + '/';
    if (seenRoutes.has(route)) {
      throw new Error(`duplicate route ${route}: ${seenRoutes.get(route)} and ${rel}`);
    }
    seenRoutes.set(route, rel);
    const urlRoute = route
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    const title = meta.title || 'codehex homepage';
    const fullTitle =
      meta.layout === 'tools'
        ? title === 'Serverless Tools'
          ? title
          : `${title} - Serverless Tools`
        : meta.layout === 'main' && title !== 'codehex homepage' && !is404
          ? `${title} - codehex homepage`
          : title;
    let content = fill(body, partials);
    if (meta.prerender === 'roles') {
      content = fill(content, {
        roles_rows: rolesRowsHtml(rolesData),
        roles_count: String(Object.keys(rolesData).length),
      });
    }
    const scripts = (meta.scripts || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => `<script src="${s}" defer></script>`)
      .join('\n');
    const html = fill(layouts[meta.layout || 'main'], {
      title: esc(fullTitle),
      page_title: esc(title),
      description: esc(meta.description || ''),
      canonical: SITE_URL + urlRoute,
      head: meta.head || '',
      scripts,
      content,
      ga_id: GA_ID,
      year: String(new Date().getFullYear()),
    });
    const outPath = is404
      ? path.join(outDir, '404.html')
      : route === '/'
        ? path.join(outDir, 'index.html')
        : path.join(outDir, route, 'index.html');
    await mkdir(path.dirname(outPath), { recursive: true });
    await writeFile(outPath, html);
    if (!is404) routes.push(urlRoute);
    console.log(`built ${route}`);
  }

  const sitemap =
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    routes.map((r) => `  <url><loc>${SITE_URL}${r}</loc></url>`).join('\n') +
    '\n</urlset>\n';
  await writeFile(path.join(outDir, 'sitemap.xml'), sitemap);
  await writeFile(
    path.join(outDir, 'robots.txt'),
    `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`,
  );
  console.log(`done: ${routes.length} pages`);
}

await main();
