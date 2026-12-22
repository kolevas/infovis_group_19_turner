// Collisions per year, linked both ways with the map (Person B).
// Element: <div id="line-chart"> in index.html.
//
// Reads:  state.filters, state.mapBounds   ->  the chart only counts collisions in the current map view
// Writes: state.selectedYear               ->  the map then only shows that year
import { state, setState, subscribe } from "./state.js";
import { query, whereClause } from "./data.js";
import { showTooltip, hideTooltip } from "./tooltip.js";

export function initLineChart() {
  // TODO: create the SVG, scales (x = year 2019-2024, y = count) and axes once
  // TODO: subscribe("lineChart", ...) and call update() when filters or mapBounds change
  update();
}

async function update() {
  // year: false, because the chart shows all years; bounds: true, so it follows the map view
  const rows = await query(`
    SELECT year, COUNT(*) AS n
    FROM collisions ${whereClause(state, { year: false, bounds: true })}
    GROUP BY year ORDER BY year`);
  // TODO: draw the line + one circle per year (use transitions so changes are easy to follow)
  // TODO: click a circle -> setState({ selectedYear: year }); click the selected one again -> null
  // TODO: highlight the selected year's circle
  // TODO: tooltip with year and count; hint text "Click a year to filter the map"
  // TODO: title shows the scope, e.g. "Collisions per year (current map view)"
}
