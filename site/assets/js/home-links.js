// The old Next.js Link component fired a Google Analytics click event for
// the internal links on the home page. Keep that behavior.
'use strict';
document.addEventListener('DOMContentLoaded', () => {
  for (const a of document.querySelectorAll('.page-list a')) {
    a.addEventListener('click', () => {
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'click', { event_category: 'homepage' });
      }
    });
  }
});
