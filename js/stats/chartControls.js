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
    return group;
}

// Shared help popover: hover/focus to read, click to pin.
let helpCounter = 0;
let activeHelp = null;

document.addEventListener("pointerdown", event => {
    if (activeHelp && !activeHelp.wrapper.contains(event.target)) {
        activeHelp.close();
    }
}, true);

document.addEventListener("keydown", event => {
    if (event.key === "Escape" && activeHelp) {
        activeHelp.close();
        event.stopPropagation();
    }
}, true);

window.addEventListener("resize", () => activeHelp?.position());
document.addEventListener("scroll", () => activeHelp?.position(), true);

export function chartHelp(group, title) {
    if (activeHelp && !activeHelp.wrapper.isConnected) activeHelp.close();
    const id = "chart-help-" + (++helpCounter);

    const wrapper = group.append("div")
        .attr("class", "chart-help")
        .on("click", event => event.stopPropagation());

    const button = wrapper.append("button")
        .attr("type", "button")
        .attr("class", "chart-help-button")
        .attr("aria-label", title)
        .attr("aria-controls", id)
        .attr("aria-expanded", "false")
        .text("?");

    const panel = wrapper.append("div")
        .attr("class", "chart-help-panel")
        .attr("id", id)
        .attr("role", "region")
        .attr("aria-label", title)
        .attr("tabindex", 0)
        .attr("hidden", "");

    const node = panel.node();
    const nativePopover = typeof node.showPopover === "function";
    if (nativePopover) panel.attr("popover", "manual");

    panel.append("strong").text(title);
    const content = panel.append("div").attr("class", "chart-help-content");

    let pinned = false;
    let timer;

    function position() {
        if (!nativePopover || node.hidden || !node.isConnected) return;
        const r = button.node().getBoundingClientRect();
        const left = Math.max(8, Math.min(r.left, innerWidth - node.offsetWidth - 8));
        const top = r.bottom + node.offsetHeight + 8 <= innerHeight
            ? r.bottom + 4
            : Math.max(8, r.top - node.offsetHeight - 4);
        panel.style("left", left + "px").style("top", top + "px");
    }

    function close() {
        clearTimeout(timer);
        pinned = false;
        if (nativePopover && node.matches(":popover-open")) node.hidePopover();
        panel.attr("hidden", "");
        button.attr("aria-expanded", "false");
        if (activeHelp?.close === close) activeHelp = null;
    }

    function open() {
        clearTimeout(timer);
        if (!node.isConnected) return;
        if (activeHelp && activeHelp.close !== close) activeHelp.close();
        activeHelp = { wrapper: wrapper.node(), close, position };
        panel.attr("hidden", null);
        if (nativePopover && !node.matches(":popover-open")) node.showPopover();
        position();
        button.attr("aria-expanded", "true");
    }

    function closeSoon() {
        clearTimeout(timer);
        timer = setTimeout(() => {
            if (!pinned && !wrapper.node().matches(":hover") &&
                !wrapper.node().contains(document.activeElement)) {
                close();
            }
        }, 200);
    }

    wrapper.on("pointerenter", open)
        .on("pointerleave", closeSoon)
        .on("focusout", closeSoon);

    button.on("focus", open)
        .on("click", event => {
            event.stopPropagation();
            if (pinned) close();
            else {
                pinned = true;
                open();
            }
        });

    panel.on("pointerenter", () => clearTimeout(timer))
        .on("pointerleave", closeSoon);

    return content;
}
