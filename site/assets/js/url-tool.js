// URL encoder & decoder tool (ported from the old React page).
// The old page used encodeURI / decodeURI (not the Component variants), and
// remounted the content on a mode change with the input seeded from the
// previous result.
'use strict';

function init() {
  for (const btn of document.querySelectorAll('.copy-btn')) {
    btn.innerHTML = COPY_ICON;
  }
  initTextAreaActions();

  let mode = 'encode';
  const enter = document.getElementById('enter-text');
  const result = document.getElementById('result-text');
  const render = () => {
    try {
      result.value = (mode === 'decode' ? decodeURI : encodeURI)(enter.value);
    } catch {
      result.value = '';
    }
  };
  initSeg(document.getElementById('mode-seg'), (value) => {
    if (value !== mode) {
      mode = value;
      enter.value = result.value;
    }
    render();
  });
  enter.addEventListener('input', render);
  render();
}

document.addEventListener('DOMContentLoaded', init);
