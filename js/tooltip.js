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

const OFFSET = 12; // px between cursor and tooltip

export function showTooltip(event, html) {
  el.html(html).attr("hidden", null);
  const node = el.node();
  const { width, height } = node.getBoundingClientRect();
  // flip to the other side of the cursor if it would leave the window
  let left = event.clientX + OFFSET;
  let top = event.clientY + OFFSET;
  if (left + width > window.innerWidth) left = event.clientX - OFFSET - width;
  if (top + height > window.innerHeight) top = event.clientY - OFFSET - height;
  node.style.left = `${Math.max(0, left)}px`;
  node.style.top = `${Math.max(0, top)}px`;
}

export function hideTooltip() {
  el.attr("hidden", "");
}
