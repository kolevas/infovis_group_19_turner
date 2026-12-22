// Traffic volume layer (Person A). Shown instead of the collisions when state.mode === "traffic".
// Data: traffic_points table, one row per AADF count point and year (~22K points per year).
import { state, setState, subscribe } from "../state.js";
import { query } from "../data.js";

export function initTrafficLayer(map) {
  // TODO: a toggle button on the map: setState({ mode: state.mode === "traffic" ? "collisions" : "traffic" })
  // TODO: subscribe("trafficLayer", ...): show/hide the layer when state.mode changes,
  //       reload when state.selectedYear changes
}

async function loadTraffic() {
  const year = state.selectedYear ?? 2024; // the selected year, otherwise the latest
  const points = await query(`
    SELECT latitude, longitude, all_motor_vehicles, road_type
    FROM traffic_points WHERE year = ${year}`);
  // TODO: draw the points (colour or size = all_motor_vehicles, e.g. d3.scaleSequential) + legend
  // TODO: tooltip: vehicles per day and road type
}
