# TURNER – Road Safety Observatory: Implementation Plan & TODOs

## Architecture

**Stack:** plain HTML + JavaScript (ES modules, no build step) + **D3 v7** + **Leaflet** (base map only) + **Supercluster** (cluster calculation only) + **DuckDB-WASM** (SQL on the dataset, in the browser). Hosted as static files on **GitHub Pages**, no server.

### Folder structure

```
/
├── index.html
├── css/style.css
├── js/
│   ├── main.js            // loads data, creates views, wires everything
│   ├── state.js           // shared state + event dispatcher
│   ├── data.js            // DuckDB setup, query(sql), whereClause(state)
│   ├── filters.js         // right control panel
│   ├── tooltip.js         // one shared tooltip used by all views
│   ├── map/
│   │   ├── map.js         // Leaflet + D3 cluster layer
│   │   ├── trafficLayer.js
│   │   ├── popup.js
│   │   └── detailView.js
│   ├── lineChart.js       // collisions per year (linked to map)
│   └── stats/
│       ├── statsView.js        // grid, open/close, expand-on-click
│       ├── severityByUser.js   // stacked bar (D2)
│       ├── weather.js          // bar (D3)
│       ├── hourDayHeatmap.js   // heatmap (D6)
│       └── trafficScatter.js   // scatterplot (D5)
├── data/                    // in git
│   ├── final_dataset.parquet    // THE dataset: one row per casualty, all columns
│   └── traffic_points.parquet   // AADF count points for the traffic layer
├── raw/                     // NOT in git: DfT downloads (input of the preprocessing)
├── preprocessing/
│   ├── final_preprocessing.py   // raw/ -> data/
│   └── preprocessing_log.txt
├── .gitignore
└── README.md
```

### Data: one dataset, no server

`final_preprocessing.py` writes everything into `data/`:

| File | One row = | Used by |
|---|---|---|
| `final_dataset.parquet` | casualty (~790K rows, ~620K collisions), all 39 columns with readable labels | every view; also teammates' Python analysis (`pd.read_parquet`) |
| `traffic_points.parquet` | AADF count point × year (2019–2024) | traffic layer |

Parquet is a compressed column format, so the whole dataset is ~30 MB and fits in GitHub (limit 100 MB).
In the browser, `data.js` loads both files into **DuckDB-WASM** and every view asks for exactly what it needs with SQL:

- table `casualties` = `final_dataset.parquet`
- view `collisions` = one row per collision (built on `casualties`)
- table `traffic_points` = `traffic_points.parquet`

### Shared state (`state.js`)

```js
state = {
  filters: { regions: [], severity: [], vehicleGroups: [], weather: [] },
  selectedYear: null,        // set by the line chart
  mapBounds: null,           // set by map zoom/pan
  selectedCollision: null,   // set by clicking a point
  mode: "collisions",        // or "traffic"
  statsOpen: false
}
```

- One `setState(changes)` function updates the state and fires a `d3.dispatch` event.
- Every view subscribes and redraws from the state. No view calls another view directly.

### Data flow

1. `main.js` calls `initData()` once (shows "Loading data…"), then creates the views.
2. `data.js` provides `query(sql)` and `whereClause(state)` → the SQL `WHERE` for the current filters (+ year if selected), so all views filter the same way.
3. **Map:** filtered collisions → Supercluster → D3 circles. On `moveend` it sets `mapBounds`.
4. **Line chart:** filtered collisions inside `mapBounds` → counts per year. Clicking a point sets `selectedYear`.
5. **Stats:** recomputed from filtered collisions when the stats view opens or filters change.

## Requirements → where they're met

| Requirement | Solution |
|---|---|
| 4 techniques | map, line, bar, heatmap, scatter (5) |
| Complex view | map: position + count + severity + traffic layer |
| 3+ interactions | filtering, zoom/pan, click selection, expand on click |
| Bidirectional link | map zoom/pan ↔ line chart year click |
| Additional interactive view | statistics charts (click to expand, hover) |
| Tooltips in 2+ views | clusters, line points, bars, heatmap cells, scatter dots |

## TODOs

### Phase 1: Foundation (do first, everyone depends on it)
- [x] Set up the repo folder structure and enable GitHub Pages
- [x] `index.html` layout: header, map area, right panel, stats overlay
- [x] `state.js` with `setState` + dispatcher
- [x] Shared `tooltip.js`

**Data setup (one dataset, no server)**
- [x] `final_preprocessing.py` writes `data/final_dataset.parquet` (instead of `raw/final_dataset.csv`) and `data/traffic_points.parquet`
- [x] Remove `export_web.py` and the split data files (`collisions.csv`, `casualties.csv`, `la_summary.csv`, `traffic_points.csv`, `lookup.json`, `details/`)
- [x] Run the preprocessing and check the Parquet file has the same rows and values as the old CSV
- [x] `data.js` with DuckDB-WASM: `initData()`, `query(sql)`, `whereClause(state)`, `getCollision(collisionIndex)`, `collisions` view
- [x] `main.js`: call `initData()`, show "Loading data…" until ready
- [x] Test the SQL queries against the Parquet files (Python DuckDB)
- [x] Test `data.js` in the browser
- [x] README: data section (the dataset, its columns, a query example, how to rebuild)
- [x] Commit the data files

### Phase 2: Views (in parallel)

**Person A – Map**
- [ ] Leaflet base map of GB
- [ ] D3 cluster layer (size = count, colour = severity) + legend
- [ ] Re-cluster on zoom/pan and filter change; set `mapBounds`
- [ ] Click cluster → zoom; click point → pop-up
- [ ] "More details" → detail view (`getCollision(collisionIndex)`), "Back to map"
- [ ] Traffic layer toggle from the `traffic_points` table
- [ ] Cluster tooltip

**Person B – Line chart + linking**
- [ ] Line chart of collisions per year, one point per year
- [ ] Recompute on `mapBounds` / filter change
- [ ] Click point → `selectedYear`; click again → reset; highlight selected point
- [ ] Title shows current scope ("current map view")
- [ ] Tooltip (year, count) + hint text
- [ ] Test the link in both directions

**Person C – Heatmap + scatterplot**
- [x] Hour × day-of-week heatmap + colour legend + tooltip
- [ ] Scatterplot of traffic vs collisions per LA + axis labels + tooltip
- [x] Both update with the filters
- [ ] Link the 4 stats charts to each other: clicking a bar (road user / weather), a heatmap cell or a scatter dot filters the other charts, so the user can explore how they relate instead of comparing 4 separate summaries in their head

**Person D – Filters + bar charts + stats shell**
- [x] Filter panel (region, severity, vehicle type, weather) → `setState`
- [x] "Reset all filters" button
- [x] Stats overlay: open/close, grid, expand on click, "Back to map"
- [x] Stacked bar of severity by road user type + legend + tooltip
- [x] Bar chart of weather × severity + tooltip

### Phase 3: Integration and polish
- [ ] Check performance with all ~620K points; if slow, default to fewer years or serious + fatal only
- [ ] Titles, axis labels, units, legends and a short instruction line in every view
- [x] Consistent severity colours across all views
- [ ] Test in Chrome + Firefox on the deployed link
- [ ] Walk through the Steve and Lidia scenarios end to end

### Phase 4: Submission
- [ ] README: abstract (100–250 words), teaser, how to run locally (`python -m http.server`), contributions, generative AI statement
- [ ] Teaser screenshot at 1920×1080
- [ ] Slides (PDF)
- [ ] 10–12 min video, everyone speaks; upload unlisted to YouTube
- [ ] Submit on TUWEL: repo link, deployed link, video link, teaser, slides

## Main risks
- **Performance:** Supercluster on 620K points takes ~1–2 s per re-index. Rebuild only on filter change, not on zoom.
- **Traffic layer:** needs AADF count-point coordinates from `dft_traffic_counts_aadf.csv`; written to `traffic_points.parquet` by the preprocessing.
- **First load:** DuckDB-WASM + the data take a few seconds on the first visit; show a loading message.
- **Integration:** agree on the `state` shape and data file columns in Phase 1, before anyone builds a view.
