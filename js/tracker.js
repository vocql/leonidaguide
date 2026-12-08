// 100% Completion Tracker — mirrors the in-game Progress › Stats › 100% Completion
// screen (data/completion.json). Map marker progress is shown separately and is
// never counted as official completion.

import { esc, bus, fmtPct, pct } from './util.js';
import { svg, categoryBadge } from './icons.js';
import { progress } from './progress.js';

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

function fmtValue(req, v) {
  if (req.type === 'money') return money.format(v);
  if (req.type === 'percent') return `${v}%`;
  return String(v);
}

export class Tracker {
  constructor(root, data, { onShowCategory }) {
    this.root = root;
    this.data = data;
    this.onShowCategory = onShowCategory;
    this.view = 'all';
    this.reqs = (data.completion.requirements || []).map((r) => ({
      ...r,
      target: Math.max(1, Number(r.target) || 1),
      weight: Number(r.weight) > 0 ? Number(r.weight) : 1,
      type: ['count', 'money', 'percent', 'check'].includes(r.type) ? r.type : 'count',
    }));
    this.root.addEventListener('click', (e) => this.onClick(e));
    this.root.addEventListener('change', (e) => this.onChange(e));
    bus.on('progress', () => { if (!this.root.hidden) this.render(); });
    bus.on('requirements', (e) => { if (e?.all && !this.root.hidden) this.render(); });
  }

  value(r) {
    const v = Number(progress.getReq(r.id));
    return Number.isFinite(v) ? Math.min(Math.max(v, 0), r.target) : 0;
  }
  ratio(r) { return this.value(r) / r.target; }
  isDone(r) { return this.value(r) >= r.target; }

  summary() {
    const totalW = this.reqs.reduce((a, r) => a + r.weight, 0);
    const got = this.reqs.reduce((a, r) => a + r.weight * this.ratio(r), 0);
    const done = this.reqs.filter((r) => this.isDone(r)).length;
    return { pct: totalW ? Math.round((got / totalW) * 1000) / 10 : 0, done, left: this.reqs.length - done, total: this.reqs.length };
  }

  render() {
    const c = this.data.completion;
    const s = this.summary();
    const groups = (c.groups || []).filter((g) => this.reqs.some((r) => r.group === g.id));
    const ring = 2 * Math.PI * 52;

    const groupHtml = groups.map((g) => {
      const items = this.reqs.filter((r) => r.group === g.id)
        .filter((r) => this.view === 'all' || (this.view === 'done' ? this.isDone(r) : !this.isDone(r)));
      const all = this.reqs.filter((r) => r.group === g.id);
      const gPct = pct(all.reduce((a, r) => a + this.ratio(r), 0), all.length);
      const gDone = all.filter((r) => this.isDone(r)).length;
      return `
        <section class="req-group">
          <header class="req-group-head">
            <h3>${esc(g.name)}</h3>
            <span class="req-group-stat">${gDone} / ${all.length} done · ${fmtPct(gPct)}</span>
          </header>
          <div class="progress-bar"><span style="width:${gPct}%"></span></div>
          ${items.length ? `<ul class="req-list">${items.map((r) => this.rowHtml(r)).join('')}</ul>`
            : `<p class="muted req-empty">${this.view === 'done' ? 'Nothing completed in this section yet.' : 'Everything in this section is complete.'}</p>`}
        </section>`;
    }).join('');

    const mapCats = this.data.categories.map((cat) => {
      const st = progress.categoryStats(cat.id);
      return `
        <button type="button" class="map-cat" data-act="show-cat" data-cat="${cat.id}" style="--cat:${cat.color}">
          ${categoryBadge(cat, 30)}
          <span class="map-cat-text"><span class="map-cat-name">${esc(cat.name)}</span>
          <span class="map-cat-stat">${st.total ? `${st.done} / ${st.total} · ${fmtPct(st.pct)}` : 'No verified markers yet'}</span>
          <span class="progress-bar thin"><span style="width:${st.pct}%"></span></span></span>
        </button>`;
    }).join('');
    const mo = progress.overall();

    this.root.innerHTML = `
      <div class="page-inner">
        <header class="page-hero">
          <div>
            <p class="eyebrow">${svg('trophy', { size: 16 })} Progress / Stats</p>
            <h1>100% Completion Tracker</h1>
            <p class="lede">Every item from the in-game <strong>100% Completion</strong> screen. Enter your numbers or tick items off as you go. Your progress saves automatically in this browser, so every visitor gets their own tracker without signing up.</p>
          </div>
        </header>

        <div class="tracker-summary">
          <div class="ring-card">
            <svg viewBox="0 0 120 120" class="ring" aria-hidden="true">
              <defs><linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F2B6D9"/><stop offset="1" stop-color="#A66A9C"/></linearGradient></defs>
              <circle cx="60" cy="60" r="52" class="ring-bg"/>
              <circle cx="60" cy="60" r="52" class="ring-fg" stroke-dasharray="${ring}" stroke-dashoffset="${ring * (1 - s.pct / 100)}"/>
            </svg>
            <div class="ring-text"><strong data-overall>${fmtPct(s.pct)}</strong><span>${c.verified ? 'Official' : 'Estimated'}</span></div>
          </div>
          <div class="summary-stats">
            <div class="stat"><strong>${s.done}</strong><span>Requirements completed</span></div>
            <div class="stat"><strong>${s.left}</strong><span>Requirements remaining</span></div>
            <div class="stat"><strong>${s.total}</strong><span>Total requirements</span></div>
            ${c.verified ? '' : `<p class="estimate-note">${svg('info', { size: 15 })}<span><strong>Estimated percentage.</strong> The items and totals match the in-game screen, but the game doesn't show how much each item is worth, so every item counts equally here. Story Completion uses the percentage shown in your game.</span></p>`}
          </div>
        </div>

        <div class="tabs" role="tablist" aria-label="Show requirements">
          ${[['all', 'All requirements'], ['left', 'Remaining'], ['done', 'Completed']].map(([v, l]) => `<button type="button" role="tab" class="tab${this.view === v ? ' active' : ''}" aria-selected="${this.view === v}" data-view="${v}">${l}</button>`).join('')}
        </div>

        ${groupHtml || '<p class="muted">No completion requirements are configured. Add them to data/completion.json.</p>'}

        <section class="req-group map-progress">
          <header class="req-group-head">
            <h3>Map discoveries</h3>
            <span class="req-group-stat">${mo.done} / ${mo.total} markers · ${fmtPct(mo.pct)}</span>
          </header>
          <p class="muted">Markers you've ticked on the interactive map. This is tracked separately and does not change the 100% figure above.</p>
          <div class="map-cat-grid">${mapCats}</div>
        </section>
      </div>`;
  }

  rowHtml(r) {
    const v = this.value(r);
    const done = this.isDone(r);
    const step = r.type === 'money' ? 1000 : 1;
    const mapCat = r.mapCategory ? this.data.catById.get(r.mapCategory) : null;
    const mapStats = mapCat ? progress.categoryStats(mapCat.id) : null;
    return `
      <li class="req${done ? ' done' : ''}" data-req="${esc(r.id)}">
        <label class="req-check" title="${done ? 'Mark as not complete' : 'Mark as complete'}">
          <input type="checkbox" data-act="req-done" data-id="${esc(r.id)}" ${done ? 'checked' : ''} aria-label="${esc(r.name)} complete">
          <span class="check-box">${svg('check', { size: 14, width: 3 })}</span>
        </label>
        <div class="req-main">
          <span class="req-name">${esc(r.name)}</span>
          ${mapStats && mapStats.total ? `<button type="button" class="req-map" data-act="show-cat" data-cat="${mapCat.id}">${svg('map', { size: 12 })} Map: ${mapStats.done}/${mapStats.total} marked</button>` : ''}
          <span class="progress-bar thin"><span style="width:${(v / r.target) * 100}%"></span></span>
        </div>
        ${r.type === 'check' ? '' : `
        <div class="req-input">
          <button type="button" class="step" data-act="req-dec" data-id="${esc(r.id)}" aria-label="Decrease ${esc(r.name)}">${svg('minus', { size: 14 })}</button>
          <input type="number" inputmode="numeric" min="0" max="${r.target}" step="${step}" value="${v}" data-act="req-val" data-id="${esc(r.id)}" aria-label="${esc(r.name)} value">
          <button type="button" class="step" data-act="req-inc" data-id="${esc(r.id)}" aria-label="Increase ${esc(r.name)}">${svg('plus', { size: 14 })}</button>
        </div>`}
        <span class="req-value"><b>${esc(fmtValue(r, v))}</b> / ${esc(fmtValue(r, r.target))}</span>
      </li>`;
  }

  setValue(id, v) {
    const r = this.reqs.find((x) => x.id === id);
    if (!r) return;
    const clamped = Math.min(Math.max(Math.round(Number(v) || 0), 0), r.target);
    progress.setReq(id, clamped);
    this.render();
    this.root.querySelector(`[data-req="${CSS.escape(id)}"] input[type=number]`)?.focus({ preventScroll: true });
  }

  onClick(e) {
    const b = e.target.closest('[data-act],[data-view]');
    if (!b) return;
    if (b.dataset.view) { this.view = b.dataset.view; this.render(); return; }
    const r = this.reqs.find((x) => x.id === b.dataset.id);
    const step = r?.type === 'money' ? 1000 : 1;
    switch (b.dataset.act) {
      case 'req-inc': this.setValue(r.id, this.value(r) + step); break;
      case 'req-dec': this.setValue(r.id, this.value(r) - step); break;
      case 'show-cat': this.onShowCategory(b.dataset.cat); break;
      default:
    }
  }

  onChange(e) {
    const t = e.target;
    if (t.dataset.act === 'req-done') {
      const r = this.reqs.find((x) => x.id === t.dataset.id);
      this.setValue(r.id, t.checked ? r.target : 0);
    } else if (t.dataset.act === 'req-val') {
      this.setValue(t.dataset.id, t.value);
    }
  }
}
