// Filter panel (Person D). Element: <div id="control-panel"> inside the side panel (index.html).
//
// Reads/writes: state.filters (one entry per filter in filterConfig.js) and state.selectedYear
// (shared with the line chart: clicking a year there or here is the same thing).
// The panel is ONE element used by the map view and the statistics view, and render() redraws it
// from the state after every change, so the selection is always the same in both views.
import { state, setState, subscribe } from "./state.js";
import { query } from "./data.js";
import { FILTERS, FILTER_BY_KEY, emptyFilters, emptyValue, isActive } from "./filterConfig.js";

const YEARS = [null, 2019, 2020, 2021, 2022, 2023, 2024]; // null = all years
const GROUPS = [...new Set(FILTERS.map((f) => f.group))];
const OPEN_GROUPS = ["Location", "Collision"]; // open when the page loads

let root;
const options = {};  // filter key -> its values, read once from the data
const regionOf = {}; // local authority -> region (the search only suggests those in the chosen regions)

export async function initFilters() {
  root = d3.select("#control-panel");
  await loadOptions();
  build();
  render();
  subscribe("filters", (s, changes) => ("filters" in changes || "selectedYear" in changes) && render());
}

// Values for each list filter, straight from the data so the labels match the SQL exactly.
// Unknown (NULL) values are not offered: they cannot be told apart from "no filter".
async function loadOptions() {
  const lists = FILTERS.filter((f) => f.kind === "list");
  await Promise.all(lists.map(async (f) => {
    if (f.options) return (options[f.key] = f.options);
    const rows = await query(`
      SELECT ${f.column} AS value FROM ${f.level === "casualty" ? "casualties" : "collisions"}
      WHERE ${f.column} IS NOT NULL GROUP BY value ORDER BY ${f.sort === "alpha" ? "value" : "COUNT(*) DESC"}`);
    options[f.key] = rows.map((r) => r.value);
  }));
  const rows = await query(`SELECT DISTINCT la_name, la_region FROM collisions WHERE la_name IS NOT NULL`);
  for (const r of rows) regionOf[r.la_name] = r.la_region;
}

// ---------- changing the state ----------

const setFilter = (key, value) => setState({ filters: { ...state.filters, [key]: value } });
const clearFilter = (f) => setFilter(f.key, emptyValue(f));
const toggleValue = (key, value, on) => {
  const others = state.filters[key].filter((v) => v !== value);
  setFilter(key, on ? [...others, value] : others);
};

// ---------- building the panel (once) ----------

function build() {
  root.html("");

  const head = root.append("div").attr("class", "filter-head");
  head.append("h2").text("Filters");
  head.append("button").attr("class", "link-button").text("Reset all")
    .on("click", () => setState({ filters: emptyFilters(), selectedYear: null }));
  head.append("button").attr("class", "icon-button").attr("data-action", "collapse-panel") // sidePanel.js
    .attr("aria-label", "Hide filters").attr("title", "Hide filters").text("›");

  // everything that is active, as removable chips (useful when the groups are folded)
  root.append("div").attr("class", "active-chips");

  const year = root.append("section").attr("class", "filter-year");
  year.append("div").attr("class", "filter-label").text("Year");
  year.append("div").attr("class", "segmented").selectAll("button").data(YEARS).join("button")
    .text((y) => y ?? "All")
    .on("click", (e, y) => setState({ selectedYear: y }));
  year.append("p").attr("class", "filter-note").text("Clicking a year on the line chart sets this too.");

  for (const group of GROUPS) {
    const details = root.append("details").attr("class", "filter-group").property("open", OPEN_GROUPS.includes(group));
    const summary = details.append("summary");
    summary.append("span").text(group);
    summary.append("span").attr("class", "badge"); // number of active filters in the group

    for (const f of FILTERS.filter((x) => x.group === group)) {
      const section = details.append("div").attr("class", "filter").attr("data-key", f.key);
      const label = section.append("div").attr("class", "filter-label");
      label.append("span").text(f.label);
      label.append("button").attr("class", "link-button clear").text("clear").on("click", () => clearFilter(f));

      if (f.kind === "range") buildRange(section, f);
      else if (f.search) buildSearch(section, f);
      else buildList(section, f);
      if (f.note) section.append("p").attr("class", "filter-note").text(f.note);
    }
  }
}

// checkboxes; short values (days, speed limits) as toggle chips
function buildList(section, f) {
  const chips = f.short || typeof options[f.key][0] === "number";
  const item = section.append("div").attr("class", chips ? "option-chips" : "option-list")
    .selectAll("label").data(options[f.key]).join("label").attr("class", "option");
  item.append("input").attr("type", "checkbox")
    .on("change", function (e, v) { toggleValue(f.key, v, this.checked); });
  if (f.key === "severity") item.append("span").attr("class", "swatch").style("background", (v) => `var(--sev-${v.toLowerCase()})`);
  item.append("span").text((v) => f.short?.(v) ?? v).attr("title", (v) => v);
}

// long lists (209 local authorities): a search box, the chosen ones shown as chips below it
function buildSearch(section, f) {
  const box = section.append("div").attr("class", "search-box");
  const input = box.append("input").attr("type", "search").attr("placeholder", "Type to search…")
    .attr("aria-label", `Search ${f.label.toLowerCase()}`);
  const results = box.append("div").attr("class", "search-results").attr("hidden", "");
  section.append("div").attr("class", "selected-chips");

  const pick = (v) => {
    toggleValue(f.key, v, true);
    input.property("value", "");
    showResults();
  };
  function showResults() {
    const text = input.property("value").trim().toLowerCase();
    const { regions } = state.filters;
    const matches = options[f.key].filter((v) =>
      !state.filters[f.key].includes(v) && v.toLowerCase().includes(text) &&
      (!regions.length || regions.includes(regionOf[v]))).slice(0, 50);
    results.attr("hidden", null).selectAll("button").data(matches.length ? matches : [null]).join("button")
      .attr("disabled", (v) => (v ? null : ""))
      .text((v) => v ?? "No matches")
      .on("mousedown", (e) => e.preventDefault()) // keep the focus in the input
      .on("click", (e, v) => pick(v));
  }
  input.on("input focus", showResults)
    .on("blur", () => results.attr("hidden", ""))
    .on("keydown", (e) => {
      const first = results.select("button:not([disabled])").node();
      if (e.key === "Enter" && first) pick(first.__data__);
      if (e.key === "Escape") input.node().blur();
    });
}

// "from" and "to" number inputs; an empty input = open end
function buildRange(section, f) {
  const row = section.append("div").attr("class", "range");
  ["from", "to"].forEach((text, i) => {
    row.append("span").text(text);
    row.append("input").attr("type", "number").attr("min", f.min).attr("max", f.max)
      .attr("placeholder", i ? (f.wrap ? f.max : `${f.max}+`) : f.min)
      .attr("aria-label", `${f.label} ${text}`)
      .on("change", function () {
        const value = [...(state.filters[f.key] ?? [null, null])];
        value[i] = this.value === "" ? null : Math.round(this.value);
        if (!f.wrap && value[0] != null && value[1] != null && value[0] > value[1]) value.reverse();
        setFilter(f.key, value[0] == null && value[1] == null ? null : value);
      });
  });
  if (f.unit) row.append("span").text(f.unit);
}

// ---------- showing the state (after every change, from any view) ----------

function render() {
  root.selectAll(".segmented button").classed("selected", (y) => y === state.selectedYear);

  root.selectAll(".filter").each(function () {
    const f = FILTER_BY_KEY[this.dataset.key];
    const value = state.filters[f.key];
    const section = d3.select(this).classed("active", isActive(f, value));
    if (f.kind === "range") {
      section.selectAll("input").property("value", (d, i) => value?.[i] ?? "");
    } else if (f.search) {
      drawChips(section.select(".selected-chips"), value.map((v) => ({ id: v, text: v, remove: () => toggleValue(f.key, v, false) })));
    } else {
      section.selectAll(".option").classed("checked", (v) => value.includes(v))
        .select("input").property("checked", (v) => value.includes(v));
    }
  });

  root.selectAll(".filter-group").each(function () {
    d3.select(this).select(".badge").text(d3.select(this).selectAll(".filter.active").size() || "");
  });

  // all active filters: chips in the panel, one line above the charts, badge on the collapsed tab
  const active = activeFilters();
  drawChips(root.select(".active-chips"), active);
  d3.select("#stats-filter-summary").classed("filtered", active.length > 0)
    .text(active.length ? `Filtered by ${active.map((c) => c.text).join(" · ")}` : "All collisions 2019–2024 (no filters)");
  d3.select("#panel-tab .badge").text(active.length || "");
}

// [{ id, text, remove }] for the year and every active filter
function activeFilters() {
  const list = [];
  if (state.selectedYear != null) list.push({ id: "year", text: `Year: ${state.selectedYear}`, remove: () => setState({ selectedYear: null }) });
  for (const f of FILTERS) {
    const value = state.filters[f.key];
    if (isActive(f, value)) list.push({ id: f.key, text: `${f.label}: ${valueText(f, value)}`, remove: () => clearFilter(f) });
  }
  return list;
}

function valueText(f, value) {
  if (f.kind === "range") {
    const [a, b] = value;
    const text = a == null ? `≤ ${b}` : b == null ? `≥ ${a}` : `${a}–${b}`;
    return f.unit ? `${text} ${f.unit}` : text;
  }
  return value.length > 2 ? `${value.length} selected` : value.map((v) => f.short?.(v) ?? v).join(", ");
}

// removable chips: [{ id, text, remove }]
function drawChips(container, chips) {
  container.selectAll(".chip").data(chips, (c) => c.id)
    .join((enter) => {
      const chip = enter.append("span").attr("class", "chip");
      chip.append("span");
      chip.append("button").text("×");
      return chip;
    })
    .call((chip) => chip.select("span").text((c) => c.text).attr("title", (c) => c.text))
    .call((chip) => chip.select("button").attr("aria-label", (c) => `Remove ${c.text}`).on("click", (e, c) => c.remove()));
}
