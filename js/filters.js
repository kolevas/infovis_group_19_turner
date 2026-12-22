// Right control panel with the filters (Person D).
// Element: <aside id="control-panel"> in index.html.
//
// Writes: state.filters = { regions, severity, vehicleGroups, weather } (arrays of labels; empty = no filter)
// Every other view redraws by itself when the filters change, so this file only calls setState.
import { state, setState } from "./state.js";
import { query } from "./data.js";

export async function initFilters() {
  // TODO: get the options from the data, so the labels match exactly:
  //   regions:       SELECT DISTINCT la_region FROM collisions WHERE la_region IS NOT NULL ORDER BY 1
  //   severity:      Fatal, Serious, Slight (fixed order)
  //   vehicleGroups: SELECT DISTINCT vehicle_group FROM casualties WHERE vehicle_group IS NOT NULL ORDER BY 1
  //   weather:       SELECT DISTINCT weather_conditions FROM collisions WHERE weather_conditions IS NOT NULL ORDER BY 1
  // TODO: one group of checkboxes per filter (with a heading)
  // TODO: on change: setState({ filters: { ...state.filters, regions: [...checked values] } })
  // TODO: "Reset all filters" button: setState({ filters: { regions: [], severity: [], vehicleGroups: [], weather: [] } })
  // TODO: also show the selected year (state.selectedYear) with a way to clear it
}
