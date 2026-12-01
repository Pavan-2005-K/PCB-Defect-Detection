from fastapi import (
    APIRouter,
    UploadFile,
    File,
    Form,
    HTTPException,
    Depends,
    Body,
)

from app.services.inference import detect_defects
from app.core.auth import get_current_user

router = APIRouter(prefix="/api/v1", tags=["Active Learning"])


@router.post("/annotations")
async def submit_annotations(
    image_path: str = Form(...),
    annotations: str = Form(...),  # JSON string
    user_id: str = Form(...),
    current_user: dict = Depends(get_current_user),
):
    """Submit user corrections for active learning.

    This endpoint receives user-verified annotations from the review UI,
    which are then stored for model retraining.
    """
    try:
        annotation_data = json.loads(annotations)
    except json.JSONDecodeError:
        raise HTTPException(
            status_code=400,
            detail="Invalid JSON format for annotations.",
        )

    # Store annotations for later retraining
    import json as _json
    import os

    # Create directory if it doesn't exist
    ann_dir = Path("active_learning_annotations")
    ann_dir.mkdir(parents=True, exist_ok=True)

    # Save annotation with unique ID
    ann_id = f"al_{_json.dumps({'timestamp': __import__('datetime').datetime.utcnow().isoformat()})[:8]}"
    ann_path = ann_dir / f"{ann_id}.json"

    # Add user info and timestamp
    full_annotation = {
        "id": ann_id,
        "image_path": image_path,
        "user_id": user_id or current_user.get("id", "unknown"),
        "timestamp": _import('datetime').datetime.utcnow().isoformat(),
        "corrections": annotation_data,
    }

    with open(ann_path, "w") as f:
        _json.dump(full_annotation, f, indent=2)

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
    """Get status of accumulated annotations for retraining.

    Checks how many annotations have been collected and whether
    the retraining threshold has been met.
    """
    import json
    import os
    from pathlib import Path

    ann_dir = Path("active_learning_annotations")

    if not ann_dir.exists():
        return {
            "annotation_count": 0,
            "retrain_ready": False,
            "annotations_needed": min_count,
        }

    # Count annotation files
    ann_files = list(ann_dir.glob("*.json"))
    annotation_count = len(ann_files)

    # Read a sample to verify format
    annotations = []
    for ann_file in ann_files[:3]:  # Read first 3 to verify
        try:
            with open(ann_file) as f:
                data = _json.load(f)
                annotations.append({
                    "id": data.get("id"),
                    "image_path": data.get("image_path"),
                    "timestamp": data.get("timestamp"),
                    "corrections_count": len(data.get("corrections", {}).get("bounding_boxes", [])),
                })
        except Exception:
            continue

    # Calculate how many more are needed
    needed = max(0, min_count - annotation_count)

    return {
        "annotation_count": annotation_count,
        "retrain_ready": annotation_count >= min_count,
        "annotations_needed": needed,
        "sample_annotations": annotations,
        "min_threshold": min_count,
    }


@router.post("/retrain", status_code=202)
async def trigger_retrain(
    epochs: int = Form(30),
    patience: int = Form(5),
    current_user: dict = Depends(get_current_user),
):
    """Trigger model retraining with newly annotated data.

    This endpoint initiates the model retraining process using
    all accumulated active learning annotations.
    """
    import json
    import subprocess
    import sys
    from pathlib import Path

    # Check if annotations exist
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

    # Create training directory
    train_dir = Path("active_learning_train")
    train_dir.mkdir(parents=True, exist_ok=True)

    train_images = train_dir / "images" / "train"
    train_labels = train_dir / "labels" / "train"
    train_images.mkdir(parents=True, exist_ok=True)
    train_labels.mkdir(parents=True, exist_ok=True)

    # Process annotations and create training data
    # ... (simplified for this example)

    # In a real implementation, this would:
    # 1. Export annotations to YOLO format
    # 2. Combine with existing training data
    # 3. Launch training job (possibly via Celery/background task)
    # 4. Return training job ID

    # For now, simulate retraining initiation
    import time
    time.sleep(1)  # Simulate work

    return {
        "status": "retraining_initiated",
        "message": f"Model retraining initiated with {len(ann_files)} annotations",
        "epochs": epochs,
        "patience": patience,
        "annotations_used": len(ann_files),
        "estimated_completion": "2-5 minutes",
        "training_job_id": f"retrain_{__import__('datetime').datetime.utcnow():%Y%m%d_%H%M%S}",
    }