// One shared tooltip used by all views (Phase 1, foundation).
// Element: <div id="tooltip"> in index.html. Style it in css/style.css (.tooltip).
//
// Usage in any view:
//   selection
//     .on("mousemove", (event, d) => showTooltip(event, `<b>${d.year}</b><br>${d.n} collisions`))
//     .on("mouseleave", hideTooltip);

let el;

export function initTooltip() {
  el = d3.select("#tooltip");
}

export function showTooltip(event, html) {
  // TODO: set the HTML content, remove the hidden attribute
  // TODO: position it a few px right/below the cursor (event.clientX / event.clientY, position: fixed)
  // TODO: if it would leave the window on the right or bottom, show it on the other side of the cursor
}

export function hideTooltip() {
  // TODO: hide it again (hidden attribute)
}
