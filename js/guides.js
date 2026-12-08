// Guide pages (Collectibles, Activities, Stunts & Racing, Vehicles).
// Entries come from the same marker data as the map, so ticking an entry here
// ticks it on the map too. Related in-game 100% items are shown at the top.

import { esc, bus, fmtPct, safeUrl, debounce } from './util.js';
import { svg, categoryBadge } from './icons.js';
import { progress } from './progress.js';
import { videoCard } from './panel.js';

export const GUIDES = {
  collectibles: {
    title: 'Collectibles Guide',
    icon: 'gem',
    intro: "Kenton's Treasures, Collectible Cards, WAiNK locations and AHOL street art — every collectible with its location, progress and video guide.",
    categories: ['kentons-treasures', 'collectible-cards', 'waink-locations', 'ahol-street-art'],
    reqs: ['kenton-sets-completed', 'collectible-card-sets-found', 'waink-locations-scanned', 'underwater-discoveries-found', 'magazines-books-comics-found', 'cocaine-flamingos-destroyed'],
  },
  activities: {
    title: 'Activities Guide',
    icon: 'flag',
    intro: 'Activities, sports, robberies and illegal operations, with their locations, requirements and completion status.',
    categories: ['activities', 'sports', 'robberies', 'illegal-operations'],
    reqs: ['optional-tasks-completed', 'gang-operations-cleared', 'bank-jobs-fully-completed', 'payday-loan-jobs-fully-completed', 'smash-n-grabs-fully-completed', 'stick-ups-fully-completed', 'vaults-hit', 'meditation-spots-completed', 'shooting-range-gold-medals', 'video-games-played', 'pool-opponents-defeated', 'mini-golf-locations-played', 'basketball-hoops', 'challenges-completed', 'bret-s-target-decks', 'unique-playlists-completed'],
  },
  'stunts-racing': {
    title: 'Stunts & Racing',
    icon: 'ramp',
    intro: 'Stunt jumps, races and racing challenges — map locations, progress and guide links.',
    categories: ['stunts', 'racing'],
    reqs: ['stunts-completed', 'unique-races-won', 'race-challenge-gold-medals', 'drone-time-trials-completed'],
  },
  vehicles: {
    title: 'Vehicles Guide',
    icon: 'car',
    intro: 'Rare, standout and collectible vehicles with their verified locations.',
    categories: ['vehicles', 'standout-vehicles'],
    reqs: ['base-model-vehicles', 'vehicles-fenced'],
  },
};

export class GuidePage {
  constructor(root, data, tracker, { onViewOnMap }) {
    this.root = root;
    this.data = data;
    this.tracker = tracker;
    this.onViewOnMap = onViewOnMap;
    this.key = null;
    this.view = 'all';
    this.query = '';
    this.root.addEventListener('click', (e) => this.onClick(e));
    this.root.addEventListener('change', (e) => this.onChange(e));
    this.root.addEventListener('input', debounce((e) => {
      if (e.target.matches('[data-guide-search]')) { this.query = e.target.value.trim().toLowerCase(); this.renderEntries(); }
    }, 120));
    bus.on('progress', () => { if (this.key && !this.root.hidden) this.render(true); });
    bus.on('requirements', () => { if (this.key && !this.root.hidden) this.render(true); });
  }

  show(key) {
    if (key !== this.key) { this.view = 'all'; this.query = ''; }
    this.key = key;
    this.render();
  }

  markers() {
    const g = GUIDES[this.key];
    return this.data.markers.filter((m) => g.categories.includes(m.category));
  }

  render(keepFocus = false) {
    const g = GUIDES[this.key];
    const active = document.activeElement;
    const focusSel = keepFocus && this.root.contains(active) && active.dataset.id ? `[data-act="${active.dataset.act}"][data-id="${CSS.escape(active.dataset.id)}"]` : null;
    const cats = g.categories.map((id) => this.data.catById.get(id));
    const st = progress.statsFor(this.markers());
    const reqs = g.reqs.map((id) => this.tracker.reqs.find((r) => r.id === id)).filter(Boolean);

    this.root.innerHTML = `
      <div class="page-inner">
        <header class="page-hero">
          <div>
            <p class="eyebrow">${svg(g.icon, { size: 16 })} Guides</p>
            <h1>${esc(g.title)}</h1>
            <p class="lede">${esc(g.intro)}</p>
          </div>
          <div class="hero-stat"><strong>${st.done}<small> / ${st.total}</small></strong><span>map entries completed</span></div>
        </header>

        ${reqs.length ? `
        <section class="req-group">
          <header class="req-group-head"><h3>In-game 100% items</h3><a class="link-btn" href="#/tracker">Open tracker ${svg('chevron', { size: 12 })}</a></header>
          <ul class="req-list">${reqs.map((r) => this.tracker.rowHtml(r)).join('')}</ul>
        </section>` : ''}

        <div class="cat-summary">
          ${cats.map((c) => {
            const s = progress.categoryStats(c.id);
            return `<a class="sum-card" href="#cat-${this.key}-${c.id}" data-act="jump" data-cat="${c.id}" style="--cat:${c.color}">
              ${categoryBadge(c, 34)}
              <span><span class="sum-name">${esc(c.name)}</span>
              <span class="sum-stat">${s.total ? `${s.done} / ${s.total} · ${fmtPct(s.pct)}` : 'No verified entries yet'}</span>
              <span class="progress-bar thin"><span style="width:${s.pct}%"></span></span></span></a>`;
          }).join('')}
        </div>

        <div class="guide-tools">
          <label class="search-box small">${svg('search', { size: 16 })}<input type="search" data-guide-search placeholder="Search this guide…" value="${esc(this.query)}" aria-label="Search this guide"></label>
          <div class="tabs" role="tablist">
            ${[['all', 'All'], ['left', 'Remaining'], ['done', 'Completed']].map(([v, l]) => `<button type="button" role="tab" class="tab${this.view === v ? ' active' : ''}" aria-selected="${this.view === v}" data-view="${v}">${l}</button>`).join('')}
          </div>
        </div>
        <div data-entries></div>
      </div>`;
    this.renderEntries();
    if (focusSel) this.root.querySelector(focusSel)?.focus({ preventScroll: true });
  }

  renderEntries() {
    const g = GUIDES[this.key];
    const host = this.root.querySelector('[data-entries]');
    const html = g.categories.map((catId) => {
      const cat = this.data.catById.get(catId);
      const all = this.data.markers.filter((m) => m.category === catId);
      const subs = cat.subcategories.map((s) => {
        const list = all.filter((m) => m.subcategory === s.id)
          .filter((m) => this.view === 'all' || (this.view === 'done') === progress.isCompleted(m.id))
          .filter((m) => !this.query || `${m.name} ${m.description} ${s.name}`.toLowerCase().includes(this.query));
        if (!list.length) return '';
        return `<h4 class="sub-head">${esc(s.name)} <span>${list.length}</span></h4><div class="entry-grid">${list.map((m) => this.entryHtml(m, cat)).join('')}</div>`;
      }).join('');
      return `
        <section class="guide-cat" id="cat-${this.key}-${catId}" style="--cat:${cat.color}">
          <header class="guide-cat-head">${categoryBadge(cat, 36)}<h2>${esc(cat.name)}</h2></header>
          ${subs || `<div class="empty-state">${svg('info', { size: 18 })}<div>${all.length
            ? 'No entries match this view.'
            : `<strong>No verified ${esc(cat.name)} entries yet.</strong> Subcategories: ${cat.subcategories.map((s) => esc(s.name)).join(', ')}. Entries appear here automatically when markers for this category are added to the data files.`}</div></div>`}
        </section>`;
    }).join('');
    host.innerHTML = html;
  }

  entryHtml(m, cat) {
    const done = progress.isCompleted(m.id);
    const sub = cat.subcategories.find((s) => s.id === m.subcategory);
    return `
      <article class="entry${done ? ' done' : ''}">
        ${m.image ? `<img class="entry-img" src="${esc(m.image)}" alt="" loading="lazy" onerror="this.remove()">` : ''}
        <div class="entry-body">
          <div class="entry-top">
            <label class="check-big small">
              <input type="checkbox" data-act="entry-done" data-id="${esc(m.id)}" ${done ? 'checked' : ''} aria-label="${esc(m.name)} completed">
              <span class="check-box">${svg('check', { size: 14, width: 3 })}</span>
            </label>
            <div><h5>${esc(m.name)}</h5><span class="entry-sub">${esc(sub?.name || '')}</span></div>
            <span class="status-pill${done ? ' done' : ''}">${done ? 'Completed' : 'Incomplete'}</span>
          </div>
          ${m.description ? `<p>${esc(m.description)}</p>` : ''}
          ${m.requirements ? `<p class="entry-req"><strong>Requirements:</strong> ${esc(m.requirements)}</p>` : ''}
          ${m.videos.map(videoCard).join('')}
          <div class="entry-actions">
            ${m.placed
              ? `<button type="button" class="btn btn-small btn-primary" data-act="map" data-id="${esc(m.id)}">${svg('map', { size: 14 })} View on map</button>`
              : `<span class="not-placed">${svg('map', { size: 13 })} Not on the map yet</span>`}
            ${m.links.map((l) => `<a class="btn btn-small btn-ghost" href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener noreferrer">${svg('external', { size: 13 })} ${esc(l.label || 'Guide')}</a>`).join('')}
          </div>
        </div>
      </article>`;
  }

  onClick(e) {
    const b = e.target.closest('[data-act],[data-view]');
    if (!b) return;
    if (b.dataset.view) { this.view = b.dataset.view; this.render(); return; }
    const { act, id } = b.dataset;
    if (act === 'map') this.onViewOnMap(id);
    if (act === 'jump') {
      e.preventDefault();
      this.root.querySelector(`#cat-${this.key}-${b.dataset.cat}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (act === 'req-inc' || act === 'req-dec') {
      const r = this.tracker.reqs.find((x) => x.id === id);
      const step = (r.type === 'money' ? 1000 : 1) * (act === 'req-inc' ? 1 : -1);
      this.setReq(r, this.tracker.value(r) + step);
    }
  }

  setReq(r, v) {
    progress.setReq(r.id, Math.min(Math.max(Math.round(Number(v) || 0), 0), r.target));
  }

  onChange(e) {
    const t = e.target;
    if (t.dataset.act === 'entry-done') progress.setCompleted(t.dataset.id, t.checked);
    const r = t.dataset.id && this.tracker.reqs.find((x) => x.id === t.dataset.id);
    if (t.dataset.act === 'req-done' && r) this.setReq(r, t.checked ? r.target : 0);
    if (t.dataset.act === 'req-val' && r) this.setReq(r, t.value);
  }
}
