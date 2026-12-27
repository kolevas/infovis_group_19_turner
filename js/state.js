// Shared state + event dispatcher. Views never call each other directly:
// they call setState() and redraw when "change" fires.
import { emptyFilters } from "./filterConfig.js";

export const state = {
  filters: emptyFilters(),   // one entry per filter in filterConfig.js, set by the filter panel
  selectedYear: null,        // set by the line chart
  mapBounds: null,           // set by map zoom/pan
  selectedCollision: null,   // set by clicking a point
  mode: "collisions",        // or "traffic"
  statsOpen: false,
  expandedChart: null,       // id of the enlarged statistics chart (null = grid), set by statsView
};

const dispatcher = d3.dispatch("change");

export function setState(changes) {
  Object.assign(state, changes);
  dispatcher.call("change", null, state, changes);
}

// Each subscriber needs a unique name, e.g. subscribe("map", fn).
export function subscribe(name, callback) {
  dispatcher.on(`change.${name}`, callback);
}
