"""FastAPI inference service for real-time PaySim Payment Fraud Detection."""

from pathlib import Path
from typing import Literal
import joblib
from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

PROJECT_ROOT = Path(__file__).resolve().parent.parent
MODEL_PATH = PROJECT_ROOT / "models" / "model.bin"
STATIC_DIR = PROJECT_ROOT / "static"
IMAGES_DIR = PROJECT_ROOT / "images"

TransactionType = Literal["CASH_IN", "CASH_OUT", "DEBIT", "PAYMENT", "TRANSFER"]


class TransactionRequest(BaseModel):
    step: int = Field(..., ge=1, description="Simulation hour step (>= 1)")
    type: TransactionType = Field(..., description="Transaction type")
    amount: float = Field(..., ge=0.0, description="Transaction amount in USD")
    oldbalanceOrg: float = Field(..., ge=0.0, description="Origin balance before txn")
    newbalanceOrig: float = Field(..., ge=0.0, description="Origin balance after txn")
    oldbalanceDest: float = Field(..., ge=0.0, description="Destination balance before txn")
    newbalanceDest: float = Field(..., ge=0.0, description="Destination balance after txn")


class PredictionResponse(BaseModel):
    fraud_probability: float
    is_fraud: bool
    risk_tier: Literal["APPROVE", "REVIEW", "BLOCK"]
    threshold_used: float


def load_model_bundle(path: Path = MODEL_PATH) -> dict:
    if not path.exists():
        raise FileNotFoundError(
            f"Model bundle not found at {path}. Run `python src/train.py` first."
        )
    return joblib.load(path)


bundle = load_model_bundle()
dv = bundle["vectorizer"]
model = bundle["model"]
review_threshold = float(bundle["review_threshold"])
block_threshold = float(bundle["block_threshold"])

app = FastAPI(
    title="Payment Fraud Detection API",
    description="Real-time fraud scoring API powered by tuned XGBoost (ML Zoomcamp Capstone 1).",
    version="1.0.0",
)

if STATIC_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

if IMAGES_DIR.exists():
    app.mount("/images", StaticFiles(directory=str(IMAGES_DIR)), name="images")


def build_feature_dict(tx: TransactionRequest) -> dict:
    """Compute the exact engineered features used during training."""
    balance_diff_orig = tx.oldbalanceOrg - tx.newbalanceOrig
    balance_diff_dest = tx.newbalanceDest - tx.oldbalanceDest
    error_balance_orig = balance_diff_orig - tx.amount
    is_emptied_account = int((tx.newbalanceOrig == 0) and (tx.oldbalanceOrg > 0))
    hour_of_day = tx.step % 24

    return {
        "step": tx.step,
        "type": tx.type,
        "amount": tx.amount,
        "oldbalanceOrg": tx.oldbalanceOrg,
        "newbalanceOrig": tx.newbalanceOrig,
        "oldbalanceDest": tx.oldbalanceDest,
        "newbalanceDest": tx.newbalanceDest,
        "balance_diff_orig": balance_diff_orig,
        "balance_diff_dest": balance_diff_dest,
        "error_balance_orig": error_balance_orig,
        "is_emptied_account": is_emptied_account,
        "hour_of_day": hour_of_day,
    }


@app.get("/", include_in_schema=False)
def serve_index():
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.post("/predict", response_model=PredictionResponse)
def predict(tx: TransactionRequest) -> PredictionResponse:
    features = build_feature_dict(tx)
    X = dv.transform([features])
    prob = float(model.predict_proba(X)[0, 1])

    if prob >= block_threshold:
        risk_tier = "BLOCK"
    elif prob >= review_threshold:
        risk_tier = "REVIEW"
    else:
        risk_tier = "APPROVE"

    is_fraud = bool(prob >= block_threshold)

    return PredictionResponse(
        fraud_probability=round(prob, 6),
        is_fraud=is_fraud,
        risk_tier=risk_tier,
        threshold_used=block_threshold,
    )
