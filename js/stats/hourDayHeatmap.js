// Heatmap: collisions by hour of day x day of week (Person C, task D6).
// Called by statsView.js with the chart's container element and the current state.
import { query, whereClause } from "../data.js";
import { showTooltip, hideTooltip } from "../tooltip.js";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export async function draw(container, state) {
  const rows = await query(`
    SELECT day_of_week, hour, COUNT(*) AS n
    FROM collisions ${whereClause(state)}
    GROUP BY day_of_week, hour`);
  // TODO: grid with x = hour 0-23, y = DAYS (scaleBand), one rect per cell
  // TODO: colour = count (d3.scaleSequential); cells with no collisions still drawn
  // TODO: colour legend, axis labels ("Hour of day", "Day of week"), title
  // TODO: tooltip: "Friday 17:00-18:00: 1,234 collisions"
}
