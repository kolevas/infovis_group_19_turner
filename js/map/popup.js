// Pop-up for a single collision on the map (Person A).
// Opened by map.js when a single collision (not a cluster) is clicked.
import { setState } from "../state.js";
import { getCollision } from "../data.js";
import { showDetailView } from "./detailView.js";

export async function showPopup(map, collisionIndex, latLng) {
  const { collision, casualties } = await getCollision(collisionIndex);
  // TODO: L.popup().setLatLng(latLng).setContent(...).openOn(map)
  // TODO: content: severity, year, day + hour, road (road_number / first_road_class), speed limit,
  //       weather, light conditions, number of casualties
  //       (there is no exact date in the dataset, only year, day of the week and hour)
  // TODO: "More details" button -> setState({ selectedCollision: collisionIndex }) and showDetailView(collisionIndex)
}
