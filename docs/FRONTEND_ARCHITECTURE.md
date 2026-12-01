# PCBVision Frontend Architecture & Design System

This document describes the modular frontend architecture, industrial UI design system, responsive behavior, and accessibility improvements introduced on top of the original PCBVision application.

---

## 1. Preserved Original System vs. Newly Added Improvements

### Original Features Preserved Unchanged

- **YOLOv8 Nano Model & Inference Pipeline**: `backend/model/best.pt`, `backend/app/services/inference.py`, `backend/app/api/detection.py`, and confidence threshold behavior (default `0.25`, range `0.05`–`0.95`, step `0.05`).
- **Authenticated API Endpoints**: `POST /api/v1/detect`, `POST /api/v1/report`, and `POST /api/v1/report/csv` with Bearer JWT validation.
- **Supabase Integration**: Authentication (`register`, `login`, `logout`), `inspections` table insert/query schema, and `pcb-inspections` storage bucket paths and signed URL retrieval.
- **Six Canonical Defect Class Identifiers**: `mouse_bite`, `spur`, `missing_hole`, `short`, `open_circuit`, `spurious_copper`.
- **Upload Validation Rules**: JPG (`image/jpeg`), PNG (`image/png`), and WebP (`image/webp`) up to 10 MB.
- **Analytics & Comparison Calculations**: Exact aggregation metrics, 7-day trend window, average confidence calculations, and interpretation disclaimers.

### Newly Added Frontend & Quality Improvements

- **Unified Industrial Design System**: Consistent deep navy/charcoal surfaces, cyan primary accent, and semantic status colors across AuthGate, Dashboard, History, Analytics, and Comparison (fixing dark-on-dark heading contrast issues in History and Comparison).
- **Modular Component & Utility Structure**: Extracted defect metadata, file validation, history search/filtering, defect badges, lightbox modal, inspection results, and status panels.
- **Drag-and-Drop & Keyboard Upload**: Accessible drag-and-drop zone, keyboard-triggerable file picker, image format/dimension metadata, replace/remove controls, and preview enlargement.
- **Accessible Image Enlargement**: Reusable `ImageLightboxModal` with `role="dialog"`, `aria-modal="true"`, Escape key dismissal, and backdrop click-to-close.
- **Client-Side History Search, Filter, and Sorting**: Instant search, category filtering, and sorting across already fetched inspection records.
- **Code Splitting**: Lazy loading of `InspectionHistory`, `InspectionAnalytics`, and `InspectionComparison` via `React.lazy` and `Suspense`.
- **Automated Regression Tests**: 23 unit and component tests using Vitest and React Testing Library.

---

## 2. Frontend Component Architecture

```text
frontend/src/
├── App.jsx                         # App shell, navigation bar, upload & detection config
├── index.css                       # Design tokens, focus-visible rings, slider styles, reduced-motion
├── main.jsx                        # React entrypoint wrapping AuthProvider & AuthGate
├── constants/
│   ├── defects.js                  # Canonical 6 defect classes, technical descriptions & colors
│   └── __tests__/defects.test.js
├── contexts/
│   ├── authContextObject.js        # React context object for AuthProvider & useAuth
│   ├── useAuth.js                  # Hook to consume authentication state
│   └── AuthContext.jsx             # Supabase session lifecycle & auth actions
├── lib/
│   └── supabase.js                 # Supabase client initialization & config-missing guard
├── utils/
│   ├── fileValidation.js           # MIME/size validation, file size & coordinate formatters
│   ├── historyFilters.js           # Client-side search, defect filter, and sort helpers
│   └── __tests__/
│       ├── fileValidation.test.js
│       └── historyFilters.test.js
└── components/
    ├── AuthGate.jsx                # Login/registration UI, password toggle, env diagnostic
    ├── DefectBadge.jsx             # Standardized non-color-only defect pill
    ├── DefectReferenceSection.jsx  # Expandable technical guide for the 6 defect classes
    ├── ImageLightboxModal.jsx      # Accessible enlarged image viewer modal
    ├── InspectionAnalytics.jsx     # Recharts donut & 7-day bar charts + summary metrics
    ├── InspectionComparison.jsx    # Side-by-side comparison + category delta table
    ├── InspectionHistory.jsx       # Searchable/sortable inspection history & details modal
    ├── InspectionResults.jsx       # Detection metrics, side-by-side images, distribution & table
    ├── StatusStates.jsx            # LoadingPanel, EmptyStatePanel, AlertBanner
    └── __tests__/
        ├── AuthGate.test.jsx
        └── InspectionResults.test.jsx
```

---

## 3. UI Design System

### Color Tokens (`frontend/src/index.css`)

| Role | Token | Value | Usage |
|---|---|---|---|
| Canvas Background | `--pcb-bg-canvas` | `#070b14` | Page background |
| Surface Card | `--pcb-bg-surface` | `#0f172a` | Primary cards, modals, navigation bar |
| Elevated Surface | `--pcb-bg-elevated` | `#131d33` | Nested metadata panels |
| Subtle Border | `--pcb-border` | `#1e293b` | Card and table dividers |
| Strong Border | `--pcb-border-strong` | `#334155` | Inputs, interactive buttons |
| Primary Accent | `--pcb-accent` | `#06b6d4` | Primary CTAs, active tabs, telemetry highlights |
| Success | `--pcb-success` | `#10b981` | Completed states, count decreases, CSV export |
| Warning | `--pcb-warning` | `#f59e0b` | Interpretation notices, borderline alerts |
| Danger | `--pcb-danger` | `#ef4444` | Detected defect alerts, validation errors |

### Defect Class Visual System (`frontend/src/constants/defects.js`)

Each defect class pairs a distinct color hex/badge border with a canonical label and optional two-letter code (`MB`, `SP`, `MH`, `SH`, `OC`, `SC`) so categories are never distinguished by color alone:

- **Mouse Bite (`mouse_bite`, `MB`)**: Cyan `#06b6d4`
- **Spur (`spur`, `SP`)**: Violet `#8b5cf6`
- **Missing Hole (`missing_hole`, `MH`)**: Amber `#f59e0b`
- **Short (`short`, `SH`)**: Red `#ef4444`
- **Open Circuit (`open_circuit`, `OC`)**: Emerald `#10b981`
- **Spurious Copper (`spurious_copper`, `SC`)**: Pink `#ec4899`

---

## 4. Responsive Design Considerations

All four primary views (`Dashboard`, `History`, `Analytics`, `Comparison`) and `AuthGate` were audited in headless Microsoft Edge at:

- **375px** (mobile)
- **768px** (tablet)
- **1024px** (laptop)
- **1440px** (desktop)

Key fixes implemented:

- Replaced the fixed non-wrapping header navigation (which caused a 256px horizontal overflow at 375px width, `scrollWidth: 631`) with a responsive wrapping header and 2x2 mobile tab grid (`grid-cols-2 sm:flex`), achieving `scrollWidth === innerWidth` (`overflow: false`) across all 16 tab/viewport combinations.
- Added `overflow-x-auto` containers around detail and comparison tables so tabular coordinates and comparisons remain scrollable without breaking page width.
- Adjusted Recharts containers with explicit heights (`h-72`), bottom-aligned legends, and compact margins so donut and bar charts do not clip labels on narrow screens.

---

## 5. Accessibility Improvements

- **Skip Navigation**: Added a `.skip-link` (`Skip to main content`) jumping directly to `#main-content`.
- **Keyboard Focus Indicators**: Global `:focus-visible` `2px solid #22d3ee` outline across buttons, links, inputs, selects, and range controls.
- **Semantic Landmarks & ARIA**: `<header>`, `<nav aria-label="Primary navigation">`, `<main>`, `<section aria-labelledby>`, `aria-current="page"` on active tab buttons, `role="dialog"` + `aria-modal="true"` + Escape key close on modals, and `role="alert"` / `role="status"` on feedback banners.
- **Form Labels & Password Toggle**: Explicit `htmlFor`/`id` pairing on every input and select (`AuthGate`, confidence slider, comparison selectors, history filters) plus an accessible `Show password` / `Hide password` toggle with `aria-pressed`.
- **Non-Color Indicators**: Defect badges include text labels and codes; comparison deltas combine icons (`TrendingUp`, `TrendingDown`, `Minus`), signed numbers, and text descriptions.
- **Reduced Motion**: `@media (prefers-reduced-motion: reduce)` disables non-essential animations and transitions, and Recharts animations are disabled for crisp, predictable rendering.
