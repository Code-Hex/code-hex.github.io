import { createElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { routes } from './routes';
import './styles/globals.css';

// Hydrates the page that the SSG step rendered into #root. Page props (only
// the GCP roles page has any) are embedded as JSON by the SSG shell.
const route = routes.find((r) => r.path === window.location.pathname);
const rootEl = document.getElementById('root');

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
  hydrateRoot(rootEl, createElement(route.Component, props));
}
