// Statistics overlay with the four charts (Person D).
// Elements: <button id="stats-toggle">, <div id="stats-overlay" hidden> with one .stats-cell per chart.
//
// Reads/writes: state.statsOpen. Charts are only drawn while the overlay is open,
// and redrawn when the filters or the selected year change.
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
  const overlay = document.getElementById("stats-overlay");
  const grid = document.getElementById("stats-grid");

  document.getElementById("stats-toggle").addEventListener("click", () => setState({ statsOpen: !state.statsOpen }));
  document.getElementById("stats-close").addEventListener("click", () => setState({ statsOpen: false }));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state.statsOpen) setState({ statsOpen: false });
  });

  // click a chart to enlarge it, click it again to go back to the grid
  // (controls inside a chart should call event.stopPropagation(), like the heatmap's measure selector)
  for (const id of Object.keys(CHARTS)) {
    document.getElementById(id).addEventListener("click", (event) => {
      const cell = event.currentTarget;
      const expand = !cell.classList.contains("expanded");
      grid.querySelectorAll(".stats-cell").forEach((c) => c.classList.remove("expanded"));
      cell.classList.toggle("expanded", expand);
      grid.classList.toggle("has-expanded", expand);
    });
  }

  subscribe("statsView", (s, changes) => {
    if ("statsOpen" in changes) {
      overlay.hidden = !s.statsOpen;
      if (s.statsOpen) drawAll();
    } else if (s.statsOpen && ("filters" in changes || "selectedYear" in changes)) {
      drawAll();
    }
  });
}

async function drawAll() {
  const results = await Promise.allSettled(
    Object.entries(CHARTS).map(([id, chart]) => chart.draw(document.getElementById(id), state))
  );
  // one broken chart should not stop the others
  results.forEach((r, i) => {
    if (r.status === "rejected") console.error(`${Object.keys(CHARTS)[i]} failed:`, r.reason);
  });
}
