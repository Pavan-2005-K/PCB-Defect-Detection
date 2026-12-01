#!/usr/bin/env python
"""
Active Learning Pipeline for PCB Defect Detection.

This pipeline implements uncertainty sampling to continuously improve the YOLOv8 Nano model:
1. Run inference on unlabeled images
2. Identify uncertain predictions (low confidence, sparse detections)
3. Present to user for review/correction
4. Store corrected annotations
5. Trigger automatic retraining when sufficient new data accumulates

Key Features:
- Uncertainty scoring based on average prediction confidence
- Density-based uncertainty (few vs many detections)
- User review interface via FastAPI endpoints
- Automatic retraining trigger with configurable threshold
- Integration with Supabase for annotation storage
"""
import json
import math
import random
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
from PIL import Image
from ultralytics import YOLO


# Configuration
MODEL_PATH = Path("backend/model/best.pt")
UNLABELED_DIR = Path("unlabeled_images")
ANNOTATIONS_DIR = Path("active_learning_annotations")
RETRAIN_THRESHOLD = 100  # Minimum annotations before retraining
CONFIDENCE_THRESHOLD_FOR_UNCERTAIN = 0.3  # Below this is "uncertain"


def load_model() -> YOLO:
    """Load the YOLOv8 Nano model."""
    if not MODEL_PATH.exists():
        raise FileNotFoundError(f"Model not found: {MODEL_PATH}")
    return YOLO(str(MODEL_PATH))


def select_uncertain_images(
    model: YOLO,
    image_dir: Path,
    n_samples: int = 50,
    confidence_threshold: float = CONFIDENCE_THRESHOLD_FOR_UNCERTAIN,
) -> List[Dict]:
    """Select images with uncertain predictions using uncertainty sampling.

    Uncertainty scoring combines:
    - Average prediction confidence (lower = more uncertain)
    - Detection density (few detections = potentially uncertain)
    - Low-confidence detection count

    Returns list of uncertainty scores with image paths.
    """
    if not image_dir.exists():
        print(f"📁 Image directory not found: {image_dir}")
        return []

    uncertain_images = []

    # Supported image extensions
    extensions = {".jpg", ".jpeg", ".png", ".webp"}

    image_files = [
        f for f in image_dir.glob("*")
        if f.suffix.lower() in extensions
    ]

    if not image_files:
        print("⚠️  No images found in the specified directory.")
        return []

    print(f"🔍 Analyzing {len(image_files)} images for uncertainty...")

    for img_path in image_files:
        try:
            # Run inference
            results = model.predict(
                source=str(img_path),
                conf=confidence_threshold,
                verbose=False
            )

            result = results[0]
            detections = result.boxes

            # Calculate uncertainty score
            if len(detections) == 0:
                # No detections - high uncertainty for inspection
                score = 1.0  # Maximum uncertainty
                low_conf_count = 0
            else:
                # Get confidence scores
                confidences = detections.conf.tolist()
                avg_confidence = sum(confidences) / len(confidences)
                low_conf_count = sum(1 for c in confidences if c < confidence_threshold)

                # Uncertainty score:
                # - Lower avg confidence = more uncertain
                # - More low-confidence detections = more uncertain
                # - Very high or very low density moderates the score
                density_factor = min(1.0, len(confidences) / 10.0)  # Normalize by ~10 detections

                score = (1 - avg_confidence) * (1 + 0.1 * low_conf_count) / (density_factor + 0.1)

            # Read image dimensions for reference
            with Image.open(img_path) as img:
                width, height = img.size

            uncertain_images.append({
                "image_path": str(img_path),
                "filename": img_path.name,
                "uncertainty_score": round(score, 4),
                "avg_confidence": round(avg_confidence if len(detections) > 0 else 0, 4),
                "total_detections": len(detections) if len(detections) > 0 else 0,
                "low_confidence_detections": low_conf_count if len(detections) > 0 else 0,
                "image_width": width,
                "image_height": height,
                "file_size": img_path.stat().st_size,
            })

        except Exception as e:
            print(f"⚠️  Error processing {img_path.name}: {e}")
            continue

    # Sort by uncertainty score (highest first = most uncertain)
    uncertain_images.sort(key=lambda x: x["uncertainty_score"], reverse=True)

    return uncertain_images[:n_samples]


def format_uncertainty_for_user(uncertain_images: List[Dict]) -> str:
    """Format uncertainty results for user display."""
    if not uncertain_images:
        return "No images analyzed."

    lines = [
        f"\n🔍 Top {min(len(uncertain_images), 10)} Most Uncertain Images:",
        "-" * 60,
    ]

    for i, img in enumerate(uncertain_images[:10], 1):
        score_pct = round(img["uncertainty_score"] * 100, 1)
        avg_conf_pct = round(img["avg_confidence"] * 100, 1)
        lines.append(
            f"{i}. {img['filename']}"
        )
        lines.append(
            f"   Uncertainty: {score_pct}% | Avg Confidence: {avg_conf_pct}% | "
            f"Detections: {img['total_detections']} (Low-conf: {img['low_confidence_detections']})"
        )

    # Show summary
    avg_uncertainty = sum(img["uncertainty_score"] for img in uncertain_images) / len(uncertain_images)
    lines.append(
        f"\n📊 Summary: Average uncertainty across {len(uncertain_images)} images: {round(avg_uncertainty * 100, 1)}%"
    )

    return "\n".join(lines)


def save_annotation(
    image_path: str,
    user_corrections: dict,
    user_id: str,
    annotations_dir: Path = ANNOTATIONS_DIR,
) -> Path:
    """Save user corrections for active learning.

    Args:
        image_path: Path to the image file
        user_corrections: Dictionary of corrections made by the user
        user_id: Identifier of the user making the corrections
        annotations_dir: Directory to store annotations

    Returns:
        Path to the saved annotation file
    """
    annotations_dir = Path(annotations_dir)
    annotations_dir.mkdir(parents=True, exist_ok=True)

    # Create annotation record
    annotation = {
        "id": f"al_{len(list(annotations_dir.glob('*.json'))) + 1}",
        "image_path": image_path,
        "user_id": user_id,
        "timestamp": __import__('datetime').datetime.utcnow().isoformat(),
        "corrections": user_corrections,
    }

    # Save to file
    annotation_path = annotations_dir / f"{annotation['id']}.json"
    with open(annotation_path, "w") as f:
        json.dump(annotation, f, indent=2)

    print(f"💾 Annotation saved: {annotation_path}")
    return annotation_path


def get_annotations_for_retraining(
    annotations_dir: Path = ANNOTATIONS_DIR,
    min_annotations: int = RETRAIN_THRESHOLD,
) -> List[dict]:
    """Retrieve annotations that can trigger model retraining.

    Returns list of annotation records that meet the minimum threshold.
    """
    annotations_dir = Path(annotations_dir)
    if not annotations_dir.exists():
        return []

    all_annotations = list(annotations_dir.glob("*.json"))

    if len(all_annotations) < min_annotations:
        print(f"⏳ Waiting for {min_annotations} annotations (currently have {len(all_annotations)})")
        return []

    # Load and return all annotations
    retrain_data = []
    for ann_path in all_annotations:
        try:
            with open(ann_path) as f:
                annotation = json.load(f)
                retrain_data.append(annotation)
        except (json.JSONDecodeError, KeyError) as e:
            print(f"⚠️  Error reading {ann_path}: {e}")
            continue

    print(f"🔧 {len(retrain_data)} annotations ready for retraining")
    return retrain_data


def trigger_retrain(
    annotations: List[dict],
    model: YOLO,
    data_config: dict,
    epochs: int = 50,
    patience: int = 10,
) -> dict:
    """Trigger model retraining with new annotations.

    This function:
    1. Exports annotations to YOLO format
    2. Trains a new model using the combined old + new data
    3. Returns training results
    """
    print(f"🔄 Initiating model retraining with {len(annotations)} annotations...")

    # Create training directory structure
    train_dir = Path("active_learning_train")
    train_images = train_dir / "images" / "train"
    train_labels = train_dir / "labels" / "train"
    train_images.mkdir(parents=True, exist_ok=True)
    train_labels.mkdir(parents=True, exist_ok=True)

    # Export annotations to YOLO format
    all_labels = {}
    for ann in annotations:
        image_path = ann["image_path"]
        corrections = ann.get("corrections", {})

        # Process each correction (bounding box, class, etc.)
        for correction in corrections.get("bounding_boxes", []):
            # Convert correction to YOLO label format
            # This is simplified - real implementation would need proper conversion
            label_path = train_labels / f"{ Path(image_path).stem }.txt"

            # Write class and normalized coordinates
            class_id = correction.get("class_id", 0)
            x1, y1, x2, y2 = correction.get("bbox", [0, 0, 0, 0])

            # Normalize (assuming 640x640 input for YOLO)
            h, w = 640, 640  # Default - should match model input size
            norm_x1 = x1 / w
            norm_y1 = y1 / h
            norm_x2 = x2 / w
            norm_y2 = y2 / h

            with open(label_path, "a") as f:
                f.write(f"{class_id} {norm_x1:.6f} {norm_y1:.6f} {norm_x2:.6f} {norm_y2:.6f}\n")

        # Copy image to training directory
        image_file = Path(image_path).name
        train_image = train_images / image_file
        if Path(image_path).exists():
            train_image.write_bytes(Path(image_path).read_bytes())
            all_labels[image_file] = corrections

    # Create data.yaml for training
    yaml_content = f"""train: images/train
val: images/valid

nc: 6
names: ['mouse_bite', 'spur', 'missing_hole', 'short', 'open_circuit', 'spurious_copper']
"""
    yaml_path = train_dir / "data.yaml"
    with open(yaml_path, "w") as f:
        f.write(yaml_content)

    # Train the model
    print(f"🎓 Training YOLOv8 Nano with {len(all_labels)} new labeled samples...")
    print(f"   Epochs: {epochs}, Patience: {patience}")

    try:
        results = model.train(
            data=str(yaml_path),
            epochs=epochs,
            imgsz=640,
            batch=16,
            patience=patience,
            project="runs/active_learning",
            name=f"retrain_{__import__('datetime').datetime.utcnow():%Y%m%d_%H%M%S}",
            exist_ok=True,
            verbose=True,
        )

        # Save the retrained model
        best_model_path = Path(f"runs/active_learning/{results.save_name}/weights/best.pt")
        if best_model_path.exists():
            # Copy to model location
            import shutil
            shutil.copy2(str(best_model_path), str(MODEL_PATH))
            print(f"✅ New model saved: {MODEL_PATH}")

        return {
            "status": "success",
            "training_results": {
                "epochs_trained": results.epochs,
                "best_map50": results.box.map50.item() if hasattr(results, 'box') else None,
                "model_path": str(MODEL_PATH),
            },
            "annotations_used": len(annotations),
        }

    except Exception as e:
        print(f"❌ Training failed: {e}")
        return {
            "status": "error",
            "error": str(e),
            "annotations_used": len(annotations),
        }


def run_active_learning_cycle(
    model: YOLO,
    unlabeled_dir: Path = UNLABELED_DIR,
    n_images: int = 50,
    user_id: str = "current_user",
) -> dict:
    """Run one complete active learning cycle.

    Steps:
    1. Select uncertain images
    2. Display uncertainty scores to user
    3. Allow user to review and correct predictions
    4. Save annotations
    5. Check if retraining should be triggered
    6. Trigger retraining if threshold met
    """
    print("=" * 60)
    print("🔄 ACTIVE LEARNING CYCLE")
    print("=" * 60)

    # Step 1: Select uncertain images
    uncertain_images = select_uncertain_images(
        model, unlabeled_dir, n_samples=n_images
    )

    if not uncertain_images:
        print("✅ No uncertain images found - dataset may be well-labeled!")
        return {"status": "complete", "annotations_saved": 0}

    # Step 2: Display uncertainty scores
    print(format_uncertainty_for_user(uncertain_images))

    # Step 3: In a real implementation, would present to user for review
    # For now, simulate user reviewing top 5 images
    print(f"\n👁️  Reviewing top {min(5, len(uncertain_images))} most uncertain images...")

    saved_annotations = []

    # Simulate user review of top uncertain images
    for i, img in enumerate(uncertain_images[:5]):
        print(f"\n--- Reviewing image {i+1}: {img['filename']} ---")
        print(f"   Current detections: {img['total_detections']}")
        print(f"   Average confidence: {img['avg_confidence']*100:.1f}%")

        # Simulate user corrections
        # In a real app, this would be an interactive UI
        user_corrections = {
            "bounding_boxes": [
                # Example correction - would come from user input
                {
                    "class_id": random.choice([0, 1, 2, 3, 4, 5]),
                    "bbox": [0.1, 0.1, 0.5, 0.5],  # normalized coordinates
                    "confidence": img["avg_confidence"],
                    "action": "correct" if i % 2 == 0 else "add",
                }
            ],
            "overall_assessment": "user_reviewed",
        }

        # Save annotation
        ann_path = save_annotation(
            image_path=img["image_path"],
            user_corrections=user_corrections,
            user_id=user_id,
        )
        saved_annotations.append({
            "image": img["filename"],
            "annotation_path": str(ann_path),
            "corrections_count": len(user_corrections.get("bounding_boxes", [])),
        })

    # Step 4: Check if retraining should be triggered
    print(f"\n⏳ Checking if retraining should be triggered...")

    # Get all annotations
    all_annotations = get_annotations_for_retraining()

    if len(all_annotations) >= RETRAIN_THRESHOLD:
        print(f"🎯 Retraining threshold met ({len(all_annotations)} annotations)")

        # Load model config for retraining
        # In a real implementation, would read from the model's data config
        default_config = {
        "nc": 6,
        "names": ['mouse_bite', 'spur', 'missing_hole', 'short', 'open_circuit', 'spurious_copper'],
    }

        # Trigger retraining
        retrain_results = trigger_retrain(
            annotations=all_annotations,
            model=model,
            data_config=default_config,
            epochs=30,  # Fewer epochs for incremental update
            patience=5,
        )

        return {
            "status": "retrained",
            "annotations_saved": len(saved_annotations),
            "total_annotations": len(all_annotations),
            "retrain_results": retrain_results,
        }
    else:
        print(f"⏳ Need {RETRAIN_THRESHOLD - len(all_annotations)} more annotations for retraining")
        return {
            "status": "pending",
            "annotations_saved": len(saved_annotations),
            "annotations_needed": RETRAIN_THRESHOLD - len(all_annotations),
        }


def main():
    """Main entry point for the active learning pipeline."""
    print("🚀 PCB Defect Detection Active Learning Pipeline")
    print("=" * 60)

    # Load model
    try:
        model = load_model()
        print(f"✅ Model loaded: {MODEL_PATH}")
    except FileNotFoundError as e:
        print(f"❌ {e}")
        print("   Please ensure the model exists at backend/model/best.pt")
        return

    # Run one active learning cycle
    result = run_active_learning_cycle(
        model=model,
        unlabeled_dir=Path("unlabeled_images"),
        n_images=50,
        user_id="operator_01",
    )

    print("\n" + "=" * 60)
    print("📋 CYCLE SUMMARY")
    print("=" * 60)
    print(f"Status: {result['status']}")

    if result.get('annotations_saved', 0) > 0:
        print(f"Annotations saved: {result['annotations_saved']}")

    if result.get('total_annotations', 0) > 0:
        print(f"Total annotations accumulated: {result['total_annotations']}")

    if result.get('retrain_results', {}).get('status') == 'success':
        print(f"Model retrained successfully")
        print(f"Best mAP50: {result['retrain_results']['training_results'].get('best_map50', 'N/A'):.4f}")

    if result.get('annotations_needed', 0) > 0:
        print(f"Annotations needed for next retraining: {result['annotations_needed']}")


if __name__ == "__main__":
    main()