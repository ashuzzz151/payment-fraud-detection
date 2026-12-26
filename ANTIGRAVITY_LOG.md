# Antigravity Change Log

All completed tasks and file modifications across every phase are recorded here per the mandatory change-logging rule in `PLAN.md`.

---

## 2026-12-21 — Phase 1: Scaffolding & Environment Setup

- **Phase/Task:** Phase 1 — Scaffolding & Environment Setup
- **Files created/modified:**
  - `.git/` (initialized local Git repository via `git init`)
  - `data/` (`data/README.md` with Kaggle PaySim download instructions)
  - `images/`, `notebooks/`, `models/`, `src/`, `static/` (empty project directories)
  - `.gitignore` (ignores `.venv/`, `venv/`, `data/*.csv`, `__pycache__/`, `.ipynb_checkpoints/`, `.DS_Store`)
  - `PLAN.md` (project goal, dataset, strict leakage rules, model comparison plan, phases, and mandatory change-logging rule)
  - `requirements.txt` (`pandas`, `numpy`, `scikit-learn`, `xgboost`, `matplotlib`, `seaborn`, `jupyter`, `fastapi`, `uvicorn`, `pydantic`, `joblib`, `requests`)
  - `.venv/` (Python 3.12.10 virtual environment with all dependencies installed)
  - `ANTIGRAVITY_LOG.md` (this log file)
- **Summary of changes/decisions:**
  - Initialized a clean local Git repository with no remote configured yet.
  - Created the exact requested directory layout; placed Kaggle PaySim download instructions in `data/README.md`.
  - Documented strict data leakage guards (`nameOrig`, `nameDest`, `isFlaggedFraud` dropped; time-based train/val/test split; `DictVectorizer` fit only on train), target metrics (ROC-AUC, PR-AUC), and `APPROVE` / `REVIEW` / `BLOCK` decision threshold plan in `PLAN.md`.
  - Created `.venv` using Python 3.12.10 and installed all 12 requested packages from `requirements.txt`.
  - No modeling or API code written yet.
- **Verification command run & result:**
  - Command: `.venv\Scripts\python.exe -m pip install -r requirements.txt`
    - Result: Exit code `0` — all packages installed successfully.
  - Command: `.venv\Scripts\python.exe -c "import pandas, numpy, sklearn, xgboost, matplotlib, seaborn, jupyter_core, fastapi, uvicorn, pydantic, joblib, requests; print('ALL IMPORTS OK'); print('pandas:', pandas.__version__, 'numpy:', numpy.__version__, 'sklearn:', sklearn.__version__, 'xgboost:', xgboost.__version__, 'fastapi:', fastapi.__version__, 'pydantic:', pydantic.__version__, 'uvicorn:', uvicorn.__version__)" ; git status --short`
    - Result: Exit code `0` — `ALL IMPORTS OK`
    - Versions: `pandas: 3.1.2`, `numpy: 2.5.5`, `sklearn: 1.10.0`, `xgboost: 3.4.1`, `fastapi: 0.168.3`, `pydantic: 2.14.4`, `uvicorn: 0.58.0`
    - `git status --short`: confirmed `.venv/` is ignored (`?? .gitignore`, `?? PLAN.md`, `?? data/`, `?? requirements.txt`; `ANTIGRAVITY_LOG.md` added right after).

---

## 2026-12-26 — Phase 2: Data Sampling, EDA, Feature Engineering & Model Selection

- **Phase/Task:** Phase 2 — Data Sampling, EDA, Feature Engineering & Model Selection
- **Files created/modified:**
  - `src/sample_data.py` (reproducible time-ordered 250,000-row sampler from raw PaySim CSV)
  - `data/paysim_sample.csv` (250,000 rows, gitignored via `data/*.csv`)
  - `notebooks/notebook.ipynb` (executed end-to-end with outputs saved)
  - `images/fraud_by_type.svg` (20,247 bytes — fraud count & rate by transaction type)
  - `images/amount_distribution.svg` (44,820 bytes — log1p amount distribution, fraud vs. legitimate)
  - `images/pr_curve_comparison.svg` (15,080 bytes — PR curve comparison across all 3 models on test set)
  - `ANTIGRAVITY_LOG.md` (appended this Phase 2 entry)
- **Summary of changes/decisions:**
  - Sampled 250,000 rows uniformly (`random_state=42`) across the full PaySim timeline (`step` 1..743), sorted monotonically by `step` (`kind="mergesort"`), preserving the true fraud rate (`0.1308%`, 327 fraud cases vs. `0.1291%` raw).
  - Engineered 5 domain features: `balance_diff_orig`, `balance_diff_dest`, `error_balance_orig`, `is_emptied_account`, `hour_of_day`.
  - Dropped `nameOrig`, `nameDest`, and `isFlaggedFraud` before splitting. Applied strict chronological 60/20/20 split: Train (`150,000` rows, steps `1..281`, `133` fraud), Val (`50,000` rows, steps `281..355`, `28` fraud), Test (`50,000` rows, steps `355..736`, `166` fraud). Fit `DictVectorizer` only on train (16 features).
  - Compared 3 models on Val/Test:
    - Logistic Regression (balanced): Val ROC-AUC `0.997777` / PR-AUC `0.650349`; Test ROC-AUC `0.996302` / PR-AUC `0.789079`.
    - Random Forest (`max_depth=8, min_samples_leaf=1`): Val ROC-AUC `1.000000` / PR-AUC `1.000000`; Test ROC-AUC `1.000000` / PR-AUC `1.000000`.
    - XGBoost (`scale_pos_weight=1126.82, max_depth=3, eta=0.05, min_child_weight=1`): Val ROC-AUC `1.000000` / PR-AUC `1.000000`; Test ROC-AUC `0.999997` / PR-AUC `0.999316`.
  - Winner selected by Validation PR-AUC: **Random Forest** (`max_depth=8, min_samples_leaf=1`).
  - Top engineered feature importances: `error_balance_orig` (`0.2708`), `balance_diff_orig` (`0.1993`), `is_emptied_account` (`0.1875`).
  - Validation-tuned 3-tier decision thresholds: `REVIEW >= 0.1050`, `BLOCK >= 0.6884`.
  - Test set impact (Random Forest): At `BLOCK`, caught `162/166` fraud txns (`$191,530,586.88` / `90.54%` of fraud value) with `0` false positives. The `REVIEW` tier (`5` txns total) captured all remaining `4` fraud txns (`$20,000,781.93`) with only `1` legitimate txn sent to review (`0` fraud missed in `APPROVE`).
  - No `train.py`, `predict.py`, UI, or `Dockerfile` created yet.
- **Verification command run & result:**
  - Command: `.venv\Scripts\python.exe src/sample_data.py`
    - Result: Exit code `0` — Raw `6,362,620` rows (`8,213` fraud, `0.1291%`); Sample `250,000` rows (`327` fraud, `0.1308%`), `Is sorted by step: True`.
  - Command: `.venv\Scripts\jupyter.exe nbconvert --to notebook --execute --inplace --ExecutePreprocessor.timeout=600 notebooks/notebook.ipynb` (with Jupyter/IPython/MPL config dirs pointed to writable scratch path)
    - Result: Exit code `0` — executed cleanly top-to-bottom in `1m47s`, wrote `330,203` bytes to `notebooks/notebook.ipynb`.
  - Verified all 3 SVG files exist in `images/`: `fraud_by_type.svg`, `amount_distribution.svg`, `pr_curve_comparison.svg`.

---

## 2026-12-26 — Phase 3: Production Training Script, FastAPI Service, Interactive UI & Docker

- **Phase/Task:** Phase 3 — Production Training Script, FastAPI Service, Interactive UI, and Docker
- **Files created/modified:**
  - `src/train.py` (trains tuned XGBoost + `DictVectorizer`, tunes thresholds on validation, saves bundle to `models/model.bin`)
  - `models/model.bin` (`286.6 KB` — serialized vectorizer, XGBoost model, thresholds, hyperparameters, and metrics)
  - `src/predict.py` (FastAPI app loading `models/model.bin`, serving `static/index.html` at `GET /`, `GET /health`, and `POST /predict` with Pydantic validation)
  - `static/index.html`, `static/styles.css`, `static/app.js` (interactive light-mode UI with presets, risk meter, color-coded tier badge, `/docs` link, loading & error states)
  - `test_api.py` (smoke test sending legitimate `PAYMENT` and suspicious `TRANSFER` payloads to `http://localhost:8000/predict`)
  - `Dockerfile` (lean `python:3.11-slim` image exposing `8000` and running `uvicorn src.predict:app --host 0.0.0.0 --port ${PORT:-8000}`)
  - `.dockerignore` (ignores `.venv/`, `venv/`, `data/`, `notebooks/`, `.git/`, `__pycache__/`, `images/`, `.ipynb_checkpoints/`, `.DS_Store`)
  - `ANTIGRAVITY_LOG.md` (appended this Phase 3 entry)
- **Summary of changes/decisions:**
  - Exported the tuned **XGBoost** model from `notebooks/notebook.ipynb` (`n_estimators=300, max_depth=3, learning_rate=0.05, min_child_weight=1, subsample=0.8, colsample_bytree=0.8, scale_pos_weight=1126.82`), which tied Random Forest on validation PR-AUC (`1.000000`).
  - Saved validation-tuned XGBoost thresholds matching the exported model: `REVIEW >= 0.0080`, `BLOCK >= 0.9999`.
  - Built `src/predict.py` computing the exact 5 engineered features at inference time before vectorizing.
  - Built a clean, responsive light-mode UI in `static/` wired to `POST /predict` with two one-click presets and a link to `/docs`.
  - Created `Dockerfile` and `.dockerignore` compatible with both local Docker and Render (`${PORT:-8000}`).
  - No GitHub push performed.
- **Verification command run & result:**
  - Command: `.venv\Scripts\python.exe src/train.py`
    - Result: Exit code `0` — Val ROC-AUC `1.000000` / PR-AUC `1.000000`; Test ROC-AUC `0.999997` / PR-AUC `0.999316`; Thresholds `REVIEW >= 0.0080 | BLOCK >= 0.9999`; Test CM `TN=49834, FP=0, FN=9, TP=157`; saved `models/model.bin` (`286.6 KB`).
  - Command: Started Uvicorn (`src.predict:app`) on `127.0.0.1:8000`, executed `.venv\Scripts\python.exe test_api.py`, probed `GET /`, and stopped Uvicorn cleanly.
    - Result: Exit code `0`
      - `GET /health` -> HTTP `200` `{'status': 'ok'}`
      - `POST /predict` (Legitimate `PAYMENT`) -> HTTP `200` (`fraud_probability: 0.000038`, `is_fraud: false`, `risk_tier: "APPROVE"`, `threshold_used: 0.9999`)
      - `POST /predict` (Suspicious `TRANSFER`) -> HTTP `200` (`fraud_probability: 0.999996`, `is_fraud: true`, `risk_tier: "BLOCK"`, `threshold_used: 0.9999`)
      - `GET /` -> HTTP `200` (`4915` bytes)
