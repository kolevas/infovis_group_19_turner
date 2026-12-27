// Bar chart: collisions by weather and severity
// Called by statsView.js with the chart's container element and the current state.
import { query, whereClause } from "../data.js";
import { drawStackedBars } from "./stackedBars.js";

// not real weather types: always shown at the bottom
const LAST = ["Other", "Unknown"];

export async function draw(container, state) {
  const rows = await query(`
    SELECT COALESCE(weather_conditions, 'Unknown') AS category, collision_severity AS severity, COUNT(*) AS n
    FROM collisions ${whereClause(state)}
    GROUP BY category, severity`);

  drawStackedBars(container, {
    title: "Collision severity by weather",
    // fine weather has ~80% of all collisions, so the small weather types are thin bars: point to the % view
    subtitle: "Many collisions happen in fine weather. Pick 'Share of collisions (%)' to compare how severe they are. Hover a bar for details.",
    rows,
    unit: "collisions",
    valueLabel: "Number of collisions",
    // most collisions on top, "Other" and "Unknown" last
    order: (a, b) => LAST.includes(a.category) - LAST.includes(b.category) || b.total - a.total,
  });
}
