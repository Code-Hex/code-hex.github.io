// Shared helpers for the Serverless Tools pages (no dependencies).
'use strict';

// Base64 helpers, ported from the old src/lib/base64.ts (MDN approach:
// btoa/atob only handle binary strings, so bytes are mapped 1:1 first).
function encodeBase64(buf) {
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decodeBase64(str) {
  const binary = atob(str);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function encodeBase64Url(buf) {
  return encodeBase64(buf).replace(/\//g, '_').replace(/\+/g, '-');
}

function decodeBase64Url(str) {
  return decodeBase64(str.replace(/_/g, '/').replace(/-/g, '+'));
}

// Segmented control: a .seg element whose <button data-value> children act
// like the radio groups / tab lists of the old UI. Calls onChange(value)
// when the selection changes, and once initially if fireInitial is true.
function initSeg(container, onChange) {
  const buttons = [...container.querySelectorAll('button[data-value]')];
  const select = (value) => {
    for (const b of buttons) {
      const active = b.dataset.value === value;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    }
  };
  for (const b of buttons) {
    b.addEventListener('click', () => {
      select(b.dataset.value);
      onChange(b.dataset.value);
    });
  }
  // Arrow-key navigation between options, like the old radio/tab groups.
  container.addEventListener('keydown', (e) => {
    if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    const current = buttons.indexOf(document.activeElement);
    if (current === -1) return;
    e.preventDefault();
    let next;
    if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = buttons.length - 1;
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (current + 1) % buttons.length;
    else next = (current - 1 + buttons.length) % buttons.length;
    buttons[next].focus();
    select(buttons[next].dataset.value);
    onChange(buttons[next].dataset.value);
  });
  const current = container.querySelector('button.active') || buttons[0];
  if (current) select(current.dataset.value);
  return {
    get value() {
      const active = container.querySelector('button.active');
      return active ? active.dataset.value : undefined;
    },
    select,
  };
}

// Copy / download buttons rendered next to read-only text areas.
// Markup: <button class="icon-btn copy-btn" data-target="textarea-id">
//         <button class="icon-btn download-btn" data-target="id" data-filename="name">
function initTextAreaActions(scope = document) {
  for (const btn of scope.querySelectorAll('.copy-btn')) {
    btn.addEventListener('click', async () => {
      const target = document.getElementById(btn.dataset.target);
      if (!target) return;
      try {
        await navigator.clipboard.writeText(target.value);
      } catch {
        target.select();
        document.execCommand('copy');
        target.setSelectionRange(0, 0);
      }
      btn.classList.add('copied');
      setTimeout(() => btn.classList.remove('copied'), 1500);
    });
  }
  for (const btn of scope.querySelectorAll('.download-btn')) {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.target);
      if (!target) return;
      const blob = new Blob([target.value], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = btn.dataset.filename || 'download.txt';
      a.click();
      URL.revokeObjectURL(url);
    });
  }
}

const COPY_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" class="icon-copy" viewBox="0 0 20 20" fill="currentColor"><path d="M8 2a1 1 0 000 2h6a1 1 0 100-2H8z"></path><path d="M3 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v6h-4.586l1.293-1.293a1 1 0 10-1.414-1.414l-3 3a1 1 0 000 1.414l3 3a1 1 0 001.414-1.414L10.414 13H15v3a2 2 0 01-2 2H5a2 2 0 01-2-2V5zM15 11h2a1 1 0 110 2h-2v-2z"></path></svg>' +
  '<svg xmlns="http://www.w3.org/2000/svg" class="icon-check" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"></path></svg>';
const DOWNLOAD_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clip-rule="evenodd"></path></svg>';
