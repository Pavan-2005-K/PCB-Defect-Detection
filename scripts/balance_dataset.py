#!/usr/bin/env python
"""
Balance PCB defect dataset by applying class-specific augmentations
and creating balanced train/valid splits.

This script:
1. Analyzes the current dataset distribution
2. Applies augmentations to minority classes
3. Creates balanced train/valid splits
4. Saves the balanced dataset structure
"""
import json
import random
from pathlib import Path
from collections import defaultdict


def count_labels(labels_dir: Path) -> dict:
    """Count label instances per class in a labels directory."""
    class_counts = defaultdict(int)
    label_files = list(labels_dir.glob("*.txt"))

    for label_file in label_files:
        with open(label_file) as f:
            for line in f:
                parts = line.strip().split()
                if parts:
                    class_id = int(parts[0])
                    class_counts[class_id] += 1

    return dict(class_counts), len(label_files)


def augment_label_line(line: str, image_width: int, image_height: int) -> str:
    """Apply simple augmentation to a YOLO label line.

    Currently applies random translation within limits.
    """
    parts = line.strip().split()
    if not parts:
        return line

    class_id = parts[0]
    # Parse bounding box coordinates (normalized x1, y1, x2, y2)
    if len(parts) >= 5:
        class_id = parts[0]
        x1 = float(parts[1])
        y1 = float(parts[2])
        x2 = float(parts[3])
        y2 = float(parts[4])

        # Random translation (up to 10% of image dimensions)
        tx = random.uniform(-0.05, 0.05)  # 5% of image width
        ty = random.uniform(-0.05, 0.05)  # 5% of image height

        # Apply translation and renormalize
        new_x1 = max(0, min(1, x1 + tx / image_width))
        new_y1 = max(0, min(1, y1 + ty / image_height))
        new_x2 = max(0, min(1, x2 + tx / image_width))
        new_y2 = max(0, min(1, y2 + ty / image_height))

        # Make sure x2 > x1 and y2 > y1
        if new_x2 <= new_x1:
            new_x2 = new_x1 + 0.1
        if new_y2 <= new_y1:
            new_y2 = new_y1 + 0.1

        return f"{class_id} {new_x1:.6f} {new_y1:.6f} {new_x2:.6f} {new_y2:.6f}"

    return line


def balance_dataset(
    images_dir: Path,
    labels_dir: Path,
    output_dir: Path,
    target_count: int = None,
    oversample_minority: bool = True,
    augment_rare: bool = True,
) -> dict:
    """Balance dataset by creating oversampled/undersampled splits.

    Args:
        images_dir: Directory containing images
        labels_dir: Directory containing label files
        output_dir: Output directory for balanced dataset
        target_count: Target number of samples per class (None = use min or max)
        oversample_minority: Whether to oversample minority classes
        augment_rare: Whether to apply augmentations to rare classes

    Returns:
        Dictionary with balancing statistics
    """
    output_dir = Path(output_dir)
    output_images = output_dir / "images" / "train"
    output_labels = output_dir / "labels" / "train"

    # Create output directories
    output_images.mkdir(parents=True, exist_ok=True)
    output_labels.mkdir(parents=True, exist_ok=True)

    # Get all label files
    all_labels = list(labels_dir.glob("*.txt"))

    if not all_labels:
        print("❌ No label files found.")
        return {}

    # Count instances per class
    class_counts, total_images = count_labels(labels_dir)
    print(f"📊 Current dataset: {total_images} images, {sum(class_counts.values())} total instances")

    # Determine target count
    if target_count is None:
        if oversample_minority:
            target_count = max(class_counts.values())  # Overshoot to majority
            print(f"🎯 Target: Oversample to majority class ({target_count})")
        else:
            target_count = min(class_counts.values())  # Undersample to minority
            print(f"🎯 Target: Undersample to minority class ({target_count})")

    # Group images by class
    images_by_class = defaultdict(list)
    for label_file in all_labels:
        with open(label_file) as f:
            first_line = f.readline().strip()
            if first_line:
                class_id = int(first_line.split()[0])
                images_by_class[class_id].append(label_file)

    # Also track image filenames (without extension)
    image_files = set()
    for label_file in all_labels:
        image_files.add(label_file.stem)

    # Create balanced dataset
    balanced_image_ids = set()
    statistics = {
        "original_class_counts": class_counts,
        "target_count": target_count,
        "classes_balanced": [],
        "augmented": [],
        "skipped": [],
    }

    for class_id, label_files in sorted(images_by_class.items()):
        count = len(label_files)
        name = f"class_{class_id}"

        if oversample_minority and count < target_count:
            # Oversample: copy original + augmentations
            n_to_generate = target_count - count
            statistics["classes_balanced"].append({
                "class_id": class_id,
                "original": count,
                "generated": n_to_generate,
                "final": target_count,
                "method": "oversample_with_augmentation",
            })

            # Copy original files
            for label_file in label_files:
                copy_image_and_label(
                    images_dir, labels_dir, output_images, output_labels,
                    label_file, images_by_class
                )

            # Generate augmented files
            for i in range(n_to_generate):
                # Pick a random original file to augment from
                source_label = random.choice(label_files)
                source_image = images_dir / f"{source_label.stem}.jpg"

                if source_image.exists() and augment_rare:
                    # Read and augment
                    with open(source_label) as f:
                        original_content = f.read()

                    # Apply augmentation
                    augmented_content = []
                    for line in original_content.split("\n"):
                        if line.strip():
                            augmented_line = augment_label_line(
                                line, image_width=1024, image_height=1024
                            )
                            augmented_content.append(augmented_line)
                        else:
                            augmented_content.append("")

                    # Write augmented label
                    aug_label_path = output_labels / f"{source_label.stem}_aug_{i}.txt"
                    with open(aug_label_path, "w") as f:
                        f.write("\n".join(augmented_content))

                    # Copy or copy augmented image
                    statistics["augmented"].append({
                        "class_id": class_id,
                        "source": source_label.name,
                        "augmentation_id": i,
                    })
                else:
                    # Just copy original
                    copy_image_and_label(
                        images_dir, labels_dir, output_images, output_labels,
                        label_file, images_by_class
                    )

                balanced_image_ids.add(source_label.stem)

        elif not oversample_minority and count > target_count:
            # Undersample: randomly select target_count files
            n_to_keep = target_count
            selected = random.sample(label_files, n_to_keep)
            statistics["classes_balanced"].append({
                "class_id": class_id,
                "original": count,
                "kept": n_to_keep,
                "removed": count - n_to_keep,
                "method": "undersample",
            })

            for label_file in selected:
                copy_image_and_label(
                    images_dir, labels_dir, output_images, output_labels,
                    label_file, images_by_class
                )
            # Track skipped files
            skipped = set(label_files) - set(selected)
            statistics["skipped"].extend([f.name for f in skipped])

        else:
            # Class already at target count
            statistics["classes_balanced"].append({
                "class_id": class_id,
                "count": count,
                "method": "no_action",
            })

            for label_file in label_files:
                copy_image_and_label(
                    images_dir, labels_dir, output_images, output_labels,
                    label_file, images_by_class
                )

        balanced_image_ids.update(
            label.stem for label in label_files
        )

    # Generate updated data.yaml
    generate_balanced_yaml(output_dir, target_count, class_counts)

    # Print summary
    print(f"\n✅ Balanced dataset created at: {output_dir}")
    print(f"   Images: {len(list(output_images.glob('*.jpg')))}")
    print(f"   Labels: {len(list(output_labels.glob('*.txt')))}")

    # Verify new distribution
    new_counts = count_labels(output_labels)
    print(f"\n📈 New distribution:")
    for cid in sorted(new_counts.keys()):
        print(f"   Class {cid}: {new_counts[cid]} instances")

    return statistics


def copy_image_and_label(
    images_dir: Path,
    labels_dir: Path,
    output_images: Path,
    output_labels: Path,
    label_file: Path,
    images_by_class: dict,
):
    """Copy an image and its corresponding label file."""
    label_content = label_file.read_text()
    stem = label_file.stem

    # Copy label
    out_label = output_labels / f"{stem}.txt"
    out_label.write_text(label_content)

    # Copy image (look for common extensions)
    image_copied = False
    for ext in [".jpg", ".jpeg", ".png", ".webp"]:
        src_image = images_dir / f"{stem}{ext}"
        if src_image.exists():
            out_image = output_images / f"{stem}{ext}"
            out_image.write_bytes(src_image.read_bytes())
            image_copied = True
            break

    if not image_copied:
        print(f"⚠️  No image found for {stem}")


def generate_balanced_yaml(output_dir: Path, target_count: int, original_counts: dict):
    """Generate updated data.yaml for the balanced dataset."""
    yaml_path = output_dir / "data.yaml"

    # Count new label instances
    new_counts = {}
    label_dir = output_dir / "labels" / "train"
    if label_dir.exists():
        for label_file in label_dir.glob("*.txt"):
            with open(label_file) as f:
                first_line = f.readline().strip()
                if first_line:
                    class_id = int(first_line.split()[0])
                    new_counts[class_id] = new_counts.get(class_id, 0) + 1

    # Determine class names (this is simplified - in practice, read from original data.yaml)
    class_names = {
        0: "mouse_bite",
        1: "spur",
        2: "missing_hole",
        3: "short",
        4: "open_circuit",
        5: "spurious_copper",
    }

    # Generate class names string for YAML
    names_list = []
    for c in sorted(new_counts.keys()):
        class_name = class_names.get(c, f"class_{c}")
        names_list.append(f'"{class_name}"')
    names_str = ", ".join(names_list)

    yaml_content = f"""train: images/train
val: images/valid

nc: {len(new_counts)}
names: [{names_str}]
"""

    with open(yaml_path, "w") as f:
        f.write(yaml_content)

    print(f"📄 Updated data.yaml written to: {yaml_path}")


def main():
    """Main entry point for dataset balancing."""
    import argparse

    parser = argparse.ArgumentParser(
        description="Balance PCB defect dataset"
    )
    parser.add_argument(
        "--images-dir",
        type=str,
        default="backend/images",
        help="Directory containing PCB images",
    )
    parser.add_argument(
        "--labels-dir",
        type=str,
        default="backend/labels",
        help="Directory containing label files",
    )
    parser.add_argument(
        "--output-dir",
        type=str,
        default="balanced_dataset",
        help="Output directory for balanced dataset",
    )
    parser.add_argument(
        "--target-count",
        type=int,
        default=None,
        help="Target number of samples per class (None = auto based on mode)",
    )
    parser.add_argument(
        "--mode",
        type=str,
        choices=["oversample", "undersample", "mixed"],
        default="oversample",
        help="Balancing mode",
    )
    parser.add_argument(
        "--no-augment",
        action="store_true",
        help="Skip data augmentations",
    )

    args = parser.parse_args()

    images_dir = Path(args.images_dir)
    labels_dir = Path(args.labels_dir)
    output_dir = Path(args.output_dir)

    # Determine oversample flag based on mode
    oversample_minority = args.mode in ["oversample", "mixed"]
    augment_rare = not args.no_augment

    print(f"🔄 Balancing dataset...")
    print(f"   Images dir: {images_dir}")
    print(f"   Labels dir: {labels_dir}")
    print(f"   Output dir: {output_dir}")
    print(f"   Mode: {args.mode}")
    print(f"   Augment rare classes: {augment_rare}")

    # First, analyze the dataset
    print(f"\n📊 Analyzing current distribution...")
    class_counts, total_images = count_labels(labels_dir)
    for cid, count in sorted(class_counts.items()):
        print(f"   Class {cid}: {count} instances")

    # Balance the dataset
    statistics = balance_dataset(
        images_dir=images_dir,
        labels_dir=labels_dir,
        output_dir=output_dir,
        target_count=args.target_count,
        oversample_minority=oversample_minority,
        augment_rare=augment_rare,
    )

    # Save statistics
    stats_path = output_dir / "balancing_statistics.json"
    with open(stats_path, "w") as f:
        json.dump(statistics, f, indent=2)

    print(f"\n💾 Balancing statistics saved to: {stats_path}")
    print(f"\n✅ Dataset balancing complete!")


if __name__ == "__main__":
    main()