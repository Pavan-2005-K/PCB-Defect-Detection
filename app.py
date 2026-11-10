
import gradio as gr
import matplotlib.pyplot as plt
import pandas as pd
import tempfile
import time
import os
import io

from PIL import Image
from collections import Counter
from ultralytics import YOLO


# ==================================================
# 1. MODEL CONFIGURATION
# ==================================================

MODEL_PATH = "best.pt"

if not os.path.exists(MODEL_PATH):
    raise FileNotFoundError(
        f"Model file not found: {MODEL_PATH}. "
        "Place best.pt in the project folder."
    )

print("Loading YOLOv8 Nano model...")

model = YOLO(MODEL_PATH)

CLASS_NAMES = [
    model.names[i]
    for i in sorted(model.names.keys())
]

print("YOLOv8 Nano model loaded successfully!")


# ==================================================
# 2. DEFECT DETECTION
# ==================================================

def detect_defects(image_bytes, confidence):

    if image_bytes is None:
        return (
            None, None,
            "Please upload a PCB image.",
            [], None, None, None
        )

    # Read image directly from memory
    try:
        image = Image.open(
            io.BytesIO(image_bytes)
        ).convert("RGB")

    except Exception as error:
        return (
            None, None,
            f"Unable to read image: {str(error)}",
            [], None, None, None
        )

    start_time = time.perf_counter()

    # YOLO prediction
    result = model.predict(
        source=image,
        imgsz=640,
        conf=confidence,
        verbose=False
    )[0]

    inference_time = (
        time.perf_counter() - start_time
    ) * 1000

    # Annotated image
    annotated = Image.fromarray(
        result.plot()[:, :, ::-1]
    )

    detections = []
    counts = Counter()
    csv_rows = []

    # Process bounding boxes
    for box in result.boxes:

        class_id = int(box.cls[0])
        score = float(box.conf[0])
        name = model.names[class_id]

        x1, y1, x2, y2 = [
            round(float(value), 2)
            for value in box.xyxy[0]
        ]

        detections.append([
            name.replace("_", " ").title(),
            f"{score:.1%}",
            x1, y1, x2, y2
        ])

        csv_rows.append({
            "Defect": name,
            "Confidence": round(score, 4),
            "X1": x1,
            "Y1": y1,
            "X2": x2,
            "Y2": y2
        })

        counts[name] += 1

    # ==================================================
    # 3. INSPECTION SUMMARY
    # ==================================================

    total = len(detections)
    categories = len(counts)

    highest_confidence = (
        max(float(box.conf[0]) for box in result.boxes)
        if total > 0 else 0
    )

    summary = f"""
## Inspection Summary

| Metric | Result |
|---|---:|
| Total defects detected | **{total}** |
| Defect categories found | **{categories}** |
| Highest confidence | **{highest_confidence:.1%}** |
| Model inference time | **{inference_time:.2f} ms** |

"""

    if total == 0:

        summary += """
**No detections passed the selected confidence threshold.**

This does not guarantee that the PCB is defect-free.
"""

    else:

        summary += "### Defect-wise Count\n\n"

        for name, count in sorted(counts.items()):

            summary += (
                f"- **{name.replace('_', ' ').title()}:** "
                f"{count}\n"
            )

    # ==================================================
    # 4. DEFECT DISTRIBUTION CHART
    # ==================================================

    chart_counts = [
        counts.get(name, 0)
        for name in CLASS_NAMES
    ]

    fig, ax = plt.subplots(figsize=(9, 4))

    labels = [
        name.replace("_", " ").title()
        for name in CLASS_NAMES
    ]

    bars = ax.bar(labels, chart_counts)

    ax.set_title("PCB Defect Distribution")
    ax.set_xlabel("Defect Categories")
    ax.set_ylabel("Number of Detections")

    ax.tick_params(
        axis="x",
        rotation=25
    )

    ax.grid(
        axis="y",
        alpha=0.25
    )

    for bar in bars:

        height = bar.get_height()

        ax.text(
            bar.get_x() + bar.get_width() / 2,
            height,
            str(int(height)),
            ha="center",
            va="bottom"
        )

    fig.tight_layout()

    # ==================================================
    # 5. CSV EXPORT
    # ==================================================

    df = pd.DataFrame(
        csv_rows,
        columns=[
            "Defect",
            "Confidence",
            "X1",
            "Y1",
            "X2",
            "Y2"
        ]
    )

    with tempfile.NamedTemporaryFile(
        suffix=".csv",
        delete=False
    ) as temp_csv:

        csv_file = temp_csv.name

    df.to_csv(
        csv_file,
        index=False
    )

    # ==================================================
    # 6. ANNOTATED IMAGE DOWNLOAD
    # ==================================================

    with tempfile.NamedTemporaryFile(
        suffix=".png",
        delete=False
    ) as temp_image:

        annotated_file = temp_image.name

    annotated.save(annotated_file)

    # ==================================================
    # 7. RETURN RESULTS
    # ==================================================

    return (
        image,
        annotated,
        summary,
        detections,
        fig,
        csv_file,
        annotated_file
    )


# ==================================================
# 8. CLEAR INSPECTION
# ==================================================

def clear_inspection():

    return (
        None,       # Uploaded file
        None,       # Original image preview
        None,       # Detected image
        "Upload a PCB image to start a new inspection.",
        [],         # Detection table
        None,       # Chart
        None,       # CSV download
        None        # Image download
    )


# ==================================================
# 9. CUSTOM CSS
# ==================================================

custom_css = """

.gradio-container {
    max-width: 1250px !important;
    margin: auto !important;
}

#main-title {
    text-align: center;
    padding: 15px;
}

#main-title h1 {
    font-size: 32px;
    font-weight: 700;
}

"""


# ==================================================
# 10. DASHBOARD INTERFACE
# ==================================================

with gr.Blocks(
    title="PCB Inspection Dashboard"
) as demo:

    # HEADER

    gr.Markdown(
        """
        # PCB Inspection Dashboard

        **Deep Learning-Based PCB Defect Detection and Localization**

        Upload a PCB image to identify and analyze manufacturing
        defects using the YOLOv8 Nano model.
        """,
        elem_id="main-title"
    )

    gr.Markdown("---")

    # IMAGE UPLOAD

    gr.Markdown("## 1. PCB Image Inspection")

    input_image = gr.File(
        label="Upload PCB Image",
        file_types=[
            ".jpg", ".jpeg", ".png", ".webp"
        ],
        type="binary"
    )

    confidence = gr.Slider(
        minimum=0.10,
        maximum=0.90,
        value=0.25,
        step=0.05,
        label="Detection Confidence Threshold"
    )

    with gr.Row():

        detect_button = gr.Button(
            "Detect Defects",
            variant="primary"
        )

        clear_button = gr.Button(
            "Clear Inspection"
        )

    # ORIGINAL AND DETECTED IMAGES

    with gr.Row():

        with gr.Column():

            original_preview = gr.Image(
                type="pil",
                label="Original PCB Image"
            )

        with gr.Column():

            output_image = gr.Image(
                type="pil",
                label="Detected PCB Image"
            )

    gr.Markdown("---")

    # INSPECTION ANALYTICS

    gr.Markdown("## 2. Inspection Analytics")

    summary_output = gr.Markdown(
        "Upload a PCB image and click Detect Defects "
        "to view inspection results."
    )

    gr.Markdown("---")

    # DEFECT DISTRIBUTION

    gr.Markdown("## 3. Defect Distribution")

    chart_output = gr.Plot(
        label="Defect-wise Analysis"
    )

    gr.Markdown("---")

    # DETECTION TABLE

    gr.Markdown("## 4. Detailed Detection Results")

    table_output = gr.Dataframe(
        headers=[
            "Defect",
            "Confidence",
            "X1",
            "Y1",
            "X2",
            "Y2"
        ],
        datatype=[
            "str",
            "str",
            "number",
            "number",
            "number",
            "number"
        ],
        label="Detected Defects",
        interactive=False
    )

    gr.Markdown("---")

    # DOWNLOAD RESULTS

    gr.Markdown("## 5. Download Inspection Results")

    with gr.Row():

        csv_output = gr.File(
            label="Download Detection Results (CSV)"
        )

        image_download = gr.File(
            label="Download Annotated PCB Image"
        )

    gr.Markdown("---")

    # PROJECT INFORMATION

    gr.Markdown(
        """
        ## About This System

        **Model:** YOLOv8 Nano (YOLOv8n)

        **Object Detection Framework:** Ultralytics YOLO

        **Deep Learning Framework:** PyTorch

        **Programming Language:** Python

        **Frontend:** Gradio

        **Defect Classes:**
        - Mouse Bite
        - Spur
        - Missing Hole
        - Short
        - Open Circuit
        - Spurious Copper

        **Note:** Predictions depend on image quality and the
        selected confidence threshold. Detection results are
        model predictions and do not guarantee that a PCB
        is defect-free.
        """
    )

    # ==================================================
    # 11. BUTTON EVENTS
    # ==================================================

    detect_button.click(
        fn=detect_defects,
        inputs=[
            input_image,
            confidence
        ],
        outputs=[
            original_preview,
            output_image,
            summary_output,
            table_output,
            chart_output,
            csv_output,
            image_download
        ]
    )

    clear_button.click(
        fn=clear_inspection,
        inputs=[],
        outputs=[
            input_image,
            original_preview,
            output_image,
            summary_output,
            table_output,
            chart_output,
            csv_output,
            image_download
        ]
    )


# ==================================================
# 12. LAUNCH APPLICATION
# ==================================================

if __name__ == "__main__":

    demo.queue()

    demo.launch(
        theme=gr.themes.Soft(),
        css=custom_css
    )
