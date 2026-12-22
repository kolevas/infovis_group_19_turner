# infovis_group_19_turner

TURNER – Road Safety Observatory.

## Running locally

```
python -m http.server
```

Then open http://localhost:8000. There is no server-side code: the website is static and runs on GitHub Pages.

## Data

There is one dataset, `data/final_dataset.parquet`, used by the website and for any analysis.

```
raw/            not in git: raw DfT downloads (input of the preprocessing)
preprocessing/  final_preprocessing.py: raw/ -> data/
data/           in git
  final_dataset.parquet    one row per casualty, all 39 columns (~29 MB)
  traffic_points.parquet   AADF traffic count points 2019-2024, for the traffic layer (~1 MB)
```

Parquet is a compressed column format. In Python: `pd.read_parquet("data/final_dataset.parquet")`.

### In the website

`js/data.js` loads both files into [DuckDB-WASM](https://duckdb.org/docs/api/wasm/overview), a SQL database that runs in the browser.
Views ask for what they need with SQL:

| Table | One row = |
|---|---|
| `casualties` | casualty (the dataset as it is) |
| `collisions` | collision: location, time, severity, region, weather, … + `vehicle_groups` (list) and `casualty_count` |
| `traffic_points` | AADF count point × year |

```js
import { query, whereClause } from "./data.js";

// collisions per year for the current filters
const rows = await query(`
  SELECT year, COUNT(*) AS collisions
  FROM collisions ${whereClause(state)}
  GROUP BY year ORDER BY year`);
// -> [{ year: 2019, collisions: 1155 }, ...]
```

`whereClause(state)` turns the shared filters (and the selected year) into SQL, so every view filters the same way.
`getCollision(collisionIndex)` returns one collision with its casualties.

### Rebuilding the data

Only needed when the preprocessing changes.

1. Download into `raw/`:
   - [Road safety data (STATS19)](https://www.data.gov.uk/dataset/cb7ae6f0-4be6-4935-9277-47e5ce24a11f/road-safety-data):
     the collision, vehicle and casualty files for 2021–2024, the `1979-latest-published-year` files (used for 2019 and 2020),
     and `dft-road-casualty-statistics-road-safety-open-dataset-data-guide-2025.xlsx`
   - [Road traffic statistics](https://roadtraffic.dft.gov.uk/downloads): `dft_traffic_counts_aadf.csv` (AADF, major and minor roads)
2. Run:
   ```
   pip install pandas numpy openpyxl pyarrow
   python preprocessing/final_preprocessing.py
   ```
3. Commit the two files in `data/` and `preprocessing/preprocessing_log.txt`.


# AI Usage

AI was used to generate the files in the repository. It was also used to debug the data setup and clean up the code for that part. TODOs have been generated in each file, they have been coppied from the main TODO markdown file in the respective files.