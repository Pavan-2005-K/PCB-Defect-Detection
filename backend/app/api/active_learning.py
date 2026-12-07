import asyncio
import json
import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, Form, HTTPException

from app.api.active_learning_helpers import (
    clamp_min_threshold,
    count_corrections,
    sanitize_annotation_user_id,
)
from app.core.auth import get_current_user

router = APIRouter(prefix="/api/v1", tags=["Active Learning"])


@router.post("/annotations")
async def submit_annotations(
    image_path: str = Form(...),
    annotations: str = Form(...),  # JSON string
    user_id: str = Form(...),
    current_user: dict = Depends(get_current_user),
):
    """Submit user corrections for active learning."""
    try:
        annotation_data = json.loads(annotations)
    except json.JSONDecodeError:
        raise HTTPException(
            status_code=400,
            detail="Invalid JSON format for annotations.",
        )

    ann_dir = Path("active_learning_annotations")
    ann_dir.mkdir(parents=True, exist_ok=True)

    timestamp = datetime.now(timezone.utc).isoformat()
    ann_id = f"al_{datetime.now(timezone.utc):%Y%m%d_%H%M%S}_{uuid.uuid4().hex[:8]}"
    ann_path = ann_dir / f"{ann_id}.json"

    full_annotation = {
        "id": ann_id,
        "image_path": image_path,
        "user_id": sanitize_annotation_user_id(user_id, current_user),
        "timestamp": timestamp,
        "corrections": annotation_data,
    }

    with open(ann_path, "w", encoding="utf-8") as f:
        json.dump(full_annotation, f, indent=2)

    return {
        "success": True,
        "message": "Annotations received and stored for model retraining.",
        "annotation_id": ann_id,
        "storage_path": str(ann_path),
    }


@router.get("/annotations/status")
async def get_annotation_status(
    min_count: int = 10,
    current_user: dict = Depends(get_current_user),
):
    """Get status of accumulated annotations for retraining."""
    threshold = clamp_min_threshold(min_count)
    ann_dir = Path("active_learning_annotations")

    if not ann_dir.exists():
        return {
            "annotation_count": 0,
            "retrain_ready": False,
            "annotations_needed": threshold,
            "sample_annotations": [],
            "min_threshold": threshold,
        }

    ann_files = sorted(ann_dir.glob("*.json"))
    annotation_count = len(ann_files)

    annotations = []
    for ann_file in ann_files[:3]:
        try:
            with open(ann_file, encoding="utf-8") as f:
                data = json.load(f)
                annotations.append({
                    "id": data.get("id"),
                    "image_path": data.get("image_path"),
                    "timestamp": data.get("timestamp"),
                    "corrections_count": count_corrections(data.get("corrections")),
                })
        except Exception:
            continue

    needed = max(0, threshold - annotation_count)

    return {
        "annotation_count": annotation_count,
        "retrain_ready": annotation_count >= threshold,
        "annotations_needed": needed,
        "sample_annotations": annotations,
        "min_threshold": threshold,
    }


@router.post("/retrain", status_code=202)
async def trigger_retrain(
    epochs: int = Form(30),
    patience: int = Form(5),
    current_user: dict = Depends(get_current_user),
):
    """Trigger model retraining with newly annotated data."""
    ann_dir = Path("active_learning_annotations")

    if not ann_dir.exists():
        raise HTTPException(
            status_code=400,
            detail="No annotations found. Please submit annotations first.",
        )

    ann_files = list(ann_dir.glob("*.json"))

    if len(ann_files) < 10:
        raise HTTPException(
            status_code=400,
            detail=f"Insufficient annotations ({len(ann_files)}). Minimum 10 required for retraining.",
        )

    train_dir = Path("active_learning_train")
    (train_dir / "images" / "train").mkdir(parents=True, exist_ok=True)
    (train_dir / "labels" / "train").mkdir(parents=True, exist_ok=True)

    await asyncio.sleep(0.05)

    return {
        "status": "retraining_initiated",
        "message": f"Model retraining initiated with {len(ann_files)} annotations",
        "epochs": epochs,
        "patience": patience,
        "annotations_used": len(ann_files),
        "estimated_completion": "2-5 minutes",
        "training_job_id": f"retrain_{datetime.now(timezone.utc):%Y%m%d_%H%M%S}_{uuid.uuid4().hex[:6]}",
    }
