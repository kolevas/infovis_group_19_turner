"""Builds data/final_dataset.parquet and data/traffic_points.parquet from the DfT files in raw/ (see README)."""
import os
from pathlib import Path

import numpy as np
import pandas as pd

YEARS = list(range(2019, 2025)) # 2019 = pre-pandemic baseline, 2024 = last year with vehicle age
BASE_YEAR = 2019 # traffic change is measured against this year
ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "raw"    # raw DfT files, not in git
DATA = ROOT / "data"  # output, in git
OUT = DATA / "final_dataset.parquet"
TRAFFIC_OUT = DATA / "traffic_points.parquet"

LOG = []


def log(msg):
    print(msg)
    LOG.append(msg)


def one_line(series):
    return series.to_string().replace("\n", "; ")


def load(table):
    parts, missing = [], []
    for year in YEARS:
        path = RAW / f"dft-road-casualty-statistics-{table}-{year}.csv"
        if os.path.exists(path):
            parts.append(pd.read_csv(path, low_memory=False))
        else:
            missing.append(year)
    if missing:
        path = RAW / f"dft-road-casualty-statistics-{table}-1979-latest-published-year.csv"
        for chunk in pd.read_csv(path, low_memory=False, chunksize=500_000):
            parts.append(chunk[chunk["collision_year"].isin(missing)])
    d = pd.concat(parts, ignore_index=True)
    return d[d["collision_year"].isin(YEARS)]


col, veh, cas = load("collision"), load("vehicle"), load("casualty")
aadf = pd.read_csv(RAW / "dft_traffic_counts_aadf.csv", low_memory=False)
guide = pd.read_excel(RAW / "dft-road-casualty-statistics-road-safety-open-dataset-data-guide-2025.xlsx",
                      sheet_name="2024_code_list")
log(f"RAW {YEARS[0]}-{YEARS[-1]}: {len(col):,} collisions, {len(veh):,} vehicles, {len(cas):,} casualties")
log("collisions per year: " + one_line(col["collision_year"].value_counts().sort_index()))


# --- 1. Consistency checks --------------------------------------------------

def count_mismatch(field, table):
    """Collisions where the recorded count differs from the number of rows in the linked table."""
    recorded = col.set_index("collision_index")[field]
    actual = table.groupby("collision_index").size().reindex(recorded.index).fillna(0)
    return (recorded != actual.values).sum()


log(f"duplicate casualty records: {cas.duplicated(['collision_index', 'vehicle_reference', 'casualty_reference']).sum()}")
log(f"collisions whose number_of_casualties differs from the casualty table: {count_mismatch('number_of_casualties', cas)}")
log(f"collisions whose number_of_vehicles differs from the vehicle table: {count_mismatch('number_of_vehicles', veh)}")


# --- 2. Vehicle, manoeuvre and age groups (same as in a2.py) -----------------

def invert(groups):
    return {code: name for name, codes in groups.items() for code in codes}


# unknown vehicle types (-1, 99) are left empty
VEHICLE_GROUPS = invert({
    "Pedal cycle": [1],
    "Motorcycle": [2, 3, 4, 5, 23, 97, 103, 104, 105, 106],
    "Taxi": [8, 108],
    "Car": [9, 109],
    "Minibus": [10],
    "Bus/Coach": [11],
    "Van": [19],
    "Goods vehicle (HGV)": [20, 21, 113],
    "Goods vehicle (weight unknown)": [98],  # unlike a2.py: weight not recorded, so not counted as HGV
    "Other / special": [16, 17, 18, 22, 33, 90, 110],
})
# 2024 codes: 16-18 are no longer used, 19 = going ahead, 20 = parking; 99 and -1 are left empty
MANOEUVRE_GROUPS = invert({
    "Reversing / U-turn": [1, 6],
    "Parking": [2, 20],
    "Waiting to go ahead": [3],
    "Slowing / stopping": [4],
    "Moving off": [5],
    "Turning left": [7, 8],
    "Turning right": [9, 10],
    "Changing lane": [11, 12],
    "Overtaking": [13, 14, 15],
    "Going ahead": [19],
})
AGE_LABELS = {1: "0-5", 2: "6-10", 3: "11-15", 4: "16-20", 5: "21-25", 6: "26-35", 7: "36-45",
              8: "46-55", 9: "56-65", 10: "66-75", 11: "Over 75"}

veh["vehicle_group"] = veh["vehicle_type"].map(VEHICLE_GROUPS)
veh["manoeuvre_group"] = veh["vehicle_manoeuvre"].map(MANOEUVRE_GROUPS)
veh["age_band_of_driver_label"] = veh["age_band_of_driver"].map(AGE_LABELS)
unmapped = veh.loc[veh["vehicle_group"].isna() & ~veh["vehicle_type"].isin([-1, 99]), "vehicle_type"].unique()
log(f"vehicle codes not covered by the grouping: {list(unmapped) or 'none'}")


# --- 3. Select variables ----------------------------------------------------

col = col[["collision_index", "collision_year", "date", "time", "day_of_week", "latitude", "longitude",
           "police_force", "local_authority_highway", "collision_severity", "number_of_vehicles",
           "number_of_casualties", "first_road_class", "first_road_number", "second_road_class", "road_type",
           "speed_limit", "junction_detail", "junction_control", "pedestrian_crossing", "trunk_road_flag",
           "light_conditions", "weather_conditions", "road_surface_conditions", "special_conditions_at_site",
           "carriageway_hazards", "urban_or_rural_area"]].copy()
veh = veh[["collision_index", "vehicle_reference", "vehicle_type", "vehicle_group", "vehicle_manoeuvre",
           "manoeuvre_group", "sex_of_driver", "age_of_driver", "age_band_of_driver_label",
           "age_of_vehicle", "propulsion_code"]].copy()
cas = cas[["collision_index", "vehicle_reference", "casualty_reference", "casualty_class", "sex_of_casualty",
           "age_of_casualty", "age_band_of_casualty", "casualty_severity", "casualty_type",
           "casualty_adjusted_severity_serious"]].copy()
tables = {"collision": col, "vehicle": veh, "casualty": cas}


# --- 4. Unknown codes -> empty ----------------------------------------------

# Junction control only applies at junctions. The guide has code 0 "Not at junction or within 20 metres",
# but most of these collisions are recorded as -1. Where junction_detail is 0 ("not at junction"),
# junction_control gets the same code 0.
fix = (col["junction_control"] == -1) & (col["junction_detail"] == 0)
col.loc[fix, "junction_control"] = 0
log(f"junction_control -1 -> 0 'Not at junction' where junction_detail is 0: {fix.sum():,} records")

# codes that mean "unknown" or "not recorded", from the data guide
UNKNOWN = {
    "collision": {"road_type": [9], "speed_limit": [99], "junction_detail": [99], "weather_conditions": [9],
                  "road_surface_conditions": [9], "urban_or_rural_area": [3], "junction_control": [9],
                  "pedestrian_crossing": [99], "special_conditions_at_site": [9], "carriageway_hazards": [99]},
    "vehicle": {"vehicle_type": [99], "vehicle_manoeuvre": [99], "sex_of_driver": [3]},
    "casualty": {"sex_of_casualty": [9], "casualty_type": [99]},
}
for name, fields in UNKNOWN.items():
    d = tables[name]
    for f, codes in fields.items():
        is_unknown = d[f].isin(codes)
        d.loc[is_unknown, f] = -1
        log(f"unknown -> empty: {name}.{f} codes {codes}: {is_unknown.sum():,} records")

# -1 means "data missing or out of range" in every coded field
NOT_CODED = ("latitude", "longitude", "casualty_adjusted_severity_serious")
for d in tables.values():
    for f in d.columns:
        if pd.api.types.is_numeric_dtype(d[f]) and f not in NOT_CODED:
            d[f] = d[f].where(d[f] != -1)


# --- 5. Codes -> labels (data guide) ----------------------------------------

guide = guide.dropna(subset=["code/format", "label"])


def labels(table, field):
    rows = guide[(guide["table"] == table) & (guide["field name"] == field)]
    out = {}
    for code, label in zip(rows["code/format"], rows["label"]):
        try:
            out[int(float(code))] = str(label).strip()
        except (ValueError, TypeError):
            pass
    return out


# code 0 has no label in the guide. Not called "None" because pandas would read that as empty.
EXTRA_LABELS = {"special_conditions_at_site": {0: "No special conditions"},
                "carriageway_hazards": {0: "No hazards"}}
for f in ["day_of_week", "police_force", "collision_severity", "first_road_class", "second_road_class",
          "road_type", "junction_detail", "junction_control", "pedestrian_crossing", "trunk_road_flag",
          "light_conditions", "weather_conditions", "road_surface_conditions", "special_conditions_at_site",
          "carriageway_hazards", "urban_or_rural_area"]:
    col[f] = col[f].map({**labels("collision", f), **EXTRA_LABELS.get(f, {})})

# road number as on the signs (M4, A40, B1234). C and unclassified roads have no official number.
ROAD_PREFIX = {"Motorway": "M{}", "A(M)": "A{}(M)", "A": "A{}", "B": "B{}"}
col["road_number"] = [ROAD_PREFIX[c].format(int(n)) if c in ROAD_PREFIX and pd.notna(n) and n > 0 else np.nan
                      for c, n in zip(col["first_road_class"], col["first_road_number"])]

for f in ["vehicle_type", "vehicle_manoeuvre", "sex_of_driver", "propulsion_code"]:
    veh[f] = veh[f].map(labels("vehicle", f))

# The guide lists casualty code 23 twice ("Electric motorcycle rider or passenger" and the 2024
# "Personal Powered Transporter") and has no code 33, even though 33 appears in the data.
# Checked against the linked vehicles (2019-2024): code-23 casualties were in vehicle type 23
# (electric motorcycle, 1,245 of 1,246), and all 4,876 code-33 casualties were in vehicle type 33
# (personal powered transporter).
casualty_types = labels("casualty", "casualty_type")
casualty_types[23] = "Electric motorcycle rider or passenger"
casualty_types[33] = "Personal powered transporter rider or passenger"
cas["casualty_type"] = cas["casualty_type"].map(casualty_types)
for f in ["casualty_class", "sex_of_casualty", "age_band_of_casualty", "casualty_severity"]:
    cas[f] = cas[f].map(labels("casualty", f))


# --- 6. Outliers: checked, but kept as recorded (can't prove they are errors)

MOTOR = ["Car", "Van", "Taxi", "Minibus", "Bus/Coach", "Goods vehicle (HGV)", "Goods vehicle (weight unknown)"]
young = veh.loc[veh["vehicle_group"].isin(MOTOR) & (veh["age_of_driver"] < 10), "age_of_driver"]
log(f"motor-vehicle drivers recorded under 10 years old, kept as recorded: {len(young)} (ages {sorted(young.astype(int))})")
log(f"vehicle age range kept as recorded: {veh['age_of_vehicle'].min():.0f} to {veh['age_of_vehicle'].max():.0f} years")
log(f"casualty age range kept as recorded: {cas['age_of_casualty'].min():.0f} to {cas['age_of_casualty'].max():.0f} years")


# --- 7. Time variables ------------------------------------------------------

SEASONS = {12: "Winter", 1: "Winter", 2: "Winter", 3: "Spring", 4: "Spring", 5: "Spring",
           6: "Summer", 7: "Summer", 8: "Summer", 9: "Autumn", 10: "Autumn", 11: "Autumn"}
col["datetime"] = pd.to_datetime(col["date"] + " " + col["time"], format="%d/%m/%Y %H:%M", errors="coerce")
col["month"] = col["datetime"].dt.month
col["hour"] = col["datetime"].dt.hour
col["season"] = col["month"].map(SEASONS)


# --- 8. Traffic profile per local authority and year (AADF) -----------------

VEH = {"cars_and_taxis": "cars", "LGVs": "vans", "all_HGVs": "lorries", "buses_and_coaches": "buses",
       "two_wheeled_motor_vehicles": "motorcycles", "pedal_cycles": "bicycles"}

# one profile per local authority and year, so each collision gets the traffic of its own year
base = aadf[aadf["year"] == BASE_YEAR].set_index("count_point_id")
profiles = []
for year in YEARS:
    a = aadf[aadf["year"] == year]
    by_la = a.groupby("local_authority_code")
    profile = pd.DataFrame({
        "la_name": by_la["local_authority_name"].first(),
        "la_region": by_la["region_name"].first(),
        "la_share_counted_pct": by_la["estimation_method"].apply(lambda s: (s == "Counted").mean() * 100).round(1),
        "la_median_aadf_major_roads": a[a["road_type"] == "Major"]
                                      .groupby("local_authority_code")["all_motor_vehicles"].median(),
    })
    # change since the base year, using only count points measured in both years
    now = a.set_index("count_point_id")
    both = now.index.intersection(base.index)
    pair = now.loc[both, ["local_authority_code"] + list(VEH)].join(base.loc[both, list(VEH)], rsuffix="_base")
    sums = pair.groupby("local_authority_code").sum(numeric_only=True)
    for c, name in VEH.items():
        change = (sums[c] / sums[c + "_base"].replace(0, np.nan) - 1) * 100
        profile[f"la_change_{name}_since_{BASE_YEAR}_pct"] = change.round(1)
    profile["collision_year"] = year
    profiles.append(profile.reset_index())

profiles = pd.concat(profiles).rename(columns={"local_authority_code": "local_authority_highway"})
col = col.merge(profiles, on=["local_authority_highway", "collision_year"], how="left")
log(f"collisions matched to an area traffic profile: {col['la_name'].notna().mean() * 100:.1f}%")
log("  by year: " + one_line(col.groupby("collision_year")["la_name"].apply(lambda s: s.notna().mean() * 100).round(1)))


# --- 9. Merge: casualty <- vehicle <- collision -----------------------------

df = (cas.merge(veh, on=["collision_index", "vehicle_reference"], how="left")
         .merge(col, on="collision_index", how="left"))
log(f"MERGED: {len(df):,} casualty rows")


# --- 10. Drop rows without the core information -----------------------------

to_drop = {
    "location missing": df[["latitude", "longitude"]].isna().any(axis=1),
    "date and time missing": df["datetime"].isna(),
    "casualty severity missing": df["casualty_severity"].isna(),
    # only dropped if both the vehicle type and the group are unknown
    "vehicle record missing": df[["vehicle_group", "vehicle_type"]].isna().all(axis=1),
    "coordinates outside Great Britain": ~(df["latitude"].between(49.8, 61) & df["longitude"].between(-8.7, 2.0)),
}
keep = pd.Series(True, index=df.index)
for reason, drop in to_drop.items():
    log(f"rows removed, {reason}: {(drop & keep).sum():,}")
    keep &= ~drop
df = df[keep].copy()


# --- 11. Keep the needed columns and save -----------------------------------

FINAL_COLS = [
    "collision_index",                                     # count collisions, not casualties
    "collision_year",                                      # year filter / comparison
    "latitude", "longitude", "collision_severity",         # RQ1a
    "hour", "day_of_week",                                 # RQ1b
    "vehicle_group", "age_of_vehicle",                     # RQ2a
    "age_band_of_driver_label", "manoeuvre_group",         # RQ2b (+ vehicle_group)
    "la_name", "la_region", "la_median_aadf_major_roads",  # RQ3a
    *[f"la_change_{v}_since_{BASE_YEAR}_pct" for v in VEH.values()],  # RQ3b
    "casualty_severity", "casualty_type", "sex_of_casualty",          # RQ4a, RQ4b
    # road and site conditions recorded by the police: pop-up, filters, context
    "first_road_class", "road_number", "road_type", "speed_limit", "junction_detail", "junction_control",
    "second_road_class", "pedestrian_crossing", "urban_or_rural_area", "trunk_road_flag",
    "light_conditions", "weather_conditions", "road_surface_conditions",
    "special_conditions_at_site", "carriageway_hazards",
    "la_share_counted_pct",                                # share of traffic actually counted (data quality)
]
df = df[FINAL_COLS].rename(columns={"age_band_of_driver_label": "age_band_of_driver", "collision_year": "year"})
DATA.mkdir(exist_ok=True)
df.to_parquet(OUT, index=False, compression="zstd")

empty_pct = (df.isna().mean() * 100).round(1)
log(f"FINAL: {df.shape[0]:,} rows, {df.shape[1]} columns")
log("casualties per year: " + one_line(df["year"].value_counts().sort_index()))
log(f"rows with at least one empty value: {df.isna().any(axis=1).mean() * 100:.1f}%")
log("\nMISSING VALUES IN THE FINAL DATASET (%):")
log(empty_pct[empty_pct > 0].sort_values(ascending=False).to_string())

# --- 12. Traffic count points for the map's traffic layer -------------------

points = aadf.loc[aadf["year"].isin(YEARS), ["count_point_id", "year", "region_name", "local_authority_name",
                                             "road_type", "latitude", "longitude", "all_motor_vehicles"]]
points.to_parquet(TRAFFIC_OUT, index=False, compression="zstd")
log(f"TRAFFIC POINTS: {len(points):,} rows ({YEARS[0]}-{YEARS[-1]})")

with open(Path(__file__).parent / "preprocessing_log.txt", "w") as out:
    out.write("\n".join(LOG))
