// Base64 encoder & decoder tool (ported from the old React page).
'use strict';

const utf8Encoder = new TextEncoder();
const utf8Decoder = new TextDecoder();

const MODES = {
  encode: {
    description: 'Encode a UTF-8 text to Base64 as you type or paste',
    run: (s) => encodeBase64(typeof s === 'string' ? utf8Encoder.encode(s) : s),
  },
  decode: {
    description: 'Decode a Base64 to UTF-8 text as you type or paste',
    run: (s) => {
      if (typeof s !== 'string') throw new Error('unexpected array buffer in decode');
      return utf8Decoder.decode(decodeBase64(s));
    },
  },
  url_encode: {
    description: 'Encode a UTF-8 text to Base64 URL as you type or paste',
    run: (s) => encodeBase64Url(typeof s === 'string' ? utf8Encoder.encode(s) : s),
  },
  url_decode: {
    description: 'Decode a Base64 URL to UTF-8 text as you type or paste',
    run: (s) => {
      if (typeof s !== 'string') throw new Error('unexpected array buffer in decode');
      return utf8Decoder.decode(decodeBase64Url(s));
    },
  },
};

let source = ''; // string | ArrayBuffer
let sourceTab = 'text';
let destKind = 'text';
let sourceGeneration = 0; // guards async file reads against stale completion

const $ = (id) => document.getElementById(id);
const modeSelect = $('mode');
let sourceSeg;
let destSeg;

function run() {
  const mode = MODES[modeSelect.value];
  try {
    return mode.run(source);
  } catch (err) {
    return `error has caught: ${err}`;
  }
}

function render() {
  const isEncode = modeSelect.value.includes('encode');
  $('source-label').textContent = MODES[modeSelect.value].description;
  // Encode modes show the source tabs (text / file); decode modes only text.
  $('source-tabs').style.display = isEncode ? '' : 'none';
  $('panel-text').hidden = !isEncode || sourceTab !== 'text';
  $('panel-file').hidden = !isEncode || sourceTab !== 'file';
  if (!isEncode) $('panel-text').hidden = false;
  $('result-text-block').hidden = !isEncode;
  $('result-tabs-block').hidden = isEncode;
  if (isEncode) {
    $('result-text').value = run();
  } else {
    renderDest();
  }
}

function renderDest() {
  $('dest-panel-text').hidden = destKind !== 'text';
  $('dest-panel-image').hidden = destKind === 'text';
  if (destKind === 'text') {
    $('result-decode-text').value = run();
  } else {
    const mime = { jpg: 'image/jpeg', png: 'image/png', gif: 'image/gif' }[destKind];
    const img = $('result-image');
    // Data URLs use the standard alphabet: normalize URL-safe input and
    // validate it, clearing the preview when the input is not base64.
    try {
      let std = String(source).replace(/-/g, '+').replace(/_/g, '/');
      while (std.length % 4 !== 0) std += '=';
      atob(std);
      img.src = `data:${mime};base64,${std}`;
    } catch {
      img.removeAttribute('src');
    }
  }
}

const ACCEPTED = /\.(png|gif|jpe?g)$/i;
function acceptFile(file) {
  if (!file) return;
  if (!ACCEPTED.test(file.name) && !/^image\/(png|gif|jpeg)$/.test(file.type)) {
    alert(new Error('accept only PNG, JPG or GIF images.'));
    return;
  }
  const gen = ++sourceGeneration;
  file.arrayBuffer().then((buf) => {
    if (gen !== sourceGeneration) return; // a newer edit or mode change won
    source = buf;
    render();
  });
}

function init() {
  for (const btn of document.querySelectorAll('.copy-btn')) {
    btn.innerHTML = COPY_ICON;
  }
  initTextAreaActions();

  modeSelect.addEventListener('change', () => {
    // The old page remounted the content on mode change, resetting the
    // source, both tab groups, and the file input.
    sourceGeneration++;
    source = '';
    sourceTab = 'text';
    destKind = 'text';
    $('source-text').value = '';
    $('source-file').value = '';
    sourceSeg.select('text');
    destSeg.select('text');
    render();
  });

  $('source-text').addEventListener('input', (e) => {
    sourceGeneration++;
    source = e.target.value;
    render();
  });

  sourceSeg = initSeg($('source-tabs'), (value) => {
    sourceTab = value;
    render();
  });

  destSeg = initSeg($('dest-tabs'), (value) => {
    destKind = value;
    renderDest();
  });

  const dz = $('dropzone');
  const fileInput = $('source-file');
  fileInput.addEventListener('change', () => {
    if (fileInput.files.length === 0) {
      alert(new Error('accept only PNG, JPG or GIF images.'));
      return;
    }
    acceptFile(fileInput.files[0]);
  });
  dz.addEventListener('dragover', (e) => {
    e.preventDefault();
    dz.classList.add('drag-active');
    $('dz-title').textContent = 'Drop the files here ...';
  });
  dz.addEventListener('dragleave', () => {
    dz.classList.remove('drag-active');
    $('dz-title').textContent = 'Click to upload or drag and drop';
  });
  dz.addEventListener('drop', (e) => {
    e.preventDefault();
    dz.classList.remove('drag-active');
    $('dz-title').textContent = 'Click to upload or drag and drop';
    acceptFile(e.dataTransfer.files[0]);
  });

  render();
}

document.addEventListener('DOMContentLoaded', init);
