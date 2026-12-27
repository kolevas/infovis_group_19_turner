// Right column (filters + line chart): open/collapse and resize. Only the panel itself, the
// filter values live in state.filters (filters.js), so they are the same in every view.
// Elements: <aside id="side-panel"> with #panel-resizer, #panel-tab and #panel-body (index.html).
//
// Map view:        docked next to the map, open by default; drag its left edge to change the width.
// Statistics view: collapsed to a "Filters" tab; opening it slides the panel over the charts.
//                  Enlarging a chart closes it again, so the chart can be seen whole.
// The width and the map view's open/closed choice are remembered (localStorage).
import { state, subscribe } from "./state.js";

const MIN_WIDTH = 260;
const MAX_WIDTH = 640;
const STORE = { width: "turner.panelWidth", mapOpen: "turner.panelOpenOnMap" };

let layout, panel;
let openOnMap = localStorage.getItem(STORE.mapOpen) !== "false";

export function initSidePanel() {
  layout = document.getElementById("layout");
  panel = document.getElementById("side-panel");

  const saved = Number(localStorage.getItem(STORE.width));
  if (saved) setWidth(saved);

  document.getElementById("panel-tab").addEventListener("click", () => setOpen(true));
  // the collapse button is drawn by filters.js, so listen on the whole panel
  panel.addEventListener("click", (e) => e.target.closest("[data-action='collapse-panel']") && setOpen(false));

  // Escape closes the drawer in the statistics view before it closes the statistics view itself
  // (capture phase on window runs before statsView's listener on document)
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state.statsOpen && isOpen()) {
      setOpen(false);
      e.stopImmediatePropagation();
    }
  }, true);

  initResizer();
  applyView();
  subscribe("sidePanel", (s, changes) => {
    if ("statsOpen" in changes) applyView();
    // a chart was just enlarged (not on other changes, so filters can be used on an enlarged chart)
    else if ("expandedChart" in changes && s.expandedChart && isOpen()) setOpen(false);
  });
}

function isOpen() {
  return !panel.classList.contains("collapsed");
}

function setOpen(open) {
  panel.classList.toggle("collapsed", !open);
  document.getElementById("panel-tab").setAttribute("aria-expanded", open);
  if (!state.statsOpen) {
    openOnMap = open;
    localStorage.setItem(STORE.mapOpen, open);
    notifyResize(); // the map gets wider / narrower
  }
}

// statistics view starts with the drawer closed, the map view gets back its last choice
function applyView() {
  document.body.classList.toggle("stats-open", state.statsOpen);
  setOpen(state.statsOpen ? false : openOnMap);
}

function setWidth(px) {
  const max = Math.min(MAX_WIDTH, window.innerWidth * 0.6);
  const width = Math.round(Math.max(MIN_WIDTH, Math.min(max, px)));
  layout.style.setProperty("--panel-width", `${width}px`);
  return width;
}

// drag the panel's left edge (map view only; in the statistics view the drawer floats)
function initResizer() {
  const handle = document.getElementById("panel-resizer");
  handle.addEventListener("pointerdown", (down) => {
    down.preventDefault();
    handle.setPointerCapture(down.pointerId);
    const right = layout.getBoundingClientRect().right;
    let width;
    panel.classList.add("resizing"); // no width transition while dragging
    const move = (e) => (width = setWidth(right - e.clientX));
    const up = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      panel.classList.remove("resizing");
      if (width) localStorage.setItem(STORE.width, width);
      notifyResize();
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
  });
  // double-click the edge: back to the default width
  handle.addEventListener("dblclick", () => {
    layout.style.removeProperty("--panel-width");
    localStorage.removeItem(STORE.width);
    notifyResize();
  });
}

// Leaflet (and anything else listening to window resize) re-measures after the panel changes size.
// Waits for the 200 ms width transition in style.css.
function notifyResize() {
  setTimeout(() => window.dispatchEvent(new Event("resize")), 220);
}
