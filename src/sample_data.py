"""Create a reproducible, time-ordered 250,000-row sample of the PaySim dataset."""

from pathlib import Path
import pandas as pd

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
RAW_PATH = DATA_DIR / "PS_20174392719_1491204439457_log.csv"
SAMPLE_PATH = DATA_DIR / "paysim_sample.csv"

SAMPLE_SIZE = 250_000
RANDOM_STATE = 42


def main() -> None:
    if not RAW_PATH.exists():
        raise FileNotFoundError(
            f"Raw PaySim dataset not found at {RAW_PATH}. "
            "See data/README.md for download instructions."
        )

    print(f"Loading raw dataset from {RAW_PATH} ...")
    df = pd.read_csv(RAW_PATH)
    raw_rows = len(df)
    raw_fraud = int(df["isFraud"].sum())
    raw_rate = raw_fraud / raw_rows
    print(f"Raw dataset: {raw_rows:,} rows | Fraud: {raw_fraud:,} ({raw_rate:.4%}) | Steps: {df['step'].min()}..{df['step'].max()}")

    # Draw a reproducible sample across the full timeline, then sort strictly by time (`step`)
    # so the downstream time-based train/val/test split covers distinct chronological periods.
    sample = (
        df.sample(n=SAMPLE_SIZE, random_state=RANDOM_STATE)
        .sort_values("step", kind="mergesort")
        .reset_index(drop=True)
    )

    sample.to_csv(SAMPLE_PATH, index=False)

    sample_rows = len(sample)
    sample_fraud = int(sample["isFraud"].sum())
    sample_rate = sample_fraud / sample_rows
    print(f"Saved sample to {SAMPLE_PATH}")
    print(f"Sample dataset: {sample_rows:,} rows | Fraud: {sample_fraud:,} ({sample_rate:.4%}) | Steps: {sample['step'].min()}..{sample['step'].max()}")
    print(f"Is sorted by step: {sample['step'].is_monotonic_increasing}")


if __name__ == "__main__":
    main()
