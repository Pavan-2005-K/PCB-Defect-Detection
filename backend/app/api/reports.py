from io import StringIO
import csv

from fastapi import (
    APIRouter,
    UploadFile,
    File,
    HTTPException,
    Query,
    Depends
)
from fastapi.responses import Response

from app.services.inference import detect_defects
from app.services.report_service import generate_inspection_pdf
from app.core.auth import get_current_user


router = APIRouter(prefix="/api/v1", tags=["PCB Reports"])

MAX_FILE_SIZE = 10 * 1024 * 1024

ALLOWED_CONTENT_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp"
]


async def process_uploaded_image(file: UploadFile):
    if file.content_type not in ALLOWED_CONTENT_TYPES:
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

    if len(image_bytes) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Image size must not exceed 10 MB."
        )

    return image_bytes


def run_detection(image_bytes: bytes, confidence: float):
    try:
        return detect_defects(image_bytes, confidence)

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


@router.post("/report")
async def generate_report(
    file: UploadFile = File(...),
    confidence: float = Query(default=0.25, ge=0.0, le=1.0),
    current_user: dict = Depends(get_current_user)
):
    """Generate an authenticated PDF inspection report."""

    image_bytes = await process_uploaded_image(file)

    result = run_detection(image_bytes, confidence)

    try:
        pdf_bytes = generate_inspection_pdf(
            original_image=image_bytes,
            result=result,
            confidence=confidence
        )

        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={
                "Content-Disposition":
                    'attachment; filename="PCB_Inspection_Report.pdf"'
            }
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"PDF generation failed: {str(error)}"
        )


@router.post("/report/csv")
async def generate_csv_report(
    file: UploadFile = File(...),
    confidence: float = Query(default=0.25, ge=0.0, le=1.0),
    current_user: dict = Depends(get_current_user)
):
    """Generate an authenticated CSV inspection report."""

    image_bytes = await process_uploaded_image(file)

    result = run_detection(image_bytes, confidence)

    try:
        csv_buffer = StringIO()
        writer = csv.writer(csv_buffer)

        writer.writerow(["PCB DEFECT INSPECTION REPORT"])

        from datetime import datetime

        writer.writerow([
            "Inspection Date",
            datetime.now().astimezone().strftime(
                "%d-%m-%Y %H:%M:%S %Z"
            )
        ])

        writer.writerow(["Detection Model", "YOLOv8 Nano"])
        writer.writerow(["Confidence Threshold", confidence])

        writer.writerow([
            "Image Dimensions",
            f"{result.get('image_width', 0)} x "
            f"{result.get('image_height', 0)}"
        ])

        writer.writerow([
            "Inference Time (ms)",
            result.get("inference_time_ms", 0)
        ])

        writer.writerow([
            "Total Defects",
            result.get("total_defects", 0)
        ])

        writer.writerow([])

        # Defect distribution
        writer.writerow(["DEFECT DISTRIBUTION"])
        writer.writerow([
            "Defect Category",
            "Number of Detections"
        ])

        defect_types = [
            "mouse_bite",
            "spur",
            "missing_hole",
            "short",
            "open_circuit",
            "spurious_copper"
        ]

        defect_counts = result.get("defect_counts", {})

        for defect in defect_types:
            writer.writerow([
                defect.replace("_", " ").title(),
                defect_counts.get(defect, 0)
            ])

        writer.writerow([])

        # Individual detections
        writer.writerow(["INDIVIDUAL DETECTION DETAILS"])

        writer.writerow([
            "No.",
            "Defect",
            "Confidence",
            "X1",
            "Y1",
            "X2",
            "Y2"
        ])

        for index, detection in enumerate(
            result.get("detections", []),
            start=1
        ):
            coordinates = detection.get("coordinates", {})

            writer.writerow([
                index,
                detection.get("defect", "Unknown"),
                detection.get("confidence", 0),
                coordinates.get("x1", 0),
                coordinates.get("y1", 0),
                coordinates.get("x2", 0),
                coordinates.get("y2", 0)
            ])

        csv_content = "\ufeff" + csv_buffer.getvalue()

        return Response(
            content=csv_content.encode("utf-8"),
            media_type="text/csv; charset=utf-8",
            headers={
                "Content-Disposition":
                    'attachment; filename="PCB_Inspection_Report.csv"'
            }
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"CSV generation failed: {str(error)}"
        )