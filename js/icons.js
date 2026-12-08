// LeonidaGuide icon set — simple stroke glyphs drawn on a 24×24 grid.
// Category glyphs are referenced by name from data/categories.json ("icon").

const GLYPHS = {
  // ---- category glyphs ----
  pin: '<path d="M12 21s-6-5.6-6-10a6 6 0 0 1 12 0c0 4.4-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>',
  mask: '<path d="M3 9c3-2 15-2 18 0v2c0 3-3 5-5 5-1.5 0-2.5-1-4-1s-2.5 1-4 1c-2 0-5-2-5-5z"/><circle cx="8.5" cy="11" r="1.2"/><circle cx="15.5" cy="11" r="1.2"/>',
  car: '<path d="M5 16v-4l2-5h10l2 5v4z"/><path d="M5 12h14"/><circle cx="8" cy="16.5" r="1.5"/><circle cx="16" cy="16.5" r="1.5"/>',
  'star-car': '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  shirt: '<path d="M8 4L4 7l2 3 2-1v11h8V9l2 1 2-3-4-3c-1 1.5-2.5 2-4 2s-3-.5-4-2z"/>',
  cup: '<path d="M6 8h10v6a4 4 0 0 1-4 4h-2a4 4 0 0 1-4-4z"/><path d="M16 10h2a2 2 0 0 1 0 4h-2"/><path d="M9 3v2M12 3v2"/>',
  compass: '<circle cx="12" cy="12" r="8"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  chest: '<rect x="4" y="9" width="16" height="10" rx="1"/><path d="M4 9a8 4 0 0 1 16 0"/><path d="M4 13h16"/><rect x="10.5" y="12" width="3" height="3"/>',
  card: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M12 9l2 3-2 3-2-3z"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>',
  spray: '<rect x="7" y="9" width="7" height="12" rx="1.5"/><path d="M9 9V6h3v3"/><path d="M16 5h.01M18 3h.01M18 7h.01M20 5h.01"/>',
  ball: '<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4a12 12 0 0 1 0 16M12 4a12 12 0 0 0 0 16"/>',
  flag: '<path d="M6 21V4"/><path d="M6 4h11l-2 4 2 4H6"/>',
  ramp: '<path d="M3 19h18"/><path d="M3 19l13-8v8"/><path d="M14 5c2.5 0 4.5 1 6 3"/>',
  checkered: '<path d="M6 21V4"/><rect x="6" y="4" width="13" height="9"/><path d="M6 8.5h13M10.3 4v9M14.6 4v9"/>',
  briefcase: '<rect x="3" y="7" width="18" height="12" rx="2"/><path d="M9 7V5h6v2M3 12h18"/>',

  // ---- interface glyphs ----
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  'eye-off': '<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.1 3.9M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.6 9.6 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  reset: '<path d="M4 4v6h6"/><path d="M4.5 15a8 8 0 1 0 1.9-8.3L4 10"/>',
  locate: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  back: '<path d="M15 6l-6 6 6 6"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  map: '<path d="M9 4L3 6.5v13.5L9 17.5l6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4"/><path d="M12 13v4M8 20h8M9 17h6"/>',
  gem: '<path d="M6 4h12l3 5-9 11L3 9z"/><path d="M3 9h18M9 4l3 16 3-16"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  filter: '<path d="M4 5h16l-6 7.5V19l-4-2v-4.5z"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  upload: '<path d="M12 16V5M7 10l5-5 5 5M5 20h14"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  play: '<path d="M8 5v14l11-7z"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/>',
  crosshair: '<path d="M12 3v6M12 15v6M3 12h6M15 12h6"/><circle cx="12" cy="12" r="1"/>',
  palm: '<path d="M12 21c0-5 .5-9 2-12"/><path d="M14 9c-1-3-4-4-7-3 2 0 4 1 5 3M14 9c1-3 4-4 7-2-2-.2-4 .5-5 2M14 9c-3-1-6 1-7 4 1.5-1.5 4-2.5 6-2M14 9c3 0 5 2 5.5 5-1-1.8-3-3.2-5-3.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>',
};

export function svg(name, { size = 18, cls = '', stroke = 'currentColor', width = 2 } = {}) {
  const body = GLYPHS[name] || GLYPHS.pin;
  return `<svg class="ico ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

// Marker pin artwork. Colour comes from the category; completed markers get a check badge.
export function markerSvg(category, { completed = false } = {}) {
  const color = category?.color || '#754078';
  const glyph = GLYPHS[category?.icon] || GLYPHS.pin;
  return `
<svg class="lg-pin-svg" viewBox="0 0 36 46" width="36" height="46" aria-hidden="true">
  <path class="lg-pin-shape" d="M18 44c-1.4-2.3-14-15.4-14-26a14 14 0 0 1 28 0c0 10.6-12.6 23.7-14 26z" fill="${color}" stroke="#fff" stroke-width="2.2"/>
  <g transform="translate(8.5 8.5) scale(.79)" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${glyph}</g>
  ${completed ? `<g class="lg-pin-check"><circle cx="29" cy="7" r="6.5" fill="#fff" stroke="${color}" stroke-width="1.5"/><path d="M26 7.2l2 2 3.8-4" fill="none" stroke="#452448" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>` : ''}
</svg>`;
}

export function categoryBadge(category, size = 30) {
  const color = category?.color || '#754078';
  return `<span class="cat-badge" style="--cat:${color};width:${size}px;height:${size}px">${svg(category?.icon, { size: Math.round(size * 0.58), stroke: '#fff' })}</span>`;
}
