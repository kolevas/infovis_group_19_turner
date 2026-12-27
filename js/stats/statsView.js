// Statistics overlay with the four charts
// Elements: <button id="stats-toggle"> (header; reads "Back to map" while open), <div id="stats-overlay" hidden> with one .stats-cell per chart.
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
  const cells = Object.keys(CHARTS).map((id) => document.getElementById(id));
  const close = () => setState({ statsOpen: false });

  document.getElementById("stats-toggle").addEventListener("click", () => setState({ statsOpen: !state.statsOpen }));
  document.addEventListener("keydown", (e) => e.key === "Escape" && state.statsOpen && close());

  // enlarge one chart (null = back to the grid). Charts going back to the small cell
  // close their open explanations, which don't fit there.
  function expand(cell) {
    for (const c of cells) {
      c.classList.toggle("expanded", c === cell);
      if (c !== cell) c.querySelectorAll("details[open]").forEach((d) => (d.open = false));
    }
    grid.classList.toggle("has-expanded", cell !== null);
    if ((cell?.id ?? null) !== state.expandedChart) setState({ expandedChart: cell?.id ?? null }); // sidePanel closes the filters
  }

  // same, animated with the View Transitions API (styled in style.css); browsers without it,
  // or users who ask for reduced motion, get the instant change
  function animateExpand(cell) {
    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (document.startViewTransition && !reduceMotion) document.startViewTransition(() => expand(cell));
    else expand(cell);
  }

  for (const cell of cells) {
    // click a chart to enlarge it, click it again to go back to the grid
    // (controls inside a chart should call event.stopPropagation(), like the measure selectors)
    cell.addEventListener("click", () => animateExpand(cell.classList.contains("expanded") ? null : cell));

    // opening an explanation (<details>, e.g. the heatmap's "How to interpret") enlarges its chart.
    // "toggle" does not bubble, so listen in the capture phase (the `true`).
    cell.addEventListener("toggle", (e) => {
      if (e.target.open && !cell.classList.contains("expanded")) animateExpand(cell);
    }, true);
  }

  subscribe("statsView", (s, changes) => {
    if ("statsOpen" in changes) {
      overlay.hidden = !s.statsOpen;
      // the header button opens the statistics and, while they are open, is the way back to the map
      const toggle = document.getElementById("stats-toggle");
      toggle.setAttribute("aria-pressed", s.statsOpen);
      toggle.textContent = s.statsOpen ? "← Back to map" : "Statistics";
      if (!s.statsOpen) expand(null); // closing resets to the grid (no animation, it is hidden anyway)
    }
    if (!s.statsOpen) return;
    if ("statsOpen" in changes) drawAll();
    // filters: wait until the user stops clicking (several checkboxes in a row = one redraw)
    else if ("filters" in changes || "selectedYear" in changes) drawSoon();
  });
}

let timer;
function drawSoon() {
  clearTimeout(timer);
  timer = setTimeout(drawAll, 150);
}

// each chart draws on its own, so one broken chart does not stop the others
function drawAll() {
  clearTimeout(timer);
  for (const [id, chart] of Object.entries(CHARTS)) {
    chart.draw(document.getElementById(id), state).catch((err) => console.error(`${id} failed:`, err));
  }
}
