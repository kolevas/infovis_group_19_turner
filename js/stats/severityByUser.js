// Stacked bar chart: casualty severity by road user type (Person D, task D2).
// Called by statsView.js with the chart's container element and the current state.
import { query, whereClause } from "../data.js";
import { showTooltip, hideTooltip } from "../tooltip.js";

export async function draw(container, state) {
  // casualty level, so the collision filters go through the collisions table
  const rows = await query(`
    SELECT casualty_type, casualty_severity, COUNT(*) AS n
    FROM casualties
    WHERE collision_index IN (SELECT collision_index FROM collisions ${whereClause(state)})
    GROUP BY casualty_type, casualty_severity`);
  // TODO: group the 22 casualty types into a few road users (pedestrian, cyclist, motorcyclist,
  //       car occupant, other) so the chart stays readable
  // TODO: one bar per road user, stacked by severity (d3.stack); colours = CSS variables --sev-*
  // TODO: maybe a toggle between counts and % of the road user's casualties
  // TODO: axis labels, legend, title; tooltip: road user, severity, count and %
}
