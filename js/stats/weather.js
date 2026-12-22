// Bar chart: collisions by weather and severity (Person D, task D3).
// Called by statsView.js with the chart's container element and the current state.
import { query, whereClause } from "../data.js";
import { showTooltip, hideTooltip } from "../tooltip.js";

export async function draw(container, state) {
  const rows = await query(`
    SELECT weather_conditions, collision_severity, COUNT(*) AS n
    FROM collisions ${whereClause(state)}
    GROUP BY weather_conditions, collision_severity`);
  // TODO: one bar group (or stacked bar) per weather condition, coloured by severity (--sev-* variables)
  // TODO: fine weather is most collisions: consider showing % per weather type, or a log scale
  // TODO: order the weather types sensibly (e.g. by count), empty value = "unknown"
  // TODO: axis labels, legend, title; tooltip: weather, severity, count
}
