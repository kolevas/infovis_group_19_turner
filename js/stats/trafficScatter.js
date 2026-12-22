// Scatterplot: traffic volume vs number of collisions, one dot per local authority (Person C, task D5).
// Called by statsView.js with the chart's container element and the current state.
import { query, whereClause } from "../data.js";
import { showTooltip, hideTooltip } from "../tooltip.js";

export async function draw(container, state) {
  // la_median_aadf_major_roads is per local authority AND year: take it once per year, then average the years
  const rows = await query(`
    SELECT la_name, ANY_VALUE(region) AS region, AVG(traffic) AS traffic, SUM(collisions) AS collisions
    FROM (
      SELECT la_name, year, ANY_VALUE(la_region) AS region, ANY_VALUE(la_median_aadf_major_roads) AS traffic,
             COUNT(DISTINCT collision_index) AS collisions
      FROM casualties
      WHERE collision_index IN (SELECT collision_index FROM collisions ${whereClause(state)})
      GROUP BY la_name, year
    )
    GROUP BY la_name`);
  // TODO: x = traffic (median vehicles per day on major roads), y = collisions; maybe log scales
  // TODO: colour by region (or highlight the regions selected in the filter)
  // TODO: axis labels with units, title
  // TODO: tooltip: local authority, region, traffic, collisions
}
