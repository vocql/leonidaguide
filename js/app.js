// LeonidaGuide — application entry point: boot, routing and wiring between modules.

/* global L */
import MAP_CONFIG from './map-config.js';
import { loadData, overrides } from './data.js';
import { MapEngine } from './map.js';
import { MarkerLayer } from './markers.js';
import { progress } from './progress.js';
import { filters } from './filters.js';
import { Sidebar } from './sidebar.js';
import { Search } from './search.js';
import { InfoPanel } from './panel.js';
import { Tracker } from './tracker.js';
import { GuidePage, GUIDES } from './guides.js';
import { SettingsPage, getSettings, applySettings } from './settings.js';
import { svg } from './icons.js';
import { Placer, applyDrafts } from './placer.js';
import { bus, toast, esc, animate } from './util.js';

const ROUTES = [
  { id: 'map', label: 'Interactive Map', icon: 'map' },
  { id: 'tracker', label: '100% Completion Tracker', short: '100% Tracker', icon: 'trophy' },
  { id: 'collectibles', label: 'Collectibles Guide', short: 'Collectibles', icon: 'gem' },
  { id: 'activities', label: 'Activities Guide', short: 'Activities', icon: 'flag' },
  { id: 'stunts-racing', label: 'Stunts & Racing', icon: 'ramp' },
  { id: 'vehicles', label: 'Vehicles Guide', short: 'Vehicles', icon: 'car' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

const $ = (sel) => document.querySelector(sel);
const app = { engine: null, layer: null, route: null, history: 0 };

function setBoot(msg) { const el = $('[data-boot-msg]'); if (el) el.textContent = msg; }

function renderNav() {
  document.querySelectorAll('[data-nav]').forEach((nav) => {
    const drawer = nav.classList.contains('drawer-nav');
    nav.innerHTML = ROUTES.map((r) => `
      <a href="#/${r.id}" data-route="${r.id}" class="nav-link">${svg(r.icon, { size: drawer ? 18 : 15 })}<span>${esc(drawer ? r.label : r.short || r.label)}</span></a>`).join('');
  });
}

function highlightNav(route) {
  document.querySelectorAll('[data-route]').forEach((a) => {
    const on = a.dataset.route === route;
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}

// ---------- navigation drawer & mobile sidebar ----------
function openMenu(open) {
  const d = $('#nav-drawer');
  d.hidden = !open;
  document.querySelectorAll('.menu-btn').forEach((b) => b.setAttribute('aria-expanded', String(open)));
  if (open) requestAnimationFrame(() => d.classList.add('open'));
  else d.classList.remove('open');
}

function openSidebar(open) {
  document.body.classList.toggle('sidebar-open', open);
  $('#sidebar-scrim').hidden = !open;
}

// ---------- routing ----------
function parseHash() {
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  const id = ROUTES.some((r) => r.id === parts[0]) ? parts[0] : 'map';
  return { id, arg: parts[1] ? decodeURIComponent(parts[1]) : null };
}

function route() {
  const { id, arg } = parseHash();
  const prev = app.route;
  app.route = id;
  if (prev) app.history++;
  openMenu(false);
  highlightNav(id);
  const isMap = id === 'map';
  $('#view-map').hidden = !isMap;
  $('#view-pages').hidden = isMap;
  document.querySelectorAll('.page').forEach((p) => { p.hidden = true; });

  if (isMap) {
    document.title = 'GTA VI Interactive Map — LeonidaGuide';
    requestAnimationFrame(() => {
      app.engine?.refreshSize();
      if (arg && app.data.markerById.has(arg) && app.panel.id !== arg) selectMarker(arg, { fly: true });
    });
    return;
  }
  openSidebar(false);
  const meta = ROUTES.find((r) => r.id === id);
  document.title = `${meta.label} — LeonidaGuide`;
  if (id === 'tracker') { $('#page-tracker').hidden = false; app.tracker.render(); }
  else if (id === 'settings') { $('#page-settings').hidden = false; app.settingsPage.render(); }
  else if (GUIDES[id]) { $('#page-guide').hidden = false; app.guide.show(id); }
  window.scrollTo(0, 0);
  $('.page-host')?.scrollTo?.(0, 0);
}

// ---------- marker selection ----------
function selectMarker(id, { fly = false } = {}) {
  app.layer.select(id);
  app.panel.open(id);
  if (fly) app.layer.focus(id);
  if (window.matchMedia('(max-width: 900px)').matches) openSidebar(false);
  history.replaceState(null, '', `#/map/${encodeURIComponent(id)}`);
}

function afterMap(fn) {
  if (app.route === 'map') { fn(); return; }
  window.addEventListener('hashchange', () => requestAnimationFrame(() => requestAnimationFrame(fn)), { once: true });
  location.hash = '#/map';
}

function showOnMap(id) {
  if (app.route === 'map') selectMarker(id, { fly: true });
  else location.hash = `#/map/${encodeURIComponent(id)}`;
}

function showCategory(catId, subId = null) {
  if (subId) filters.setSub(catId, subId, true); else filters.setCategory(catId, true);
  app.sidebar.reveal(catId);
  const ms = app.data.markers.filter((m) => m.placed && m.category === catId && (!subId || m.subcategory === subId));
  if (ms.length) {
    const b = L.latLngBounds(ms.map((m) => app.engine.toLatLng(m.x, m.y)));
    app.engine.map.flyToBounds(b.pad(0.15), { maxZoom: app.engine.focusZoom(), duration: 0.6, animate: animate() });
  } else {
    toast(`No ${app.data.catById.get(catId).name} markers are placed on the map yet`);
  }
}

// ---------- map controls ----------
function wireMapControls() {
  const icons = { 'zoom-in': 'plus', 'zoom-out': 'minus', reset: 'reset', locate: 'locate', picker: 'crosshair', place: 'pin' };
  document.querySelectorAll('[data-map]').forEach((b) => { b.innerHTML = svg(icons[b.dataset.map], { size: 18 }); });
  $('.map-controls').addEventListener('click', (e) => {
    const b = e.target.closest('[data-map]');
    if (!b) return;
    const map = app.engine.map;
    switch (b.dataset.map) {
      case 'zoom-in': map.zoomIn(); break;
      case 'zoom-out': map.zoomOut(); break;
      case 'reset': app.engine.resetView(); break;
      case 'locate': {
        if (app.panel.id) { app.layer.focus(app.panel.id); break; }
        const bounds = app.layer.visibleBounds();
        if (bounds) map.flyToBounds(bounds.pad(0.1), { maxZoom: app.engine.focusZoom(), duration: 0.6, animate: animate() });
        else { app.engine.resetView(); toast('No visible markers to locate — showing the whole map'); }
        break;
      }
      case 'picker': {
        const on = !app.engine.picker;
        app.engine.setPicker(on);
        b.setAttribute('aria-pressed', String(on));
        b.classList.toggle('active', on);
        toast(on ? 'Coordinate picker on — click the map' : 'Coordinate picker off');
        break;
      }
      case 'place': {
        const on = !app.placer.open;
        app.placer.setOpen(on);
        if (on) app.panel.id && app.panel.close();
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', String(on));
        break;
      }
      default:
    }
  });
  bus.on('placerClosed', () => {
    const b = $('[data-map="place"]');
    b.classList.remove('active');
    b.setAttribute('aria-pressed', 'false');
  });
  const syncPickerBtn = () => {
    const btn = $('[data-map="picker"]');
    btn.hidden = !getSettings().coordinatePicker;
    if (btn.hidden && app.engine.picker) { app.engine.setPicker(false); btn.classList.remove('active'); btn.setAttribute('aria-pressed', 'false'); }
    const pb = $('[data-map="place"]');
    pb.hidden = !getSettings().placementTool;
    if (pb.hidden && app.placer.open) { app.placer.setOpen(false); pb.classList.remove('active'); pb.setAttribute('aria-pressed', 'false'); }
  };
  syncPickerBtn();
  bus.on('settings', syncPickerBtn);
}

function wireChrome() {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    switch (b.dataset.act) {
      case 'menu': openMenu(true); break;
      case 'close-menu': openMenu(false); break;
      case 'open-sidebar': openSidebar(true); break;
      case 'close-sidebar': openSidebar(false); break;
      case 'dismiss-ph': $('#map-placeholder').hidden = true; break;
      case 'back':
        if (app.history > 0) history.back(); else openMenu(true);
        break;
      default:
    }
  });
  $('#nav-drawer').addEventListener('click', (e) => { if (e.target.id === 'nav-drawer') openMenu(false); });
  $('#sidebar-scrim').addEventListener('click', () => openSidebar(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { openMenu(false); openSidebar(false); }
  });
}

// ---------- boot ----------
async function boot() {
  applySettings();
  renderNav();
  wireChrome();
  try {
    setBoot('Loading marker data…');
    const data = await loadData();
    app.data = data;
    applyDrafts(data); // owner's unsaved placements (placement tool)
    progress.init(data);
    filters.init(data);

    setBoot('Loading map image…');
    const engine = new MapEngine($('#map'), MAP_CONFIG, { imageOverride: overrides.map, getSettings });
    await engine.init();
    app.engine = engine;
    $('#map-placeholder').hidden = engine.hasImage;

    app.panel = new InfoPanel($('#info-panel'), data, {
      onClose: () => { app.layer.select(null); if (location.hash.startsWith('#/map/')) history.replaceState(null, '', '#/map'); },
      onLocate: (id) => app.layer.focus(id),
    });
    app.layer = new MarkerLayer(engine, data, { onSelect: (id) => selectMarker(id) });
    app.sidebar = new Sidebar($('#sidebar-content'), data);
    app.search = new Search($('#marker-search'), $('#search-results'), data, {
      onMarker: (id) => showOnMap(id),
      onCategory: (catId, subId) => showCategory(catId, subId),
    });
    app.tracker = new Tracker($('#page-tracker'), data, {
      onShowCategory: (catId) => afterMap(() => showCategory(catId)),
    });
    app.guide = new GuidePage($('#page-guide'), data, app.tracker, {
      onViewOnMap: (id) => showOnMap(id),
    });
    app.settingsPage = new SettingsPage($('#page-settings'), data, { getEngine: () => app.engine });
    app.placer = new Placer($('#placer'), data, engine, app.layer);
    wireMapControls();

    if (data.datasetLabel || overrides.map) {
      const banner = $('#dataset-banner');
      banner.textContent = [data.datasetLabel, overrides.map && `Preview map: ${overrides.map}`].filter(Boolean).join(' · ');
      banner.hidden = false;
    }

    window.addEventListener('hashchange', route);
    route();
    document.body.classList.add('ready');
    $('#boot').remove();
    window.LeonidaGuide = app; // handy for debugging in the console
  } catch (err) {
    console.error(err);
    const offline = location.protocol === 'file:';
    $('#boot').innerHTML = `
      <div class="boot-error">
        <div class="boot-logo"><span class="logo-mark"></span><span>Leonida<b>Guide</b></span></div>
        <h2>The map data couldn't be loaded</h2>
        <p>${offline
          ? 'You opened index.html directly from your computer. Browsers block data files from loading this way. Open the site through GitHub Pages, or run a local web server (see README → "Running locally").'
          : `${esc(err.message)}. Check that the data folder was uploaded and that every JSON file is valid.`}</p>
        <button type="button" class="btn btn-primary" onclick="location.reload()">Try again</button>
      </div>`;
  }
}

boot();
