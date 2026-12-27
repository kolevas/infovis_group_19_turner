// Stacked bar chart: casualty severity by road user type
// Called by statsView.js with the chart's container element and the current state.
import { query, whereClause } from "../data.js";
import { drawStackedBars } from "./stackedBars.js";

// The data has 22 casualty types; grouped into 7 road users so the chart stays readable.
const ROAD_USER_SQL = `
  CASE
    WHEN casualty_type = 'Pedestrian' THEN 'Pedestrian'
    WHEN casualty_type = 'Cyclist' THEN 'Cyclist'
    WHEN casualty_type LIKE 'Motorcycle%' OR casualty_type LIKE 'Electric motorcycle%' THEN 'Motorcyclist'
    WHEN casualty_type IN ('Car occupant', 'Taxi/Private hire car occupant') THEN 'Car / taxi occupant'
    WHEN casualty_type LIKE 'Van%' OR casualty_type LIKE 'Goods vehicle%' THEN 'Van / goods vehicle occupant'
    WHEN casualty_type LIKE 'Bus%' OR casualty_type LIKE 'Minibus%' THEN 'Bus / minibus occupant'
    ELSE 'Other (e-scooter, horse, …)'
  END`;

export async function draw(container, state) {
  // casualty level, so the collision filters go through the collisions table
  const rows = await query(`
    SELECT ${ROAD_USER_SQL} AS category, casualty_severity AS severity, COUNT(*) AS n
    FROM casualties
    WHERE collision_index IN (SELECT collision_index FROM collisions ${whereClause(state)})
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
