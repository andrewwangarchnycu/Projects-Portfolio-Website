"""
Build static inputs for the Taichung YouBike 3D hex demo.

Outputs (in data/):
  taichung-boundary.geojson      city boundary (WGS84, simplified)
  taichung-hex-grid.json         hex cells (axial q, r) covering the city
  youbike-taichung-snapshot.json station snapshot, used if the live API fails

Hex grid
  CRS      EPSG:3826 (TWD97 / TM2 zone 121)
  shape    flat-top hexagon
  apothem  250 m (inscribed-circle radius); circumradius = 2 * 250 / sqrt(3) = 288.68 m
  centre   x = X0 + 1.5 * R * q,  y = Y0 + sqrt(3) * R * (r + q / 2)
  The browser (demos/youbike-hex/app.js) uses the same constants to bin stations.

Usage:  python scripts/build_taichung_hex.py
Requires: shapely, pyproj
"""
import json
import math
import urllib.request
from pathlib import Path

from pyproj import Transformer
from shapely.geometry import Polygon, shape, mapping
from shapely.ops import transform

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data"
OUT.mkdir(exist_ok=True)

APOTHEM = 250.0
R = 2 * APOTHEM / math.sqrt(3)
X0, Y0 = 200000.0, 2650000.0          # fixed grid origin in EPSG:3826

BOUNDARY_URL = (
    "https://nominatim.openstreetmap.org/search?q=%E8%87%BA%E4%B8%AD%E5%B8%82"
    "&countrycodes=tw&format=geojson&polygon_geojson=1&polygon_threshold=0.0005"
    "&featureType=state&limit=1"
)
STATIONS_URL = (
    "https://newdatacenter.taichung.gov.tw/api/v1/no-auth/resource.download"
    "?rid=bf0fee92-9980-418c-a095-2eacf2eb49f6"
)
UA = {"User-Agent": "portfolio-map-builder/1.0"}

to_tm2 = Transformer.from_crs("EPSG:4326", "EPSG:3826", always_xy=True).transform


def get_json(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode("utf-8-sig"))


def hex_polygon(q, r):
    cx = X0 + 1.5 * R * q
    cy = Y0 + math.sqrt(3) * R * (r + q / 2)
    return Polygon([(cx + R * math.cos(math.radians(60 * i)),
                     cy + R * math.sin(math.radians(60 * i))) for i in range(6)])


def main():
    # ---- boundary ----
    b = get_json(BOUNDARY_URL)["features"][0]
    city_wgs = shape(b["geometry"])
    (OUT / "taichung-boundary.geojson").write_text(json.dumps({
        "type": "FeatureCollection",
        "features": [{"type": "Feature",
                      "properties": {"name": "Taichung City", "source": "OpenStreetMap (ODbL) via Nominatim"},
                      "geometry": mapping(city_wgs)}]
    }, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # ---- hex grid ----
    city = transform(to_tm2, city_wgs)
    minx, miny, maxx, maxy = city.bounds
    q_min = math.floor((minx - X0) / (1.5 * R)) - 1
    q_max = math.ceil((maxx - X0) / (1.5 * R)) + 1
    cells = []
    for q in range(q_min, q_max + 1):
        r_min = math.floor((miny - Y0) / (math.sqrt(3) * R) - q / 2) - 1
        r_max = math.ceil((maxy - Y0) / (math.sqrt(3) * R) - q / 2) + 1
        for r in range(r_min, r_max + 1):
            if hex_polygon(q, r).intersects(city):
                cells.append([q, r])
    (OUT / "taichung-hex-grid.json").write_text(json.dumps({
        "crs": "EPSG:3826",
        "orientation": "flat-top",
        "apothem_m": APOTHEM,
        "origin": [X0, Y0],
        "cells": cells
    }, separators=(",", ":")), encoding="utf-8")

    # ---- station snapshot ----
    st = get_json(STATIONS_URL)
    keep = ["sno", "sna", "sarea", "lat", "lng", "tot", "sbi", "bemp", "act", "mday"]
    snap = [{k: s.get(k) for k in keep} for s in st]
    (OUT / "youbike-taichung-snapshot.json").write_text(
        json.dumps(snap, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    print(f"boundary area  {city.area / 1e6:,.0f} km2")
    print(f"hex cells      {len(cells):,}  (apothem {APOTHEM} m, circumradius {R:.2f} m)")
    print(f"stations       {len(snap):,}")


if __name__ == "__main__":
    main()
