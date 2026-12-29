// common implementation for the chart buttons 
export function choiceButtons(group, label, options, selected, onChange) {
    group.attr("class", "chart-choice-group")
        .attr("role", "group")
        .attr("aria-label", label)
        .on("click", event => event.stopPropagation());

    group.append("span").text(label + ":");

    const buttons = group.selectAll("button")
        .data(options)
        .join("button")
        .attr("type", "button")
        .attr("class", "chart-choice")
        .attr("title", d => d.title ?? null)
        .text(d => d.label);

    function update() {
        buttons.attr("aria-pressed", d => String(d.value === selected));
    }

    buttons.on("click", (event, d) => {
        if (d.value === selected) return;
        selected = d.value;
        update();
        onChange(selected);
    });

    update();
}
