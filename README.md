
# PCBVision – AI-Based PCB Defect Detection and Localization

PCBVision is an AI-powered Printed Circuit Board (PCB) inspection system that automatically detects, classifies, and localizes manufacturing defects using deep-learning object detection models.

The application provides an interactive web interface where users can upload PCB images, inspect detected defects, visualize annotated results, maintain inspection history, analyze defect statistics, compare inspections, and download detailed PDF and CSV reports.

**Primary application model:** YOLOv8 Nano  
**Task:** Multi-class object detection  
**Number of defect classes:** 6

Additional object-detection models were trained and evaluated as part of the academic model-comparison experiment. These comparison models are not all integrated into the deployed application.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Key Features](#key-features)
- [Supported PCB Defect Categories](#supported-pcb-defect-categories)
- [Algorithms and Techniques](#algorithms-and-techniques)
- [Dataset](#dataset)
- [Model Training and Evaluation](#model-training-and-evaluation)
- [Model Comparison Results](#model-comparison-results)
- [Result Interpretation and Limitations](#result-interpretation-and-limitations)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Project Structure](#project-structure)
- [Installation and Setup](#installation-and-setup)
- [API Endpoints](#api-endpoints)
- [Database and Image Storage](#database-and-image-storage)
- [Testing](#testing)
- [Security Considerations](#security-considerations)
- [Future Enhancements](#future-enhancements)
- [Project Objective](#project-objective)
- [Author](#author)
- [License](#license)

---

## Project Overview

PCB defects can affect electrical connectivity, product reliability, and manufacturing quality. Manual inspection can be time-consuming, particularly when multiple small defects must be identified.

PCBVision applies object detection to PCB images to:

1. Identify possible manufacturing defects.
2. Classify each detected defect.
3. Localize defects using bounding boxes.
4. Display confidence scores and annotated images.
5. Maintain inspection records and provide analytical reports.

**Primary deployed model:** YOLOv8 Nano.

---

## Key Features

### 1. AI-Based PCB Defect Detection

- Custom-trained YOLOv8 Nano object-detection model.
- Detection of six PCB manufacturing defect categories.
- Configurable confidence threshold.
- Automatic defect localization using bounding boxes.
- Annotated PCB images.
- Individual defect classification and confidence scores.

### 2. Inspection Dashboard

- Upload PCB images in JPG, PNG, and WebP formats.
- Configure detection confidence thresholds.
- View original and annotated images side by side.
- Display total defect count.
- Display inference time and image dimensions.
- View defect distribution and individual detection details.

### 3. User Authentication

- User registration and login using Supabase Authentication.
- Authenticated access to inspection functionality.
- User-specific inspection records.

### 4. Inspection History

- Automatically saves completed inspections.
- Stores original and annotated images in Supabase Storage.
- Stores inspection metadata and detection results in Supabase PostgreSQL.
- View previous inspection records.
- Access saved inspection details and images.

### 5. Inspection Analytics

- Total number of inspections.
- Total detected defects.
- Average defects per inspection.
- Defect category distribution.
- Seven-day inspection activity trends.
- Recent inspection records.

### 6. Inspection Comparison

- Compare two selected PCB inspections.
- Display annotated images side by side.
- Compare total defect counts.
- Compare all six defect categories.
- Compare average detection confidence.
- Display differences between previous and current inspections.

**Note:** Differences between AI inspection results do not independently prove that a physical defect has been repaired or newly introduced.

### 7. PDF Inspection Reports

Generate downloadable PDF reports containing:

- Inspection metadata.
- Original PCB image.
- Annotated detection image.
- Detection summary.
- Defect distribution.
- Individual detection details.
- Bounding box coordinates.
- Inspection conclusion and disclaimer.

### 8. CSV Export

- Export inspection results in CSV format.
- Inspection metadata.
- Individual defect classifications.
- Detection confidence scores.
- Bounding box coordinates.
- Defect category counts.

---

## Supported PCB Defect Categories

The system detects six PCB manufacturing defect categories.

| Class ID | Defect | Description |
|---|---|---|
| 0 | Mouse Bite | Irregular indentation or unwanted material removal along a PCB edge. |
| 1 | Spur | Unwanted copper extension from a PCB track. |
| 2 | Missing Hole | A required drilled hole is missing. |
| 3 | Short | Unintended electrical connection between conductive regions. |
| 4 | Open Circuit | An interruption in an electrical connection. |
| 5 | Spurious Copper | Unwanted copper material on the PCB surface. |

For Faster R-CNN, label IDs are shifted by one because label `0` is reserved for the background class.

---

## Algorithms and Techniques

The project uses multiple object-detection architectures and supporting computer-vision techniques.

### 1. YOLOv8

YOLOv8 (You Only Look Once, Version 8) is the primary object-detection model integrated into PCBVision.

It processes an input image and predicts defect classes, bounding boxes, and confidence scores in a single inference pipeline.

**Purpose:**
- Detect multiple defects in one PCB image.
- Classify detected defects.
- Predict bounding box coordinates.
- Generate confidence scores.

Two YOLOv8 model sizes were evaluated:

- YOLOv8 Nano
- YOLOv8 Small

### 2. YOLOv5

YOLOv5 is a one-stage object-detection architecture evaluated as a comparison model.

It predicts object locations and classes using a single-stage detection pipeline.

The YOLOv5 Small configuration was used in the experiment.

### 3. SSD MobileNet

Single Shot MultiBox Detector (SSD) is a one-stage object-detection method.

The experiment used **SSDLite320 MobileNetV3 Large**.

MobileNetV3 provides an efficient feature-extraction backbone, while SSD predicts class scores and bounding boxes at multiple feature-map locations.

### 4. Faster R-CNN MobileNetV3

Faster R-CNN is a two-stage object-detection architecture.

Its detection process involves:

1. Region Proposal Network (RPN) generates candidate object regions.
2. The detection head classifies proposals.
3. Bounding-box regression refines object locations.

The experiment used Faster R-CNN MobileNetV3 Large FPN with six defect classes and one background class.

### 5. CNN Feature Extraction

Convolutional Neural Networks extract visual features from PCB images.

These features include:

- Edges and contours.
- Shapes and textures.
- Copper-track patterns.
- Surface irregularities.
- Defect-specific visual characteristics.

CNN feature extraction is part of the detection architectures and is not counted as a separate evaluated detection model.

### 6. Non-Maximum Suppression (NMS)

Non-Maximum Suppression removes redundant overlapping bounding-box predictions.

It retains higher-confidence detections while suppressing overlapping boxes according to an Intersection over Union threshold.

### 7. Confidence Thresholding

Each predicted defect receives a confidence score.

A configurable threshold filters out predictions below the selected value.

For example, a threshold of `0.25` filters predictions with confidence scores below 25%.

### 8. Bounding Box Localization

Detected defects are represented using bounding-box coordinates.

- X1: Left coordinate.
- Y1: Top coordinate.
- X2: Right coordinate.
- Y2: Bottom coordinate.

These coordinates identify the approximate location of each defect within the PCB image.

### 9. Intersection over Union (IoU)

IoU measures the overlap between a predicted bounding box and its corresponding ground-truth bounding box.

**Formula:**

IoU = Area of Intersection / Area of Union

IoU is used in object-detection evaluation and is also relevant to NMS.

### 10. Model Evaluation Metrics

| Metric | Description |
|---|---|
| Precision | Proportion of predicted defects that are correct. |
| Recall | Proportion of actual defects successfully detected. |
| F1-score | Harmonic mean of precision and recall. |
| mAP@50 | Mean Average Precision at an IoU threshold of 0.50. |
| mAP@50–95 | Average mAP across IoU thresholds from 0.50 to 0.95. |
| mAR@100 | Mean Average Recall with a maximum of 100 detections per image. |

---

## Dataset

The main experiment used the Kaggle PCB Defect Dataset.

**Dataset:** `norbertelter/pcb-defect-dataset`

| Dataset Split | Number of Images |
|---|---:|
| Training | 8,534 |
| Validation | 1,066 |
| Testing | 1,068 |
| **Total** | **10,668** |

**Number of classes:** 6

The dataset uses YOLO annotation format:

`class_id x_center y_center width height`

The coordinates and dimensions are normalized relative to the image dimensions.

For Faster R-CNN, the normalized values were converted into absolute bounding-box coordinates:

`[xmin, ymin, xmax, ymax]`

Class IDs were shifted by one to reserve class ID zero for background.

**Dataset note:** The reported results below are from the experiments described in this README. Do not describe the dataset as a combination of two datasets unless the second dataset has actually been merged, relabeled, and used in the reported training and evaluation runs.

---

## Model Training and Evaluation

The comparison included five model configurations from four detection architecture families.

| Model | Training Details |
|---|---|
| YOLOv8 Nano | 10 epochs; evaluated on 1,068 test images. |
| YOLOv8 Small | 10 epochs; evaluated on 1,068 test images. |
| YOLOv5 Small | 10 epochs; evaluated on 1,068 test images. |
| SSD MobileNet | SSDLite320 MobileNetV3 Large; 10 epochs; evaluated on 1,068 test images. |
| Faster R-CNN MobileNetV3 | 5 epochs; trained on 1,000 images; evaluated on 200 test images. |

### Faster R-CNN Training Configuration

| Parameter | Value |
|---|---|
| Architecture | Faster R-CNN MobileNetV3 Large FPN |
| Training Images | 1,000 |
| Validation Images | 200 |
| Test Images | 200 |
| Batch Size | 4 |
| Optimizer | SGD |
| Learning Rate | 0.0001 |
| Momentum | 0.9 |
| Weight Decay | 0.0005 |
| Epochs | 5 |
| Hardware | NVIDIA T4 GPU |

### Faster R-CNN Training Loss

| Epoch | Training Loss |
|---|---:|
| 1 | 0.2570 |
| 2 | 0.1231 |
| 3 | 0.1234 |
| 4 | 0.1211 |
| 5 | 0.1208 |

A decreasing training loss alone does not establish good detection performance. Validation and test metrics are also required.

---

## Model Comparison Results

The following table records the results obtained in the experiments.

| Model | Precision | Recall | F1-score | mAP@50 | mAP@50–95 |
|---|---:|---:|---:|---:|---:|
| YOLOv8 Nano | 97.61% | 97.90% | 97.75% | 98.79% | 54.06% |
| YOLOv8 Small | 97.81% | 98.19% | 98.00% | 98.85% | 54.02% |
| YOLOv5 Small | 77.30% | 95.80% | 85.55% | 88.70% | 46.50% |
| SSD MobileNet | 18.26% | 14.74% | 16.31% | 8.71% | 2.42% |
| Faster R-CNN MobileNetV3 | 0.10% | 5.00% | 0.19% | 0.04% | 0.01% |

**F1-score note:** F1-scores for YOLOv8 Nano, YOLOv8 Small, YOLOv5 Small, and SSD MobileNet are calculated from the reported precision and recall values. Faster R-CNN's F1-score is the value reported by the custom evaluation cell.

### YOLOv8 Small – Class-Wise Results

| Defect Class | Precision | Recall | mAP@50 |
|---|---:|---:|---:|
| Mouse Bite | 97.7% | 98.8% | 99.0% |
| Spur | 99.3% | 97.2% | 99.0% |
| Missing Hole | 97.9% | 99.6% | 99.5% |
| Short | 96.8% | 97.7% | 98.5% |
| Open Circuit | 98.9% | 98.4% | 99.5% |
| Spurious Copper | 96.3% | 97.4% | 97.7% |

### YOLOv5 Small – Class-Wise Results

| Defect Class | Precision | Recall | mAP@50 | mAP@50–95 |
|---|---:|---:|---:|---:|
| Mouse Bite | 79.6% | 95.8% | 91.9% | 47.4% |
| Spur | 80.4% | 93.2% | 88.8% | 44.7% |
| Missing Hole | 73.5% | 99.3% | 89.8% | 51.1% |
| Short | 74.1% | 95.7% | 85.3% | 44.1% |
| Open Circuit | 79.8% | 95.3% | 89.3% | 45.5% |
| Spurious Copper | 76.5% | 95.3% | 86.8% | 46.0% |

### SSD MobileNet – Class-Wise Results

The following precision and recall values were measured at confidence threshold `0.25` and IoU `0.50`.

| Defect Class | Precision | Recall | F1-score | AP@50 |
|---|---:|---:|---:|---:|
| Mouse Bite | 0.50% | 0.38% | 0.76% | 3.68% |
| Spur | 0.00% | 0.00% | 0.00% | 2.18% |
| Missing Hole | 16.85% | 49.12% | 25.09% | 16.99% |
| Short | 26.80% | 28.36% | 27.56% | 16.95% |
| Open Circuit | 8.59% | 4.15% | 5.60% | 4.79% |
| Spurious Copper | 17.02% | 5.37% | 8.16% | 7.68% |

### Faster R-CNN MobileNetV3 – Evaluation Results

The recorded final evaluation on the 200-image test subset produced:

| Metric | Result |
|---|---:|
| Precision | 0.10% |
| Recall | 5.00% |
| F1-score | 0.19% |
| mAP@50 | 0.04% |
| mAP@50–95 | 0.01% |
| mAR@100 | 2.96% |

A subsequent validation diagnostic on 200 validation images found:

- Total predicted boxes: 20,000.
- Ground-truth boxes: 354.
- Maximum prediction confidence: 0.03389.
- Average prediction confidence: 0.00413.
- Detections above 0.05 confidence: 0.
- Invalid ground-truth boxes: 0.

These diagnostics indicate that the current Faster R-CNN checkpoint did not produce useful high-confidence detections in the tested configuration. Further investigation and training are required before considering it a competitive detector.

---

## Result Interpretation and Limitations

Based on the recorded experiment:

1. **YOLOv8 Small** achieved the highest reported precision, recall, and mAP@50.
2. **YOLOv8 Nano** achieved results close to YOLOv8 Small while using the smaller model variant selected for the application.
3. **YOLOv5 Small** achieved strong recall but lower precision and mAP than the YOLOv8 configurations.
4. **SSD MobileNet** produced substantially lower detection metrics in this experiment.
5. **Faster R-CNN MobileNetV3** produced very low metrics and requires further improvement.

### Fair Comparison Limitations

The current metrics are useful as a record of the experiments, but they are not yet a fully controlled benchmark.

- YOLOv8 Nano's recorded evaluation reported 2,158 ground-truth instances, while YOLOv8 Small, YOLOv5 Small, and SSD MobileNet reported 1,662.
- Faster R-CNN was evaluated on a 200-image test subset, while the other models were evaluated on 1,068 test images.
- Faster R-CNN used a 1,000-image training subset and only five epochs.
- Confidence thresholds and evaluation procedures may differ between implementations.

For a strict comparison, all models should be evaluated on the same test images, with the same ground-truth annotations, IoU thresholds, class mapping, and documented evaluation settings.

**Current project choice:** YOLOv8 Nano remains the primary application model because it is integrated into PCBVision. YOLOv8 Small had the strongest recorded aggregate metrics, but its deployment suitability should also be assessed using model size, inference latency, and hardware requirements.

---

## Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React 19, Vite |
| Styling | Tailwind CSS v4 |
| Icons | Lucide React |
| Charts | Recharts |
| Backend | Python, FastAPI |
| Primary AI Model | YOLOv8 Nano |
| Comparison Models | YOLOv8 Small, YOLOv5 Small, SSD MobileNet, Faster R-CNN MobileNetV3 |
| Deep Learning | PyTorch, Ultralytics |
| Authentication | Supabase Auth |
| Database | Supabase PostgreSQL |
| Image Storage | Supabase Storage |
| PDF Generation | ReportLab |
| CSV Processing | Pandas |
| API Testing | Swagger UI, Postman |
| Version Control | Git, GitHub |

---

## System Architecture

```text
                         USER
                           |
                           v
                  React + Vite Frontend
                           |
                           v
                 Supabase Authentication
                           |
                           v
                     FastAPI Backend
                           |
                           v
                    YOLOv8 Nano Model
                           |
                           v
                  PCB Image Processing
                           |
                           v
                    Defect Detection
                           |
                  +--------+--------+
                  |                 |
                  v                 v
             Defect Classes    Bounding Boxes
                  |                 |
                  +--------+--------+
                           |
                           v
                   Inspection Results
                           |
                  +--------+--------+
                  |                 |
                  v                 v
            Supabase Database  Supabase Storage
                  |                 |
                  +--------+--------+
                           |
                           v
                Inspection Management
                           |
              +------------+------------+
              |            |            |
              v            v            v
           History     Analytics    Comparison
                           |
                           v
                     PDF / CSV Reports
```

The comparison models are used in the model-evaluation experiments. The production inspection flow uses the integrated YOLOv8 Nano model.

---

## Project Structure

```text
PCB_Defect_Project/
│
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── services/
│   │   └── main.py
│   │
│   ├── model/
│   │   └── best.pt
│   │
│   └── requirements.txt
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── InspectionHistory.jsx
│   │   │   ├── InspectionAnalytics.jsx
│   │   │   └── InspectionComparison.jsx
│   │   │
│   │   ├── contexts/
│   │   │   └── AuthContext.jsx
│   │   │
│   │   ├── lib/
│   │   │   └── supabase.js
│   │   │
│   │   ├── App.jsx
│   │   └── main.jsx
│   │
│   ├── package.json
│   └── index.html
│
├── training_results/
│
├── .gitignore
└── README.md
```

This is a simplified representation of the main project directories. Additional modules and configuration files may be present.

---

## Installation and Setup

### Prerequisites

Install the following:

- Python 3.10 or later, compatible with the installed PyTorch version.
- Node.js and npm.
- Git.
- A Supabase account.

### 1. Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
```

Navigate to the project:

```bash
cd PCB_Defect_Project
```

### 2. Backend Setup

Create a virtual environment:

```powershell
python -m venv .venv
```

Activate it:

```powershell
.\.venv\Scripts\Activate.ps1
```

Install backend dependencies:

```powershell
pip install -r .\backend\requirements.txt
```

### 3. Configure Environment Variables

Configure the required environment variables for the backend and frontend.

The application uses Supabase for authentication, database operations, and image storage.

Configure the Supabase project URL and public anonymous key in the frontend using the variable names expected by the existing Supabase client configuration.

Configure any required backend credentials and authentication settings according to the backend configuration.

**Security:**

- Never commit `.env` files.
- Never expose Supabase service-role keys in frontend code.
- Never publish secret keys or private credentials.

### 4. Start the Backend

From the project root:

```powershell
cd backend
```

Activate the root virtual environment if it is not already active:

```powershell
..\.venv\Scripts\Activate.ps1
```

Start FastAPI:

```powershell
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Backend address:

`http://127.0.0.1:8000`

Swagger API documentation:

`http://127.0.0.1:8000/docs`

### 5. Frontend Setup

Open another terminal:

```powershell
cd frontend
```

Install dependencies:

```powershell
npm install
```

Configure the Supabase environment variables as required by the existing frontend configuration.

Configure the backend API URL according to the API configuration in `frontend/src/App.jsx`.

Start the frontend:

```powershell
npm run dev
```

Frontend address:

`http://localhost:5173`

---

## API Endpoints

The backend exposes the following primary inspection endpoints:

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/detect` | Detect and localize PCB defects. |
| POST | `/api/v1/report` | Generate a downloadable PDF inspection report. |
| POST | `/api/v1/report/csv` | Export detection results as CSV. |

Detection and report requests require an authenticated user session.

For request parameters, authentication requirements, and response schemas, refer to Swagger UI.

---

## Model Information

| Parameter | Value |
|---|---|
| Model Architecture | YOLOv8 |
| Model Variant | Nano |
| Model File | `best.pt` |
| Number of Classes | 6 |
| Task | Object Detection |
| Training Dataset | PCB Defect Dataset |
| Inference | PCB Image Inspection |

The other architectures were evaluated for comparison. Their experiment results are documented in the Model Comparison Results section.

---

## Database and Image Storage

PCBVision uses Supabase for authentication, PostgreSQL database storage, and image storage.

### Profiles Table

Stores user profile information.

### Inspections Table

Stores:

- Inspection ID.
- User ID.
- Original image path.
- Annotated image path.
- Image width and height.
- Model name.
- Confidence threshold.
- Inference time.
- Total defect count.
- Defect category counts.
- Individual detection details.
- Inspection timestamp.

### Supabase Storage

Storage bucket:

```text
pcb-inspections
```

Original and annotated PCB images are stored in user-specific folders, subject to the configured storage policies.

---

## Testing

### Frontend Production Build

From the frontend directory:

```powershell
npm run build
```

### Backend Python Syntax Compilation

From the project root:

```powershell
.\.venv\Scripts\python.exe -m compileall -q .\backend\app
```

### API Testing

Open:

`http://127.0.0.1:8000/docs`

Use Swagger UI to test detection and reporting endpoints with a valid authenticated session.

---

## Security Considerations

- Supabase handles user authentication.
- Inspection records are associated with authenticated user IDs.
- Storage access should be restricted using appropriate Supabase policies.
- API requests use authenticated session tokens.
- Environment files and secret credentials must be excluded from Git.
- Uploaded images are validated before processing.

---

## Future Enhancements

- Improve Faster R-CNN training and validation performance.
- Conduct a controlled benchmark using the same test split and evaluation settings for every model.
- Investigate the YOLOv8 Nano ground-truth-count discrepancy.
- Evaluate model size, inference latency, and resource consumption alongside detection metrics.
- Advanced PCB image alignment for spatial defect comparison.
- Improved model generalization using additional PCB datasets.
- Optimized inference for faster inspection.
- Batch PCB image inspection.
- Additional reporting and export capabilities.
- Cloud deployment and scalability improvements.

---

## Project Objective

The primary objective of PCBVision is to automate PCB manufacturing defect inspection using deep learning and computer vision.

By combining object detection, defect classification, bounding-box localization, authenticated inspection history, analytics, inspection comparison, and automated reporting, PCBVision provides an integrated platform for PCB quality inspection.

---

## Author

**Pavan K**

Computer Science and Engineering Student

GitHub: [Pavan-2005-K](https://github.com/Pavan-2005-K)

---

## License

This project is developed for academic and educational purposes.

A separate license file can be added if the project is distributed as open-source software.
