# Regression Testing Strategy & Verification Report

This document defines the regression testing procedures for PCBVision and accurately distinguishes verified checks from checks that require live Supabase credentials or backend ML dependencies.

---

## 1. Automated Verification Commands

Run from `frontend/`:

```bash
npm ci
npm test
npm run lint
npm run build
```

Run from the repository root (backend Python syntax check):

```powershell
python -m compileall -q .\backend\app
```

---

## 2. Executed Verification Results (Local Environment)

| Check | Command | Result | Scope & Notes |
|---|---|---|---|
| Dependency clean install | `npm ci` | Passed | Baseline dependencies installed cleanly with 0 vulnerabilities. |
| Unit & component tests | `npm test` (`vitest run`) | **23 / 23 Passed (6 files)** | Tests image MIME/size validation, coordinate formatting, defect class preservation, history search/filter/sort, AuthGate accessibility/validation, InspectionResults rendering, zero-defect disclaimer, lightbox Escape close, and `/api/v1/detect?confidence=0.25` fetch contract (with mocked `fetch` and mocked Supabase module). |
| Static analysis | `npm run lint` (`oxlint`) | **0 warnings, 0 errors** | Checked all 26 files across 104 rules (improved from 9 baseline warnings). |
| Production bundle | `npm run build` (`vite build`) | **Passed (767–839ms)** | Code-split output: main entry `281.45 kB` (`84.94 kB` gzip) and lazy-loaded History/Analytics/Comparison chunks. |
| Backend syntax check | `python -m compileall -q backend/app` | **Passed (exit 0)** | Verified syntax of untouched FastAPI modules using Python 3.11. |
| Responsive layout audit | Playwright + headless Edge | **16 / 16 Passed (`overflow: false`)** | Verified `Dashboard`, `History`, `Analytics`, and `Comparison` at `1440px`, `1024px`, `768px`, and `375px` using intercepted local session/API responses. |

---

## 3. Manual End-to-End Checklist & Verification Status

| # | Regression Scenario | Status | Notes |
|---|---|---|---|
| 1 | Application builds and starts | **Verified** | `vite build` succeeds; dev server serves UI cleanly in Playwright verification. |
| 2 | Login and registration UI & validation | **Partially Verified** | Form validation, password toggle, and mode switching verified via Vitest (`AuthGate.test.jsx`). Live Supabase email sign-up/login **unverified** (no `.env` credentials in repo). |
| 3 | Valid JPG, PNG, WebP images accepted | **Verified** | Tested in `fileValidation.test.js`, `App.test.jsx`, and Playwright UI preview. |
| 4 | Unsupported image formats rejected | **Verified** | Tested for `text/plain`, `image/gif`, and `application/pdf`. |
| 5 | Oversized files (> 10 MB) rejected | **Verified** | Tested exact 10 MB boundary and >10 MB rejection in `fileValidation.test.js` and `App.test.jsx`. |
| 6 | Image preview displays metadata | **Verified** | Filename, size, format badge, dimensions, Replace/Remove/Enlarge verified. |
| 7 | Confidence threshold defaults & range preserved | **Verified** | Default `0.25` (`25%`), range `0.05`–`0.95`, step `0.05` verified in `App.test.jsx`. |
| 8 | Detection request uses existing API | **Verified (Mocked)** | Verified `POST http://127.0.0.1:8000/api/v1/detect?confidence=0.25` with Bearer header via `fetch` spy. Live FastAPI YOLOv8 inference **unverified** (backend Python ML deps not installed in local venv). |
| 9 | Detection results render correctly | **Verified** | Verified in `InspectionResults.test.jsx` and Playwright screenshot. |
| 10 | Bounding boxes & aspect ratios preserved | **Verified** | `backend/app/services/inference.py` untouched; UI uses `object-contain` without cropping or altering coordinates. |
| 11 | Inspection records saved to Supabase | **Unverified (Live)** | Save payload and cleanup code preserved; requires live Supabase project credentials to verify end-to-end. |
| 12 | Inspection history loads & filters | **Verified (Mocked)** | Client-side search, filter, sort, and detail modal verified via unit tests and Playwright intercepted responses; live Supabase query unverified. |
| 13 | Analytics use real data & formulas | **Verified (Code + Mocked UI)** | Existing reduction calculations preserved; rendered charts verified in Playwright. |
| 14 | Inspection comparison works | **Verified (Mocked UI)** | Side-by-side layout, deltas, average confidence, and disclaimer verified in Playwright. |
| 15 | PDF reports downloadable | **Unverified (Live)** | Endpoint `/api/v1/report` and `report_service.py` untouched; live PDF download requires running FastAPI backend. |
| 16 | CSV exports downloadable | **Unverified (Live)** | Endpoint `/api/v1/report/csv` untouched; live CSV download requires running FastAPI backend. |
| 17 | Authentication restrictions intact | **Verified (Code)** | `backend/app/core/auth.py` and `AuthGate` session guard preserved without bypasses. |
| 18 | Responsive layouts (`375px`–`1440px`) | **Verified** | Zero horizontal overflow (`scrollWidth === innerWidth`) across all 4 tabs and 4 widths. |
| 19 | Error messages are understandable | **Verified** | Tested upload validation, auth form validation, and missing-env diagnostic banners. |
| 20 | Keyboard navigation & modal Escape | **Verified** | Verified focus rings, `aria-current="page"`, skip link, and Escape key modal dismissal. |
