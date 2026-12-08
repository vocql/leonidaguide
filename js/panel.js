// Marker information panel (slides in from the right; bottom sheet on phones).

import { esc, normaliseVideo, safeUrl, toast, debounce, bus } from './util.js';
import { svg, categoryBadge } from './icons.js';
import { progress } from './progress.js';

export function videoCard(video) {
  const v = normaliseVideo(video);
  if (!v) return '';
  return `
    <a class="video-card" href="${esc(v.url)}" target="_blank" rel="noopener noreferrer">
      <span class="video-thumb">
        ${v.thumbnail ? `<img src="${esc(v.thumbnail)}" alt="" loading="lazy" onerror="this.remove()">` : ''}
        <span class="video-play">${svg('play', { size: 22, stroke: '#fff' })}</span>
      </span>
      <span class="video-meta">
        <span class="video-title">${esc(v.title)}</span>
        <span class="video-cta">${svg('external', { size: 14 })} Watch video</span>
      </span>
    </a>`;
}

export class InfoPanel {
  constructor(root, data, { onClose, onLocate }) {
    this.root = root;
    this.data = data;
    this.onClose = onClose;
    this.onLocate = onLocate;
    this.id = null;
    bus.on('progress', (e) => { if (this.id && (e?.all || e?.id === this.id)) this.renderStatus(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.id) this.close(); });
  }

  open(id) {
    const m = this.data.markerById.get(id);
    if (!m) return;
    this.id = id;
    const cat = this.data.catById.get(m.category);
    const sub = cat.subcategories.find((s) => s.id === m.subcategory);
    const links = m.links.map((l) => `<a class="link-row" href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener noreferrer">${svg('external', { size: 15 })}<span>${esc(l.label || 'Reference')}</span></a>`).join('');
    const videos = m.videos.map(videoCard).join('');

    this.root.innerHTML = `
      <div class="panel-head" style="--cat:${cat.color}">
        ${categoryBadge(cat, 40)}
        <div class="panel-titles">
          <span class="panel-cat">${esc(cat.name)} · ${esc(sub?.name || '')}</span>
          <h2 id="panel-title">${esc(m.name)}</h2>
        </div>
        <button type="button" class="icon-btn" data-act="close" aria-label="Close panel">${svg('close')}</button>
      </div>
      <div class="panel-body">
        <div class="status-row">
          <span class="status-pill" data-status></span>
          <label class="check-big">
            <input type="checkbox" data-act="complete">
            <span class="check-box">${svg('check', { size: 16, width: 3 })}</span>
            <span class="check-label">Mark as completed</span>
          </label>
        </div>
        ${m.image ? `<figure class="panel-shot"><img src="${esc(m.image)}" alt="Reference screenshot of ${esc(m.name)}" loading="lazy" onerror="this.closest('figure').remove()"></figure>` : ''}
        ${m.description ? `<p class="panel-desc">${esc(m.description)}</p>` : '<p class="panel-desc muted">No description has been added for this marker yet.</p>'}
        ${m.requirements ? `<div class="panel-block"><h3>Requirements</h3><p>${esc(m.requirements)}</p></div>` : ''}
        <dl class="panel-meta">
          <div><dt>Category</dt><dd>${esc(cat.name)}</dd></div>
          <div><dt>Subcategory</dt><dd>${esc(sub?.name || '—')}</dd></div>
          <div><dt>Coordinates</dt><dd>${m.placed
            ? `<code>x ${m.x} · y ${m.y}</code> <button type="button" class="mini-btn" data-act="copy" aria-label="Copy coordinates">${svg('copy', { size: 13 })}</button>`
            : '<span class="muted">Not placed on the map yet</span>'}</dd></div>
          ${m.source ? `<div><dt>Source</dt><dd>${esc(m.source)}</dd></div>` : ''}
        </dl>
        ${videos ? `<div class="panel-block"><h3>Video guide</h3>${videos}</div>` : ''}
        ${links ? `<div class="panel-block"><h3>Links</h3>${links}</div>` : ''}
        <div class="panel-block">
          <h3><label for="panel-notes">Personal notes</label></h3>
          <textarea id="panel-notes" rows="3" placeholder="Only saved in this browser…">${esc(progress.getNote(id))}</textarea>
          <span class="saved-hint" data-saved hidden>Saved</span>
        </div>
        ${m.placed ? `<button type="button" class="btn btn-ghost btn-block" data-act="locate">${svg('locate', { size: 16 })} Center on map</button>` : ''}
      </div>`;

    const saveNote = debounce((val) => {
      progress.setNote(id, val);
      const hint = this.root.querySelector('[data-saved]');
      if (hint) { hint.hidden = false; setTimeout(() => { hint.hidden = true; }, 1200); }
    }, 400);
    this.root.querySelector('textarea').addEventListener('input', (e) => saveNote(e.target.value));
    this.root.querySelector('[data-act="complete"]').addEventListener('change', (e) => progress.setCompleted(id, e.target.checked));
    this.root.querySelector('[data-act="close"]').addEventListener('click', () => this.close());
    this.root.querySelector('[data-act="locate"]')?.addEventListener('click', () => this.onLocate(id));
    this.root.querySelector('[data-act="copy"]')?.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(`"x": ${m.x}, "y": ${m.y}`); toast('Coordinates copied'); }
      catch { toast(`x: ${m.x}, y: ${m.y}`); }
    });

    this.renderStatus();
    this.root.hidden = false;
    this.root.setAttribute('aria-labelledby', 'panel-title');
    requestAnimationFrame(() => this.root.classList.add('open'));
  }

  renderStatus() {
    const done = progress.isCompleted(this.id);
    const pill = this.root.querySelector('[data-status]');
    const box = this.root.querySelector('[data-act="complete"]');
    if (pill) {
      pill.textContent = done ? 'Completed' : 'Incomplete';
      pill.classList.toggle('done', done);
    }
    if (box) box.checked = done;
  }

  close() {
    const id = this.id;
    this.id = null;
    this.root.classList.remove('open');
    setTimeout(() => { if (!this.id) this.root.hidden = true; }, 220);
    this.onClose(id);
  }
}
