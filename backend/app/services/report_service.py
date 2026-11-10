
from io import BytesIO
from datetime import datetime
from base64 import b64decode

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    Image as RLImage,
)

DEFECT_TYPES = [
    "mouse_bite",
    "spur",
    "missing_hole",
    "short",
    "open_circuit",
    "spurious_copper",
]

PRIMARY = colors.HexColor("#087E8B")
DARK = colors.HexColor("#172B3A")
LIGHT = colors.HexColor("#EAF4F4")
ROW_ALT = colors.HexColor("#F2F6F8")
TEXT = colors.HexColor("#263238")
MUTED = colors.HexColor("#64748B")


def generate_inspection_pdf(
    original_image: bytes,
    result: dict,
    confidence: float = 0.25
) -> bytes:

    pdf_buffer = BytesIO()

    document = SimpleDocTemplate(
        pdf_buffer,
        pagesize=A4,
        rightMargin=32,
        leftMargin=32,
        topMargin=35,
        bottomMargin=38,
        title="PCB Defect Inspection Report",
        author="PCBVision",
        subject="AI-Based PCB Quality Inspection",
    )

    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        "ReportTitle",
        parent=styles["Title"],
        alignment=TA_CENTER,
        textColor=PRIMARY,
        fontSize=19,
        leading=22,
        spaceAfter=4,
    )

    subtitle_style = ParagraphStyle(
        "ReportSubtitle",
        parent=styles["Normal"],
        alignment=TA_CENTER,
        textColor=MUTED,
        fontSize=9,
        leading=12,
        spaceAfter=5,
    )

    heading_style = ParagraphStyle(
        "SectionHeading",
        parent=styles["Heading2"],
        textColor=PRIMARY,
        fontSize=11,
        leading=14,
        spaceBefore=7,
        spaceAfter=5,
    )

    normal_style = ParagraphStyle(
        "ReportBody",
        parent=styles["BodyText"],
        textColor=TEXT,
        fontSize=8.5,
        leading=11,
    )

    small_style = ParagraphStyle(
        "SmallText",
        parent=normal_style,
        fontSize=7.5,
        leading=9,
    )

    table_header_style = ParagraphStyle(
        "TableHeader",
        parent=small_style,
        textColor=colors.white,
        fontName="Helvetica-Bold",
    )

    table_cell_style = ParagraphStyle(
        "TableCell",
        parent=small_style,
        textColor=TEXT,
        wordWrap="CJK",
    )

    story = []

    # --------------------------------------------------
    # HEADER
    # --------------------------------------------------

    story.append(Paragraph("PCBVision", title_style))

    story.append(
        Paragraph(
            "PCB DEFECT INSPECTION REPORT",
            ParagraphStyle(
                "ReportHeading",
                parent=subtitle_style,
                fontSize=11,
                textColor=DARK,
                fontName="Helvetica-Bold",
            )
        )
    )

    story.append(
        Paragraph(
            "AI-Based PCB Quality Inspection using YOLOv8 Nano",
            subtitle_style,
        )
    )

    story.append(Spacer(1, 5))

    # --------------------------------------------------
    # INSPECTION INFORMATION
    # --------------------------------------------------

    inspection_date = datetime.now().astimezone().strftime(
        "%d-%m-%Y %H:%M:%S %Z"
    )

    total_defects = int(result.get("total_defects", 0))
    defect_counts = result.get("defect_counts", {}) or {}
    detections = result.get("detections", []) or []

    metadata = [
        ["Inspection Date", inspection_date],
        ["Detection Model", "YOLOv8 Nano"],
        ["Confidence Threshold", f"{confidence:.2f}"],
        [
            "Image Dimensions",
            f"{result.get('image_width', 0)} x "
            f"{result.get('image_height', 0)} pixels",
        ],
        [
            "Inference Time",
            f"{result.get('inference_time_ms', 0)} ms",
        ],
        ["Total Detected Defects", str(total_defects)],
    ]

    story.append(
        Paragraph("1. Inspection Information", heading_style)
    )

    metadata_table = Table(
        metadata,
        colWidths=[175, 340],
    )

    metadata_table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (0, -1), LIGHT),
            ("TEXTCOLOR", (0, 0), (-1, -1), TEXT),
            ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
            ("FONTNAME", (1, 0), (1, -1), "Helvetica"),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
            ("PADDING", (0, 0), (-1, -1), 5),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ])
    )

    story.append(metadata_table)
    story.append(Spacer(1, 6))

    # --------------------------------------------------
    # INSPECTION SUMMARY
    # --------------------------------------------------

    story.append(
        Paragraph("2. Inspection Summary", heading_style)
    )

    detection_classes = sum(
        1
        for defect in DEFECT_TYPES
        if int(defect_counts.get(defect, 0)) > 0
    )

    summary_data = [
        ["Total Defects", "Detection Classes", "Inference Time"],
        [
            str(total_defects),
            str(detection_classes),
            f"{result.get('inference_time_ms', 0)} ms",
        ],
    ]

    summary_table = Table(
        summary_data,
        colWidths=[171.5, 171.5, 172],
    )

    summary_table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), DARK),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("BACKGROUND", (0, 1), (-1, 1), LIGHT),
            ("TEXTCOLOR", (0, 1), (-1, 1), TEXT),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("ALIGN", (0, 0), (-1, -1), "CENTER"),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
            ("PADDING", (0, 0), (-1, -1), 7),
        ])
    )

    story.append(summary_table)
    story.append(Spacer(1, 6))

    # --------------------------------------------------
    # PCB IMAGE COMPARISON
    # --------------------------------------------------

    story.append(
        Paragraph("3. PCB Image Comparison", heading_style)
    )

    annotated_data = result.get("annotated_image", "")

    if annotated_data.startswith("data:image"):
        annotated_data = annotated_data.split(",", 1)[1]

    if not annotated_data:
        raise ValueError(
            "Annotated image is missing from detection result."
        )

    try:
        annotated_bytes = b64decode(
            annotated_data,
            validate=True,
        )
    except Exception as error:
        raise ValueError(
            "Invalid annotated image data."
        ) from error

    try:
        original_flowable = RLImage(
            BytesIO(original_image),
            width=2.65 * inch,
            height=1.65 * inch,
            kind="proportional",
        )

        annotated_flowable = RLImage(
            BytesIO(annotated_bytes),
            width=2.65 * inch,
            height=1.65 * inch,
            kind="proportional",
        )

    except Exception as error:
        raise ValueError(
            "Unable to process PCB inspection images."
        ) from error

    image_table = Table(
        [
            [
                Paragraph("<b>Original PCB</b>", normal_style),
                Paragraph("<b>Annotated PCB</b>", normal_style),
            ],
            [
                original_flowable,
                annotated_flowable,
            ],
        ],
        colWidths=[257.5, 257.5],
    )

    image_table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), LIGHT),
            ("ALIGN", (0, 0), (-1, -1), "CENTER"),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("PADDING", (0, 0), (-1, -1), 4),
            ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
            ("INNERGRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
        ])
    )

    story.append(image_table)
    story.append(Spacer(1, 6))

    # --------------------------------------------------
    # DEFECT DISTRIBUTION
    # --------------------------------------------------

    story.append(
        Paragraph("4. Defect Distribution", heading_style)
    )

    distribution_data = [
        [
            Paragraph("Defect Category", table_header_style),
            Paragraph("Number of Detections", table_header_style),
            Paragraph("Percentage", table_header_style),
        ]
    ]

    for defect in DEFECT_TYPES:

        count = int(defect_counts.get(defect, 0))

        percentage = (
            (count / total_defects) * 100
            if total_defects > 0
            else 0
        )

        distribution_data.append([
            Paragraph(
                defect.replace("_", " ").title(),
                table_cell_style,
            ),
            str(count),
            f"{percentage:.2f}%",
        ])

    distribution_table = Table(
        distribution_data,
        colWidths=[240, 140, 135],
        repeatRows=1,
    )

    distribution_table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), PRIMARY),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
            ("PADDING", (0, 0), (-1, -1), 4),
            ("ALIGN", (1, 1), (-1, -1), "CENTER"),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, ROW_ALT]),
        ])
    )

    story.append(distribution_table)
    story.append(Spacer(1, 6))

    # --------------------------------------------------
    # INDIVIDUAL DETECTION DETAILS
    # --------------------------------------------------

    story.append(
        Paragraph("5. Individual Detection Details", heading_style)
    )

    detection_data = [
        [
            Paragraph("#", table_header_style),
            Paragraph("Defect", table_header_style),
            Paragraph("Confidence", table_header_style),
            Paragraph("Bounding Box Coordinates", table_header_style),
        ]
    ]

    for index, detection in enumerate(detections, start=1):

        coordinates = detection.get("coordinates", {}) or {}

        coordinate_text = (
            f"X1: {coordinates.get('x1', 0)}, "
            f"Y1: {coordinates.get('y1', 0)}<br/>"
            f"X2: {coordinates.get('x2', 0)}, "
            f"Y2: {coordinates.get('y2', 0)}"
        )

        confidence_score = float(
            detection.get("confidence", 0)
        )

        defect_name = (
            detection.get("defect", "Unknown")
            .replace("_", " ")
            .title()
        )

        detection_data.append([
            str(index),
            Paragraph(defect_name, table_cell_style),
            f"{confidence_score * 100:.2f}%",
            Paragraph(coordinate_text, table_cell_style),
        ])

    if len(detection_data) == 1:
        detection_data.append([
            "-",
            Paragraph("No defects detected", table_cell_style),
            "-",
            "-",
        ])

    detection_table = Table(
        detection_data,
        colWidths=[30, 125, 85, 275],
        repeatRows=1,
    )

    detection_table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), PRIMARY),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
            ("PADDING", (0, 0), (-1, -1), 4),
            ("FONTSIZE", (0, 0), (-1, -1), 7),
            ("ALIGN", (0, 0), (0, -1), "CENTER"),
            ("ALIGN", (2, 1), (2, -1), "CENTER"),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, ROW_ALT]),
        ])
    )

    story.append(detection_table)
    story.append(Spacer(1, 7))

    # --------------------------------------------------
    # INSPECTION CONCLUSION
    # --------------------------------------------------

    story.append(
        Paragraph("6. Inspection Conclusion", heading_style)
    )

    if total_defects == 1:
        conclusion = (
            "The inspection identified 1 potential PCB manufacturing "
            "defect. The detected region should be reviewed by a "
            "quality inspection engineer before the board is approved."
        )

    elif total_defects > 1:
        conclusion = (
            f"The inspection identified {total_defects} potential "
            "PCB manufacturing defects. The detected regions should "
            "be reviewed by a quality inspection engineer before "
            "the board is approved."
        )

    else:
        conclusion = (
            "No defects were detected at the selected confidence "
            "threshold. This does not guarantee that the PCB is "
            "completely defect-free."
        )

    story.append(
        Paragraph(conclusion, normal_style)
    )

    story.append(Spacer(1, 7))

    # --------------------------------------------------
    # DISCLAIMER
    # --------------------------------------------------

    disclaimer = (
        "<b>Disclaimer:</b> This report contains AI-generated "
        "predictions. Detection results depend on image quality, "
        "model performance and the selected confidence threshold. "
        "Final quality approval requires appropriate human review."
    )

    disclaimer_table = Table(
        [[Paragraph(disclaimer, small_style)]],
        colWidths=[515],
    )

    disclaimer_table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), LIGHT),
            ("BOX", (0, 0), (-1, -1), 0.5, PRIMARY),
            ("PADDING", (0, 0), (-1, -1), 7),
        ])
    )

    story.append(disclaimer_table)

    # --------------------------------------------------
    # PAGE FOOTER
    # --------------------------------------------------

    def add_page_footer(canvas, doc):

        canvas.saveState()

        page_width, page_height = A4

        canvas.setStrokeColor(colors.HexColor("#CBD5E1"))
        canvas.setLineWidth(0.5)

        canvas.line(
            32,
            28,
            page_width - 32,
            28,
        )

        canvas.setFont("Helvetica", 7.5)
        canvas.setFillColor(MUTED)

        canvas.drawString(
            32,
            16,
            "PCBVision | AI-Based PCB Defect Detection System",
        )

        canvas.drawRightString(
            page_width - 32,
            16,
            f"Page {doc.page}",
        )

        canvas.restoreState()

    document.build(
        story,
        onFirstPage=add_page_footer,
        onLaterPages=add_page_footer,
    )

    pdf_buffer.seek(0)

    return pdf_buffer.getvalue()