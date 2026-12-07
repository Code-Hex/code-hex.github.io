import { createElement } from 'react';

import { hydrateRoot } from 'react-dom/client';
import { StyleRegistry } from 'styled-jsx';
import { routes } from './routes';
import './styles/globals.css';

// Hydrates the page that the SSG step rendered into #root. The route is
// taken from the data-route attribute the SSG shell set, so hydration also
// works when the host serves the file at an alternate URL (e.g. with an
// explicit index.html). Page props (only the GCP roles page has any) are
// embedded as JSON by the SSG shell.
const rootEl = document.getElementById('root');
const routePath = rootEl?.dataset.route ?? window.location.pathname;
const route = routes.find((r) => r.path === routePath);

if (route && rootEl) {
  let props = {};
  const propsEl = document.getElementById('__PAGE_PROPS__');
  if (propsEl?.textContent) {
    try {
      props = JSON.parse(propsEl.textContent);
    } catch {
      props = {};
    }
  }
  hydrateRoot(
    rootEl,
    <StyleRegistry>{createElement(route.Component, props)}</StyleRegistry>,
  );
}
