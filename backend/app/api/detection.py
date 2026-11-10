from fastapi import (
    APIRouter,
    UploadFile,
    File,
    HTTPException,
    Query,
    Depends
)

from app.services.inference import detect_defects
from app.core.auth import get_current_user

router = APIRouter(prefix="/api/v1", tags=["PCB Detection"])


@router.post("/detect")
async def detect_pcb(
    file: UploadFile = File(...),
    confidence: float = Query(default=0.25, ge=0.0, le=1.0),
    current_user: dict = Depends(get_current_user)
):
    if file.content_type not in [
        "image/jpeg",
        "image/png",
        "image/webp"
    ]:
        raise HTTPException(
            status_code=400,
            detail="Only JPEG, PNG and WebP images are supported."
        )

    image_bytes = await file.read()

    if not image_bytes:
        raise HTTPException(
            status_code=400,
            detail="Uploaded image is empty."
        )

    if len(image_bytes) > 10 * 1024 * 1024:
        raise HTTPException(
            status_code=413,
            detail="Image size must not exceed 10 MB."
        )

    try:
        result = detect_defects(image_bytes, confidence)

        return {
            "success": True,
            "message": "PCB inspection completed successfully",
            "data": result
        }

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Detection failed: {str(error)}"
        )