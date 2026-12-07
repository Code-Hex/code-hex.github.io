// GCP Predefined Roles Finder (ported from the old React page).
// Data is served from /assets/data/roles.json (fetched fresh at build time).
// Search change: the old page used fuse.js fuzzy search (threshold 0.2) over
// permissions and en/ja titles and names. This version uses case-insensitive
// substring matching over the same fields, with the same 1s debounce.
'use strict';

let roles = [];
let locale = 'en';
let query = '';
let timer = null;

const $ = (id) => document.getElementById(id);

function matches(role, q) {
  if (!q) return true;
  const needle = q.toLowerCase();
  if (role.permissions.some((p) => p.toLowerCase().includes(needle))) return true;
  for (const loc of ['en', 'ja']) {
    const item = role[loc];
    if (!item) continue;
    if (
      item.roleTitle.toLowerCase().includes(needle) ||
      item.roleName.toLowerCase().includes(needle)
    ) {
      return true;
    }
  }
  return false;
}

function render() {
  if (roles.length === 0) return; // data not loaded yet; keep the pre-rendered rows
  const result = roles.filter((r) => matches(r, query) && r[locale]);
  $('result-num').textContent = String(result.length);
  const tbody = $('results-body');
  const frag = document.createDocumentFragment();
  for (const role of result) {
    const item = role[locale];
    const tr = document.createElement('tr');
    tr.className = 'role-row';

    const tdRole = document.createElement('td');
    const head = document.createElement('div');
    head.className = 'gcp-role-head';
    const title = document.createElement('p');
    title.className = 'gcp-role-title';
    title.textContent = item.roleTitle;
    const name = document.createElement('p');
    name.className = 'gcp-role-name';
    name.textContent = item.roleName;
    const desc = document.createElement('p');
    desc.className = 'gcp-role-desc';
    desc.textContent = item.roleDescription;
    head.append(title, name, desc);
    tdRole.append(head);

    const tdPerms = document.createElement('td');
    const ul = document.createElement('ul');
    ul.className = 'gcp-perms';
    for (const perm of role.permissions) {
      const li = document.createElement('li');
      li.textContent = perm;
      ul.append(li);
    }
    tdPerms.append(ul);

    tr.append(tdRole, tdPerms);
    frag.append(tr);
  }
  tbody.replaceChildren(frag);
  $('loading').hidden = true;
  $('results-table').hidden = false;
}

async function init() {
  $('search').addEventListener('input', (e) => {
    clearTimeout(timer);
    if (e.target.value === '') {
      // Clearing the query restores the full list immediately, as before.
      query = '';
      render();
      return;
    }
    // Debounce 1s, like the old page; show the spinner while waiting.
    $('loading').hidden = false;
    $('results-table').hidden = true;
    timer = setTimeout(() => {
      query = e.target.value;
      render();
    }, 1000);
  });
  $('locale').addEventListener('change', (e) => {
    locale = e.target.value;
    render();
  });
  try {
    const res = await fetch('/assets/data/roles.json');
    const data = await res.json();
    roles = Object.values(data);
  } catch (err) {
    // The pre-rendered list stays visible; only search is unavailable.
    const loading = $('loading');
    loading.textContent = `failed to load roles: ${err}`;
    loading.hidden = false;
    return;
  }
  render();
}

document.addEventListener('DOMContentLoaded', init);
