"""Production training script for PaySim Payment Fraud Detection.

Trains the tuned XGBoost model + DictVectorizer using the exact feature
engineering, leakage prevention rules, and chronological split defined in
`notebooks/notebook.ipynb`, tunes decision thresholds on the validation set,
and saves the model bundle to `models/model.bin`.
"""

from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.feature_extraction import DictVectorizer
from sklearn.metrics import (
    average_precision_score,
    confusion_matrix,
    precision_recall_curve,
    roc_auc_score,
)
from xgboost import XGBClassifier

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = PROJECT_ROOT / "data" / "paysim_sample.csv"
MODEL_DIR = PROJECT_ROOT / "models"
MODEL_PATH = MODEL_DIR / "model.bin"

DROP_COLS = ["nameOrig", "nameDest", "isFlaggedFraud"]
RANDOM_STATE = 42

# Tuned XGBoost hyperparameters from notebooks/notebook.ipynb (tied #1 on Val PR-AUC = 1.0000)
XGB_PARAMS = {
    "n_estimators": 300,
    "max_depth": 3,
    "learning_rate": 0.05,
    "min_child_weight": 1,
    "subsample": 0.8,
    "colsample_bytree": 0.8,
    "eval_metric": "aucpr",
    "random_state": RANDOM_STATE,
    "n_jobs": -1,
}


def engineer_features(frame: pd.DataFrame) -> pd.DataFrame:
    """Add domain-engineered balance and temporal features."""
    out = frame.copy()
    out["balance_diff_orig"] = out["oldbalanceOrg"] - out["newbalanceOrig"]
    out["balance_diff_dest"] = out["newbalanceDest"] - out["oldbalanceDest"]
    out["error_balance_orig"] = out["balance_diff_orig"] - out["amount"]
    out["is_emptied_account"] = (
        (out["newbalanceOrig"] == 0) & (out["oldbalanceOrg"] > 0)
    ).astype(int)
    out["hour_of_day"] = out["step"] % 24
    return out


def tune_thresholds(y_val: np.ndarray, val_proba: np.ndarray) -> tuple[float, float]:
    """Tune REVIEW and BLOCK thresholds strictly on validation probabilities."""
    prec_v, rec_v, thresh_v = precision_recall_curve(y_val, val_proba)
    f1_scores = (2 * prec_v[:-1] * rec_v[:-1]) / np.maximum(
        prec_v[:-1] + rec_v[:-1], 1e-12
    )
    best_idx = int(np.argmax(f1_scores))
    block_threshold = float(thresh_v[best_idx])

    high_rec_mask = (rec_v[:-1] >= 0.90) & (thresh_v < block_threshold)
    if np.any(high_rec_mask):
        review_threshold = float(thresh_v[high_rec_mask][-1])
    else:
        review_threshold = block_threshold * 0.5

    review_threshold = round(min(review_threshold, block_threshold * 0.8), 4)
    block_threshold = round(block_threshold, 4)
    return review_threshold, block_threshold


def main() -> None:
    if not DATA_PATH.exists():
        raise FileNotFoundError(
            f"Sample dataset not found at {DATA_PATH}. Run src/sample_data.py first."
        )

    print(f"Loading sample dataset from {DATA_PATH} ...")
    df = pd.read_csv(DATA_PATH)

    # Strict leakage prevention: drop ID/flag columns before splitting
    df_clean = engineer_features(df.drop(columns=DROP_COLS))
    df_clean = df_clean.sort_values("step", kind="mergesort").reset_index(drop=True)

    # Chronological time-based split: 60% train / 20% validation / 20% test
    n_total = len(df_clean)
    train_end = int(n_total * 0.60)
    val_end = int(n_total * 0.80)

    df_train = df_clean.iloc[:train_end].copy()
    df_val = df_clean.iloc[train_end:val_end].copy()
    df_test = df_clean.iloc[val_end:].copy()

    assert df_train["step"].max() <= df_val["step"].min(), "Time leakage: train -> val"
    assert df_val["step"].max() <= df_test["step"].min(), "Time leakage: val -> test"

    y_train = df_train["isFraud"].values
    y_val = df_val["isFraud"].values
    y_test = df_test["isFraud"].values

    feature_cols = [c for c in df_clean.columns if c != "isFraud"]

    # Fit DictVectorizer ONLY on the training set
    dv = DictVectorizer(sparse=False)
    X_train = dv.fit_transform(df_train[feature_cols].to_dict(orient="records"))
    X_val = dv.transform(df_val[feature_cols].to_dict(orient="records"))
    X_test = dv.transform(df_test[feature_cols].to_dict(orient="records"))

    scale_pos_weight = float((y_train == 0).sum() / (y_train == 1).sum())
    print(f"Training XGBoost (scale_pos_weight={scale_pos_weight:.2f}) ...")
    model = XGBClassifier(scale_pos_weight=scale_pos_weight, **XGB_PARAMS)
    model.fit(X_train, y_train)

    val_proba = model.predict_proba(X_val)[:, 1]
    test_proba = model.predict_proba(X_test)[:, 1]

    val_roc = roc_auc_score(y_val, val_proba)
    val_pr = average_precision_score(y_val, val_proba)
    test_roc = roc_auc_score(y_test, test_proba)
    test_pr = average_precision_score(y_test, test_proba)

    review_threshold, block_threshold = tune_thresholds(y_val, val_proba)
    test_pred = (test_proba >= block_threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_test, test_pred).ravel()

    print(f"Validation -> ROC-AUC: {val_roc:.6f} | PR-AUC: {val_pr:.6f}")
    print(f"Test       -> ROC-AUC: {test_roc:.6f} | PR-AUC: {test_pr:.6f}")
    print(f"Thresholds -> REVIEW >= {review_threshold:.4f} | BLOCK >= {block_threshold:.4f}")
    print(f"Test CM    -> TN={tn}, FP={fp}, FN={fn}, TP={tp}")

    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    bundle = {
        "model_name": "XGBoost",
        "vectorizer": dv,
        "model": model,
        "feature_cols": feature_cols,
        "review_threshold": review_threshold,
        "block_threshold": block_threshold,
        "threshold": block_threshold,
        "hyperparameters": {**XGB_PARAMS, "scale_pos_weight": round(scale_pos_weight, 4)},
        "metrics": {
            "val_roc_auc": round(float(val_roc), 6),
            "val_pr_auc": round(float(val_pr), 6),
            "test_roc_auc": round(float(test_roc), 6),
            "test_pr_auc": round(float(test_pr), 6),
        },
    }
    joblib.dump(bundle, MODEL_PATH)
    size_kb = MODEL_PATH.stat().st_size / 1024
    print(f"Saved model bundle to {MODEL_PATH} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
