# Local Setup, Environment Configuration, and Troubleshooting

This guide covers running the PCBVision frontend and backend locally, configuring required environment variables, and resolving common setup errors.

---

## 1. Prerequisites

- **Node.js** (v20+ recommended; verified on v24.14.0) and **npm**
- **Python** (3.10+ compatible with PyTorch and Ultralytics)
- **Supabase Project** with:
  - Email/Password authentication enabled
  - `inspections` PostgreSQL table
  - `pcb-inspections` storage bucket with authenticated user policies

---

## 2. Environment Configuration

Never commit `.env` files, service-role keys, or credentials to Git.

### Frontend (`frontend/.env`)

Create `frontend/.env` with your public Supabase project values:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-anon-or-publishable-key
# Optional: override FastAPI backend URL (defaults to http://127.0.0.1:8000)
VITE_API_URL=http://127.0.0.1:8000
```

### Backend (`backend/.env`)

Create `backend/.env` with your Supabase URL for JWKS JWT verification:

```env
SUPABASE_URL=https://your-project-id.supabase.co
```

---

## 3. Local Installation & Startup

### Backend Setup (FastAPI + YOLOv8 Nano)

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r .\backend\requirements.txt
cd backend
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- API base URL: `http://127.0.0.1:8000`
- Interactive Swagger docs: `http://127.0.0.1:8000/docs`

### Frontend Setup (React + Vite)

```powershell
cd frontend
npm ci
npm run dev
```

- Frontend URL: `http://127.0.0.1:5173`

---

## 4. Troubleshooting Common Errors

| Symptom | Likely Cause | Resolution |
|---|---|---|
| `PCBVision Configuration Required: Supabase environment variables are not configured.` | `frontend/.env` is missing or empty. | Create `frontend/.env` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, then restart `npm run dev`. |
| `Cannot connect to the backend. Make sure FastAPI is running on port 8000.` | FastAPI backend is not started or running on a different port. | Start Uvicorn on `127.0.0.1:8000` or set `VITE_API_URL` in `frontend/.env`. |
| `401 Authentication required` or `Invalid or expired authentication token` | Expired Supabase JWT or `backend/.env` `SUPABASE_URL` mismatch. | Sign out and sign in again; verify `backend/.env` `SUPABASE_URL` matches `frontend/.env`. |
| `Please select a JPG, PNG, or WebP image.` | Unsupported file extension/MIME type (e.g., GIF, BMP, TIFF, SVG). | Convert the PCB image to `.jpg`, `.png`, or `.webp` before uploading. |
| `Image size must be less than 10 MB.` | File exceeds the 10 MB (`10 * 1024 * 1024` bytes) limit. | Compress or resize the PCB image below 10 MB. |
| `Detection succeeded, but saving failed` | Missing `pcb-inspections` bucket or RLS/storage policy restriction. | Verify the `pcb-inspections` bucket and `inspections` table RLS policies in Supabase. |
| `No inspections yet` in History/Analytics | No completed inspections saved for the signed-in user yet. | Run an inspection on the Dashboard while signed in and wait for the save confirmation message. |
