# PCBVision – AI-Based PCB Defect Detection and Localization

PCBVision is an AI-powered Printed Circuit Board (PCB) inspection system that automatically detects, classifies, and localizes manufacturing defects using a custom-trained YOLOv8 Nano object detection model.

The application provides an interactive web interface where users can upload PCB images, inspect detected defects, visualize annotated results, maintain inspection history, analyze defect statistics, compare inspections, and download detailed PDF and CSV reports.

---

## Key Features

### 1. AI-Based PCB Defect Detection
- Custom-trained YOLOv8 Nano object detection model.
- Detects six different PCB manufacturing defect categories.
- Configurable confidence threshold.
- Automatic defect localization using bounding boxes.
- Annotated PCB images with detected defects.
- Individual defect classification and confidence scores.

### 2. Supported PCB Defect Categories

| Defect | Description |
|---|---|
| Mouse Bite | Irregular indentation or unwanted material removal along a PCB edge. |
| Spur | Unwanted copper extension from a PCB track. |
| Missing Hole | A required drilled hole is missing. |
| Short | Unintended electrical connection between conductive regions. |
| Open Circuit | An interruption in an electrical connection. |
| Spurious Copper | Unwanted copper material on the PCB surface. |

### 3. Inspection Dashboard
- Upload PCB images in JPG, PNG, and WebP formats.
- Configure detection confidence thresholds.
- View original and annotated images side by side.
- Display total defect count.
- Display inference time and image dimensions.
- View defect distribution and individual detection details.

### 4. User Authentication
- User registration and login using Supabase Authentication.
- Authenticated access to inspection functionality.
- User-specific inspection records.

### 5. Inspection History
- Automatically saves completed inspections.
- Stores original and annotated images in Supabase Storage.
- Stores inspection metadata and detection results in Supabase PostgreSQL.
- View previous inspection records.
- Access saved inspection details and images.

### 6. Inspection Analytics
- Total number of inspections.
- Total detected defects.
- Average defects per inspection.
- Defect category distribution.
- Seven-day inspection activity trends.
- Recent inspection records.

### 7. Inspection Comparison
- Compare two selected PCB inspections.
- Display annotated images side by side.
- Compare total defect counts.
- Compare all six defect categories.
- Compare average detection confidence.
- Display differences between previous and current inspections.

**Note:** Differences between AI inspection results do not independently prove that a physical defect has been repaired or newly introduced.

### 8. PDF Inspection Reports

Generate downloadable PDF reports containing:
- Inspection metadata.
- Original PCB image.
- Annotated detection image.
- Detection summary.
- Defect distribution.
- Individual detection details.
- Bounding box coordinates.
- Inspection conclusion and disclaimer.

### 9. CSV Export
- Export inspection results in CSV format.
- Inspection metadata.
- Individual defect classifications.
- Detection confidence scores.
- Bounding box coordinates.
- Defect category counts.

---

## Algorithms and Techniques Used

PCBVision combines deep learning and computer vision techniques to detect and localize PCB manufacturing defects.

### 1. YOLOv8 Object Detection

YOLOv8 (You Only Look Once, Version 8) is the primary object detection algorithm used in PCBVision.

It processes an input image and predicts multiple defect locations and their corresponding classes in a single inference pass.

**Purpose:**
- Detect multiple defects in one PCB image.
- Classify detected defects.
- Predict bounding box coordinates.
- Generate confidence scores.

### 2. Convolutional Neural Network (CNN)

The YOLOv8 architecture uses convolutional layers to extract important visual features from PCB images.

These features include:
- Edges.
- Shapes.
- Textures.
- Surface patterns.
- Manufacturing defect characteristics.

### 3. Non-Maximum Suppression (NMS)

Non-Maximum Suppression removes redundant overlapping bounding-box predictions.

It retains the most confident prediction among overlapping detections according to the configured Intersection over Union threshold.

### 4. Confidence Thresholding

Each predicted defect receives a confidence score.

A configurable confidence threshold filters out predictions below the selected value.

For example, a threshold of 0.25 filters predictions with confidence scores below 25%.

### 5. Bounding Box Localization

Detected defects are represented using bounding-box coordinates.

- X1: Left coordinate.
- Y1: Top coordinate.
- X2: Right coordinate.
- Y2: Bottom coordinate.

These coordinates identify the approximate location of each defect within the PCB image.

### 6. Intersection over Union (IoU)

IoU measures the overlap between a predicted bounding box and its corresponding ground-truth bounding box.

Formula:

IoU = Area of Intersection / Area of Union

IoU is used in object detection evaluation and is also relevant to NMS.

### 7. Defect Classification

The trained YOLOv8 Nano model classifies detected PCB defects into six categories:

1. Mouse Bite
2. Spur
3. Missing Hole
4. Short
5. Open Circuit
6. Spurious Copper

### 8. Model Evaluation Metrics

The following metrics are used to evaluate object detection performance:

| Metric | Description |
|---|---|
| Precision | Proportion of predicted defects that are correct. |
| Recall | Proportion of actual defects successfully detected. |
| mAP@50 | Mean Average Precision at an IoU threshold of 0.50. |
| mAP@50–95 | Average mAP across IoU thresholds from 0.50 to 0.95. |

**Implementation note:** CNN feature extraction, confidence filtering, and NMS are components or techniques within the YOLOv8 detection pipeline, not separate detection models implemented by PCBVision.

---

## Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React 19, Vite |
| Styling | Tailwind CSS v4 |
| Icons | Lucide React |
| Charts | Recharts |
| Backend | Python, FastAPI |
| AI Model | YOLOv8 Nano |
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
              PCB Image Processing
                      |
                      v
                Defect Detection
                      |
             +--------+--------+
             |                 |
             v                 v
       Defect Classes     Bounding Boxes
             |                 |
             +--------+--------+
                      |
                      v
              Inspection Results
                      |
             +--------+--------+
             |                 |
             v                 v
      Supabase Database   Supabase Storage
             |                 |
             +--------+--------+
                      |
                      v
             Inspection Management
                      |
          +-----------+-----------+
          |           |           |
          v           v           v
       History    Analytics   Comparison
          |
          v
      PDF / CSV Reports
```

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

*This is a simplified representation of the main project directories. Additional modules and configuration files may be present.*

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

Create a virtual environment in the project root:

```powershell
python -m venv .venv
```

Activate the environment:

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

http://127.0.0.1:8000

Swagger API documentation:

http://127.0.0.1:8000/docs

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

http://localhost:5173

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

### Model Evaluation Results

Previously obtained evaluation metrics from the training experiment:

| Metric | Result |
|---|---:|
| Precision | 97.61% |
| Recall | 97.90% |
| mAP@50 | 98.79% |
| mAP@50–95 | 54.06% |

*These results represent the reported training evaluation. They do not guarantee equivalent performance on unseen real-world PCB images.*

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

Original and annotated PCB images are stored in user-specific folders.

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

http://127.0.0.1:8000/docs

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

- Advanced PCB image alignment for spatial defect comparison.
- Multi-inspection comparison and historical defect tracking.
- Improved model generalization using additional PCB datasets.
- Optimized inference for faster inspection.
- Batch PCB image inspection.
- Additional reporting and export capabilities.
- Cloud deployment and scalability improvements.

---

## Project Objective

The primary objective of PCBVision is to automate PCB manufacturing defect inspection using deep learning and computer vision.

By combining object detection, defect classification, bounding-box localization, authenticated inspection history, analytics, comparison, and automated reporting, PCBVision provides an integrated platform for PCB quality inspection.

---

## Author

**Pavan K**

Computer Science and Engineering Student

GitHub: [Pavan-2005-K](https://github.com/Pavan-2005-K)

---

## License

This project is developed for academic and educational purposes.

A separate license file can be added if the project is distributed as open-source software.