// Marker search across every category: names, descriptions, categories and subcategories.

import { esc, debounce } from './util.js';
import { categoryBadge, svg } from './icons.js';
import { progress } from './progress.js';

const MAX_RESULTS = 40;
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export class Search {
  constructor(input, list, data, { onMarker, onCategory }) {
    this.input = input;
    this.list = list;
    this.data = data;
    this.onMarker = onMarker;
    this.onCategory = onCategory;
    this.active = -1;
    this.items = [];

    // Pre-built search index (one lowercase string per marker).
    this.index = data.markers.map((m) => {
      const cat = data.catById.get(m.category);
      const sub = cat.subcategories.find((s) => s.id === m.subcategory);
      return { m, name: norm(m.name), hay: norm([m.name, m.description, cat.name, sub?.name, m.id].join(' ')) };
    });

    input.addEventListener('input', debounce(() => this.run(), 90));
    input.addEventListener('focus', () => { if (input.value.trim()) this.run(); });
    input.addEventListener('keydown', (e) => this.onKey(e));
    list.addEventListener('mousedown', (e) => e.preventDefault()); // keep focus while clicking
    list.addEventListener('click', (e) => {
      const li = e.target.closest('[data-idx]');
      if (li) this.choose(Number(li.dataset.idx));
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-wrap')) this.hide();
    });
  }

  run() {
    const q = norm(this.input.value.trim());
    if (!q) { this.hide(); return; }
    const terms = q.split(/\s+/);
    const cats = [];
    for (const c of this.data.categories) {
      const catHit = terms.every((t) => norm(c.name).includes(t));
      if (catHit) cats.push({ type: 'category', cat: c });
      for (const s of c.subcategories) {
        if (!catHit && terms.every((t) => norm(`${c.name} ${s.name}`).includes(t))) cats.push({ type: 'category', cat: c, sub: s });
      }
    }
    const markers = this.index
      .filter((e) => terms.every((t) => e.hay.includes(t)))
      .sort((a, b) => (b.name.startsWith(q) - a.name.startsWith(q)) || a.name.localeCompare(b.name))
      .slice(0, MAX_RESULTS)
      .map((e) => ({ type: 'marker', m: e.m }));
    this.items = [...cats.slice(0, 6), ...markers];
    this.active = this.items.length ? 0 : -1;
    this.render(q);
  }

  render() {
    if (!this.items.length) {
      this.list.innerHTML = `<li class="sr-empty">No matching markers${this.data.markers.length ? '' : ' — no verified marker data has been added yet'}.</li>`;
    } else {
      this.list.innerHTML = this.items.map((it, i) => {
        if (it.type === 'category') {
          const label = it.sub ? `${it.cat.name} · ${it.sub.name}` : it.cat.name;
          return `<li role="option" data-idx="${i}" class="sr-item${i === this.active ? ' active' : ''}" aria-selected="${i === this.active}">
            ${categoryBadge(it.cat, 26)}<span class="sr-text"><span class="sr-name">${esc(label)}</span><span class="sr-sub">Show category</span></span>${svg('filter', { size: 14 })}</li>`;
        }
        const cat = this.data.catById.get(it.m.category);
        const sub = cat.subcategories.find((s) => s.id === it.m.subcategory);
        const done = progress.isCompleted(it.m.id);
        return `<li role="option" data-idx="${i}" class="sr-item${i === this.active ? ' active' : ''}" aria-selected="${i === this.active}">
          ${categoryBadge(cat, 26)}<span class="sr-text"><span class="sr-name">${esc(it.m.name)}</span><span class="sr-sub">${esc(cat.name)} · ${esc(sub?.name || '')}</span></span>${done ? `<span class="sr-done">${svg('check', { size: 14, width: 3 })}</span>` : ''}</li>`;
      }).join('');
    }
    this.list.hidden = false;
    this.input.setAttribute('aria-expanded', 'true');
  }

  onKey(e) {
    if (this.list.hidden && e.key !== 'Enter') return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!this.items.length) return;
      this.active = (this.active + (e.key === 'ArrowDown' ? 1 : -1) + this.items.length) % this.items.length;
      this.render();
      this.list.querySelector('.active')?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (this.list.hidden) this.run();
      else if (this.active >= 0) this.choose(this.active);
    } else if (e.key === 'Escape') {
      this.hide();
    }
  }

  choose(i) {
    const it = this.items[i];
    if (!it) return;
    this.hide();
    if (it.type === 'marker') {
      this.input.value = it.m.name;
      this.onMarker(it.m.id);
    } else {
      this.input.value = '';
      this.onCategory(it.cat.id, it.sub?.id || null);
    }
    this.input.blur();
  }

  hide() {
    this.list.hidden = true;
    this.input.setAttribute('aria-expanded', 'false');
  }
}
