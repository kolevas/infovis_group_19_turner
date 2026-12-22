// Leaflet base map + D3 cluster layer (Person A).
// Element: <div id="map"> in index.html.
//
// Reads:  state.filters, state.selectedYear (which collisions to show), state.mode
// Writes: state.mapBounds = { south, west, north, east } on zoom/pan (the line chart uses it)
//         state.selectedCollision when a single collision is clicked
import { state, setState, subscribe } from "../state.js";
import { query, whereClause } from "../data.js";
import { showTooltip, hideTooltip } from "../tooltip.js";
import { showPopup } from "./popup.js";
import { initTrafficLayer } from "./trafficLayer.js";

export function initMap() {
  // TODO: Leaflet map centred on Great Britain (about [54.5, -3], zoom 6) with an OpenStreetMap tile layer
  // TODO: an SVG layer on top of the map for the D3 circles (L.svg() or an overlay pane)
  // TODO: on "moveend": redraw the clusters and setState({ mapBounds: { south, west, north, east } })
  // TODO: subscribe("map", ...): reload the points when filters or selectedYear change (NOT on mapBounds)
  // TODO: initTrafficLayer(map)
  loadPoints();
}

async function loadPoints() {
  const points = await query(`
    SELECT collision_index, latitude, longitude, collision_severity
    FROM collisions ${whereClause(state)}`);
  // TODO: build a Supercluster index from the points (as GeoJSON features). This is slow (~1-2 s for
  //       all points), so only rebuild it here, when the filters change, never on zoom/pan
  // TODO: use Supercluster's map/reduce options to count fatal/serious/slight per cluster
  // TODO: redraw the clusters for the current view
}

function drawClusters() {
  // TODO: index.getClusters([west, south, east, north], zoom)
  // TODO: circle size = number of collisions, colour = severity (CSS variables --sev-fatal etc.)
  // TODO: click a cluster -> zoom in (index.getClusterExpansionZoom); click a single point -> showPopup
  // TODO: tooltip on a cluster: number of collisions and how many were fatal / serious / slight
  // TODO: legend for size and colour
}
