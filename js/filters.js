// Marker visibility: per-subcategory show/hide, completed/incomplete toggles,
// quick filters and user-created custom filters. All persisted in localStorage.

import { storage, bus } from './util.js';
import { progress } from './progress.js';

const VIS_KEY = 'visibility';
const CUSTOM_KEY = 'customFilters';

let data = null;
let hidden = new Set();            // keys "category::subcategory"
let showCompleted = true;
let showIncomplete = true;
let custom = [];

export const keyOf = (cat, sub) => `${cat}::${sub}`;

function allKeys() {
  const keys = [];
  for (const c of data.categories) for (const s of c.subcategories) keys.push(keyOf(c.id, s.id));
  return keys;
}

function persist() {
  storage.set(VIS_KEY, { hidden: [...hidden], showCompleted, showIncomplete });
}

function changed() {
  persist();
  bus.emit('visibility');
}

export const filters = {
  init(appData) {
    data = appData;
    const saved = storage.get(VIS_KEY);
    if (saved) {
      hidden = new Set((saved.hidden || []).filter((k) => allKeys().includes(k)));
      showCompleted = saved.showCompleted !== false;
      showIncomplete = saved.showIncomplete !== false;
    }
    custom = storage.get(CUSTOM_KEY, []) || [];
  },

  // ---------- queries ----------
  isMarkerVisible(m) {
    if (hidden.has(keyOf(m.category, m.subcategory))) return false;
    const done = progress.isCompleted(m.id);
    return done ? showCompleted : showIncomplete;
  },
  isSubVisible(cat, sub) { return !hidden.has(keyOf(cat, sub)); },
  categoryState(catId) {
    const c = data.catById.get(catId);
    const vis = c.subcategories.filter((s) => !hidden.has(keyOf(catId, s.id))).length;
    return vis === 0 ? 'hidden' : vis === c.subcategories.length ? 'visible' : 'partial';
  },
  get showCompleted() { return showCompleted; },
  get showIncomplete() { return showIncomplete; },

  // Which quick filter (if any) matches the current state — used for highlighting.
  activeQuick() {
    const visibleCats = data.categories.filter((c) => this.categoryState(c.id) === 'visible').map((c) => c.id);
    const partial = data.categories.some((c) => this.categoryState(c.id) === 'partial');
    if (!showCompleted && !showIncomplete) return null;
    if (hidden.size === allKeys().length) return 'hide-all';
    const statusOnly = showCompleted && !showIncomplete ? 'completed' : !showCompleted && showIncomplete ? 'incomplete' : null;
    if (hidden.size === 0) return statusOnly || 'show-all';
    if (partial || statusOnly) return null;
    for (const g of Object.keys(data.groups)) {
      const groupCats = data.categories.filter((c) => c.group === g).map((c) => c.id);
      if (groupCats.length === visibleCats.length && groupCats.every((id) => visibleCats.includes(id))) return `group:${g}`;
    }
    return null;
  },

  // ---------- mutations ----------
  setSub(cat, sub, visible) {
    const k = keyOf(cat, sub);
    if (visible) hidden.delete(k); else hidden.add(k);
    changed();
  },
  setCategory(catId, visible) {
    const c = data.catById.get(catId);
    for (const s of c.subcategories) {
      const k = keyOf(catId, s.id);
      if (visible) hidden.delete(k); else hidden.add(k);
    }
    changed();
  },
  ensureMarkerVisible(m) {
    let dirty = false;
    const k = keyOf(m.category, m.subcategory);
    if (hidden.has(k)) { hidden.delete(k); dirty = true; }
    const done = progress.isCompleted(m.id);
    if (done && !showCompleted) { showCompleted = true; dirty = true; }
    if (!done && !showIncomplete) { showIncomplete = true; dirty = true; }
    if (dirty) changed();
  },
  setStatus({ completed = showCompleted, incomplete = showIncomplete }) {
    showCompleted = !!completed;
    showIncomplete = !!incomplete;
    changed();
  },
  applyQuick(name) {
    switch (name) {
      case 'show-all': hidden.clear(); showCompleted = true; showIncomplete = true; break;
      case 'hide-all': hidden = new Set(allKeys()); break;
      case 'completed': showCompleted = true; showIncomplete = false; break;
      case 'incomplete': showCompleted = false; showIncomplete = true; break;
      default:
        if (name.startsWith('group:')) {
          const g = name.slice(6);
          hidden = new Set();
          for (const c of data.categories) {
            if (c.group !== g) for (const s of c.subcategories) hidden.add(keyOf(c.id, s.id));
          }
          showCompleted = true; showIncomplete = true;
        }
    }
    changed();
  },

  // ---------- custom filters ----------
  customList() { return custom; },
  saveCustom({ name, keys, status = 'all' }) {
    const f = { id: `cf-${Date.now().toString(36)}`, name: String(name).slice(0, 40), keys: [...keys], status };
    custom.push(f);
    storage.set(CUSTOM_KEY, custom);
    bus.emit('customFilters');
    return f;
  },
  deleteCustom(id) {
    custom = custom.filter((f) => f.id !== id);
    storage.set(CUSTOM_KEY, custom);
    bus.emit('customFilters');
  },
  applyCustom(id) {
    const f = custom.find((x) => x.id === id);
    if (!f) return;
    const keep = new Set(f.keys);
    hidden = new Set(allKeys().filter((k) => !keep.has(k)));
    showCompleted = f.status !== 'incomplete';
    showIncomplete = f.status !== 'completed';
    changed();
  },

  // ---------- import / export ----------
  snapshot() { return { hidden: [...hidden], showCompleted, showIncomplete, custom }; },
  replace(snap) {
    if (!snap) return;
    hidden = new Set((snap.hidden || []).filter((k) => allKeys().includes(k)));
    showCompleted = snap.showCompleted !== false;
    showIncomplete = snap.showIncomplete !== false;
    custom = Array.isArray(snap.custom) ? snap.custom : custom;
    storage.set(CUSTOM_KEY, custom);
    bus.emit('customFilters');
    changed();
  },
};
