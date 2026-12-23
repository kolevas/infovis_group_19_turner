// Heatmap: collisions by hour of day x day of week (Person C, task D6).
// Called by statsView.js with the chart's container element and the current state.
import { query, whereClause } from "../data.js";
import { showTooltip, hideTooltip } from "../tooltip.js";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export async function draw(container, state) {
    const rows = await query(`
    SELECT day_of_week, hour, COUNT(*) AS n
    FROM collisions ${whereClause(state)}
    GROUP BY day_of_week, hour`);
    // DONE: grid with x = hour 0-23, y = DAYS (scaleBand), one rect per cell
    const hours = d3.range(24);
    
    const root = d3.select(container);
    root.html("");
    
    const svg = root.append("svg")
	  .attr("viewBox", "0 0 950 400")
	  .attr("width", "100%");
    
    const x = d3.scaleBand()
	  .domain(hours).range([100, 720]).padding(0.05);
    
    const y = d3.scaleBand()
	  .domain(DAYS).range([100, 290]).padding(0.05);
    
    
    // DONE: colour = count (d3.scaleSequential); cells with no collisions still drawn

    const cells = DAYS.flatMap(day =>
	hours.map(hour => ({
	    day,
	    hour,
	    n: rows.find(r =>
		r.day_of_week === day &&
		    r.hour != null &&
		    Number(r.hour) === hour
	    )?.n ?? 0
	}))
    );
    
    const max = d3.max(cells, d => d.n);
    
    const colour = d3.scaleSequential(d3.interpolateReds)
	  .domain([0, max || 1]);
    
    const rectangles = svg.selectAll("rect.cell")
	  .data(cells)
	  .join("rect")
	  .attr("class", "cell")
	  .attr("x", d => x(d.hour))
	  .attr("y", d => y(d.day))
	  .attr("width", x.bandwidth())
	  .attr("height", y.bandwidth())
	  .attr("fill", colour(0));

    // animation for the cells
    rectangles.transition()
	.duration(700)
	.delay(d => d.hour * 15)
	.attr("fill", d => colour(d.n));
    
    
  // DONE: colour legend, axis labels ("Hour of day", "Day of week"), title
    
    root.insert("h3", "svg")
	.text("Collisions by hour and weekday");

    svg.append("g")
	.attr("transform", "translate(0,290)")
	.call(d3.axisBottom(x));
    
    svg.append("g")
	.attr("transform", "translate(100,0)")
	.call(d3.axisLeft(y));
    
    svg.append("text")
	.attr("x", 410).attr("y", 330)
	.attr("text-anchor", "middle")
	.text("Hour of day");

    svg.append("text")
	.attr("transform", "translate(15,195) rotate(-90)")
	.attr("text-anchor", "middle")
	.text("Day of week");
    
    // continuous colour legend (otherwise the legend chooses arbitrary
    // values and looks goofy

    const gradient = svg.append("defs")
	  .append("linearGradient")
	  .attr("id", "heatmap-gradient")
	  .attr("x1", "0%")
	  .attr("x2", "100%");
    
    gradient.selectAll("stop")
    .data(d3.range(101))
	.join("stop")
	.attr("offset", d => `${d}%`)
	.attr("stop-color", d => colour(max * d / 100));
    
    svg.append("text")
	.attr("x", 100).attr("y", 350)
	.attr("font-size", 13)
	.attr("class", "heatmap-legend-title")
	.text("Collisions per weekday–hour cell");
    
    svg.append("rect")
	.attr("x", 100)
	.attr("y", 360)
	.attr("width", 620)
	.attr("height", 10)
	.attr("rx", 2)
	.attr("fill", "url(#heatmap-gradient)");
    
    const legendScale = d3.scaleLinear()
	  .domain([0, max || 1])
	  .range([100, 720]);
    
    const legendTicks = max === 0
	  ? [0]
	  : [0, ...d3.ticks(0, max, 4)
             .filter(d => d > 0 && d < max * 0.9 && Number.isInteger(d)),
             max];

    svg.append("g")
	.attr("class", "heatmap-legend-axis")
	.attr("transform", "translate(0,370)")
	.call(d3.axisBottom(legendScale)
              .tickValues(legendTicks)
              .tickFormat(d3.format(",d"))
              .tickSize(4))
	.call(g => g.select(".domain").remove());
    
    // DONE: tooltip: "Friday 17:00-18:00: 1,234 collisions"
    
    const tooltip = d =>
	`${d.day} ${d.hour}:00-${d.hour + 1}:00: ${d3.format(",d")(d.n)} collisions`;
    
    rectangles
	.on("mousemove", (event, d) => showTooltip(event, tooltip(d)))
	.on("mouseleave", hideTooltip)
	.append("title")
	.text(tooltip);
    
    // Adrián's perhaps unneccesary TODO (DONE): marginal distributions!

    const hourly = hours.map(hour => ({
        hour,
        n: d3.sum(cells.filter(d => d.hour === hour), d => d.n)
    }));

    const daily = DAYS.map(day => ({
        day,
        n: d3.sum(cells.filter(d => d.day === day), d => d.n)
    }));

    // hourly marginal

    const hourlyY = d3.scaleLinear()
        .domain([0, d3.max(hourly, d => d.n) || 1])
          .range([78, 22]);

    // sequential encoding
    const hourlyColour = d3.scaleSequential(
	t => d3.interpolateGreys(0.3 + 0.5 * t)
    ).domain([0, d3.max(hourly, d => d.n) || 1]);

    const hourlyBars = svg.selectAll("rect.hourly")
          .data(hourly)
          .join("rect")
          .attr("class", "hourly")
          .attr("x", d => x(d.hour))
          .attr("y", 78)
          .attr("width", x.bandwidth())
          .attr("height", 0)
    // application of the sequential encoding
	  .attr("fill", d => hourlyColour(d.n));

    hourlyBars.transition()
        .duration(700)
        .delay((d, i) => i * 15)
        .attr("y", d => hourlyY(d.n))
        .attr("height", d => 78 - hourlyY(d.n));

    hourlyBars.append("title")
        .text(d => `${d.hour}:00 — ${d.n} collisions`);

    svg.append("g")
        .attr("transform", "translate(100,0)")
        .call(d3.axisLeft(hourlyY).ticks(3)
            .tickFormat(d3.format("~s")));

    svg.append("text")
        .attr("x", 410).attr("y", 12)
        .attr("text-anchor", "middle")
        .text("Total collisions by hour");


    // hour labels for the marginals

    svg.append("g")
	.attr("transform", "translate(0,78)")
	.call(d3.axisBottom(x)
              .tickSize(0)
              .tickPadding(5));

    // daily marginal

    const dailyX = d3.scaleLinear()
          .domain([0, d3.max(daily, d => d.n) || 1])
          .range([760, 930]);

    // sequential encoding
    const dailyColour = d3.scaleSequential(
	t => d3.interpolateGreys(0.3 + 0.5 * t)
    ).domain([0, d3.max(daily, d => d.n) || 1]);
    
    const dailyBars = svg.selectAll("rect.daily")
          .data(daily)
          .join("rect")
          .attr("class", "daily")
          .attr("x", 760)
          .attr("y", d => y(d.day))
          .attr("width", 0)
          .attr("height", y.bandwidth())
    // application sequential encoding
          .attr("fill", d => dailyColour(d.n)); 

    dailyBars.transition()
        .duration(700)
        .delay((d, i) => i * 40)
        .attr("width", d => dailyX(d.n) - 760);

    dailyBars.append("title")
        .text(d => `${d.day} — ${d.n} collisions`);

    svg.append("g")
        .attr("transform", "translate(0,290)")
        .call(d3.axisBottom(dailyX).ticks(3)
            .tickFormat(d3.format("~s")));

    svg.append("text")
        .attr("x", 845).attr("y", 94)
        .attr("text-anchor", "middle")
        .attr("font-size", 12)
        .text("Total by weekday");

    // day labels for marginals

    svg.append("g")
    .attr("transform", "translate(760,0)")
    .call(d3.axisLeft(y)
        .tickFormat(day => day.slice(0, 3))
        .tickSize(0)
        .tickPadding(5));

    // Adrián's TODO (DONE): observed / expected frequencies
    
    const total = d3.sum(cells, d => d.n);
    
    // expected frequencies under independence of weekday and hour
    cells.forEach(d => {
        const rowTotal = daily.find(r => r.day === d.day).n;
        const columnTotal = hourly.find(r => r.hour === d.hour).n;
	
        d.expected = total > 0 ? rowTotal * columnTotal / total : 0;
        d.ratio = d.expected > 0 ? d.n / d.expected : null;
    });
    
    // diverging encoding
    const ratioColour = d3.scaleDiverging(
        t => d3.interpolateRdBu(1 - t)
    ).domain([0, 1, 2]).clamp(true);
    
    // measure button to select measures
    const control = root.insert("label", "svg")
        .style("display", "block")
        .text("Measure: ")
        .on("click", event => event.stopPropagation());

    const selector = control.append("select");

    selector.append("option")
        .attr("value", "count")
        .text("Collision count");

    selector.append("option")
        .attr("value", "ratio")
        .text("Observed / Expected");

    // explanation of what is e / o

const ratioHelp = root.insert("details", "svg")
    .style("margin", "8px 0")
    .style("font-size", "0.9rem")
    .style("max-width", "700px")
    .on("click", event => event.stopPropagation());

ratioHelp.append("summary")
    .style("cursor", "pointer")
    .text("How to interpret Observed / Expected");

ratioHelp.append("div")
    .style("padding", "8px 12px")
    .html(`
        <p>The Observed / Expected ratio allows us to observe the association between the hour of the day and the day of the week. One way to interpret this measure is to compare the observed probability of a recorded collision occurring on a given day and at a given hour with the probability that would be expected if there were no association between the two. Thus, for instance, if Sunday at 2:00 has a ratio of 2, this should be understood as meaning that collisions at that particular time are twice as frequent as would be expected under independence.</p>

        <ul>
            <li><strong>Below 1 (blue):</strong> fewer collisions than expected.</li>
            <li><strong>Equal to 1 (white):</strong> consistent with expected frequency.</li>
            <li><strong>Above 1 (red):</strong> more collisions than expected.</li>
        </ul>
        <p>Since absolute counts may obscure certain temporal patterns, it is often interesting to consider this measure too. For instance, although the number of collisions occuring during weekend nights may be relatively low compared to weekday rush hours, they may be disproportionately frequent relative to their expected frequency. Hence, this measure makes possible to observe patterns that may go under the radar through absolute counts.</p>

    `);

    // update colour encoding, legend and tooltip as well
    function updateMeasure(mode) {
        const ratioMode = mode === "ratio";

        rectangles.interrupt()
            .transition()
            .duration(500)
            .attr("fill", d => ratioMode
                ? (d.ratio == null ? "#d1d5db" : ratioColour(d.ratio))
                : colour(d.n));

        gradient.selectAll("stop")
            .attr("stop-color", d => ratioMode
                ? ratioColour(2 * d / 100)
                : colour(max * d / 100));

        svg.select(".heatmap-legend-title")
            .text(ratioMode
                ? "Observed / expected (1 = independence)"
                : "Collisions per weekday–hour cell");

        legendScale.domain(ratioMode ? [0, 2] : [0, max || 1]);

        svg.select(".heatmap-legend-axis")
            .call(d3.axisBottom(legendScale)
                .tickValues(ratioMode ? [0, 0.5, 1, 1.5, 2] : legendTicks)
                .tickFormat(ratioMode
                    ? d => d === 2 ? "≥2" : String(d)
                    : d3.format(",d"))
                .tickSize(4))
            .call(g => g.select(".domain").remove());

        const measureTooltip = d => {
            if (!ratioMode) return tooltip(d);

            return `${d.day} ${d.hour}:00-${d.hour + 1}:00 | Observed: ${d.n} | Expected: ${d.expected.toFixed(1)} | O/E: ${d.ratio == null ? "Undefined" : d.ratio.toFixed(2)}`;
        };

        rectangles.on("mousemove", (event, d) =>
            showTooltip(event, measureTooltip(d))
        );

        rectangles.select("title").text(measureTooltip);
    }

    selector.on("change", function () {
        container.dataset.measure = this.value;
        updateMeasure(this.value);
    });

    // preserve the representation when filters change (so it's
    // not unnecesarily restarted)
    const savedMeasure = container.dataset.measure === "ratio"
        ? "ratio" : "count";

    selector.property("value", savedMeasure);

    if (savedMeasure === "ratio") {
        updateMeasure("ratio");
    }

}
