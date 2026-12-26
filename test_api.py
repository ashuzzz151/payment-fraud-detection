"""Quick smoke test client for the local Payment Fraud Detection FastAPI service."""

import json
import sys
import requests

BASE_URL = "http://localhost:8000"

SAMPLE_TRANSACTIONS = [
    (
        "Legitimate PAYMENT",
        {
            "step": 145,
            "type": "PAYMENT",
            "amount": 4250.50,
            "oldbalanceOrg": 48200.00,
            "newbalanceOrig": 43949.50,
            "oldbalanceDest": 0.00,
            "newbalanceDest": 0.00,
        },
    ),
    (
        "Suspicious TRANSFER (empties origin account)",
        {
            "step": 410,
            "type": "TRANSFER",
            "amount": 650000.00,
            "oldbalanceOrg": 650000.00,
            "newbalanceOrig": 0.00,
            "oldbalanceDest": 0.00,
            "newbalanceDest": 0.00,
        },
    ),
]


def main() -> None:
    health_resp = requests.get(f"{BASE_URL}/health", timeout=10)
    print(f"GET /health -> HTTP {health_resp.status_code}: {health_resp.json()}")
    if health_resp.status_code != 200:
        sys.exit(1)

    for label, payload in SAMPLE_TRANSACTIONS:
        resp = requests.post(f"{BASE_URL}/predict", json=payload, timeout=10)
        print(f"\nPOST /predict ({label}) -> HTTP {resp.status_code}")
        print(json.dumps(resp.json(), indent=2))
        if resp.status_code != 200:
            sys.exit(1)

    print("\nAll API smoke tests passed (HTTP 200).")


if __name__ == "__main__":
    main()
