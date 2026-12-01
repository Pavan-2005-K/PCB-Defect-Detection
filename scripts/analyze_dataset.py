#!/usr/bin/env python
"""
Analyze PCB defect dataset distribution and provide balancing recommendations.

This script examines the labeled dataset, counts instances per defect class,
and provides recommendations for oversampling/undersampling strategies.
"""
import pathlib
from collections import Counter
import json


def main():
    data_dir = pathlib.Path(".")

    # Look for data.yaml or labels directory
    data_yaml = data_dir / "data.yaml"
    labels_dir = data_dir / "backend" / "model"  # model is typically in backend/model

    # Try to find the project structure
    possible_labels = [
        data_dir / "labels",
        data_dir / "backend" / "labels",
        data_dir / "training_data",
    ]

    labels_path = None
    for p in possible_labels:
        if p.exists():
            labels_path = p
            break

    if labels_path is None:
        # Check if there's a data directory structure
        for p in data_dir.iterdir():
            if p.is_dir() and (p / "images").exists() and (p / "labels").exists():
                labels_path = p
                break

    if labels_path is None:
        print("❌ Could not find labels directory. Looking in common locations...")
        # List what's available
        for item in sorted(data_dir.iterdir())[:20]:
            print(f"  - {item.name}")
        return

    print(f"📁 Using labels directory: {labels_path}")

    # Count images per class
    labels_subdir = labels_path / "train"
    if not labels_subdir.exists():
        # Try other splits
        for sub in ["train", "valid", "test"]:
            candidate = labels_path / sub
            if candidate.exists():
                labels_subdir = candidate
                break

    if not labels_subdir.exists():
        print(f"❌ Could not find train/valid/test split in {labels_path}")
        return

    print(f"📊 Analyzing: {labels_subdir}")

    all_labels = []
    image_count = 0

    for label_file in labels_subdir.glob("*.txt"):
        image_count += 1
        with open(label_file) as f:
            for line in f:
                parts = line.strip().split()
                if parts:
                    class_id = int(parts[0])
                    all_labels.append(class_id)

    if not all_labels:
        print("❌ No labels found. Checking structure...")
        # Try to find data.yaml
        if data_yaml.exists():
            print(f"📄 Found data.yaml: {data_yaml}")
            with open(data_yaml) as f:
                print(f"   Content (first 500 chars): {f.read()[:500]}")
        return

    class_counts = Counter(all_labels)
    total = sum(class_counts.values())

    # Load class names from data.yaml if available
    class_names = {}
    if data_yaml.exists():
        print(f"📄 Found data.yaml, reading class names...")
        # Simple parsing of names
        with open(data_yaml) as f:
            content = f.read()
            # Look for names: [...]
            import re
            match = re.search(r"names:\s*\[(.*?)\]", content, re.DOTALL)
            if match:
                names_str = match.group(1)
                # Parse quoted strings
                names = re.findall(r'"([^"]+)"', names_str)
                class_names = {i: name for i, name in enumerate(names)}

    print(f"\n📊 Dataset Distribution ( {image_count} images):\n")
    print(f"{'Class':<20} {'Count':>8} {'Percentage':>10} {'Status':>10}")
    print("-" * 55)

    if class_names:
        # Print using class names if available
        for class_id in sorted(class_counts.keys()):
            count = class_counts[class_id]
            pct = 100 * count / total if total > 0 else 0
            name = class_names.get(class_id, f"Class {class_id}")
            # Determine status based on imbalance
            if pct < 5:
                status = "🔴 Critical"
            elif pct < 15:
                status = "🟠 Warning"
            else:
                status = "🟢 Balanced"
            print(f"{name:<20} {count:>8} {pct:>9.1f}% {status:>10}")
    else:
        # Print using class IDs
        for class_id in sorted(class_counts.keys()):
            count = class_counts[class_id]
            pct = 100 * count / total if total > 0 else 0
            status = "🔴 Critical" if pct < 5 else "🟠 Warning" if pct < 15 else "🟢 Balanced"
            print(f"Class {class_id:<18} {count:>8} {pct:>9.1f}% {status:>10}")

    print(f"\nTotal images: {image_count}")
    print(f"Total label instances: {total}")
    print(f"Average instances per image: {total/image_count:.1f}" if image_count > 0 else "N/A")

    # Calculate imbalance ratio
    if len(class_counts) > 0:
        max_count = max(class_counts.values())
        min_count = min(class_counts.values())
        imbalance_ratio = max_count / min_count if min_count > 0 else float('inf')

        print(f"\n📈 Imbalance Analysis:")
        print(f"  Max class: {max_count} instances")
        print(f"  Min class: {min_count} instances")
        print(f"  Imbalance ratio: {imbalance_ratio:.1f}:1")

        if imbalance_ratio > 5:
            print(f"  ⚠️  Significant class imbalance detected!")
        elif imbalance_ratio > 2:
            print(f"  ⚡ Moderate class imbalance detected")
        else:
            print(f"  ✅ Classes are relatively balanced")

    # Provide balancing recommendations
    print(f"\n💡 Balancing Recommendations:")

    if imbalance_ratio > 3:
        print(f"\n  1. Oversample minority classes:")
        print(f"     - Apply geometric augmentations (rotation, scale, shear)")
        print(f"     - Use Albumentations with class-specific probabilities")
        print(f"     - Generate synthetic data for rare defects")

        print(f"\n  2. Undersample majority classes:")
        print(f"     - Randomly drop samples from overrepresented classes")
        print(f"     - Match to minority class count")

        print(f"\n  3. Combined approach:")
        print(f"     - Oversample minority to 80% of majority")
        print(f"     - Undersample majority to 120% of minority")

    # Defect-specific advice
    print(f"\n  Defect-specific considerations:")

    # Check for specific rare classes
    if 5 in class_counts:  # spurious_copper (last class typically)
        sc_count = class_counts[5]
        sc_pct = 100 * sc_count / total if total > 0 else 0
        print(f"     - Spurious Copper: {sc_count} instances ({sc_pct:.1f}%)")
        if sc_pct < 10:
            print(f"     - 🔴 Consider synthetic generation for Spurious Copper")

    if 4 in class_counts:  # open_circuit
        oc_count = class_counts[4]
        oc_pct = 100 * oc_count / total if total > 0 else 0
        print(f"     - Open Circuit: {oc_count} instances ({oc_pct:.1f}%)")
        if oc_pct < 10:
            print(f"     - 🟠 Open Circuit is underrepresented - review labeling")

    if 2 in class_counts:  # missing_hole
        mh_count = class_counts[2]
        mh_pct = 100 * mh_count / total if total > 0 else 0
        print(f"     - Missing Hole: {mh_count} instances ({mh_pct:.1f}%)")
        if mh_pct < 10:
            print(f"     - 🟠 Missing Hole is rare - verify labeling accuracy")

    # Save analysis results
    results = {
        "total_images": image_count,
        "total_instances": total,
        "class_counts": {str(k): v for k, v in sorted(class_counts.items())},
        "imbalance_ratio": imbalance_ratio if imbalance_ratio != float('inf') else None,
        "recommendations": []
    }

    if imbalance_ratio and imbalance_ratio > 3:
        results["recommendations"].append({
            "type": "oversample_minority",
            "description": "Apply geometric augmentations and synthetic data generation for rare classes"
        })
        results["recommendations"].append({
            "type": "undersample_majority",
            "description": "Randomly drop samples from overrepresented classes to balance distribution"
        })

    output_path = data_dir / "dataset_analysis.json"
    with open(output_path, "w") as f:
        json.dump(results, f, indent=2)

    print(f"\n💾 Analysis saved to: {output_path}")


if __name__ == "__main__":
    main()