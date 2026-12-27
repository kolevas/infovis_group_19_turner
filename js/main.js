// Entry point: loads the data, then creates the views.
import { initData } from "./data.js";
import { initTooltip } from "./tooltip.js";
import { initFilters } from "./filters.js";
import { initSidePanel } from "./sidePanel.js";
import { initMap } from "./map/map.js";
import { initLineChart } from "./lineChart.js";
import { initStatsView } from "./stats/statsView.js";

async function main() {
  const loading = document.getElementById("loading");
  try {
    await initData();
  } catch (error) {
    loading.textContent = "Could not load the data. See the browser console for details.";
    throw error;
  }
  loading.hidden = true;

  // views get their data with query(sql) from data.js
  initTooltip();
  initSidePanel();
  initFilters();
  initMap();
  initLineChart();
  initStatsView();
}

main();
