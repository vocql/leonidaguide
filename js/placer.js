// Marker placement tool (for the site owner).
// Lists every marker from the data files, lets you click a name and then click
// its spot on the map, and downloads the updated JSON files with x / y filled in.
// Placements are drafts saved in this browser until you upload the downloaded
// files to the repository — visitors only see markers that are in the data files.

import { storage, esc, toast, confirmDialog, downloadJson, bus } from './util.js';
import { svg, categoryBadge } from './icons.js';

const KEY = 'placementDrafts';

export function applyDrafts(data) {
  const drafts = storage.get(KEY, {}) || {};
  for (const [id, p] of Object.entries(drafts)) {
    const m = data.markerById.get(id);
    if (m && Number.isFinite(p?.x) && Number.isFinite(p?.y)) {
      m.originalXY = m.originalXY || { x: m.x, y: m.y, placed: m.placed };
      m.x = p.x; m.y = p.y; m.placed = true;
    }
  }
  return drafts;
}

export class Placer {
  constructor(root, data, engine, layer) {
    this.root = root;
    this.data = data;
    this.engine = engine;
    this.layer = layer;
    this.drafts = storage.get(KEY, {}) || {};
    this.activeId = null;
    this.cat = 'all';
    this.onlyUnplaced = true;
    this.query = '';
    this.open = false;

    root.addEventListener('click', (e) => this.onClick(e));
    root.addEventListener('change', (e) => {
      if (e.target.matches('[data-pl=cat]')) { this.cat = e.target.value; this.renderList(); }
      if (e.target.matches('[data-pl=unplaced]')) { this.onlyUnplaced = e.target.checked; this.renderList(); }
    });
    root.addEventListener('input', (e) => {
      if (e.target.matches('[data-pl=q]')) { this.query = e.target.value.trim().toLowerCase(); this.renderList(); }
    });
  }

  setOpen(open) {
    this.open = open;
    this.root.hidden = !open;
    if (open) this.render();
    else this.setActive(null);
  }

  render() {
    const placed = this.data.markers.filter((m) => m.placed).length;
    const cats = this.data.categories.map((c) => {
      const n = this.data.markers.filter((m) => m.category === c.id).length;
      return n ? `<option value="${c.id}" ${this.cat === c.id ? 'selected' : ''}>${esc(c.name)} (${n})</option>` : '';
    }).join('');
    this.root.innerHTML = `
      <div class="pl-head">
        <h2>${svg('pin', { size: 18 })} Place markers</h2>
        <button type="button" class="icon-btn" data-pl="close" aria-label="Close placement tool">${svg('close', { size: 16 })}</button>
      </div>
      <p class="pl-help">Pick a location from the list, then click its exact spot on the map. Placements are saved in this browser as drafts. When you're done, download the updated files and upload them to your repository's <code>data/</code> folder.</p>
      <div class="pl-stats"><b>${placed}</b> of <b>${this.data.markers.length}</b> placed · <b data-pl="draftcount">${Object.keys(this.drafts).length}</b> draft change(s)</div>
      <div class="pl-filters">
        <select data-pl="cat" aria-label="Category"><option value="all">All categories</option>${cats}</select>
        <label class="pl-check"><input type="checkbox" data-pl="unplaced" ${this.onlyUnplaced ? 'checked' : ''}> Not placed only</label>
      </div>
      <label class="search-box small pl-search">${svg('search', { size: 15 })}<input type="search" data-pl="q" placeholder="Filter by name…" value="${esc(this.query)}" aria-label="Filter locations"></label>
      <div class="pl-active" data-pl="active" hidden></div>
      <ul class="pl-list" data-pl="list"></ul>
      <div class="pl-foot">
        <button type="button" class="btn btn-primary btn-small" data-pl="download">${svg('download', { size: 14 })} Download updated files</button>
        <button type="button" class="btn btn-ghost btn-small" data-pl="discard">${svg('trash', { size: 14 })} Discard drafts</button>
      </div>`;
    this.renderList();
    this.renderActive();
  }

  items() {
    return this.data.markers
      .filter((m) => this.cat === 'all' || m.category === this.cat)
      .filter((m) => !this.onlyUnplaced || !m.placed || this.drafts[m.id] || m.id === this.activeId)
      .filter((m) => !this.query || m.name.toLowerCase().includes(this.query));
  }

  renderList() {
    const list = this.root.querySelector('[data-pl=list]');
    if (!list) return;
    const items = this.items();
    list.innerHTML = items.length
      ? items.slice(0, 400).map((m) => {
          const cat = this.data.catById.get(m.category);
          const status = this.drafts[m.id] ? 'draft' : m.placed ? 'placed' : 'todo';
          const label = { draft: 'Draft', placed: 'Placed', todo: 'To place' }[status];
          return `<li><button type="button" class="pl-item${m.id === this.activeId ? ' active' : ''}" data-pl="pick" data-id="${esc(m.id)}">
            ${categoryBadge(cat, 24)}<span class="pl-name">${esc(m.name)}</span><span class="pl-status ${status}">${label}</span></button></li>`;
        }).join('') + (items.length > 400 ? `<li class="muted pl-more">+${items.length - 400} more — narrow the filter</li>` : '')
      : `<li class="muted pl-more">${this.data.markers.length ? 'Everything here is placed.' : 'No locations in the data files yet.'}</li>`;
  }

  renderActive() {
    const box = this.root.querySelector('[data-pl=active]');
    if (!box) return;
    const m = this.activeId && this.data.markerById.get(this.activeId);
    box.hidden = !m;
    if (m) {
      box.innerHTML = `<span class="pl-pulse"></span><span>Click the map where <strong>${esc(m.name)}</strong> is${m.placed ? ' (this moves it)' : ''}.</span>
        <button type="button" class="link-btn" data-pl="cancel">Cancel</button>`;
    }
    const countEl = this.root.querySelector('[data-pl=draftcount]');
    if (countEl) countEl.textContent = Object.keys(this.drafts).length;
  }

  setActive(id) {
    this.activeId = id;
    this.engine.placeHandler = id ? (xy) => this.place(xy) : null;
    this.engine.container.classList.toggle('picking', !!id || this.engine.picker);
    if (this.open) { this.renderList(); this.renderActive(); }
    if (id) {
      const m = this.data.markerById.get(id);
      if (m?.placed) this.layer.focus(id);
    }
  }

  place({ x, y }) {
    const m = this.data.markerById.get(this.activeId);
    if (!m) return;
    m.originalXY = m.originalXY || { x: m.x, y: m.y, placed: m.placed };
    m.x = x; m.y = y; m.placed = true;
    this.drafts[m.id] = { x, y };
    storage.set(KEY, this.drafts);
    this.layer.reposition(m.id);
    bus.emit('progress', { id: m.id }); // refresh counters / hints
    toast(`${m.name} placed at x ${x}, y ${y}`);
    // jump straight to the next unplaced location in the current list
    const next = this.items().find((i) => !i.placed);
    this.setActive(next ? next.id : null);
    this.render();
  }

  onClick(e) {
    const b = e.target.closest('[data-pl]');
    if (!b) return;
    switch (b.dataset.pl) {
      case 'close': this.setOpen(false); bus.emit('placerClosed'); break;
      case 'pick': this.setActive(b.dataset.id === this.activeId ? null : b.dataset.id); break;
      case 'cancel': this.setActive(null); break;
      case 'download': this.download(); break;
      case 'discard': this.discard(); break;
      default:
    }
  }

  download() {
    const ids = new Set(Object.keys(this.drafts));
    if (!ids.size) { toast('No placements to download yet'); return; }
    let files = 0;
    for (const [file, doc] of this.data.rawFiles) {
      const list = Array.isArray(doc) ? doc : doc.markers || [];
      if (!list.some((r) => ids.has(String(r.id)))) continue;
      const copy = JSON.parse(JSON.stringify(doc));
      const target = Array.isArray(copy) ? copy : copy.markers;
      for (const r of target) {
        const d = this.drafts[String(r.id)];
        if (d) { r.x = d.x; r.y = d.y; }
      }
      downloadJson(file.split('/').pop(), copy);
      files++;
    }
    toast(`Downloaded ${files} file(s). Upload them to data/ in your repository.`);
  }

  async discard() {
    const n = Object.keys(this.drafts).length;
    if (!n) { toast('No drafts to discard'); return; }
    const ok = await confirmDialog({
      title: 'Discard placement drafts?',
      body: `${n} placement(s) saved in this browser will be removed. Markers go back to the positions in the data files.`,
      confirmLabel: 'Discard',
      danger: true,
    });
    if (!ok) return;
    for (const id of Object.keys(this.drafts)) {
      const m = this.data.markerById.get(id);
      if (m?.originalXY) {
        Object.assign(m, m.originalXY);
        delete m.originalXY;
        if (!m.placed) {
          const lm = this.layer.leaflet.get(id);
          if (lm) { this.layer.group.removeLayer(lm); this.layer.onMap.delete(id); this.layer.leaflet.delete(id); }
        }
        this.layer.reposition(id);
      }
    }
    this.drafts = {};
    storage.set(KEY, this.drafts);
    bus.emit('progress', { all: true });
    this.render();
    toast('Drafts discarded');
  }
}
