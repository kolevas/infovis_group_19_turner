// Shared state + event dispatcher. Views never call each other directly:
// they call setState() and redraw when "change" fires.

export const state = {
  filters: { regions: [], severity: [], vehicleGroups: [], weather: [] },
  selectedYear: null,        // set by the line chart
  mapBounds: null,           // set by map zoom/pan
  selectedCollision: null,   // set by clicking a point
  mode: "collisions",        // or "traffic"
  statsOpen: false,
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
