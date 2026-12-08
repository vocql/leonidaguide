// =====================================================================
//  LeonidaGuide — MAP IMAGE CONFIGURATION
//  This is the only file you need to edit when you replace the map.
// =====================================================================
//
//  Marker coordinates (x / y in data/*.json) are PIXELS on the reference
//  map image: x grows to the right, y grows downwards, (0,0) = top-left.
//
//  • Same layout, different resolution (e.g. a sharper 16k export of the
//    same map): set referenceWidth/referenceHeight to the size the markers
//    were authored on and every marker is rescaled automatically.
//  • Different crop / layout: adjust `calibration` (see README, section
//    "Recalibrating coordinates") — no marker file needs editing.
// =====================================================================

const MAP_CONFIG = {
  // Path to the map image, relative to index.html. PNG, JPG and WebP all work.
  image: 'assets/map/leonida-map.webp',

  // Tried in order if `image` is missing (lets you drop in a .png/.jpg without editing).
  fallbackImages: ['assets/map/leonida-map.png', 'assets/map/leonida-map.jpg'],

  // Image size in pixels. Leave null to detect it automatically from the file.
  width: null,
  height: null,

  // Size of the image the marker coordinates were authored on.
  // null = same as the current image (no rescaling).
  referenceWidth: null,
  referenceHeight: null,

  // Fine adjustment applied to every marker AFTER rescaling:
  //   finalX = x * scaleX + offsetX      finalY = y * scaleY + offsetY
  calibration: { scaleX: 1, scaleY: 1, offsetX: 0, offsetY: 0 },

  // Canvas size used to keep the map usable when no image has been added yet.
  placeholderSize: { width: 8192, height: 8192 },

  // Zoom. In this engine zoom 0 = 1 image pixel per screen pixel,
  // -1 = half size, +1 = double size, etc.
  maxZoom: 2,            // how far players can zoom in (absolute)
  minZoomBelowFit: 1,    // how far below "whole map fits" players can zoom out
  zoomSnap: 0.25,
  zoomDelta: 0.5,
  wheelPxPerZoomLevel: 110,

  // Zoom used when jumping to a marker from search, relative to the "fit" zoom.
  focusZoomAboveFit: 3,

  // How far past the image edge players can drag (fraction of the image size).
  boundsPadding: 0.2,

  // Map background shown around the image edges (matches typical ocean colour).
  backgroundColor: '#1b3a4b',

  // Marker clustering.
  clustering: {
    enabled: true,
    maxClusterRadius: 56,
    // Clusters break into individual markers this many zoom levels above "fit".
    disableAboveFit: 2.5,
  },
};

export default MAP_CONFIG;
