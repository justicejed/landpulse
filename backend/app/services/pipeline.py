# backend/app/services/pipeline.py
# Core change detection pipeline
# Stages: co-register → normalize → diff → classify → stats → outputs

import os, json, zipfile
import numpy as np
import rasterio
from rasterio.warp import reproject, Resampling
from rasterio.features import shapes
from shapely.geometry import shape, mapping
import geopandas as gpd
from app.models.analysis import analyses_store

OUTPUT_DIR = os.getenv("OUTPUT_DIR", "./outputs")

CATEGORY_MAP = {
    1: {"id": "veg",   "label": "Vegetation loss",  "color": "#EF4444"},
    2: {"id": "urban", "label": "New construction",  "color": "#F59E0B"},
    3: {"id": "water", "label": "Water expansion",   "color": "#3B82F6"},
    4: {"id": "bare",  "label": "Bare soil",         "color": "#A16207"},
    0: {"id": "nc",    "label": "No change",         "color": "#2DD4BF"},
}

def run_pipeline(analysis_id: str, before_path: str, after_path: str):
    try:
        out_dir = os.path.join(OUTPUT_DIR, analysis_id)
        os.makedirs(out_dir, exist_ok=True)

        # ── Step 1: Load and co-register ──────────────────────────────────
        with rasterio.open(before_path) as src_b:
            profile = src_b.profile.copy()
            before_data = src_b.read().astype(np.float32)
            transform = src_b.transform
            crs = src_b.crs
            height, width = src_b.height, src_b.width
            pixel_area_ha = abs(transform.a * transform.e) / 10000

        with rasterio.open(after_path) as src_a:
            after_raw = src_a.read().astype(np.float32)
            after_data = np.zeros_like(before_data)
            for i in range(min(before_data.shape[0], after_raw.shape[0])):
                reproject(
                    after_raw[i], after_data[i],
                    src_transform=src_a.transform, src_crs=src_a.crs,
                    dst_transform=transform, dst_crs=crs,
                    resampling=Resampling.bilinear
                )

        # ── Step 2: Compute change mask ───────────────────────────────────
        # Normalize bands to 0-1
        def norm(arr):
            mn, mx = arr.min(), arr.max()
            return (arr - mn) / (mx - mn + 1e-8)

        b_norm = norm(before_data[0])
        a_norm = norm(after_data[0])
        diff = a_norm - b_norm  # positive = brighter after, negative = darker after

        # Simple rule-based classification (replace with U-Net model later)
        change_mask = np.zeros((height, width), dtype=np.uint8)
        change_mask[diff < -0.15] = 1   # darker after = vegetation loss
        change_mask[diff > 0.20]  = 2   # brighter after = construction / bare
        # Water heuristic: if after band is very low value and blue-toned
        if before_data.shape[0] >= 3:
            b_blue_after = norm(after_data[2] if after_data.shape[0] > 2 else after_data[0])
            change_mask[(b_blue_after > 0.6) & (diff > 0.10)] = 3
        change_mask[(diff > 0.10) & (change_mask == 2)] = 4   # bare soil

        # ── Step 3: Statistics ────────────────────────────────────────────
        total_px = height * width
        total_ha = round(total_px * pixel_area_ha, 1)
        cats = []
        for code, meta in CATEGORY_MAP.items():
            px = int((change_mask == code).sum())
            ha = round(px * pixel_area_ha, 1)
            pct = round(px / total_px * 100, 1)
            cats.append({**meta, "ha": ha, "pct": pct, "pixels": px})

        changed_ha = round(sum(c["ha"] for c in cats if c["id"] != "nc"), 1)
        changed_pct = round(changed_ha / total_ha * 100, 1) if total_ha > 0 else 0

        # ── Step 4: GeoJSON output ────────────────────────────────────────
        features = []
        for code, meta in CATEGORY_MAP.items():
            if code == 0: continue
            mask = (change_mask == code).astype(np.uint8)
            for geom, val in shapes(mask, transform=transform):
                if val == 1:
                    features.append({
                        "type": "Feature",
                        "geometry": geom,
                        "properties": {**meta}
                    })
        geojson = {"type": "FeatureCollection", "features": features}
        geojson_path = os.path.join(out_dir, "changes.geojson")
        with open(geojson_path, "w") as f:
            json.dump(geojson, f)

        # ── Step 5: Save change raster ────────────────────────────────────
        tif_path = os.path.join(out_dir, "change.tif")
        out_profile = profile.copy()
        out_profile.update(dtype=rasterio.uint8, count=1)
        with rasterio.open(tif_path, "w", **out_profile) as dst:
            dst.write(change_mask[np.newaxis, :, :])

        # ── Step 6: CSV statistics ────────────────────────────────────────
        csv_path = os.path.join(out_dir, "statistics.csv")
        with open(csv_path, "w") as f:
            f.write("category,label,area_ha,pct\n")
            for c in cats:
                f.write(f"{c['id']},{c['label']},{c['ha']},{c['pct']}\n")

        # ── Step 7: ZIP all outputs ───────────────────────────────────────
        zip_path = os.path.join(out_dir, "all_outputs.zip")
        with zipfile.ZipFile(zip_path, "w") as zf:
            for fname in ["changes.geojson", "change.tif", "statistics.csv"]:
                fpath = os.path.join(out_dir, fname)
                if os.path.exists(fpath):
                    zf.write(fpath, fname)

        # ── Step 8: Build report sections ────────────────────────────────
        veg_ha  = next((c["ha"] for c in cats if c["id"] == "veg"), 0)
        urb_ha  = next((c["ha"] for c in cats if c["id"] == "urban"), 0)
        wat_ha  = next((c["ha"] for c in cats if c["id"] == "water"), 0)
        report_sections = [
            {"title": "Summary", "body": f"Analysis of {total_ha} ha reveals {changed_pct}% area change. Vegetation loss is the dominant change type at {next((c['pct'] for c in cats if c['id']=='veg'),0)}% of total area."},
            {"title": "Key findings", "body": f"Vegetation loss of {veg_ha} ha detected. New construction covering {urb_ha} ha identified. Water body expansion of {wat_ha} ha observed."},
            {"title": "Methodology", "body": "Change detection performed using pixel differencing and rule-based classification on co-registered imagery using rasterio and GDAL."},
            {"title": "Recommendations", "body": "Field verification recommended for vegetation loss zones. Cross-reference construction with local permit records."},
        ]

        # ── Update store ──────────────────────────────────────────────────
        analyses_store[analysis_id].update({
            "status": "done",
            "source": "Uploaded imagery",
            "stats": {
                "total_ha": total_ha,
                "changed_ha": changed_ha,
                "changed_pct": changed_pct,
                "categories": cats,
            },
            "change_geojson": geojson,
            "report": {"sections": report_sections},
            "outputs": [
                {"filename": "change.tif",      "type": "TIF", "description": "Change raster",   "size": f"{os.path.getsize(tif_path)//1024} KB"},
                {"filename": "changes.geojson", "type": "JSON","description": "Change polygons", "size": f"{os.path.getsize(geojson_path)//1024} KB"},
                {"filename": "statistics.csv",  "type": "CSV", "description": "Stats table",     "size": f"{os.path.getsize(csv_path)//1024} KB"},
                {"filename": "all_outputs.zip", "type": "ZIP", "description": "All files",       "size": f"{os.path.getsize(zip_path)//1024} KB"},
            ]
        })

    except Exception as e:
        analyses_store[analysis_id]["status"] = "error"
        analyses_store[analysis_id]["error"] = str(e)
        raise
