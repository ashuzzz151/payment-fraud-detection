const form = document.getElementById("predict-form");
const submitBtn = document.getElementById("submit-btn");
const errorBox = document.getElementById("error-box");

const emptyState = document.getElementById("empty-state");
const resultContent = document.getElementById("result-content");
const statusBadge = document.getElementById("status-badge");
const probValue = document.getElementById("prob-value");
const meterFill = document.getElementById("meter-fill");
const tierText = document.getElementById("tier-text");
const isFraudText = document.getElementById("is-fraud-text");
const thresholdText = document.getElementById("threshold-text");
const decisionNote = document.getElementById("decision-note");

const PRESETS = {
  legit: {
    step: 145,
    type: "PAYMENT",
    amount: 4250.5,
    oldbalanceOrg: 48200.0,
    newbalanceOrig: 43949.5,
    oldbalanceDest: 0.0,
    newbalanceDest: 0.0,
  },
  fraud: {
    step: 410,
    type: "TRANSFER",
    amount: 650000.0,
    oldbalanceOrg: 650000.0,
    newbalanceOrig: 0.0,
    oldbalanceDest: 0.0,
    newbalanceDest: 0.0,
  },
};

function applyPreset(preset) {
  Object.entries(preset).forEach(([key, value]) => {
    const field = document.getElementById(key);
    if (field) field.value = value;
  });
  hideError();
}

function showError(message) {
  errorBox.textContent = message;
  errorBox.classList.remove("hidden");
}

function hideError() {
  errorBox.textContent = "";
  errorBox.classList.add("hidden");
}

function renderResult(data) {
  const pct = Math.min(100, Math.max(0, data.fraud_probability * 100));
  const tier = data.risk_tier;

  emptyState.classList.add("hidden");
  resultContent.classList.remove("hidden");

  probValue.textContent = `${pct.toFixed(2)}%`;
  meterFill.style.width = `${Math.max(pct, 1.5)}%`;
  tierText.textContent = tier;
  isFraudText.textContent = data.is_fraud ? "Yes" : "No";
  thresholdText.textContent = data.threshold_used.toFixed(4);

  statusBadge.textContent = tier;
  statusBadge.className = "badge";

  if (tier === "BLOCK") {
    statusBadge.classList.add("badge-block");
    meterFill.style.backgroundColor = "var(--block-bar)";
    decisionNote.textContent =
      "High fraud risk detected. Transaction should be blocked automatically and escalated.";
  } else if (tier === "REVIEW") {
    statusBadge.classList.add("badge-review");
    meterFill.style.backgroundColor = "var(--review-bar)";
    decisionNote.textContent =
      "Moderate fraud risk detected. Route transaction to manual analyst review before clearing.";
  } else {
    statusBadge.classList.add("badge-approve");
    meterFill.style.backgroundColor = "var(--approve-bar)";
    decisionNote.textContent =
      "Low fraud risk detected. Safe to auto-approve based on current validation thresholds.";
  }
}

document.getElementById("btn-legit").addEventListener("click", () => applyPreset(PRESETS.legit));
document.getElementById("btn-fraud").addEventListener("click", () => applyPreset(PRESETS.fraud));

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideError();

  const payload = {
    step: Number(document.getElementById("step").value),
    type: document.getElementById("type").value,
    amount: Number(document.getElementById("amount").value),
    oldbalanceOrg: Number(document.getElementById("oldbalanceOrg").value),
    newbalanceOrig: Number(document.getElementById("newbalanceOrig").value),
    oldbalanceDest: Number(document.getElementById("oldbalanceDest").value),
    newbalanceDest: Number(document.getElementById("newbalanceDest").value),
  };

  if (Object.values(payload).some((val) => typeof val === "number" && Number.isNaN(val))) {
    showError("Please enter valid numeric values for all fields.");
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Scoring transaction...";

  try {
    const response = await fetch("/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      let detail = `Request failed with HTTP ${response.status}.`;
      try {
        const errBody = await response.json();
        if (errBody.detail) detail = JSON.stringify(errBody.detail);
      } catch (_) {}
      throw new Error(detail);
    }

    const result = await response.json();
    renderResult(result);
  } catch (err) {
    showError(`Unable to score transaction: ${err.message}`);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Analyze Transaction";
  }
});
