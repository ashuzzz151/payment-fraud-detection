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

---

## 2026-12-26 — Phase 3b: Portfolio Glassmorphic UI Upgrade & `/images` Mount

- **Phase/Task:** Portfolio UI Upgrade (Adaptive Dark/Light Glassmorphism, Animations, Live Features, Benchmarks, EDA Gallery & Footer)
- **Files created/modified:**
  - `src/predict.py` (mounted `images/` at `/images`; `POST /predict` request/response schema unchanged)
  - `Dockerfile` (added `COPY images/ ./images/`)
  - `.dockerignore` (removed `images/` so Phase 2 SVG charts ship inside the container)
  - `static/index.html` (`24,098` bytes — sticky navbar, hero & 2-column live scorer, live engineered features breakdown, About & 5 interactive feature cards, model benchmark table + ROI callout, tabbed EDA SVG gallery, author footer)
  - `static/styles.css` (`21,345` bytes — adaptive Dark/Light CSS tokens, frosted-glass `backdrop-filter: blur(16px)`, ambient glow orbs, radial gauge, button ripple, responsive layout, scroll-reveal transitions)
  - `static/app.js` (`10,335` bytes — `prefers-color-scheme` + `localStorage` theme toggle, IntersectionObserver reveals, button ripple, smooth tab switcher, animated probability counter & radial gauge, live engineered feature calculation on input)
  - `ANTIGRAVITY_LOG.md` (appended this UI upgrade entry)
- **Summary of changes/decisions:**
  - Kept the exact `POST /predict` schema and `models/model.bin` contract untouched.
  - Populated benchmark table with exact chronological validation/test metrics from `notebooks/notebook.ipynb` and `src/train.py` (highlighting deployed tuned XGBoost alongside Random Forest and Logistic Regression baseline).
  - Mounted `images/` at `/images` and ensured light-mode SVGs render inside crisp white chart frames so they remain high-contrast in both light and dark modes.
  - Added author footer for **Ashutosh Kumar** with links to GitHub (`https://github.com/ashuzzz151`), LinkedIn (`https://www.linkedin.com/in/ashuzzz151`), and Swagger (`/docs`).
- **Verification command run & result:**
  - Started Uvicorn (`src.predict:app`) on `127.0.0.1:8000`, verified all static/image routes and ran `test_api.py`, then stopped Uvicorn cleanly.
  - Result: Exit code `0`
    - `GET /` -> HTTP `200` (`24,098` bytes)
    - `GET /health` -> HTTP `200` (`15` bytes)
    - `GET /static/styles.css` -> HTTP `200` (`21,345` bytes)
    - `GET /static/app.js` -> HTTP `200` (`10,335` bytes)
    - `GET /images/fraud_by_type.svg` -> HTTP `200` (`20,247` bytes)
    - `GET /images/amount_distribution.svg` -> HTTP `200` (`44,820` bytes)
    - `GET /images/pr_curve_comparison.svg` -> HTTP `200` (`15,080` bytes)
    - `POST /predict` (Legitimate `PAYMENT`) -> HTTP `200` (`fraud_probability: 3.8e-05`, `risk_tier: "APPROVE"`)
    - `POST /predict` (Suspicious `TRANSFER`) -> HTTP `200` (`fraud_probability: 0.999996`, `risk_tier: "BLOCK"`)

---

## 2026-12-26 — Phase 3c: Dataset & Provenance Card + Kaggle Footer Link

- **Phase/Task:** Add glassmorphic Dataset & Provenance card and Kaggle Dataset footer link
- **Files created/modified:**
  - `static/index.html` (added Dataset & Provenance card inside `#about` with PaySim link, citation, scale/sampling, fraud pattern & dropped columns, and 4 key stat pills; added Kaggle Dataset link button in footer)
  - `static/styles.css` (added Dark/Light glassmorphic styles for `.provenance-card`, `.provenance-pills`, `.prov-pill`, `.provenance-grid`, and responsive breakpoint)
  - `ANTIGRAVITY_LOG.md` (appended this entry)
- **Summary of changes/decisions:**
  - Kept existing layout, animations, and `POST /predict` logic completely untouched.
  - Added direct external link to `https://www.kaggle.com/datasets/ealaxi/paysim1` (`target="_blank" rel="noopener noreferrer"`) in both the provenance card and the footer.
- **Verification command run & result:**
  - Checked `static/index.html` and `static/styles.css` with PowerShell content assertions verifying all required details and URLs are present.

---

## 2026-12-26 — Phase 3d: Liquid-Glass Scrollbars & Benchmark Table Polish

- **Phase/Task:** Custom transparent liquid-glass scrollbars and Model Comparison table desktop fit polish
- **Files created/modified:**
  - `static/styles.css` (added `color-scheme: light/dark`, theme-aware scrollbar CSS tokens, global and `.table-scroll` / `.table-wrapper` WebKit scrollbar styling + Firefox `scrollbar-width`/`scrollbar-color` fallbacks, and tighter desktop `.bench-table` padding/wrapping)
  - `ANTIGRAVITY_LOG.md` (appended this entry)
- **Summary of changes/decisions:**
  - Set `color-scheme: dark` on `[data-theme="dark"]` and `color-scheme: light` on `:root` so native tracks never flash white in dark mode.
  - Styled slim `8px × 6px` floating glass pill thumbs (`background-clip: padding-box`, transparent track, frosted border, accent hover tint) with full Dark/Light adaptation.
  - Tightened `.bench-table` horizontal padding/font size (`12px 10px`, `13px`) and allowed the hyperparameters column to wrap cleanly so all columns fit on desktop without clipping.
- **Verification command run & result:**
  - Verified `color-scheme`, `::-webkit-scrollbar`, `scrollbar-width`, `scrollbar-color`, and `.bench-table` rules in `static/styles.css` via PowerShell `Select-String`.

---

## 2026-12-26 — Phase 5: Recruiter- & Reviewer-Ready `README.md`

- **Phase/Task:** Phase 5 — Final `README.md` Documentation
- **Files created/modified:**
  - `README.md` (complete documentation covering Live Demo placeholder, Problem Description, Dataset & Reproducibility, EDA & Feature Engineering with embedded SVGs, Model Selection & Tuning table, Project Structure tree, PowerShell/Bash local setup, Docker build/run/verify, Render cloud deployment steps, and Author links)
  - `ANTIGRAVITY_LOG.md` (appended this Phase 5 entry)
- **Summary of changes/decisions:**
  - Aligned every metric, hyperparameter, threshold, confusion matrix value, and file path directly with `notebooks/notebook.ipynb`, `src/train.py`, and the workspace directory tree.
  - Included all 3 exported SVG visuals (`images/fraud_by_type.svg`, `images/amount_distribution.svg`, `images/pr_curve_comparison.svg`).
  - Added placeholders for `<RENDER_URL_HERE>` and the live app screenshot so they can be filled in after deployment.
- **Verification command run & result:**
  - Verified project tree via PowerShell `Get-ChildItem` before writing `README.md`; all referenced files and images exist on disk (except the intentional `images/app_screenshot_placeholder.png` placeholder).
