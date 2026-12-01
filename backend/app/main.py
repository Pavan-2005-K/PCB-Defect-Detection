
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.detection import router as detection_router
from app.api.reports import router as report_router
from app.api.active_learning import router as active_learning_router
app = FastAPI(
    title="PCB Defect Detection API",
    description="YOLOv8-based PCB defect detection and localization system",
    version="1.0.0"
)

origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173"
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {
        "message": "PCB Defect Detection API is running",
        "status": "online",
        "model": "YOLOv8 Nano"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "PCB Defect Detection Backend"
    }


app.include_router(detection_router)
app.include_router(report_router)
app.include_router(active_learning_router)