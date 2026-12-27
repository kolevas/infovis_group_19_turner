// Horizontal stacked bar chart by severity, shared by severityByUser.js and weather.js.
// One bar per category, split into Fatal / Serious / Slight; a drop-down switches between
// counts (compare sizes) and % of each bar (compare the severity mix).
import { showTooltip, hideTooltip } from "../tooltip.js";

export const SEVERITIES = ["Fatal", "Serious", "Slight"];

// colours come from the css variables, so every view uses the same severity colours
const colour = (s) => getComputedStyle(document.documentElement).getPropertyValue(`--sev-${s.toLowerCase()}`).trim();

// rows: { category, severity, n } straight from SQL
// order: sort function for the bars, gets two { category, total, Fatal, Serious, Slight } objects
// unit: "casualties" or "collisions"; valueLabel: x axis title in count mode
export function drawStackedBars(container, { title, subtitle, rows, order, unit, valueLabel }) {
  const root = d3.select(container).html("");
  root.append("h3").text(title);
  if (subtitle) root.append("p").attr("class", "chart-subtitle").text(subtitle);

  // one object per category: { category, Fatal, Serious, Slight, total }
  const bars = Array.from(d3.group(rows, (r) => r.category), ([category, list]) => {
    const bar = { category };
    for (const s of SEVERITIES) bar[s] = d3.sum(list, (r) => (r.severity === s ? r.n : 0));
    bar.total = bar.Fatal + bar.Serious + bar.Slight;
    return bar;
  }).sort(order);

  if (!bars.length) {
    root.append("p").attr("class", "chart-empty").text(`No ${unit} match the current filters.`);
    return;
  }

  // "Measure:" drop-down. The choice is stored on the element so it survives a redraw;
  // clicks must not reach the cell, which would enlarge/shrink the chart.
  const name = unit.replace(/ies$/, "y").replace(/s$/, ""); // "casualties" -> "casualty"
  const select = root.append("label").style("display", "block").text("Measure: ")
    .on("click", (e) => e.stopPropagation())
    .append("select")
    .on("change", function () {
      container.dataset.mode = this.value;
      render(true);
    });
  select.append("option").attr("value", "count").text(`${name[0].toUpperCase()}${name.slice(1)} count`);
  select.append("option").attr("value", "percent").text(`Share of ${unit} (%)`);
  select.property("value", container.dataset.mode ?? "count");

  const legend = root.append("div").attr("class", "chart-legend");
  for (const s of SEVERITIES) {
    const item = legend.append("span");
    item.append("span").attr("class", "swatch").style("background", colour(s));
    item.append("span").text(s);
  }

  const svg = root.append("svg");
  const fmt = d3.format(",d");

  // Drawn at the real pixel size of the svg, so text stays the same size when the chart is enlarged.
  function render(animate) {
    const { width, height } = svg.node().getBoundingClientRect();
    if (!width || !height) return; // hidden (e.g. another chart is enlarged)
    const percent = container.dataset.mode === "percent";
    const font = Math.max(11, Math.min(16, (height / bars.length) * 0.3));
    const M = { top: 6, right: font * 5.5, bottom: font * 3.6, left: font * 14 };

    svg.selectAll("*").remove();
    svg.attr("viewBox", `0 0 ${width} ${height}`).style("font-size", `${font}px`);

    const y = d3.scaleBand(bars.map((b) => b.category), [M.top, height - M.bottom]).padding(0.22);
    const x = d3.scaleLinear([0, percent ? 1 : d3.max(bars, (b) => b.total)], [M.left, width - M.right]).nice();

    // d3.stack gives [start, end] per severity; stackOffsetExpand scales every bar to 0..1
    const stack = d3.stack().keys(SEVERITIES).offset(percent ? d3.stackOffsetExpand : d3.stackOffsetNone);
    const segments = stack(bars).flatMap((layer) =>
      layer.map((p) => ({ severity: layer.key, bar: p.data, start: p[0], end: p[1] }))
    );

    svg.append("g")
      .attr("transform", `translate(${M.left},0)`)
      .call(d3.axisLeft(y).tickSize(0).tickPadding(6))
      .call((a) => a.select(".domain").remove())
      .attr("font-size", null); // d3 sets 10px on axes; use the svg's size instead

    svg.append("g")
      .attr("transform", `translate(0,${height - M.bottom})`)
      .call(d3.axisBottom(x).ticks((width - M.left - M.right) / 110, percent ? ".0%" : "~s"))
      .attr("font-size", null);

    svg.append("text")
      .attr("x", (M.left + width - M.right) / 2)
      .attr("y", height - font * 0.6)
      .attr("text-anchor", "middle")
      .text(percent ? `Share of the bar's ${unit} (%)` : valueLabel);

    // bars grow from the left edge (animate = false: drawn at their final size right away)
    const t = svg.transition().duration(animate ? 600 : 0);

    svg.append("g").selectAll("rect").data(segments).join("rect")
      .attr("y", (d) => y(d.bar.category))
      .attr("height", y.bandwidth())
      .attr("x", M.left)
      .attr("fill", (d) => colour(d.severity))
      .attr("stroke", "#fff")
      .attr("stroke-width", 0.5)
      .on("mousemove", (event, d) => {
        const n = d.bar[d.severity];
        showTooltip(event, `<b>${d.bar.category}</b><br>${d.severity}: ${fmt(n)} ${unit}<br>` +
          `${d3.format(".1%")(n / d.bar.total)} of ${fmt(d.bar.total)} ${unit}`);
      })
      .on("mouseleave", hideTooltip)
      .transition(t)
      .attr("x", (d) => x(d.start))
      .attr("width", (d) => x(d.end) - x(d.start));

    // total at the end of each bar
    svg.append("g").selectAll("text").data(bars).join("text")
      .attr("x", M.left + 6)
      .attr("y", (d) => y(d.category) + y.bandwidth() / 2)
      .attr("dy", "0.35em")
      .style("fill", "#555")
      .text((d) => fmt(d.total))
      .transition(t)
      .attr("x", (d) => x(percent ? 1 : d.total) + 6);
  }

  render(true);

  // redraw when the cell changes size (enlarge, shrink, window resize); one observer per container
  let size = "";
  container._resizeObserver?.disconnect();
  container._resizeObserver = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = svg.node();
    if (size && size !== `${w}x${h}`) render(false); // skip the first call, which fires right away
    size = `${w}x${h}`;
  });
  container._resizeObserver.observe(container);
}
