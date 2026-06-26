# backend/app/routers/analyses.py
import uuid, os, shutil
from fastapi import APIRouter, UploadFile, File, HTTPException, BackgroundTasks
from fastapi.responses import FileResponse
from app.services.pipeline import run_pipeline
from app.models.analysis import analyses_store

router = APIRouter()
UPLOAD_DIR = os.getenv("UPLOAD_DIR", "./uploads")
OUTPUT_DIR = os.getenv("OUTPUT_DIR", "./outputs")
os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(OUTPUT_DIR, exist_ok=True)

@router.post("/analyses")
async def create_analysis(
    background_tasks: BackgroundTasks,
    before: UploadFile = File(...),
    after:  UploadFile = File(...)
):
    analysis_id = str(uuid.uuid4())
    folder = os.path.join(UPLOAD_DIR, analysis_id)
    os.makedirs(folder)

    before_path = os.path.join(folder, f"before_{before.filename}")
    after_path  = os.path.join(folder, f"after_{after.filename}")

    with open(before_path, "wb") as f: shutil.copyfileobj(before.file, f)
    with open(after_path,  "wb") as f: shutil.copyfileobj(after.file,  f)

    analyses_store[analysis_id] = {"status": "processing", "name": before.filename}
    background_tasks.add_task(run_pipeline, analysis_id, before_path, after_path)

    return {"analysis_id": analysis_id}

@router.get("/analyses/{analysis_id}")
def get_analysis(analysis_id: str):
    data = analyses_store.get(analysis_id)
    if not data:
        raise HTTPException(404, "Analysis not found")
    return data

@router.get("/analyses/{analysis_id}/export/{format}")
def export(analysis_id: str, format: str):
    out_dir = os.path.join(OUTPUT_DIR, analysis_id)
    files = {
        "pdf":  ("report.pdf",      "application/pdf"),
        "shp":  ("changes.zip",     "application/zip"),
        "tif":  ("change.tif",      "image/tiff"),
        "csv":  ("statistics.csv",  "text/csv"),
        "zip":  ("all_outputs.zip", "application/zip"),
    }
    if format not in files:
        raise HTTPException(400, "Unknown format")
    filename, media_type = files[format]
    path = os.path.join(out_dir, filename)
    if not os.path.exists(path):
        raise HTTPException(404, "Output not ready")
    return FileResponse(path, media_type=media_type, filename=filename)
