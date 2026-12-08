// Map sidebar: overall counters, quick filters, custom filters and the
// expandable category tree with per-category / per-subcategory show & hide.

import { esc, bus, storage, fmtPct, toast } from './util.js';
import { svg, categoryBadge } from './icons.js';
import { progress } from './progress.js';
import { filters, keyOf } from './filters.js';

const EXPANDED_KEY = 'expandedCategories';

const QUICK = [
  { id: 'show-all', label: 'Show All', icon: 'eye' },
  { id: 'hide-all', label: 'Hide All', icon: 'eye-off' },
  { id: 'completed', label: 'Completed', icon: 'check' },
  { id: 'incomplete', label: 'Incomplete', icon: 'info' },
  { id: 'group:collectibles', label: 'Collectibles', icon: 'gem' },
  { id: 'group:activities', label: 'Activities', icon: 'flag' },
  { id: 'group:locations', label: 'Locations', icon: 'pin' },
  { id: 'group:vehicles', label: 'Vehicles', icon: 'car' },
  { id: 'group:exploration', label: 'Exploration', icon: 'compass' },
];

export class Sidebar {
  constructor(root, data) {
    this.root = root;
    this.data = data;
    this.expanded = new Set(storage.get(EXPANDED_KEY, []));
    this.render();
    bus.on('progress', () => this.updateCounts());
    bus.on('visibility', () => this.updateVisibility());
    bus.on('customFilters', () => this.renderCustom());
  }

  render() {
    const cats = this.data.categories.map((c) => this.categoryHtml(c)).join('');
    this.root.innerHTML = `
      <section class="sb-card sb-all" aria-label="All markers">
        <div class="sb-all-head">
          <h3>All Markers</h3>
          <div class="sb-all-actions">
            <button type="button" class="chip-btn" data-quick="show-all">${svg('eye', { size: 14 })} Show</button>
            <button type="button" class="chip-btn" data-quick="hide-all">${svg('eye-off', { size: 14 })} Hide</button>
          </div>
        </div>
        <div class="progress-bar big"><span data-overall-bar></span></div>
        <div class="sb-counters">
          <div class="counter done"><strong data-count="done">0</strong><span>Completed</span></div>
          <div class="counter left"><strong data-count="left">0</strong><span>Incomplete</span></div>
          <div class="counter total"><strong data-count="total">0</strong><span>Total</span></div>
        </div>
        <p class="sb-hint" data-visible-hint></p>
      </section>

      <section class="sb-card" aria-label="Quick filters">
        <h3>Quick Filters</h3>
        <div class="quick-grid">
          ${QUICK.map((q) => `<button type="button" class="quick" data-quick="${q.id}">${svg(q.icon, { size: 15 })}<span>${q.label}</span></button>`).join('')}
        </div>
        <div class="custom-filters" data-custom></div>
        <button type="button" class="btn btn-primary btn-block" data-act="create-filter">${svg('plus', { size: 16 })} Create Filter</button>
      </section>

      <section class="sb-cats" aria-label="Marker categories">
        <div class="sb-cats-head">
          <h3>Categories</h3>
          <button type="button" class="link-btn" data-act="toggle-all">Expand all</button>
        </div>
        ${cats}
      </section>`;

    this.root.addEventListener('click', (e) => this.onClick(e));
    this.renderCustom();
    this.updateCounts();
    this.updateVisibility();
  }

  categoryHtml(c) {
    const open = this.expanded.has(c.id);
    const subs = c.subcategories.map((s) => `
      <li class="sub-row" data-sub="${esc(keyOf(c.id, s.id))}">
        <button type="button" class="sub-toggle" data-act="sub" data-cat="${c.id}" data-subid="${s.id}" aria-pressed="true">
          <span class="eye">${svg('eye', { size: 15 })}</span><span class="sub-name">${esc(s.name)}</span>
          <span class="sub-count" data-subcount="${esc(keyOf(c.id, s.id))}">0/0</span>
        </button>
      </li>`).join('');
    return `
      <div class="cat${open ? ' open' : ''}" data-cat="${c.id}" style="--cat:${c.color}">
        <div class="cat-row">
          <button type="button" class="cat-expand" data-act="expand" aria-expanded="${open}" aria-controls="cat-${c.id}">
            <span class="chev">${svg('chevron', { size: 14 })}</span>
            ${categoryBadge(c, 30)}
            <span class="cat-text">
              <span class="cat-name">${esc(c.name)}</span>
              <span class="cat-stats" data-catstats="${c.id}">0 / 0 · 0%</span>
            </span>
          </button>
          <button type="button" class="icon-btn eye-btn" data-act="cat-vis" data-cat="${c.id}" aria-label="Hide ${esc(c.name)}" aria-pressed="true">${svg('eye', { size: 17 })}</button>
        </div>
        <div class="progress-bar thin"><span data-catbar="${c.id}"></span></div>
        <div class="cat-body" id="cat-${c.id}">
          <div class="cat-mini">
            <span><b data-catdone="${c.id}">0</b> completed</span>
            <span><b data-catleft="${c.id}">0</b> incomplete</span>
            <span class="cat-mini-actions">
              <button type="button" class="link-btn" data-act="cat-show" data-cat="${c.id}">Show</button>
              <button type="button" class="link-btn" data-act="cat-hide" data-cat="${c.id}">Hide</button>
            </span>
          </div>
          <ul class="sub-list">${subs}</ul>
        </div>
      </div>`;
  }

  renderCustom() {
    const host = this.root.querySelector('[data-custom]');
    const list = filters.customList();
    host.innerHTML = list.length
      ? `<span class="custom-label">My filters</span>${list.map((f) => `
          <span class="custom-chip">
            <button type="button" class="custom-apply" data-act="custom-apply" data-id="${esc(f.id)}">${svg('filter', { size: 13 })} ${esc(f.name)}</button>
            <button type="button" class="custom-del" data-act="custom-del" data-id="${esc(f.id)}" aria-label="Delete filter ${esc(f.name)}">${svg('close', { size: 12 })}</button>
          </span>`).join('')}`
      : '';
  }

  onClick(e) {
    const btn = e.target.closest('button');
    if (!btn) return;
    const { act, cat, subid, quick, id } = btn.dataset;
    if (quick) { filters.applyQuick(quick); return; }
    switch (act) {
      case 'expand': this.toggleExpand(btn.closest('.cat').dataset.cat); break;
      case 'cat-vis': filters.setCategory(cat, filters.categoryState(cat) === 'hidden'); break;
      case 'cat-show': filters.setCategory(cat, true); break;
      case 'cat-hide': filters.setCategory(cat, false); break;
      case 'sub': filters.setSub(cat, subid, !filters.isSubVisible(cat, subid)); break;
      case 'toggle-all': {
        const allOpen = this.expanded.size === this.data.categories.length;
        this.expanded = new Set(allOpen ? [] : this.data.categories.map((c) => c.id));
        this.root.querySelectorAll('.cat').forEach((el) => this.setOpen(el, this.expanded.has(el.dataset.cat)));
        btn.textContent = allOpen ? 'Expand all' : 'Collapse all';
        storage.set(EXPANDED_KEY, [...this.expanded]);
        break;
      }
      case 'create-filter': this.openCreateFilter(); break;
      case 'custom-apply': filters.applyCustom(id); toast('Filter applied'); break;
      case 'custom-del': filters.deleteCustom(id); toast('Filter deleted'); break;
      default:
    }
  }

  toggleExpand(catId, force) {
    const open = force ?? !this.expanded.has(catId);
    if (open) this.expanded.add(catId); else this.expanded.delete(catId);
    storage.set(EXPANDED_KEY, [...this.expanded]);
    this.setOpen(this.root.querySelector(`.cat[data-cat="${catId}"]`), open);
  }

  setOpen(el, open) {
    el.classList.toggle('open', open);
    el.querySelector('.cat-expand').setAttribute('aria-expanded', String(open));
  }

  reveal(catId) {
    this.toggleExpand(catId, true);
    this.root.querySelector(`.cat[data-cat="${catId}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  updateCounts() {
    const o = progress.overall();
    this.q('[data-count="done"]').textContent = o.done;
    this.q('[data-count="left"]').textContent = o.left;
    this.q('[data-count="total"]').textContent = o.total;
    this.q('[data-overall-bar]').style.width = `${o.pct}%`;
    for (const c of this.data.categories) {
      const s = progress.categoryStats(c.id);
      this.q(`[data-catstats="${c.id}"]`).textContent = s.total ? `${s.done} / ${s.total} · ${fmtPct(s.pct)}` : 'No verified markers yet';
      this.q(`[data-catbar="${c.id}"]`).style.width = `${s.pct}%`;
      this.q(`[data-catdone="${c.id}"]`).textContent = s.done;
      this.q(`[data-catleft="${c.id}"]`).textContent = s.left;
      for (const sub of c.subcategories) {
        const ss = progress.subStats(c.id, sub.id);
        this.q(`[data-subcount="${keyOf(c.id, sub.id)}"]`).textContent = `${ss.done}/${ss.total}`;
      }
    }
    this.updateHint();
  }

  updateVisibility() {
    for (const c of this.data.categories) {
      const state = filters.categoryState(c.id);
      const el = this.q(`.cat[data-cat="${c.id}"]`);
      el.classList.toggle('is-hidden', state === 'hidden');
      el.classList.toggle('is-partial', state === 'partial');
      const eye = el.querySelector('.eye-btn');
      eye.innerHTML = svg(state === 'hidden' ? 'eye-off' : 'eye', { size: 17 });
      eye.setAttribute('aria-pressed', String(state !== 'hidden'));
      eye.setAttribute('aria-label', `${state === 'hidden' ? 'Show' : 'Hide'} ${c.name}`);
      for (const s of c.subcategories) {
        const vis = filters.isSubVisible(c.id, s.id);
        const row = el.querySelector(`[data-sub="${keyOf(c.id, s.id)}"]`);
        row.classList.toggle('is-hidden', !vis);
        const b = row.querySelector('.sub-toggle');
        b.setAttribute('aria-pressed', String(vis));
        b.querySelector('.eye').innerHTML = svg(vis ? 'eye' : 'eye-off', { size: 15 });
      }
    }
    const active = filters.activeQuick();
    this.root.querySelectorAll('.quick').forEach((b) => b.classList.toggle('active', b.dataset.quick === active));
    this.updateHint();
  }

  updateHint() {
    const hint = this.q('[data-visible-hint]');
    if (!this.data.markers.length) {
      hint.textContent = 'No verified marker data has been added yet. Categories will fill in as markers are added to the data files.';
      return;
    }
    const placed = this.data.markers.filter((m) => m.placed);
    const visible = placed.filter((m) => filters.isMarkerVisible(m)).length;
    const status = !filters.showCompleted ? ' · completed hidden' : !filters.showIncomplete ? ' · incomplete hidden' : '';
    const unplaced = this.data.markers.length - placed.length;
    hint.textContent = `${visible} of ${placed.length} map markers shown${status}${unplaced ? ` · ${unplaced} listed but not placed on the map yet` : ''}`;
  }

  q(sel) { return this.root.querySelector(sel); }

  openCreateFilter() {
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    const catList = this.data.categories.map((c) => `
      <fieldset class="cf-cat" style="--cat:${c.color}">
        <legend><label><input type="checkbox" data-cfcat="${c.id}"> ${categoryBadge(c, 22)} ${esc(c.name)}</label></legend>
        <div class="cf-subs">
          ${c.subcategories.map((s) => `<label><input type="checkbox" data-cfkey="${esc(keyOf(c.id, s.id))}" data-parent="${c.id}"> ${esc(s.name)}</label>`).join('')}
        </div>
      </fieldset>`).join('');
    wrap.innerHTML = `
      <form class="modal modal-wide" role="dialog" aria-modal="true" aria-labelledby="cf-title">
        <h2 id="cf-title">${svg('filter', { size: 20 })} Create Filter</h2>
        <p class="muted">Pick the categories you want to see together and save them as a filter. Saved filters stay in this browser.</p>
        <label class="field"><span>Filter name</span><input type="text" name="name" maxlength="40" required placeholder="e.g. Cards & Treasures"></label>
        <div class="field">
          <span>Show markers that are</span>
          <div class="seg">
            <label><input type="radio" name="status" value="all" checked> All</label>
            <label><input type="radio" name="status" value="incomplete"> Incomplete only</label>
            <label><input type="radio" name="status" value="completed"> Completed only</label>
          </div>
        </div>
        <div class="cf-tools"><button type="button" class="link-btn" data-cf="all">Select all</button><button type="button" class="link-btn" data-cf="none">Clear</button></div>
        <div class="cf-list">${catList}</div>
        <p class="form-error" data-err hidden></p>
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" data-act="cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">Save filter</button>
        </div>
      </form>`;
    const form = wrap.querySelector('form');
    const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    const syncParent = (catId) => {
      const subs = [...form.querySelectorAll(`[data-parent="${catId}"]`)];
      const parent = form.querySelector(`[data-cfcat="${catId}"]`);
      const n = subs.filter((s) => s.checked).length;
      parent.checked = n === subs.length;
      parent.indeterminate = n > 0 && n < subs.length;
    };
    form.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset.cfcat) form.querySelectorAll(`[data-parent="${t.dataset.cfcat}"]`).forEach((s) => { s.checked = t.checked; });
      if (t.dataset.parent) syncParent(t.dataset.parent);
    });
    form.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.act === 'cancel') close();
      if (b.dataset.cf) {
        const on = b.dataset.cf === 'all';
        form.querySelectorAll('[data-cfkey],[data-cfcat]').forEach((c) => { c.checked = on; c.indeterminate = false; });
      }
    });
    wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = form.elements.namedItem('name').value.trim();
      const keys = [...form.querySelectorAll('[data-cfkey]:checked')].map((c) => c.dataset.cfkey);
      const err = form.querySelector('[data-err]');
      if (!name || !keys.length) {
        err.textContent = !name ? 'Give the filter a name.' : 'Select at least one category.';
        err.hidden = false;
        return;
      }
      const f = filters.saveCustom({ name, keys, status: form.elements.namedItem('status').value });
      filters.applyCustom(f.id);
      close();
      toast(`Filter "${f.name}" saved`);
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(wrap);
    form.elements.namedItem('name').focus();
  }
}
