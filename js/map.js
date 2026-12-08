// LeonidaGuide map engine — a reusable image-based map built on Leaflet's CRS.Simple.
// It knows nothing about markers or categories: it turns image-pixel coordinates
// into map positions, handles the image, zoom limits, view state and map tools.

/* global L */
import { storage, toast, esc, animate } from './util.js';
import { svg } from './icons.js';

const VIEW_KEY = 'mapView';

function probeImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve({ src, width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export class MapEngine {
  constructor(container, config, { imageOverride = null, getSettings = () => ({}) } = {}) {
    this.container = container;
    this.config = config;
    this.imageOverride = imageOverride;
    this.getSettings = getSettings;
    this.map = null;
    this.hasImage = false;
    this.picker = false;
    this.listeners = [];
  }

  // ---------- setup ----------
  async init() {
    const cfg = this.config;
    const candidates = this.imageOverride
      ? [this.imageOverride]
      : [cfg.image, ...(cfg.fallbackImages || [])].filter(Boolean);

    let found = null;
    for (const src of candidates) {
      found = await probeImage(src);
      if (found) break;
    }
    this.tried = candidates;
    this.hasImage = !!found;
    this.imageSrc = found?.src || null;
    this.width = cfg.width || found?.width || cfg.placeholderSize.width;
    this.height = cfg.height || found?.height || cfg.placeholderSize.height;
    // Size the marker coordinates were authored against.
    this.refWidth = cfg.referenceWidth || this.width;
    this.refHeight = cfg.referenceHeight || this.height;

    this.bounds = L.latLngBounds([-this.height, 0], [0, this.width]);
    const padX = this.width * cfg.boundsPadding;
    const padY = this.height * cfg.boundsPadding;
    const maxBounds = L.latLngBounds([-this.height - padY, -padX], [padY, this.width + padX]);

    this.container.style.background = cfg.backgroundColor;
    this.map = L.map(this.container, {
      crs: L.CRS.Simple,
      minZoom: -20, // real limits are set in computeZoomLimits()
      maxZoom: 20,
      zoomControl: false,
      attributionControl: false,
      zoomSnap: cfg.zoomSnap,
      zoomDelta: cfg.zoomDelta,
      wheelPxPerZoomLevel: cfg.wheelPxPerZoomLevel,
      maxBounds,
      maxBoundsViscosity: 0.85,
      bounceAtZoomLimits: false,
      doubleClickZoom: true,
      touchZoom: true,
      dragging: true,
      tapTolerance: 15,
      preferCanvas: false,
    });

    if (this.hasImage) {
      this.imageLayer = L.imageOverlay(this.imageSrc, this.bounds, { className: 'lg-map-image', interactive: false }).addTo(this.map);
      this.container.classList.remove('map-missing');
    } else {
      this.container.classList.add('map-missing');
      L.rectangle(this.bounds, { color: '#F2B6D9', weight: 1.5, dashArray: '6 8', fill: false, interactive: false }).addTo(this.map);
    }

    this.computeZoomLimits();
    this.restoreView();
    this.map.on('moveend zoomend', () => this.saveView());
    this.map.on('mousemove', (e) => this.updateReadout(e.latlng));
    this.map.on('click', (e) => this.onMapClick(e));
    window.addEventListener('resize', () => this.refreshSize());
    return this;
  }

  computeZoomLimits() {
    const cfg = this.config;
    // getBoundsZoom clamps to the current limits, so open them up first.
    this.map.options.minZoom = -20;
    this.map.options.maxZoom = 20;
    this.fitZoom = this.map.getBoundsZoom(this.bounds, false);
    this.map.setMinZoom(Math.floor((this.fitZoom - cfg.minZoomBelowFit) * 4) / 4);
    this.map.setMaxZoom(Math.max(cfg.maxZoom, this.fitZoom + 1));
  }

  refreshSize() {
    if (!this.map) return;
    this.map.invalidateSize({ pan: false });
    this.computeZoomLimits();
  }

  // ---------- coordinates ----------
  // Data (reference image pixels) → Leaflet LatLng
  toLatLng(x, y) {
    const c = this.config.calibration || {};
    const rx = this.width / this.refWidth;
    const ry = this.height / this.refHeight;
    const px = x * rx * (c.scaleX ?? 1) + (c.offsetX ?? 0);
    const py = y * ry * (c.scaleY ?? 1) + (c.offsetY ?? 0);
    return L.latLng(-py, px);
  }

  // Leaflet LatLng → data (reference image pixels). Inverse of toLatLng.
  toImageXY(latlng) {
    const c = this.config.calibration || {};
    const rx = this.width / this.refWidth;
    const ry = this.height / this.refHeight;
    const x = (latlng.lng - (c.offsetX ?? 0)) / (c.scaleX ?? 1) / rx;
    const y = (-latlng.lat - (c.offsetY ?? 0)) / (c.scaleY ?? 1) / ry;
    return { x: Math.round(x), y: Math.round(y) };
  }

  // ---------- view ----------
  defaultZoom() {
    const s = this.getSettings();
    const offset = Number(s.defaultZoomOffset) || 0;
    return Math.min(this.map.getMaxZoom(), this.fitZoom + offset);
  }

  resetView(animate = true) {
    const center = this.bounds.getCenter();
    this.map.setView(center, this.defaultZoom(), { animate: animate && !document.documentElement.classList.contains('reduce-motion') });
  }

  restoreView() {
    const s = this.getSettings();
    const saved = s.rememberView !== false ? storage.get(VIEW_KEY) : null;
    if (saved && Number.isFinite(saved.lat) && Number.isFinite(saved.lng) && Number.isFinite(saved.zoom)
        && saved.w === this.width && saved.h === this.height) {
      this.map.setView([saved.lat, saved.lng], saved.zoom, { animate: false });
    } else {
      this.resetView(false);
    }
  }

  saveView() {
    if (this.getSettings().rememberView === false) return;
    const c = this.map.getCenter();
    storage.set(VIEW_KEY, { lat: c.lat, lng: c.lng, zoom: this.map.getZoom(), w: this.width, h: this.height });
  }

  clearSavedView() { storage.remove(VIEW_KEY); }

  focusZoom() {
    return Math.min(this.map.getMaxZoom(), this.fitZoom + this.config.focusZoomAboveFit);
  }

  flyToXY(x, y, zoom = this.focusZoom()) {
    this.map.flyTo(this.toLatLng(x, y), Math.max(zoom, this.map.getZoom()), { duration: 0.6, animate: animate() });
  }

  // ---------- coordinate picker (for adding markers / recalibrating) ----------
  setPicker(on) {
    this.picker = !!on;
    this.container.classList.toggle('picking', this.picker);
    const readout = document.getElementById('coord-readout');
    if (readout) readout.hidden = !this.picker;
    if (!this.picker) this.map.closePopup();
  }

  updateReadout(latlng) {
    if (!this.picker) return;
    const el = document.getElementById('coord-readout');
    if (!el) return;
    const { x, y } = this.toImageXY(latlng);
    el.textContent = `x ${x}  ·  y ${y}`;
  }

  onMapClick(e) {
    if (this.placeHandler) { this.placeHandler(this.toImageXY(e.latlng)); return; }
    if (!this.picker) return;
    const { x, y } = this.toImageXY(e.latlng);
    const snippet = `"x": ${x},\n"y": ${y}`;
    const html = `
      <div class="picker-pop">
        <strong>Map coordinates</strong>
        <code>x: ${x} · y: ${y}</code>
        <button type="button" class="btn btn-small btn-primary" data-copy="${esc(snippet)}">${svg('copy', { size: 14 })} Copy for JSON</button>
      </div>`;
    const pop = L.popup({ className: 'lg-popup', closeButton: true, autoPan: true })
      .setLatLng(e.latlng).setContent(html).openOn(this.map);
    pop.getElement()?.querySelector('[data-copy]')?.addEventListener('click', async (ev) => {
      try {
        await navigator.clipboard.writeText(ev.currentTarget.dataset.copy);
        toast('Coordinates copied');
      } catch {
        toast(`x: ${x}, y: ${y}`);
      }
    });
  }
}
