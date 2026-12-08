// Loads categories, marker files and the completion database.
// Everything is plain JSON so content can be updated without touching code.

import { safeUrl } from './util.js';

const params = new URLSearchParams(location.search);

// Optional overrides for previewing other datasets (used by the test suite):
//   ?dataset=tests/fixtures   → loads tests/fixtures/manifest.json (+ completion.json if present)
//   ?map=tests/fixtures/test-map.png
function safeRelPath(p) {
  if (!p) return null;
  if (!/^[\w./-]+$/.test(p) || p.includes('..') || p.startsWith('/')) return null;
  return p.replace(/\/+$/, '');
}
export const overrides = {
  dataset: safeRelPath(params.get('dataset')),
  map: safeRelPath(params.get('map')),
};

async function getJson(url, { optional = false } = {}) {
  try {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    if (optional) return null;
    throw new Error(`Could not load ${url} (${err.message})`);
  }
}

function normaliseMarker(raw, file, catById, warnings) {
  if (!raw || typeof raw !== 'object') return null;
  const where = `${file}${raw.id ? ` → ${raw.id}` : ''}`;
  if (!raw.id) { warnings.push(`${where}: marker without "id" skipped`); return null; }
  const cat = catById.get(raw.category);
  if (!cat) { warnings.push(`${where}: unknown category "${raw.category}" — skipped`); return null; }
  // Markers may be listed before they have map coordinates ("x"/"y" left out or null).
  // They appear in guides, search and the placement tool, but not on the map yet.
  const hasCoords = raw.x != null && raw.y != null && raw.x !== '' && raw.y !== '';
  const x = hasCoords ? Number(raw.x) : null;
  const y = hasCoords ? Number(raw.y) : null;
  if (hasCoords && (!Number.isFinite(x) || !Number.isFinite(y))) { warnings.push(`${where}: invalid x/y — skipped`); return null; }
  let sub = raw.subcategory;
  if (!cat.subcategories.some((s) => s.id === sub)) {
    warnings.push(`${where}: unknown subcategory "${sub}" for ${cat.id} — shown under the first subcategory`);
    sub = cat.subcategories[0]?.id;
  }
  const links = Array.isArray(raw.links)
    ? raw.links.map((l) => (typeof l === 'string' ? { label: 'Reference', url: l } : l))
        .filter((l) => safeUrl(l?.url))
    : [];
  if (raw.link && safeUrl(raw.link)) links.unshift({ label: 'Reference', url: raw.link });
  const videos = []
    .concat(raw.video ? [raw.video] : [])
    .concat(Array.isArray(raw.videos) ? raw.videos : []);
  return {
    id: String(raw.id),
    name: String(raw.name || raw.id),
    category: cat.id,
    subcategory: sub,
    x,
    y,
    placed: hasCoords,
    description: raw.description ? String(raw.description) : '',
    image: safeUrl(raw.image),
    videos,
    links,
    defaultCompleted: raw.completed === true,
    requirements: raw.requirements ? String(raw.requirements) : '',
    source: raw.source ? String(raw.source) : '',
    file,
  };
}

export async function loadData() {
  const warnings = [];
  const catDoc = await getJson('data/categories.json');
  const categories = catDoc.categories.map((c) => ({ ...c, subcategories: c.subcategories || [] }));
  const catById = new Map(categories.map((c) => [c.id, c]));

  const base = overrides.dataset || 'data';
  const manifest = await getJson(`${base}/manifest.json`);
  const files = (manifest.files || []).map((f) => `${base}/${f}`);

  const docs = await Promise.all(files.map((f) => getJson(f, { optional: true }).then((d) => [f, d])));
  const markers = [];
  const markerById = new Map();
  const rawFiles = new Map(); // file -> original JSON (used by the placement tool to write files back)
  for (const [file, doc] of docs) {
    if (!doc) { warnings.push(`${file}: missing or invalid JSON`); continue; }
    rawFiles.set(file, doc);
    const list = Array.isArray(doc) ? doc : doc.markers || [];
    for (const raw of list) {
      const m = normaliseMarker(raw, file, catById, warnings);
      if (!m) continue;
      if (markerById.has(m.id)) { warnings.push(`${file}: duplicate id "${m.id}" skipped`); continue; }
      markers.push(m);
      markerById.set(m.id, m);
    }
  }

  const completion = (overrides.dataset && (await getJson(`${base}/completion.json`, { optional: true })))
    || (await getJson('data/completion.json', { optional: true }))
    || { verified: false, groups: [], requirements: [] };

  if (warnings.length) console.warn('[LeonidaGuide] data warnings:\n' + warnings.join('\n'));

  return {
    categories,
    catById,
    groups: catDoc.groups || {},
    markers,
    markerById,
    rawFiles,
    completion,
    warnings,
    datasetLabel: overrides.dataset ? `Preview dataset: ${overrides.dataset}` : null,
  };
}
