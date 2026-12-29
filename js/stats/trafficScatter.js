// Scatterplot: traffic volume vs number of collisions, one dot per local authority (Person C, task D5).
// Called by statsView.js with the chart's container element and the current state.
import { query, whereClause } from "../data.js";
import { showTooltip, hideTooltip } from "../tooltip.js";

let clipIdCounter = 0;

// ols on the selected scale
function fitRegression(points, logMode) {
    if (points.length < 2) return null;

    const data = points.map(d => ({
        x: logMode ? Math.log(d.traffic) : d.traffic,
        y: logMode ? Math.log(d.collisions) : d.collisions
    }));

    const meanX = d3.mean(data, d => d.x);
    const meanY = d3.mean(data, d => d.y);

    const sxx = d3.sum(data, d => (d.x - meanX) ** 2);
    const sxy = d3.sum(data, d => (d.x - meanX) * (d.y - meanY));

    if (!(sxx > 0)) return null;

    const slope = sxy / sxx;
    const intercept = meanY - slope * meanX;

    return x => logMode
        ? Math.exp(intercept + slope * Math.log(x))
        : intercept + slope * x;
}

export async function draw(container, state) {
    // la_median_aadf_major_roads is per local authority AND year: take it once per year, then average the years
    const rows = await query(`
    SELECT la_name, ANY_VALUE(region) AS region,
           AVG(traffic) AS traffic,
           CAST(SUM(collisions) AS DOUBLE) AS collisions
    FROM (
      SELECT la_name, year, ANY_VALUE(la_region) AS region,
             ANY_VALUE(la_median_aadf_major_roads) AS traffic,
             COUNT(DISTINCT collision_index) AS collisions
      FROM casualties
      WHERE collision_index IN (SELECT collision_index FROM collisions ${whereClause(state)})
      GROUP BY la_name, year
    )
    GROUP BY la_name`);

    // DONE: x = traffic (median vehicles per day on major roads), y = collisions; maybe log scales

    // remove missing observations
    const points = rows
        .filter(d =>
            d.la_name != null &&
            d.traffic != null &&
            d.collisions != null &&
            Number.isFinite(Number(d.traffic)) &&
            Number.isFinite(Number(d.collisions))
        )
        .map(d => ({
            ...d,
            traffic: Number(d.traffic),
            collisions: Number(d.collisions),
            region: d.region ?? "Unknown"
        }));

    // DONE: colour by region (or highlight the regions selected in the filter)

    // use all regions to preserve the colour encoding when filters change
    const regionRows = await query(`
        SELECT DISTINCT la_region AS region
        FROM casualties
        WHERE la_region IS NOT NULL
        ORDER BY region`);

    const regions = [...new Set([
        ...regionRows.map(d => d.region),
        "Unknown"
    ])];

    const colour = d3.scaleOrdinal()
        .domain(regions)
        .range([
            ...d3.schemeTableau10,
            "#674ea7",
            "#777777",
            "#333333"
        ]);

    const root = d3.select(container);
    root.html("");

    root.append("h3")
        .text("Traffic and collisions by local authority");

    if (points.length === 0) {
        root.append("p")
            .text("No observations matching the selected filters.");
        return;
    }

    // Adrián's TODO (DONE): switch between linear and logarithmic scales

    const controls = root.append("div")
        .style("display", "flex")
        .style("flex-wrap", "wrap")
        .style("align-items", "center")
        .style("gap", "16px")
        .on("click", event => event.stopPropagation());

    const scaleSelector = controls.append("label")
        .text("Scale: ")
        .append("select");

    scaleSelector.append("option")
        .attr("value", "linear")
        .text("Linear");

    scaleSelector.append("option")
        .attr("value", "log")
        .text("Logarithmic");

    // Adrián's TODO (DONE): toggleable regression line

    const regressionControl = controls.append("label");

    const regressionCheckbox = regressionControl.append("input")
        .attr("type", "checkbox");

    regressionControl.append("span")
        .text(" Show trend line");

    // preserve the representation when filters change
    scaleSelector.property("value",
        container.dataset.scale === "log" ? "log" : "linear");

    regressionCheckbox.property("checked",
        container.dataset.regression === "true");

    // help text for the logarithmic scale

    const logHelp = root.append("details")
        .style("margin", "8px 0")
        .style("font-size", "0.9rem")
        .style("max-width", "700px")
        .on("click", event => event.stopPropagation());

    logHelp.append("summary")
        .style("cursor", "pointer")
        .text("How to interpret logarithmic scales");

    logHelp.append("div")
        .style("padding", "8px 12px")
        .html(`
            <p>The logarithmic representation allows us to observe
            relationships between variables whose values differ
            substantially in magnitude. One way to interpret this
            representation is to understand equal distances along
            the axes as equal proportional changes instead of equal
            absolute differences. Thus, for instance, the distance
            between 100 and 1,000 is the same as the distance between
            1,000 and 10,000, since both present a tenfold
            increase.</p>
        `);
    
    const note = root.append("p")
        .style("font-size", "0.85rem")
        .style("color", "#666");

    const svg = root.append("svg")
        .attr("viewBox", "0 0 950 420")
        .attr("width", "100%");

    const clipId = "traffic-scatter-clip-" + (++clipIdCounter);

    function render() {
        const logMode = scaleSelector.property("value") === "log";
        const showRegression = regressionCheckbox.property("checked");

        svg.selectAll("*").remove();

        // logarithms are only defined for positive observations
        const visible = logMode
            ? points.filter(d => d.traffic > 0 && d.collisions > 0)
            : points;

        const messages = [];

        if (visible.length < points.length) {
            messages.push((points.length - visible.length) +
                " non-positive observations excluded on log scales.");
        }

        svg.style("display", visible.length ? null : "none");

        if (visible.length === 0) {
            note.text("No positive observations for the logarithmic scales.")
                .style("display", null);
            return;
        }

        // avoid degenerate domains when filters leave a single value
        const logDomain = accessor => {
            const [a, b] = d3.extent(visible, accessor);
            return a === b ? [a / 2, b * 2] : [a, b];
        };

        const x = (logMode
            ? d3.scaleLog().domain(logDomain(d => d.traffic))
            : d3.scaleLinear()
                  .domain([0, d3.max(visible, d => d.traffic) || 1]))
            .range([100, 710])
            .nice();

        const y = (logMode
            ? d3.scaleLog().domain(logDomain(d => d.collisions))
            : d3.scaleLinear()
                  .domain([0, d3.max(visible, d => d.collisions) || 1]))
            .range([340, 30])
              .nice();

	// subtle reference grid

        const grid = svg.append("g")
            .attr("stroke", "#e5e5e5")
            .attr("stroke-width", 0.6)
            .attr("pointer-events", "none");

        // vertical gridlines
        grid.selectAll("line.vertical")
            .data(x.ticks(6).filter(d => x.tickFormat(6, "~s")(d)))
            .join("line")
            .attr("class", "vertical")
            .attr("x1", d => x(d))
            .attr("x2", d => x(d))
            .attr("y1", 30)
            .attr("y2", 340);

        // horizontal gridlines
        grid.selectAll("line.horizontal")
            .data(y.ticks(6).filter(d => y.tickFormat(6, "~s")(d)))
            .join("line")
            .attr("class", "horizontal")
            .attr("x1", 100)
            .attr("x2", 710)
            .attr("y1", d => y(d))
            .attr("y2", d => y(d));

        // DONE: axis labels with units, title

        // minimalist axes (consistent with the heatmap)
        svg.append("g")
            .attr("transform", "translate(0,340)")
            .call(d3.axisBottom(x)
                  .ticks(6, "~s")
                  .tickSize(0)
                  .tickPadding(8))
            .call(g => g.select(".domain").remove())
            .call(g => g.selectAll("text").attr("fill", "#666"));

        svg.append("g")
            .attr("transform", "translate(100,0)")
            .call(d3.axisLeft(y)
                  .ticks(6, "~s")
                  .tickSize(0)
                  .tickPadding(8))
            .call(g => g.select(".domain").remove())
            .call(g => g.selectAll("text").attr("fill", "#666"));

        svg.append("text")
            .attr("x", 405)
            .attr("y", 380)
            .attr("text-anchor", "middle")
            .text("Mean annual median AADF on major roads (vehicles/day)");

        svg.append("text")
            .attr("transform", "translate(25,185) rotate(-90)")
            .attr("text-anchor", "middle")
            .text("Number of collisions");

        // regression line, fitted on the displayed scale
        if (showRegression) {
            const predict = fitRegression(visible, logMode);

            if (predict) {
                // only draw the fitted line over the observed traffic range
                const [minX, maxX] = d3.extent(visible, d => d.traffic);

                // clip predictions outside the plotting area
                svg.append("defs")
                    .append("clipPath")
                    .attr("id", clipId)
                    .append("rect")
                    .attr("x", 100)
                    .attr("y", 30)
                    .attr("width", 610)
                    .attr("height", 310);

                svg.append("line")
                    .attr("x1", x(minX))
                    .attr("y1", y(predict(minX)))
                    .attr("x2", x(maxX))
                    .attr("y2", y(predict(maxX)))
                    .attr("stroke", "#333")
                    .attr("stroke-width", 1.5)
                    .attr("stroke-dasharray", "5,4")
                    .attr("clip-path", "url(#" + clipId + ")")
                    .attr("pointer-events", "none");

                messages.push(logMode
                    ? "OLS fitted to log traffic and log collisions (descriptive fit)."
                    : "OLS fitted to traffic and collision counts (descriptive fit).");
            } else {
                messages.push("Insufficient variation to fit a regression.");
            }
        }

        note.text(messages.join(" "))
            .style("display", messages.length ? null : "none");

        // scatterplot points
        const circles = svg.selectAll("circle.point")
              .data(visible)
              .join("circle")
              .attr("class", "point")
              .attr("cx", d => x(d.traffic))
              .attr("cy", d => y(d.collisions))
              .attr("r", 0)
              .attr("fill", d => colour(d.region))
              .attr("opacity", 0);
	
        // animation for the points
        circles.transition()
            .duration(600)
            .ease(d3.easeCubicOut)
            .attr("r", 4)
            .attr("opacity", 0.8);
	
        // region legend
	
        const visibleRegions = regions.filter(region =>
            visible.some(d => d.region === region)
        );

        svg.append("text")
            .attr("x", 750)
            .attr("y", 25)
            .text("Region");

        visibleRegions.forEach((region, i) => {
            svg.append("circle")
                .attr("cx", 755)
                .attr("cy", 48 + i * 22)
                .attr("r", 4)
                .attr("fill", colour(region));

            svg.append("text")
                .attr("x", 768)
                .attr("y", 48 + i * 22)
                .attr("dominant-baseline", "middle")
                .attr("font-size", 10)
                .text(region);
        });

        // DONE: tooltip: local authority, region, traffic, collisions

        const tooltip = d =>
            `${d.la_name} (${d.region}) — ` +
            `Traffic: ${d3.format(",.1f")(d.traffic)} vehicles/day — ` +
            `Collisions: ${d3.format(",d")(d.collisions)}`;

        circles
            .on("mousemove", (event, d) =>
                showTooltip(event, tooltip(d))
            )
            .on("mouseleave", hideTooltip)
            .append("title")
            .text(tooltip);
    }

    scaleSelector.on("change", function () {
        container.dataset.scale = this.value;
        hideTooltip();
        render();
    });

    regressionCheckbox.on("change", function () {
        container.dataset.regression = String(this.checked);
        hideTooltip();
        render();
    });

    render();
}
