// Statistics overlay with the four charts (Person D).
// Elements: <button id="stats-toggle">, <div id="stats-overlay" hidden> with one .stats-cell per chart.
//
// Reads/writes: state.statsOpen. Charts are only drawn while the overlay is open.
import { state, setState, subscribe } from "../state.js";
import * as severityByUser from "./severityByUser.js";
import * as weather from "./weather.js";
import * as hourDayHeatmap from "./hourDayHeatmap.js";
import * as trafficScatter from "./trafficScatter.js";

const CHARTS = {
  "chart-severity-by-user": severityByUser,
  "chart-weather": weather,
  "chart-hour-day": hourDayHeatmap,
  "chart-traffic-scatter": trafficScatter,
};

export function initStatsView() {
  // TODO: #stats-toggle click -> setState({ statsOpen: true }); "Back to map" button -> statsOpen: false
  // TODO: subscribe("statsView", ...): show/hide #stats-overlay; when open, redraw all charts on any filter change
  // TODO: click a chart cell -> expand it to the full overlay; click again (or a close button) -> back to the grid
}

function drawAll() {
  for (const [id, chart] of Object.entries(CHARTS)) {
    chart.draw(document.getElementById(id), state);
  }
}
