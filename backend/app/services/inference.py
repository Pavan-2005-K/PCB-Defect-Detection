
from pathlib import Path
from io import BytesIO
from collections import Counter
import time
import base64

from PIL import Image, UnidentifiedImageError
from ultralytics import YOLO


# Locate the trained model
BASE_DIR = Path(__file__).resolve().parents[2]
MODEL_PATH = BASE_DIR / "model" / "best.pt"

if not MODEL_PATH.exists():
    raise FileNotFoundError(f"YOLO model not found: {MODEL_PATH}")


# Load model once
model = YOLO(str(MODEL_PATH))


def detect_defects(image_bytes: bytes, confidence: float = 0.25):

    try:
        image = Image.open(BytesIO(image_bytes)).convert("RGB")
    except (UnidentifiedImageError, OSError):
        raise ValueError("Invalid image file.")

    width, height = image.size

    start_time = time.perf_counter()

    results = model.predict(
        source=image,
        conf=confidence,
        verbose=False
    )

    inference_time = round(
        (time.perf_counter() - start_time) * 1000, 2
    )

    result = results[0]
    detections = []

    for box in result.boxes:

        class_id = int(box.cls[0].item())
        class_name = model.names[class_id]
        score = float(box.conf[0].item())

        x1, y1, x2, y2 = box.xyxy[0].tolist()

        detections.append({
            "class_id": class_id,
            "defect": class_name,
            "confidence": round(score, 4),
            "coordinates": {
                "x1": round(x1, 2),
                "y1": round(y1, 2),
                "x2": round(x2, 2),
                "y2": round(y2, 2)
            }
        })

    # Count defects by category
    defect_counts = dict(Counter(
        detection["defect"] for detection in detections
    ))

    # Generate annotated image
    annotated_array = result.plot()

    # Ultralytics returns BGR; convert to RGB
    annotated_image = Image.fromarray(
        annotated_array[:, :, ::-1]
    )

    # Encode annotated image as Base64 JPEG
    image_buffer = BytesIO()

    annotated_image.save(
        image_buffer,
        format="JPEG",
        quality=90
    )

    annotated_base64 = base64.b64encode(
        image_buffer.getvalue()
    ).decode("utf-8")

    return {
        "image_width": width,
        "image_height": height,
        "inference_time_ms": inference_time,
        "total_defects": len(detections),
        "defect_counts": defect_counts,
        "detections": detections,
        "annotated_image": f"data:image/jpeg;base64,{annotated_base64}"
    }
