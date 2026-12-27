// The one list of filters, shared by the filter panel (filters.js)

export const FILTERS = [
  // Location
  { key: "regions", label: "Region", group: "Location", column: "la_region", level: "collision", kind: "list", sort: "alpha" },
  { key: "localAuthorities", label: "Local authority", group: "Location", column: "la_name", level: "collision", kind: "list", sort: "alpha", search: true },

  // Collision
  { key: "severity", label: "Collision severity", group: "Collision", column: "collision_severity", level: "collision", kind: "list", options: ["Fatal", "Serious", "Slight"] },

  // Time (the year is not here: it is state.selectedYear, shared with the line chart)
  { key: "days", label: "Day of week", group: "Time", column: "day_of_week", level: "collision", kind: "list",
    options: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], short: (d) => d.slice(0, 3) },
  { key: "hours", label: "Hour of day", group: "Time", column: "hour", level: "collision", kind: "range", min: 0, max: 23, unit: "h",
    wrap: true, note: " 22 to 5 = 22:00PM – 05:59AM the next day." }, // wrap: no swapping, see data.js rangeSql

  // Vehicle
  { key: "vehicleGroups", label: "Vehicle type", group: "Vehicle", column: "vehicle_group", level: "casualty", kind: "list" },
  { key: "vehicleAge", label: "Vehicle age (years)", group: "Vehicle", column: "age_of_vehicle", level: "casualty", kind: "range", min: 0, max: 30,
    note: "Vehicles with unknown age (e.g. bicycles) are left out when this is set." },

  // Casualty
  { key: "roadUsers", label: "Road user", group: "Casualty", column: "road_user", level: "casualty", kind: "list" },
  { key: "sex", label: "Sex of casualty", group: "Casualty", column: "sex_of_casualty", level: "casualty", kind: "list", options: ["Female", "Male"] },

  // Conditions at the scene
  { key: "weather", label: "Weather", group: "Conditions", column: "weather_conditions", level: "collision", kind: "list" },
  { key: "light", label: "Light", group: "Conditions", column: "light_conditions", level: "collision", kind: "list" },
  { key: "roadSurface", label: "Road surface", group: "Conditions", column: "road_surface_conditions", level: "collision", kind: "list" },
  { key: "specialConditions", label: "Special conditions at site", group: "Conditions", column: "special_conditions_at_site", level: "collision", kind: "list" },

  // Road
  { key: "speedLimits", label: "Speed limit (mph)", group: "Road", column: "speed_limit", level: "collision", kind: "list",
    options: [20, 30, 40, 50, 60, 70] },
  { key: "areaType", label: "Area", group: "Road", column: "urban_or_rural_area", level: "collision", kind: "list", options: ["Urban", "Rural"] },
  { key: "roadTypes", label: "Road type", group: "Road", column: "road_type", level: "collision", kind: "list" },
];

export const FILTER_BY_KEY = Object.fromEntries(FILTERS.map((f) => [f.key, f]));

// "nothing selected" for one filter, and state.filters with nothing selected
export const emptyValue = (filter) => (filter.kind === "range" ? null : []);
export const emptyFilters = () => Object.fromEntries(FILTERS.map((f) => [f.key, emptyValue(f)]));

// a range is stored as null when both ends are empty, so null / [] = not active
export const isActive = (filter, value) => (filter.kind === "range" ? value != null : value.length > 0);

// The 22 casualty types grouped into 7 road users (used by the "Road user" filter and the
// severity-by-road-user chart). data.js adds it to the casualties table as the column road_user.
export const ROAD_USER_SQL = `
  CASE
    WHEN casualty_type = 'Pedestrian' THEN 'Pedestrian'
    WHEN casualty_type = 'Cyclist' THEN 'Cyclist'
    WHEN casualty_type LIKE 'Motorcycle%' OR casualty_type LIKE 'Electric motorcycle%' THEN 'Motorcyclist'
    WHEN casualty_type IN ('Car occupant', 'Taxi/Private hire car occupant') THEN 'Car / taxi occupant'
    WHEN casualty_type LIKE 'Van%' OR casualty_type LIKE 'Goods vehicle%' THEN 'Van / goods vehicle occupant'
    WHEN casualty_type LIKE 'Bus%' OR casualty_type LIKE 'Minibus%' THEN 'Bus / minibus occupant'
    ELSE 'Other (e-scooter, horse, …)'
  END`;
