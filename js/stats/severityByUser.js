// Stacked bar chart: casualty severity by road user type
// Called by statsView.js with the chart's container element and the current state.
import { query, whereClause } from "../data.js";
import { drawStackedBars } from "./stackedBars.js";

export async function draw(container, state) {
  // casualty level: every filter applies to each casualty, so e.g. "Road user: Cyclist" or
  // "Vehicle type: Car" count only those casualties, not everyone in the same collision.
  // road_user = the 22 casualty types grouped into 7 (filterConfig.js ROAD_USER_SQL)
  const rows = await query(`
    SELECT road_user AS category, casualty_severity AS severity, COUNT(*) AS n
    FROM casualties ${whereClause(state, { table: "casualties" })}
    GROUP BY category, severity`);

  drawStackedBars(container, {
    title: "Casualty severity by road user",
    subtitle: "Sorted by share killed or seriously injured. Hover a bar for details.",
    rows,
    unit: "casualties",
    valueLabel: "Number of casualties",
    // most vulnerable road users (highest fatal + serious share) on top; "Other" always last
    order: (a, b) =>
      (a.category.startsWith("Other") - b.category.startsWith("Other")) ||
      (b.Fatal + b.Serious) / b.total - (a.Fatal + a.Serious) / a.total,
  });
}
