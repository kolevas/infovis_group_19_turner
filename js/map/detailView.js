// Full detail view of one collision and its casualties (Person A).
// Element: <div id="detail-view" hidden> in index.html, shown over the map.
import { setState } from "../state.js";
import { getCollision } from "../data.js";

export async function showDetailView(collisionIndex) {
  const { collision, casualties } = await getCollision(collisionIndex);
  // TODO: show #detail-view (remove hidden)
  // TODO: collision section: all road and site columns (road type, junction, crossing, surface, hazards, ...)
  // TODO: casualties table: one row per casualty (severity, type, sex, vehicle group, vehicle age,
  //       driver age band, manoeuvre); empty values shown as "unknown"
  // TODO: "Back to map" button -> hideDetailView()
}

export function hideDetailView() {
  // TODO: hide #detail-view again and setState({ selectedCollision: null })
}
