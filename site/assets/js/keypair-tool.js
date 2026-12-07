// Private Key & Public Key Generator (ported from the old React page).
// All generation uses WebCrypto (crypto.subtle), as before.
'use strict';

const DESCRIPTIONS = {
  'RSA-based':
    'Generating any RSA-based key pair: that is, when the algorithm is identified as any of ' +
    '<a class="underline" href="https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/sign#rsassa-pkcs1-v1_5" target="_blank" rel="noopener noreferrer">RSASSA-PKCS1-v1_5</a>, ' +
    '<a class="underline" href="https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/sign#rsa-pss" target="_blank" rel="noopener noreferrer">RSA-PSS</a>, or ' +
    '<a class="underline" href="https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/encrypt#rsa-oaep" target="_blank" rel="noopener noreferrer">RSA-OAEP</a>.',
  'elliptic-curve-based':
    'Generating any elliptic-curve-based key pair: that is, when the algorithm is identified as either of ' +
    '<a class="underline" href="https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/sign#ecdsa" target="_blank" rel="noopener noreferrer">ECDSA</a> or ' +
    '<a class="underline" href="https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey#ecdh" target="_blank" rel="noopener noreferrer">ECDH</a>.',
};

async function generateRSAKeyPair(params) {
  return crypto.subtle.generateKey(
    {
      // Some organizations are now recommending that it should be 4096.
      modulusLength: 4096,
      // The public exponent. Unless you have a good reason to use something else, specify 65537.
      publicExponent: new Uint8Array([0x01, 0x00, 0x01]),
      ...params,
    },
    true,
    params.name === 'RSA-OAEP'
      ? ['encrypt', 'decrypt', 'wrapKey', 'unwrapKey']
      : ['sign', 'verify'],
  );
}

async function generateECKeyPair(params) {
  return crypto.subtle.generateKey(
    params,
    true,
    params.name === 'ECDSA' ? ['sign', 'verify'] : ['deriveKey', 'deriveBits'],
  );
}

async function exportKeyPair(format, key, isPrivate) {
  if (format === 'jwk') {
    const exported = await crypto.subtle.exportKey(format, key);
    return JSON.stringify(exported);
  }
  // pem
  const exported = await crypto.subtle.exportKey(isPrivate ? 'pkcs8' : 'spki', key);
  const b64 = encodeBase64(exported).match(/.{1,64}/g)?.join('\n');
  const msg = isPrivate ? 'PRIVATE KEY' : 'PUBLIC KEY';
  return `-----BEGIN ${msg}-----\n${b64}\n-----END ${msg}-----`;
}

const $ = (id) => document.getElementById(id);
const RSA_DEFAULTS = { algorithm: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
const EC_DEFAULTS = { algorithm: 'ECDSA', curve: 'P-256' };
const state = {
  mode: 'RSA-based',
  rsaAlgorithm: RSA_DEFAULTS.algorithm,
  rsaHash: RSA_DEFAULTS.hash,
  ecAlgorithm: EC_DEFAULTS.algorithm,
  ecCurve: EC_DEFAULTS.curve,
  format: 'pem',
};
let generation = 0;
let exportGeneration = 0;
let currentKeyPair = null;
let ready = false;
let segs = {};

function setActionsEnabled(enabled) {
  for (const btn of document.querySelectorAll('.copy-btn, .download-btn')) {
    btn.disabled = !enabled;
  }
}

async function regenerate() {
  const gen = ++generation;
  exportGeneration++;
  ready = false;
  setActionsEnabled(false);
  $('private-key').hidden = true;
  $('public-key').hidden = true;
  $('private-pulse').hidden = false;
  $('public-pulse').hidden = false;
  try {
    // Keep the generated pair local until the staleness check passes, so an
    // older slower generation can never overwrite the current pair.
    const pair =
      state.mode === 'RSA-based'
        ? await generateRSAKeyPair({ name: state.rsaAlgorithm, hash: state.rsaHash })
        : await generateECKeyPair({ name: state.ecAlgorithm, namedCurve: state.ecCurve });
    if (gen !== generation) return;
    currentKeyPair = pair;
    await renderExport();
  } catch (err) {
    if (gen !== generation) return;
    currentKeyPair = null;
    $('private-pulse').hidden = true;
    $('public-pulse').hidden = true;
    $('private-key').hidden = false;
    $('public-key').hidden = false;
    $('private-key').value = `error has caught: ${err}`;
    $('public-key').value = '';
  }
}

async function renderExport() {
  if (!currentKeyPair) return;
  const pair = currentKeyPair;
  const format = state.format;
  const gen = generation;
  const expGen = ++exportGeneration;
  const [privateKey, publicKey] = await Promise.all([
    exportKeyPair(format, pair.privateKey, true),
    exportKeyPair(format, pair.publicKey, false),
  ]);
  // Publish only if nothing changed while exporting: same generation, same
  // pair, same format, and no newer export in flight.
  if (
    gen !== generation ||
    expGen !== exportGeneration ||
    pair !== currentKeyPair ||
    format !== state.format
  ) {
    return;
  }
  const ext = format === 'jwk' ? 'json' : 'pem';
  $('private-download').dataset.filename = `private-key.${ext}`;
  $('public-download').dataset.filename = `public-key.${ext}`;
  $('private-key').value = privateKey;
  $('public-key').value = publicKey;
  $('private-pulse').hidden = true;
  $('public-pulse').hidden = true;
  $('private-key').hidden = false;
  $('public-key').hidden = false;
  ready = true;
  setActionsEnabled(true);
}

function init() {
  for (const btn of document.querySelectorAll('.copy-btn')) btn.innerHTML = COPY_ICON;
  for (const btn of document.querySelectorAll('.download-btn')) btn.innerHTML = DOWNLOAD_ICON;
  initTextAreaActions();

  $('mode-description').innerHTML = DESCRIPTIONS[state.mode];
  $('mode').addEventListener('change', (e) => {
    state.mode = e.target.value;
    $('mode-description').innerHTML = DESCRIPTIONS[state.mode];
    $('rsa-options').hidden = state.mode !== 'RSA-based';
    $('ec-options').hidden = state.mode !== 'elliptic-curve-based';
    // The old page remounted the family content on a switch, restoring the
    // family defaults and PEM export.
    state.format = 'pem';
    segs.format.select('pem');
    if (state.mode === 'RSA-based') {
      state.rsaAlgorithm = RSA_DEFAULTS.algorithm;
      state.rsaHash = RSA_DEFAULTS.hash;
      segs.rsaAlgorithm.select(RSA_DEFAULTS.algorithm);
      segs.rsaHash.select(RSA_DEFAULTS.hash);
    } else {
      state.ecAlgorithm = EC_DEFAULTS.algorithm;
      state.ecCurve = EC_DEFAULTS.curve;
      segs.ecAlgorithm.select(EC_DEFAULTS.algorithm);
      segs.ecCurve.select(EC_DEFAULTS.curve);
    }
    regenerate();
  });
  segs = {
    rsaAlgorithm: initSeg($('rsa-algorithm'), (v) => { state.rsaAlgorithm = v; regenerate(); }),
    rsaHash: initSeg($('rsa-hash'), (v) => { state.rsaHash = v; regenerate(); }),
    ecAlgorithm: initSeg($('ec-algorithm'), (v) => { state.ecAlgorithm = v; regenerate(); }),
    ecCurve: initSeg($('ec-curve'), (v) => { state.ecCurve = v; regenerate(); }),
    format: initSeg($('export-format'), (v) => {
      state.format = v;
      if (ready) renderExport();
    }),
  };

  regenerate();
}

document.addEventListener('DOMContentLoaded', init);
