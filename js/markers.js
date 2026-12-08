// Marker layer: builds Leaflet markers from JSON data, clusters them, keeps the
// visible set in sync with filters and updates icons when completion changes.
// Marker DOM nodes only exist for markers inside the current view (markercluster
// removes everything outside the visible bounds).

/* global L */
import { markerSvg } from './icons.js';
import { progress } from './progress.js';
import { filters } from './filters.js';
import { bus, animate } from './util.js';

const iconCache = new Map();
function iconFor(cat, completed, selected) {
  const key = `${cat.id}|${completed}|${selected}`;
  if (!iconCache.has(key)) {
    iconCache.set(key, L.divIcon({
      className: `lg-marker${completed ? ' is-done' : ''}${selected ? ' is-selected' : ''}`,
      html: markerSvg(cat, { completed }),
      iconSize: [36, 46],
      iconAnchor: [18, 44],
    }));
  }
  return iconCache.get(key);
}

export class MarkerLayer {
  constructor(engine, data, { onSelect }) {
    this.engine = engine;
    this.data = data;
    this.onSelect = onSelect;
    this.leaflet = new Map();      // id -> L.Marker (created lazily on first need)
    this.onMap = new Set();        // ids currently in the cluster group
    this.selectedId = null;

    const cfg = engine.config.clustering || {};
    if (cfg.enabled !== false) {
      this.group = L.markerClusterGroup({
        maxClusterRadius: cfg.maxClusterRadius || 56,
        // markercluster needs integer zoom levels
        disableClusteringAtZoom: Math.round(engine.fitZoom + (cfg.disableAboveFit ?? 2.5)),
        showCoverageOnHover: false,
        spiderfyOnMaxZoom: true,
        chunkedLoading: true,
        removeOutsideVisibleBounds: true,
        iconCreateFunction: (cluster) => {
          const n = cluster.getChildCount();
          const size = n < 10 ? 34 : n < 100 ? 40 : 48;
          return L.divIcon({
            html: `<span>${n}</span>`,
            className: 'lg-cluster',
            iconSize: [size, size],
          });
        },
      });
    } else {
      this.group = L.layerGroup();
    }
    this.group.addTo(engine.map);

    bus.on('visibility', () => this.sync());
    bus.on('progress', (e) => (e?.all ? this.refreshAll() : this.refreshOne(e.id)));
    this.sync();
  }

  get(id) {
    if (this.leaflet.has(id)) return this.leaflet.get(id);
    const m = this.data.markerById.get(id);
    if (!m || !m.placed) return null;
    const cat = this.data.catById.get(m.category);
    const lm = L.marker(this.engine.toLatLng(m.x, m.y), {
      icon: iconFor(cat, progress.isCompleted(id), false),
      title: m.name,
      alt: m.name,
      keyboard: true,
      riseOnHover: true,
    });
    lm.on('click', () => this.onSelect(id));
    this.leaflet.set(id, lm);
    return lm;
  }

  // Adds/removes only the markers whose visibility changed.
  sync() {
    const toAdd = [];
    const toRemove = [];
    for (const m of this.data.markers) {
      const want = m.placed && filters.isMarkerVisible(m);
      const has = this.onMap.has(m.id);
      if (want && !has) { toAdd.push(this.get(m.id)); this.onMap.add(m.id); }
      else if (!want && has) { toRemove.push(this.get(m.id)); this.onMap.delete(m.id); }
    }
    if (toRemove.length) this.group.removeLayers ? this.group.removeLayers(toRemove) : toRemove.forEach((l) => this.group.removeLayer(l));
    if (toAdd.length) this.group.addLayers ? this.group.addLayers(toAdd) : toAdd.forEach((l) => this.group.addLayer(l));
    bus.emit('markersSynced', { visible: this.onMap.size });
  }

  refreshOne(id) {
    const m = this.data.markerById.get(id);
    if (!m) return;
    const lm = this.leaflet.get(id);
    if (lm) {
      lm.setIcon(iconFor(this.data.catById.get(m.category), progress.isCompleted(id), id === this.selectedId));
      if (this.group.refreshClusters && this.onMap.has(id)) this.group.refreshClusters(lm);
    }
    // completion may change visibility (e.g. "hide completed")
    this.sync();
  }

  refreshAll() {
    for (const id of this.leaflet.keys()) {
      const m = this.data.markerById.get(id);
      this.leaflet.get(id).setIcon(iconFor(this.data.catById.get(m.category), progress.isCompleted(id), id === this.selectedId));
    }
    this.sync();
  }

  select(id) {
    const prev = this.selectedId;
    this.selectedId = id;
    if (prev && prev !== id) this.refreshIcon(prev);
    if (id) this.refreshIcon(id);
  }

  refreshIcon(id) {
    const m = this.data.markerById.get(id);
    const lm = this.leaflet.get(id);
    if (m && lm) lm.setIcon(iconFor(this.data.catById.get(m.category), progress.isCompleted(id), id === this.selectedId));
  }

  // Moves a marker after its coordinates changed (placement tool).
  reposition(id) {
    const m = this.data.markerById.get(id);
    if (!m) return;
    const lm = this.leaflet.get(id);
    if (lm && m.placed) {
      const wasOn = this.onMap.has(id);
      if (wasOn) { this.group.removeLayer(lm); this.onMap.delete(id); }
      lm.setLatLng(this.engine.toLatLng(m.x, m.y));
    }
    this.sync();
    this.refreshIcon(id);
  }

  // Pans/zooms to a marker, opening any cluster it is hidden in.
  focus(id) {
    const m = this.data.markerById.get(id);
    if (!m || !m.placed) return;
    filters.ensureMarkerVisible(m);
    const lm = this.get(id);
    const map = this.engine.map;
    const target = Math.max(map.getZoom(), this.engine.focusZoom());
    map.once('moveend', () => {
      if (this.group.zoomToShowLayer && this.onMap.has(id)) {
        this.group.zoomToShowLayer(lm, () => this.pulse(id));
      } else {
        this.pulse(id);
      }
    });
    // On phones the info panel is a bottom sheet: aim above it so the marker stays visible.
    let center = lm.getLatLng();
    if (window.matchMedia('(max-width: 900px)').matches) {
      const pt = map.project(center, target).add([0, window.innerHeight * 0.28]);
      center = map.unproject(pt, target);
    }
    map.flyTo(center, target, { duration: 0.6, animate: animate() });
  }

  pulse(id) {
    const el = this.leaflet.get(id)?.getElement();
    if (!el) return;
    el.classList.remove('pulse');
    void el.offsetWidth;
    el.classList.add('pulse');
  }

  // Bounds of all currently visible markers (for the "locate" button).
  visibleBounds() {
    const pts = [...this.onMap].map((id) => this.leaflet.get(id).getLatLng());
    return pts.length ? L.latLngBounds(pts) : null;
  }
}
