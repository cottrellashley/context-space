"""Fetch the shapes of Overture Maps (buildings, land cover, water) that lie in a box, as GeoJSON.

    python -I overture.py THEME TYPE WEST SOUTH EAST NORTH OUT

Overture Maps Foundation, release 2026-12-16.0. Land cover is CC BY 4.0, and what comes from OpenStreetMap is ODbL.
Needs pyarrow and shapely.
"""

import json
import sys

import pyarrow.compute as pc
import pyarrow.dataset as ds
import pyarrow.fs as fs
import shapely
from shapely import wkb

RELEASE = "2026-12-16.0"
KEEP = ["id", "subtype", "class", "geometry", "names", "source_tags", "depth", "height", "width", "surface", "elevation"]

theme, kind = sys.argv[1:3]
west, south, east, north = map(float, sys.argv[3:7])
store = fs.S3FileSystem(anonymous=True, region="us-west-2")
rows = ds.dataset(f"overturemaps-us-west-2/release/{RELEASE}/theme={theme}/type={kind}/", filesystem=store, format="parquet")
inside = (
    (pc.field("bbox", "xmin") < east)
    & (pc.field("bbox", "xmax") > west)
    & (pc.field("bbox", "ymin") < north)
    & (pc.field("bbox", "ymax") > south)
)
features = []
for x in rows.to_table(filter=inside, columns=[c for c in KEEP if c in rows.schema.names]).to_pylist():
    shape = wkb.loads(x.pop("geometry"))
    x["names"] = (x.get("names") or {}).get("primary")
    x["source_tags"] = dict(x.get("source_tags") or [])
    features.append({"type": "Feature", "geometry": shapely.geometry.mapping(shape), "properties": x})
with open(sys.argv[7], "w") as out:
    json.dump({"type": "FeatureCollection", "features": features}, out)
print(kind, len(features))
