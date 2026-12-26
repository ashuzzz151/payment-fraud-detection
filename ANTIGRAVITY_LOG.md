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
