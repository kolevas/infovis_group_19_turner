// One shared tooltip used by all views.

let el;

export function initTooltip() {
  el = d3.select("#tooltip");
}

export function showTooltip(event, html) {
  // TODO: position near the cursor
}

export function hideTooltip() {
  // TODO
}
