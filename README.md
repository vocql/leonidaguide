# LeonidaGuide

**LeonidaGuide** is a fan-made Grand Theft Auto VI 100% completion companion. It includes an interactive Leonida map with a custom image-based map engine, a category sidebar, search, filters, marker info panels, guide pages and a 100% completion tracker based on the in-game *Progress › Stats › 100% Completion* screen.

It is a static site (HTML, CSS, vanilla JavaScript and JSON), so it runs on GitHub Pages with no backend, no build step and no paid services.

> Fan project, not affiliated with Rockstar Games or Take-Two Interactive.

---

## Contents

- [Features](#features)
- [How visitor progress is saved](#how-visitor-progress-is-saved)
- [Project structure](#project-structure)
- [Deploying to GitHub Pages](#deploying-to-github-pages)
- [Running locally](#running-locally)
- [Adding / replacing the map image](#adding--replacing-the-map-image)
- [Adding markers](#adding-markers)
- [Recalibrating coordinates](#recalibrating-coordinates)
- [Editing the 100% tracker](#editing-the-100-tracker)
- [Categories](#categories)
- [YouTube video guides](#youtube-video-guides)
- [Testing](#testing)
- [Data policy](#data-policy)
- [Credits](#credits)

---

## Features

**Interactive map**
- Custom map engine on Leaflet `CRS.Simple`. Markers are positioned in **image pixels**, so they stay pinned while you zoom, pan or resize.
- Mouse-wheel, button, double-click and pinch zoom; mouse and touch dragging; reset view; locate (selected marker or all visible markers).
- Marker clustering when zoomed out, individual markers when zoomed in. Only markers inside the view get DOM elements, so the map handles thousands of markers.
- Category-coloured pin icons. Completed markers are faded and carry a check badge.
- Info panel: name, category, subcategory, coordinates, description, screenshot, completion checkbox, Complete/Incomplete status, personal notes, YouTube video cards and external links.
- Deep links: `#/map/<marker-id>` opens a marker directly.
- Optional **coordinate picker** (Settings → Map view) that shows the x/y of any point you click, for adding markers.

**Sidebar**
- Back button, navigation menu, search with keyboard support, *All Markers* counters (completed / incomplete / total), quick filters, **Create Filter** (saved custom filters), and 16 expandable categories with subcategories. Each category has a count, percentage, progress bar and show/hide controls.

**Pages**
- **100% Completion Tracker**: every row from the in-game 100% screen with its in-game total (Story & Tasks, Exploration & Activities, Discovery). Use +/−, type a number, or tick a row off. Map discoveries are tracked separately and never counted as official completion.
- **Collectibles Guide**, **Activities Guide**, **Stunts & Racing** and **Vehicles Guide**: built from the same marker data, so ticking an entry also ticks it on the map. Each page shows its related in-game 100% items at the top.
- **Settings**: theme (3 pink/purple variants), marker size, reduce motion, show completed/incomplete markers, show/hide all, default zoom, remember map position, reset map position, export/import progress (JSON) and reset progress (with confirmation).

**Responsive**: on desktop the sidebar sits on the left and the map fills the rest of the screen. On phones and tablets the sidebar slides out and the info panel becomes a bottom sheet.

## How visitor progress is saved

Every visitor gets **their own** tracker automatically. Completed markers, notes, 100% tracker values, filters and settings are saved in that visitor's browser (`localStorage`) the moment they change. Nobody needs an account, and one visitor's progress never affects another's.

Visitors can move progress to another device or browser with **Settings → Export progress** and **Import progress**. Clearing browser data erases the saved progress, so the drawer and Settings page remind users to export a backup.

## Project structure

```
LeonidaGuide/
├── index.html              App shell (map view, pages, navigation)
├── .nojekyll               Tells GitHub Pages to serve files as-is
├── assets/
│   ├── map/                ← put leonida-map.webp here
│   ├── icons/favicon.svg
│   ├── images/             Marker screenshots (optional)
│   └── thumbnails/         Custom video thumbnails (optional)
├── css/
│   ├── themes.css          Palette + theme variants
│   ├── style.css           Layout, sidebar, components, pages
│   ├── map.css             Map, markers, clusters, controls, info panel
│   └── responsive.css      Tablet / phone layouts
├── js/
│   ├── map-config.js       ★ Map image configuration (the only file to edit for a new map)
│   ├── app.js              Boot, routing, wiring
│   ├── map.js              Map engine (image, coordinates, zoom limits, view, picker)
│   ├── markers.js          Marker layer, clustering, icon updates
│   ├── filters.js          Visibility, quick filters, custom filters
│   ├── progress.js         Completion, notes, tracker values (localStorage)
│   ├── search.js           Marker / category search
│   ├── sidebar.js          Sidebar UI + Create Filter dialog
│   ├── panel.js            Marker info panel + video cards
│   ├── tracker.js          100% Completion Tracker page
│   ├── guides.js           Guide pages
│   ├── settings.js         Settings page, export/import/reset
│   ├── placer.js           Marker placement tool (site owner)
│   ├── data.js             JSON loading + validation
│   ├── icons.js            SVG icon set + marker pins
│   └── util.js             Storage, events, helpers
├── data/
│   ├── categories.json     Categories, subcategories, icons, colours
│   ├── completion.json     100% requirements (from the in-game screen)
│   ├── manifest.json       List of marker files to load
│   └── locations.json, robberies.json, vehicles.json, collectibles.json,
│       activities.json, exploration.json, stunts.json, racing.json,
│       sports.json, treasures.json, other.json
├── vendor/                 Leaflet 1.9.4 + Leaflet.markercluster 1.5.3 (bundled, no CDN needed)
└── tests/                  Optional automated browser tests + clearly-fake fixture data
```

## Deploying to GitHub Pages

1. Create a new **public** repository named `LeonidaGuide` on GitHub.
2. Upload everything in this folder to the repository root, including the hidden `.nojekyll` file. Either:
   - drag the files into GitHub's **Add file → Upload files** page, or
   - use git:
     ```bash
     cd LeonidaGuide
     git init
     git add .
     git commit -m "Initial LeonidaGuide site"
     git branch -M main
     git remote add origin https://github.com/<your-username>/LeonidaGuide.git
     git push -u origin main
     ```
3. In the repo, open **Settings → Pages**. Under *Build and deployment* choose **Deploy from a branch**, branch **main**, folder **/ (root)**, then **Save**.
4. After a minute or two the site is live at `https://<your-username>.github.io/LeonidaGuide/`.

All paths are relative, so the site also works on a custom domain or in a sub-folder. To update content later, edit or upload the JSON / image files and commit. GitHub Pages republishes automatically, and visitors see the changes on refresh.

## Running locally

Browsers block JSON files from loading when `index.html` is opened straight from disk (`file://`). Serve the folder with any static server instead:

```bash
cd LeonidaGuide
python3 -m http.server 8000      # then open http://localhost:8000
# or: npx serve .
```

## Adding / replacing the map image

1. Save your map image as **`assets/map/leonida-map.webp`**. If that file is missing, `leonida-map.png` and `leonida-map.jpg` are tried as fallbacks.
2. Refresh. The width and height are detected automatically.

Until an image is added, the map shows a blank canvas and a note explaining where the file goes, and every feature keeps working.

Everything about the image is in **`js/map-config.js`**: path, fallbacks, optional fixed size, zoom limits, drag padding, background colour, clustering and calibration. Nothing else needs to change.

- **Large images:** a single WebP of roughly 8k–12k pixels per side works well. WebP keeps the download small.
- **Same layout, new resolution:** if you swap in a sharper export of the same map (for example 8192 px wide → 16384 px wide), set `referenceWidth` / `referenceHeight` in `map-config.js` to the size the markers were placed on. Every marker is rescaled automatically.
- Only use images you have the right to publish.

## Adding markers

Markers live in the JSON files in `data/`. Each file looks like this:

```json
{
  "version": 1,
  "markers": [
    {
      "id": "card-001",
      "name": "Name of the location",
      "category": "collectible-cards",
      "subcategory": "individual-card-locations",
      "x": 1250,
      "y": 840,
      "description": "Where exactly it is and how to get it.",
      "requirements": "Optional: anything needed first.",
      "image": "assets/images/card-001.webp",
      "video": { "url": "https://www.youtube.com/watch?v=VIDEO_ID", "title": "Video title" },
      "links": [{ "label": "Source", "url": "https://…" }],
      "source": "Where this information was verified",
      "completed": false
    }
  ]
}
```

| Field | Required | Notes |
|---|---|---|
| `id` | ✔ | Unique across **all** files. Never change an id after publishing, because visitors' saved progress is keyed by it. |
| `name` | ✔ | Shown on the map, in search and in the guides. |
| `category` / `subcategory` | ✔ | Ids from `data/categories.json`. |
| `x`, `y` | | Pixels on the reference map image. (0,0) is the **top-left** corner and `y` grows downwards. Leave them out to list a location before it has been placed: it still appears in search, the guides and the tracker, and shows "Not on the map yet". |
| `description`, `requirements`, `source` | | Plain text. |
| `image` | | Reference screenshot (relative path or https URL). |
| `video` / `videos` | | YouTube URL string, or `{url, title, thumbnail}`. A thumbnail is generated for YouTube links. |
| `links` | | Array of `{label, url}`. |
| `completed` | | Default state for new visitors (normally `false`). |

### Placing markers with the placement tool (fastest)

1. Open **Settings → Map view** and turn on **Marker placement tool (site owner)**.
2. On the map, click the new pin button under the map controls. A panel lists every location from the data files that has no position yet.
3. Click a location, then click its exact spot on your map. The marker appears immediately and the tool moves on to the next location. Click an already-placed location to move it.
4. Click **Download updated files**. You get the changed data file(s), such as `treasures.json`, with `x` / `y` filled in.
5. Upload those files to the `data/` folder of your repository, replacing the old ones. Every visitor sees the markers after GitHub Pages republishes.

Placements are drafts saved only in your browser until you upload the files. **Discard drafts** puts everything back the way it was.

**Single coordinates:** turn on **Settings → Map view → Coordinate picker**. A crosshair button appears on the map. Click any spot to see its `x` / `y` and copy them in JSON format.

You can put a marker in any data file. To add a new file, create it and add its name to `data/manifest.json`. On load, invalid entries (unknown category, missing id, bad coordinates, duplicate ids) are skipped and listed as warnings in the browser console.

**Preview before publishing:** `index.html?dataset=some/folder` loads `some/folder/manifest.json` instead of `data/`, and `?map=path/to/image.png` previews a different map image. A pink banner shows when a preview is active.

## Recalibrating coordinates

If a new map image has a different crop or offset than the one your markers were placed on, edit `calibration` in `js/map-config.js` instead of touching marker files:

```
finalX = x * (imageWidth / referenceWidth)  * scaleX + offsetX
finalY = y * (imageHeight / referenceHeight) * scaleY + offsetY
```

1. Pick two markers far apart whose real positions you know on the new image (use the coordinate picker).
2. `scaleX = (newX2 − newX1) / (oldX2 − oldX1)`, then `offsetX = newX1 − oldX1 × scaleX`. Do the same for Y.
3. Refresh and check a few markers.

## Editing the 100% tracker

`data/completion.json` holds the requirement list. It was built from the in-game *Progress › Stats › 100% Completion* screen: 35 rows across **Story & Tasks**, **Exploration & Activities** and **Discovery**, each with its in-game total.

```json
{ "id": "stunts-completed", "name": "Stunts Completed", "group": "exploration-activities",
  "type": "count", "target": 300, "weight": 1, "mapCategory": "stunts" }
```

- `type`: `count`, `money` (shown as $, steps of $1,000), `percent`, or `check` (a plain tick box).
- `weight`: how much the row counts toward the overall percentage. The game doesn't publish weights, so every row is `1` and the page labels the result **Estimated**. If official weights are ever confirmed, enter them and set `"verified": true` to remove the label.
- `mapCategory` (optional): shows a "Map: X/Y marked" shortcut linking the row to that map category.
- The in-game list scrolls. If you find rows that weren't in the reference screenshots, add them with the same format. Never change an existing `id`, because saved values are keyed by it.

## Categories

`data/categories.json` defines the 16 main categories (Locations, Robberies, Vehicles, Style, Food & Drink, Standout Vehicles, Exploration, Kenton's Treasures, Collectible Cards, WAiNK Locations, AHOL Street Art – Geographies of Trash, Sports, Activities, Stunts, Racing, Illegal Operations) and their subcategories. Each category has a unique `color`, an `icon` (glyph names are in `js/icons.js`), and a `group` used by the quick filters (`locations`, `activities`, `collectibles`, `vehicles`, `exploration`).

## YouTube video guides

Add a `video` (or `videos` array) to any marker. LeonidaGuide shows the thumbnail, title and a **Watch video** link that opens YouTube. Only use real video URLs that show that exact location.

## Testing

`tests/run_tests.py` serves the repo the same way GitHub Pages does and drives it in headless Chromium using **clearly fake** fixture data (`tests/fixtures/`: about 1,500 "Test Marker" entries on a generated "TEST IMAGE" map). It covers map loading, the placeholder, zoom (buttons, wheel, double-click, pinch), mouse and touch dragging, marker positioning, clustering, category and subcategory visibility, every quick filter, custom filters, search (markers and categories), info panels, completion and undo, notes, persistence across reloads, the tracker, every guide page, export/import/reset, settings, the coordinate picker, the back button, and the mobile layout.

```bash
pip install playwright && python -m playwright install chromium
python tests/run_tests.py
```

The fixture data is only loaded when you add `?dataset=tests/fixtures` to the URL. The real site never loads it.

## Data policy

LeonidaGuide does not ship invented locations, collectibles, coordinates or videos. The data currently includes the **7 Kenton's Treasures dive sites**, whose names are confirmed by two independent guides. They have no coordinates yet; place them on your map with the placement tool. Every other category shows "No verified markers yet" until real, verified markers are added. Marker coordinates can only be placed accurately on the actual map image you add. The 100% tracker rows and totals come from the in-game screen. Their weighting is labelled as an estimate.

## Credits

- [Leaflet](https://leafletjs.com) 1.9.4 (BSD-2-Clause) and [Leaflet.markercluster](https://github.com/Leaflet/Leaflet.markercluster) 1.5.3 (MIT) are bundled in `vendor/`, with their licences.
- Fonts: Oswald and Inter via Google Fonts (system fonts are used if they can't load).
- Grand Theft Auto, GTA VI and related names are trademarks of Take-Two Interactive Software. This is an unofficial fan guide.
