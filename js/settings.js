// User settings (theme, map defaults, marker visibility) and the Settings page,
// including progress export / import / reset.

import { storage, bus, toast, confirmDialog, downloadJson } from './util.js';
import { svg } from './icons.js';
import { progress } from './progress.js';
import { filters } from './filters.js';

const KEY = 'settings';
const DEFAULTS = {
  theme: 'vice',
  markerSize: 'normal',
  reduceMotion: false,
  defaultZoomOffset: 0,
  rememberView: true,
  coordinatePicker: false,
  placementTool: false,
};

let settings = { ...DEFAULTS, ...(storage.get(KEY) || {}) };

export const getSettings = () => settings;

export function applySettings() {
  const root = document.documentElement;
  root.dataset.theme = settings.theme;
  root.dataset.markerSize = settings.markerSize;
  root.classList.toggle('reduce-motion', !!settings.reduceMotion);
}

function setSetting(key, value) {
  settings = { ...settings, [key]: value };
  storage.set(KEY, settings);
  applySettings();
  bus.emit('settings', { key, value });
}

const THEMES = [
  { id: 'vice', name: 'Vice Purple', desc: 'Default pink & purple', swatch: ['#452448', '#754078', '#E68BC5'] },
  { id: 'sunset', name: 'Leonida Sunset', desc: 'Warmer pinks, lighter panels', swatch: ['#5a2a5c', '#A66A9C', '#F2B6D9'] },
  { id: 'midnight', name: 'Midnight Keys', desc: 'Darker for night sessions', swatch: ['#1f1022', '#452448', '#E68BC5'] },
];

export class SettingsPage {
  constructor(root, data, { getEngine }) {
    this.root = root;
    this.data = data;
    this.getEngine = getEngine;
    this.root.addEventListener('change', (e) => this.onChange(e));
    this.root.addEventListener('click', (e) => this.onClick(e));
    bus.on('visibility', () => { if (!this.root.hidden) this.render(); });
  }

  render() {
    const s = settings;
    const toggle = (key, label, hint, checked) => `
      <label class="switch-row">
        <span><span class="sw-label">${label}</span>${hint ? `<span class="sw-hint">${hint}</span>` : ''}</span>
        <input type="checkbox" class="switch" data-setting="${key}" ${checked ? 'checked' : ''}>
      </label>`;
    this.root.innerHTML = `
      <div class="page-inner narrow">
        <header class="page-hero">
          <div>
            <p class="eyebrow">${svg('settings', { size: 16 })} Preferences</p>
            <h1>Settings</h1>
            <p class="lede">Everything here is stored in this browser only. Use Export to back up your progress or move it to another device.</p>
          </div>
        </header>

        <section class="set-card">
          <h2>Theme</h2>
          <div class="theme-grid">
            ${THEMES.map((t) => `
              <label class="theme-opt${s.theme === t.id ? ' active' : ''}">
                <input type="radio" name="theme" value="${t.id}" data-setting="theme" ${s.theme === t.id ? 'checked' : ''}>
                <span class="swatches">${t.swatch.map((c) => `<i style="background:${c}"></i>`).join('')}</span>
                <span class="theme-name">${t.name}</span><span class="sw-hint">${t.desc}</span>
              </label>`).join('')}
          </div>
          <label class="field inline"><span>Marker size</span>
            <select data-setting="markerSize">
              ${['compact', 'normal', 'large'].map((v) => `<option value="${v}" ${s.markerSize === v ? 'selected' : ''}>${v[0].toUpperCase() + v.slice(1)}</option>`).join('')}
            </select>
          </label>
          ${toggle('reduceMotion', 'Reduce motion', 'Turns off map fly animations and transitions.', s.reduceMotion)}
        </section>

        <section class="set-card">
          <h2>Map markers</h2>
          ${toggle('showCompleted', 'Show completed markers', 'Completed markers stay on the map with a check badge.', filters.showCompleted)}
          ${toggle('showIncomplete', 'Show incomplete markers', '', filters.showIncomplete)}
          <div class="btn-row">
            <button type="button" class="btn btn-ghost" data-act="show-all">${svg('eye', { size: 16 })} Show all categories</button>
            <button type="button" class="btn btn-ghost" data-act="hide-all">${svg('eye-off', { size: 16 })} Hide all categories</button>
          </div>
        </section>

        <section class="set-card">
          <h2>Map view</h2>
          <label class="field inline"><span>Default zoom level</span>
            <select data-setting="defaultZoomOffset">
              ${[[0, 'Whole map'], [0.5, 'Slightly closer'], [1, 'Region'], [2, 'City'], [3, 'Street']].map(([v, l]) => `<option value="${v}" ${Number(s.defaultZoomOffset) === v ? 'selected' : ''}>${l}</option>`).join('')}
            </select>
          </label>
          ${toggle('rememberView', 'Remember last map position', 'Reopen the map where you left it.', s.rememberView)}
          ${toggle('placementTool', 'Marker placement tool (site owner)', 'Adds a map button for placing the locations from the data files on your map and downloading the updated files.', s.placementTool)}
          ${toggle('coordinatePicker', 'Coordinate picker tool', 'Adds a map button that shows x / y coordinates when you click the map — for adding markers.', s.coordinatePicker)}
          <div class="btn-row">
            <button type="button" class="btn btn-ghost" data-act="reset-view">${svg('reset', { size: 16 })} Reset map position</button>
          </div>
        </section>

        <section class="set-card">
          <h2>Your progress</h2>
          <p class="muted">Includes completed markers, notes, 100% tracker values, filters and settings.</p>
          <div class="btn-row">
            <button type="button" class="btn btn-primary" data-act="export">${svg('download', { size: 16 })} Export progress</button>
            <label class="btn btn-ghost file-btn">${svg('upload', { size: 16 })} Import progress<input type="file" accept="application/json,.json" data-act="import" hidden></label>
          </div>
          <div class="danger-zone">
            <div><strong>Reset completion progress</strong><span class="sw-hint">Clears every completed marker, note and tracker value. This can't be undone.</span></div>
            <button type="button" class="btn btn-danger" data-act="reset-progress">${svg('trash', { size: 16 })} Reset progress</button>
          </div>
        </section>
      </div>`;
  }

  onChange(e) {
    const t = e.target;
    const key = t.dataset.setting;
    if (key === 'showCompleted') filters.setStatus({ completed: t.checked });
    else if (key === 'showIncomplete') filters.setStatus({ incomplete: t.checked });
    else if (key === 'defaultZoomOffset') setSetting(key, Number(t.value));
    else if (key) { setSetting(key, t.type === 'checkbox' ? t.checked : t.value); if (key === 'theme') this.render(); }
    if (t.dataset.act === 'import' && t.files?.[0]) this.importFile(t.files[0]).finally(() => { t.value = ''; });
  }

  async onClick(e) {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    switch (b.dataset.act) {
      case 'show-all': filters.applyQuick('show-all'); toast('All categories shown'); break;
      case 'hide-all': filters.applyQuick('hide-all'); toast('All categories hidden'); break;
      case 'reset-view': {
        const eng = this.getEngine();
        if (eng) { eng.clearSavedView(); eng.resetView(false); }
        toast('Map position reset');
        break;
      }
      case 'export': this.exportProgress(); break;
      case 'reset-progress': {
        const ok = await confirmDialog({
          title: 'Reset all progress?',
          body: 'Every completed marker, personal note and 100% tracker value saved in this browser will be cleared. Export a backup first if you might want it back.',
          confirmLabel: 'Reset progress',
          danger: true,
        });
        if (ok) { progress.reset(); toast('Progress reset'); }
        break;
      }
      default:
    }
  }

  exportProgress() {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadJson(`leonidaguide-progress-${stamp}.json`, {
      app: 'LeonidaGuide',
      format: 1,
      exportedAt: new Date().toISOString(),
      progress: progress.snapshot(),
      filters: filters.snapshot(),
      settings,
    });
    toast('Progress exported');
  }

  async importFile(file) {
    let doc;
    try {
      doc = JSON.parse(await file.text());
    } catch {
      toast('That file is not valid JSON', 'error');
      return;
    }
    if (doc?.app !== 'LeonidaGuide' || !doc.progress) {
      toast('Not a LeonidaGuide progress file', 'error');
      return;
    }
    const n = Object.values(doc.progress.completed || {}).filter(Boolean).length;
    const ok = await confirmDialog({
      title: 'Import progress?',
      body: `This replaces the progress saved in this browser with the file "${file.name}" (${n} completed markers).`,
      confirmLabel: 'Import',
    });
    if (!ok) return;
    progress.replace(doc.progress);
    if (doc.filters) filters.replace(doc.filters);
    if (doc.settings && typeof doc.settings === 'object') {
      settings = { ...DEFAULTS, ...doc.settings };
      storage.set(KEY, settings);
      applySettings();
      bus.emit('settings', {});
    }
    this.render();
    toast('Progress imported');
  }
}

