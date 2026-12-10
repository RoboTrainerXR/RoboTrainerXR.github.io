"""Dotted world map for the home-page network module (assets/figures/world-dots.svg).

Land shapes: Natural Earth 1:110m admin-0 (public domain), from the copy bundled
with pyogrio's test fixtures. Projection: plain equirectangular, 1000 px = 360 deg,
latitudes 78N..56S, so the page script can place pins with the same formula:
    x = (lon + 180) / 360 * 1000,   y = (78 - lat) / 360 * 1000
Run: python3 scripts/make_world_dots.py <path to naturalearth_lowres.shp>
"""
import sys
import geopandas as gpd
from shapely.geometry import Point
from shapely.prepared import prep

shp = sys.argv[1]
land = gpd.read_file(shp)
land = land[land["continent"] != "Antarctica"] if "continent" in land else land
geom = prep(land.geometry.union_all() if hasattr(land.geometry, "union_all") else land.unary_union)

W, LAT0, LAT1, STEP = 1000.0, 78.0, -56.0, 7.0   # STEP in px
H = (LAT0 - LAT1) / 360 * W
pts = []
y = STEP / 2
row = 0
while y < H:
    lat = LAT0 - y / W * 360
    x = STEP / 2 + (STEP / 2 if row % 2 else 0)
    while x < W:
        lon = x / W * 360 - 180
        if geom.contains(Point(lon, lat)):
            pts.append((x, y))
        x += STEP
    y += STEP * 0.866
    row += 1

d = "".join(f"M{x:.1f} {y:.1f}h0" for x, y in pts)
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} {H:.1f}" width="{W:.0f}" height="{H:.1f}">'
       f'<path d="{d}" stroke="#9fb4d6" stroke-width="3.2" stroke-linecap="round" fill="none"/></svg>')
out = "assets/figures/world-dots.svg"
open(out, "w").write(svg)
print(len(pts), "dots", f"{W:.0f}x{H:.1f}", len(svg) // 1024, "KB ->", out)
