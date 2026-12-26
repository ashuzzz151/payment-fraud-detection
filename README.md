# Payment Fraud Detection — Real-Time ML Risk Engine

**ML Zoomcamp Capstone 1** · End-to-end payment fraud detection system powered by **XGBoost**, **FastAPI**, **Docker**, and an interactive glassmorphic **HTML/CSS/JS** web app.

- **Live Demo:** [https://payment-fraud-detection-y8ku.onrender.com](https://payment-fraud-detection-y8ku.onrender.com)
- **API Documentation:** [https://payment-fraud-detection-y8ku.onrender.com/docs](https://payment-fraud-detection-y8ku.onrender.com/docs) (Swagger UI) · Local: `http://localhost:8000/docs`

---

## 1. Problem Description

Mobile money platforms process millions of transactions daily, yet only a tiny fraction are fraudulent. In this dataset, **fraud accounts for just 0.1308% of transactions** (a **763.5:1** class imbalance).

- **Why Accuracy Fails:** A naive model that predicts *"not fraud"* for every single transaction achieves **99.87% accuracy** while catching **$0** in fraud.
- **What We Optimize:**
  - **PR-AUC (`average_precision_score`)** as the primary metric because it focuses strictly on the minority fraud class.
  - **ROC-AUC** as a secondary ranking metric.
  - **Dollar-value ROI** and **false-positive control** so legitimate customers are not falsely declined.
- **Production 3-Tier Risk Engine:** Instead of a rigid binary flag, the API routes each transaction into one of three actionable business tiers based on validation-tuned probability thresholds:
  - **`APPROVE`** (`prob < 0.0080`): Low risk — auto-approve immediately.
  - **`REVIEW`** (`0.0080 <= prob < 0.9999`): Moderate risk — route to manual analyst review.
  - **`BLOCK`** (`prob >= 0.9999`): High risk — automatically block and escalate.

---

## 2. Dataset & Reproducibility

- **Source:** [PaySim: Synthetic Financial Datasets for Fraud Detection](https://www.kaggle.com/datasets/ealaxi/paysim1) (E. A. Lopez-Rojas et al., EMSS 2016)
- **Origin:** Synthetic mobile money transaction logs calibrated from one month of real financial logs from a multinational mobile money service (`6,362,620` rows, `744` hourly steps / 30 days, 5 transaction types: `CASH_IN`, `CASH_OUT`, `DEBIT`, `PAYMENT`, `TRANSFER`).
- **Sampling Strategy:** `src/sample_data.py` creates a reproducible (`random_state=42`), chronologically ordered **250,000-row sample** saved to `data/paysim_sample.csv` (`327` fraud cases, `0.1308%` fraud rate vs. `0.1291%` raw, sorted monotonically by `step` `1..736`).
- **Strict Leakage Prevention:**
  1. Dropped account identifiers (`nameOrig`, `nameDest`) and the naive rule-based flag (`isFlaggedFraud`, which only flags transfers > `200,000`) **before splitting**.
  2. Applied a strict **time-based 60 / 20 / 20 split** ordered by `step` (no random split):
     - Train: `150,000` rows (steps `1..281`, `133` fraud)
     - Validation: `50,000` rows (steps `281..355`, `28` fraud)
     - Test: `50,000` rows (steps `355..736`, `166` fraud)
  3. Fit `DictVectorizer` **only on the training set** (`16` vectorized features).

### Reproduce the Dataset & Notebook

1. Download `PS_20174392719_1491204439457_log.csv` from Kaggle into `data/` (see [data/README.md](data/README.md)).
2. Generate the reproducible 250,000-row time-ordered sample:
   ```bash
   python src/sample_data.py
   ```
3. Run the full EDA, feature engineering, hyperparameter tuning, and threshold analysis notebook:
   ```bash
   jupyter nbconvert --to notebook --execute --inplace notebooks/notebook.ipynb
   ```

---

## 3. EDA & Feature Engineering

### Key EDA Findings
- **Zero missing values** across all 11 raw columns.
- **Extreme imbalance:** `249,673` legitimate (`99.8692%`) vs. `327` fraudulent (`0.1308%`) — ratio `763.5:1`.
- **Fraud concentrates by type:** Fraud occurs *exclusively* in `TRANSFER` (`177` cases, `0.8425%`) and `CASH_OUT` (`150` cases, `0.1703%`). `CASH_IN`, `PAYMENT`, and `DEBIT` have **0** fraud cases.
- **Amount skew:** Fraudulent transactions are much larger than legitimate ones (median **`$382,961`** vs. **`$75,651`**).

### Engineered Domain Features

| Feature | Formula | Fraud Signal |
| :--- | :--- | :--- |
| `balance_diff_orig` | `oldbalanceOrg - newbalanceOrig` | Measures exact debit from sender; fraud often drains balances completely. |
| `balance_diff_dest` | `newbalanceDest - oldbalanceDest` | Tracks receiver balance change; mule accounts frequently show anomalous/zero updates. |
| `error_balance_orig` | `balance_diff_orig - amount` | Top feature importance; catches accounting mismatches between balance delta and stated amount. |
| `is_emptied_account` | `((newbalanceOrig == 0) & (oldbalanceOrg > 0)).astype(int)` | Binary flag for full account-takeover drains. |
| `hour_of_day` | `step % 24` | Captures cyclical 24-hour temporal patterns. |

### Diagnostic Visuals

![Fraud Count and Rate by Transaction Type](images/fraud_by_type.svg)

![Log-Scale Amount Distribution: Fraud vs. Legitimate](images/amount_distribution.svg)

![Precision-Recall Curve Comparison](images/pr_curve_comparison.svg)

---

## 4. Model Selection & Tuning

All models were trained on the chronological training set (`150,000` rows), tuned on validation (`50,000` rows), and evaluated on the held-out chronological test set (`50,000` rows, `166` fraud cases).

| Model | Key Hyperparameters | Val ROC-AUC | Val PR-AUC | Test ROC-AUC | Test PR-AUC |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **XGBoost (Deployed)** | `n_estimators=300, max_depth=3, eta=0.05, min_child_weight=1, subsample=0.8, colsample_bytree=0.8, scale_pos_weight=1126.82` | **1.000000** | **1.000000** | 0.999997 | **0.999316** |
| **Random Forest** | `n_estimators=200, max_depth=8, min_samples_leaf=1, class_weight="balanced_subsample"` | 1.000000 | 1.000000 | 1.000000 | 1.000000 |
| **Logistic Regression** | `StandardScaler + class_weight="balanced"` (baseline) | 0.997777 | 0.650349 | 0.996302 | 0.789079 |

### Why XGBoost Was Selected for Deployment
- **Tied #1 on Validation PR-AUC (`1.000000`)**, outperforming the Logistic Regression baseline by **+0.2102 Test PR-AUC**.
- **Low-latency inference (`< 5 ms`)** and compact **`286.6 KB`** serialized `models/model.bin` footprint, ideal for lightweight container hosting on Render.
- **Zero false positives on the test set** at the validation-tuned `BLOCK` threshold (`0.9999`):
  - **Confusion Matrix:** `TN = 49,834`, `FP = 0`, `FN = 9`, `TP = 157`
  - **Precision:** `100.0%` · **Recall:** `94.58%` · **F1:** `0.9721`

> *Note:* The very high PR-AUC/ROC-AUC scores reflect PaySim's synthetic transaction generator, where fraud leaves strong deterministic balance-error signatures on `TRANSFER` and `CASH_OUT` transactions. On real-world banking data, scores are typically lower and continuous retraining + monitoring are essential.

---

## 5. Project Structure

```text
payment-fraud-detection/
├── data/
│   ├── README.md                  # Kaggle PaySim download instructions
│   ├── PS_20174392719_...log.csv  # Raw dataset (gitignored)
│   └── paysim_sample.csv          # 250K time-ordered sample (gitignored)
├── images/
│   ├── amount_distribution.svg    # Log-scale amount distribution chart
│   ├── fraud_by_type.svg          # Fraud count & rate by transaction type
│   └── pr_curve_comparison.svg    # Model PR curve comparison chart
├── models/
│   └── model.bin                  # Serialized DictVectorizer + XGBoost + thresholds (286.6 KB)
├── notebooks/
│   └── notebook.ipynb             # Executed EDA, feature engineering & tuning notebook
├── src/
│   ├── sample_data.py             # Reproducible 250K chronological sampler
│   ├── train.py                   # Production training & model export script
│   └── predict.py                 # FastAPI service (/, /health, /predict, /static, /images)
├── static/
│   ├── index.html                 # Interactive glassmorphic web UI
│   ├── styles.css                 # Adaptive Dark/Light theme & liquid-glass scrollbars
│   └── app.js                     # Live scoring, animated gauge & feature breakdown
├── test_api.py                    # Local API smoke test client
├── Dockerfile                     # Lean python:3.11-slim container image
├── .dockerignore                  # Container build exclusions
├── .gitignore                     # Git exclusions (.venv, raw CSVs, caches)
├── requirements.txt               # Python dependencies
├── PLAN.md                        # Project roadmap & leakage rules
├── ANTIGRAVITY_LOG.md             # Chronological change & verification log
└── README.md                      # Project documentation
```

---

## 6. Setup & Local Run (Virtual Environment)

### Windows (PowerShell)
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Train & export models/model.bin (requires data/paysim_sample.csv)
python src/train.py

# Start the FastAPI server + interactive Web UI
uvicorn src.predict:app --reload
```

### macOS / Linux (Bash)
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Train & export models/model.bin (requires data/paysim_sample.csv)
python src/train.py

# Start the FastAPI server + interactive Web UI
uvicorn src.predict:app --reload
```

Open `http://localhost:8000` for the interactive Web UI, or `http://localhost:8000/docs` for Swagger UI.

### Verify Locally
In a second terminal (with `.venv` activated):
```bash
python test_api.py
```

---

## 7. Docker Build & Run

Build the lean `python:3.11-slim` image and run the container locally:

```bash
docker build -t payment-fraud-api .
docker run -p 8000:8000 payment-fraud-api
```

### Verify the Container
```bash
# Health check
curl http://localhost:8000/health

# Prediction check
curl -X POST http://localhost:8000/predict \
  -H "Content-Type: application/json" \
  -d '{
    "step": 410,
    "type": "TRANSFER",
    "amount": 650000.0,
    "oldbalanceOrg": 650000.0,
    "newbalanceOrig": 0.0,
    "oldbalanceDest": 0.0,
    "newbalanceDest": 0.0
  }'

# Or run the bundled smoke test script
python test_api.py
```

---

## 8. Cloud Deployment (Render)

The `Dockerfile` binds to `${PORT:-8000}`, so it deploys cleanly to Render with zero code changes:

1. Push this repository to GitHub (ensure `models/model.bin`, `src/`, `static/`, `images/`, and `Dockerfile` are committed; raw CSVs stay ignored).
2. In the [Render Dashboard](https://dashboard.render.com/), click **New + → Web Service**.
3. Connect your GitHub repository and select **Docker** as the Runtime/Environment.
4. Keep the default **Dockerfile** path (`./Dockerfile`) and choose the **Free** (or desired) instance plan.
5. Set the **Health Check Path** to `/health`.
6. Click **Create Web Service**.

### Verify the Live Deployment

```bash
# Health check
curl https://payment-fraud-detection-y8ku.onrender.com/health

# Live prediction check
curl -X POST https://payment-fraud-detection-y8ku.onrender.com/predict \
  -H "Content-Type: application/json" \
  -d '{
    "step": 410,
    "type": "TRANSFER",
    "amount": 650000.0,
    "oldbalanceOrg": 650000.0,
    "newbalanceOrig": 0.0,
    "oldbalanceDest": 0.0,
    "newbalanceDest": 0.0
  }'
```

---

## 9. Author

**Ashutosh Kumar**

- GitHub: [github.com/ashuzzz151](https://github.com/ashuzzz151)
- LinkedIn: [linkedin.com/in/ashuzzz151](https://www.linkedin.com/in/ashuzzz151)
