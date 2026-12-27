// Data access: loads the dataset into DuckDB (runs in the browser) and answers SQL queries.
//
// Tables:
//   casualties      data/final_dataset.parquet, one row per casualty (all columns)
//   collisions      one row per collision, built from casualties (see COLLISIONS_SQL)
//   traffic_points  data/traffic_points.parquet, one row per AADF count point and year
//
// Example:
//   const rows = await query(`SELECT year, COUNT(*) AS n FROM collisions ${whereClause(state)} GROUP BY year`);

import * as duckdb from "https://cdn.jsdelivr.net/npm/@duckdb/duckdb-wasm@1.32.0/+esm";
import { FILTERS, isActive, ROAD_USER_SQL } from "./filterConfig.js";

const FILES = {
  casualties: new URL("../data/final_dataset.parquet", import.meta.url),
  traffic_points: new URL("../data/traffic_points.parquet", import.meta.url),
};

// Collision-level columns are the same for every casualty of a collision, so ANY_VALUE is safe.
const COLLISIONS_SQL = `
  CREATE TABLE collisions AS
  SELECT
    collision_index,
    ANY_VALUE(year) AS year,
    ANY_VALUE(latitude) AS latitude,
    ANY_VALUE(longitude) AS longitude,
    ANY_VALUE(collision_severity) AS collision_severity,
    ANY_VALUE(hour) AS hour,
    ANY_VALUE(day_of_week) AS day_of_week,
    ANY_VALUE(la_name) AS la_name,
    ANY_VALUE(la_region) AS la_region,
    ANY_VALUE(weather_conditions) AS weather_conditions,
    ANY_VALUE(light_conditions) AS light_conditions,
    ANY_VALUE(road_surface_conditions) AS road_surface_conditions,
    ANY_VALUE(speed_limit) AS speed_limit,
    ANY_VALUE(urban_or_rural_area) AS urban_or_rural_area,
    ANY_VALUE(road_type) AS road_type,
    ANY_VALUE(special_conditions_at_site) AS special_conditions_at_site,
    LIST(DISTINCT vehicle_group) FILTER (WHERE vehicle_group IS NOT NULL) AS vehicle_groups,
    COUNT(*) AS casualty_count
  FROM casualties
  GROUP BY collision_index`;

let conn = null;

export async function initData() {
  const bundle = await duckdb.selectBundle(duckdb.getJsDelivrBundles());
  // the worker script lives on the CDN, so start it through a small same-origin blob
  const workerUrl = URL.createObjectURL(
    new Blob([`importScripts("${bundle.mainWorker}");`], { type: "text/javascript" })
  );
  const db = new duckdb.AsyncDuckDB(new duckdb.ConsoleLogger(duckdb.LogLevel.WARNING), new Worker(workerUrl));
  await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
  URL.revokeObjectURL(workerUrl);
  conn = await db.connect();

  // download each file once and load it into memory, so every later query is local and fast
  for (const [table, url] of Object.entries(FILES)) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Could not load ${url}: ${response.status}`);
    const name = `${table}.parquet`;
    await db.registerFileBuffer(name, new Uint8Array(await response.arrayBuffer()));
    await conn.query(`CREATE TABLE ${table} AS SELECT * FROM read_parquet('${name}')`);
    await db.dropFile(name);
  }
  // road user = casualty type grouped into 7 classes (see filterConfig.js)
  await conn.query(`ALTER TABLE casualties ADD COLUMN road_user VARCHAR`);
  await conn.query(`UPDATE casualties SET road_user = ${ROAD_USER_SQL}`);
  await conn.query(COLLISIONS_SQL);
}

// Runs SQL and returns an array of plain objects. DuckDB counts (BigInt) become normal numbers.
export async function query(sql) {
  if (!conn) throw new Error("initData() has not finished yet");
  const result = await conn.query(sql);
  return result.toArray().map((row) => {
    const obj = row.toJSON();
    for (const key in obj) {
      if (typeof obj[key] === "bigint") obj[key] = Number(obj[key]);
      else if (obj[key]?.toArray) obj[key] = obj[key].toArray(); // LIST columns
    }
    return obj;
  });
}


export function whereClause(state, { table = "collisions", year = true, bounds = false } = {}) {
  const collisionLevel = [];
  const casualtyLevel = [];
  for (const f of FILTERS) {
    const value = state.filters[f.key];
    if (!isActive(f, value)) continue;
    const condition = f.kind === "range" ? rangeSql(f, value) : `${f.column} IN (${list(value)})`;
    (f.level === "casualty" ? casualtyLevel : collisionLevel).push(condition);
  }

  const conditions = [...collisionLevel];
  if (casualtyLevel.length) {
    if (table === "casualties") conditions.push(...casualtyLevel);
    else conditions.push(`collision_index IN (SELECT collision_index FROM casualties WHERE ${casualtyLevel.join(" AND ")})`);
  }
  if (year && state.selectedYear != null) conditions.push(`year = ${Number(state.selectedYear)}`);
  if (bounds && state.mapBounds) {
    const b = state.mapBounds;
    conditions.push(`latitude BETWEEN ${+b.south} AND ${+b.north} AND longitude BETWEEN ${+b.west} AND ${+b.east}`);
  }
  return conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
}

// [min, max], either end may be null; with wrap, min > max goes round (hours 22 to 5 = 22..23 or 0..5)
function rangeSql({ column, wrap }, [min, max]) {
  if (min == null) return `${column} <= ${Number(max)}`;
  if (max == null) return `${column} >= ${Number(min)}`;
  if (wrap && min > max) return `(${column} >= ${Number(min)} OR ${column} <= ${Number(max)})`;
  return `${column} BETWEEN ${Number(min)} AND ${Number(max)}`;
}

// One collision and its casualties, for the pop-up and the detail view.
export async function getCollision(collisionIndex) {
  const id = sqlString(collisionIndex);
  const casualties = await query(`SELECT * FROM casualties WHERE collision_index = ${id} ORDER BY casualty_severity`);
  const [collision] = await query(`SELECT * FROM collisions WHERE collision_index = ${id}`);
  return { collision, casualties };
}

function sqlString(value) {
  return typeof value === "number" ? String(value) : `'${String(value).replaceAll("'", "''")}'`;
}

function list(values) {
  return values.map(sqlString).join(", ");
}
