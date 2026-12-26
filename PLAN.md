# Payment Fraud Detection — Project Plan (ML Zoomcamp Capstone 1)

## Project Goal
Build an end-to-end **real-time payment fraud detection** system featuring:
- A FastAPI inference service
- An interactive HTML/CSS/JS frontend UI
- Docker containerization
- Cloud deployment on Render

## Dataset
- **Source:** Kaggle PaySim (`PS_20174392719_1491204439457_log.csv`)
- **Sampling Strategy:** Reproducible, time-ordered **250,000-row** sample (preserving chronological ordering by `step`).

## Strict Leakage Rules
1. Drop `nameOrig`, `nameDest`, and `isFlaggedFraud` before training.
2. Use a **time-based train / validation / test split** (no random split).
3. Fit `DictVectorizer` **only on the training set** and transform validation/test sets with the fitted vectorizer.

## Models to Compare
- **Logistic Regression** (baseline)
- **Random Forest**
- **Tuned XGBoost** (`scale_pos_weight` for class imbalance)

### Evaluation & Decision Policy
- Optimize **ROC-AUC** and **PR-AUC** (primary metric for imbalanced fraud detection).
- Apply a business-driven decision threshold mapping risk scores to:
  - `APPROVE`
  - `REVIEW`
  - `BLOCK`

## Project Phases
1. **Phase 1 — Scaffolding & Environment Setup:** Initialize Git repo, folder structure, `.gitignore`, `PLAN.md`, `ANTIGRAVITY_LOG.md`, `.venv`, and `requirements.txt`.
2. **Phase 2 — EDA & Modeling:** Explore data, verify leakage guards, engineer features, train/compare models, tune XGBoost, and select thresholds in `notebooks/notebook.ipynb`.
3. **Phase 3 — Production Code & UI:** Export `src/train.py`, `src/predict.py`, interactive `static/` UI, and `test_api.py`.
4. **Phase 4 — Docker & Local Verification:** Write `Dockerfile`, build image, run container locally, and verify API + UI end-to-end.
5. **Phase 5 — README Polish & Render Deploy:** Finalize `README.md` with documentation/screenshots and deploy to Render.

## Mandatory Change-Logging Rule
> **MANDATORY:** After completing any task or modifying any file in any phase, append a dated entry to `ANTIGRAVITY_LOG.md` listing:
> 1. **Phase/Task**
> 2. **Files created/modified**
> 3. **Summary of changes/decisions**
> 4. **Verification command run & result**
