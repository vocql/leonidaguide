// Completion progress: marker completion, personal notes and 100% requirement values.
// Everything is saved to localStorage automatically on every change.

import { storage, bus, pct } from './util.js';

const KEY = 'progress';
let data = null;
let state = { completed: {}, notes: {}, requirements: {}, updatedAt: null };

function save() {
  state.updatedAt = new Date().toISOString();
  storage.set(KEY, state);
}

export const progress = {
  init(appData) {
    data = appData;
    const saved = storage.get(KEY);
    if (saved && typeof saved === 'object') {
      state = {
        completed: saved.completed || {},
        notes: saved.notes || {},
        requirements: saved.requirements || {},
        updatedAt: saved.updatedAt || null,
      };
    }
  },

  isCompleted(id) {
    if (Object.prototype.hasOwnProperty.call(state.completed, id)) return !!state.completed[id];
    return !!data?.markerById.get(id)?.defaultCompleted;
  },

  setCompleted(id, value) {
    if (this.isCompleted(id) === !!value) return;
    state.completed[id] = !!value;
    save();
    bus.emit('progress', { id, completed: !!value });
  },

  toggle(id) { this.setCompleted(id, !this.isCompleted(id)); },

  getNote(id) { return state.notes[id] || ''; },
  setNote(id, text) {
    const t = String(text || '');
    if (t.trim()) state.notes[id] = t; else delete state.notes[id];
    save();
  },

  getReq(id) { return state.requirements[id]; },
  setReq(id, value) {
    state.requirements[id] = value;
    save();
    bus.emit('requirements', { id });
  },

  // ---------- statistics ----------
  statsFor(markers) {
    let done = 0;
    for (const m of markers) if (this.isCompleted(m.id)) done++;
    return { total: markers.length, done, left: markers.length - done, pct: pct(done, markers.length) };
  },
  categoryStats(catId) {
    return this.statsFor(data.markers.filter((m) => m.category === catId));
  },
  subStats(catId, subId) {
    return this.statsFor(data.markers.filter((m) => m.category === catId && m.subcategory === subId));
  },
  overall() { return this.statsFor(data.markers); },

  // ---------- import / export / reset ----------
  snapshot() { return JSON.parse(JSON.stringify(state)); },
  replace(next) {
    state = {
      completed: next?.completed && typeof next.completed === 'object' ? next.completed : {},
      notes: next?.notes && typeof next.notes === 'object' ? next.notes : {},
      requirements: next?.requirements && typeof next.requirements === 'object' ? next.requirements : {},
      updatedAt: null,
    };
    save();
    bus.emit('progress', { all: true });
    bus.emit('requirements', { all: true });
  },
  reset() { this.replace({}); },
};
