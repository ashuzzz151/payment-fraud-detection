// --- Theme Initialization (System Preference + localStorage) ---
const THEME_KEY = "fraudshield-theme";
const root = document.documentElement;
const themeToggle = document.getElementById("theme-toggle");

function getInitialTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === "dark" || saved === "light") return saved;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(theme) {
  root.setAttribute("data-theme", theme);
  localStorage.setItem(THEME_KEY, theme);
}

applyTheme(getInitialTheme());

themeToggle.addEventListener("click", () => {
  const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
  applyTheme(next);
});

// --- Scroll Reveal (IntersectionObserver) ---
const revealEls = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );
  revealEls.forEach((el) => observer.observe(el));
} else {
  revealEls.forEach((el) => el.classList.add("is-visible"));
}

// --- Ripple Effect on Primary Button ---
document.querySelectorAll(".ripple-btn").forEach((btn) => {
  btn.addEventListener("click", (e) => {
    const circle = document.createElement("span");
    const diameter = Math.max(btn.clientWidth, btn.clientHeight);
    const rect = btn.getBoundingClientRect();
    circle.style.width = circle.style.height = `${diameter}px`;
    circle.style.left = `${e.clientX - rect.left - diameter / 2}px`;
    circle.style.top = `${e.clientY - rect.top - diameter / 2}px`;
    circle.classList.add("ripple");
    const existing = btn.querySelector(".ripple");
    if (existing) existing.remove();
    btn.appendChild(circle);
  });
});

// --- EDA Visuals Tabs ---
const tabBtns = document.querySelectorAll(".tab-btn");
const tabPanels = document.querySelectorAll(".tab-panel");

tabBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = btn.dataset.tab;
    tabBtns.forEach((b) => {
      const isActive = b === btn;
      b.classList.toggle("active", isActive);
      b.setAttribute("aria-selected", String(isActive));
    });
    tabPanels.forEach((panel) => {
      panel.classList.toggle("active", panel.id === `tab-${target}`);
    });
  });
});

// --- Live Scorer DOM Elements ---
const form = document.getElementById("predict-form");
const submitBtn = document.getElementById("submit-btn");
const btnLabel = submitBtn.querySelector(".btn-label");
const btnSpinner = submitBtn.querySelector(".btn-spinner");
const errorBox = document.getElementById("error-box");

const emptyState = document.getElementById("empty-state");
const resultContent = document.getElementById("result-content");
const statusBadge = document.getElementById("status-badge");
const probValue = document.getElementById("prob-value");
const gaugeProgress = document.getElementById("gauge-progress");
const meterFill = document.getElementById("meter-fill");
const tierText = document.getElementById("tier-text");
const isFraudText = document.getElementById("is-fraud-text");
const thresholdText = document.getElementById("threshold-text");
const decisionNote = document.getElementById("decision-note");

const GAUGE_CIRCUMFERENCE = 2 * Math.PI * 76; // r = 76
gaugeProgress.style.strokeDasharray = `${GAUGE_CIRCUMFERENCE}`;
gaugeProgress.style.strokeDashoffset = `${GAUGE_CIRCUMFERENCE}`;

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

function formatCurrency(val) {
  const sign = val < 0 ? "-" : "";
  return `${sign}$${Math.abs(val).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getPayloadFromForm() {
  return {
    step: Number(document.getElementById("step").value),
    type: document.getElementById("type").value,
    amount: Number(document.getElementById("amount").value),
    oldbalanceOrg: Number(document.getElementById("oldbalanceOrg").value),
    newbalanceOrig: Number(document.getElementById("newbalanceOrig").value),
    oldbalanceDest: Number(document.getElementById("oldbalanceDest").value),
    newbalanceDest: Number(document.getElementById("newbalanceDest").value),
  };
}

function updateEngineeredFeatures(payload) {
  const step = Number.isFinite(payload.step) ? payload.step : 0;
  const amount = Number.isFinite(payload.amount) ? payload.amount : 0;
  const oldOrg = Number.isFinite(payload.oldbalanceOrg) ? payload.oldbalanceOrg : 0;
  const newOrg = Number.isFinite(payload.newbalanceOrig) ? payload.newbalanceOrig : 0;
  const oldDest = Number.isFinite(payload.oldbalanceDest) ? payload.oldbalanceDest : 0;
  const newDest = Number.isFinite(payload.newbalanceDest) ? payload.newbalanceDest : 0;

  const balanceDiffOrig = oldOrg - newOrg;
  const balanceDiffDest = newDest - oldDest;
  const errorBalanceOrig = balanceDiffOrig - amount;
  const isEmptied = newOrg === 0 && oldOrg > 0 ? 1 : 0;
  const hourOfDay = ((Math.floor(step) % 24) + 24) % 24;

  document.getElementById("feat-diff-orig").textContent = formatCurrency(balanceDiffOrig);
  document.getElementById("feat-diff-dest").textContent = formatCurrency(balanceDiffDest);
  document.getElementById("feat-error-orig").textContent = formatCurrency(errorBalanceOrig);
  document.getElementById("feat-emptied").textContent = isEmptied ? "1 (Yes — Emptied)" : "0 (No)";
  document.getElementById("feat-hour").textContent = `${hourOfDay}:00 (step ${step} % 24)`;
}

function applyPreset(preset) {
  Object.entries(preset).forEach(([key, value]) => {
    const field = document.getElementById(key);
    if (field) field.value = value;
  });
  updateEngineeredFeatures(preset);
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

let currentAnimFrame = null;
function animateCounter(targetPct, duration = 620) {
  if (currentAnimFrame) cancelAnimationFrame(currentAnimFrame);
  const start = performance.now();
  const initial = parseFloat(probValue.textContent) || 0;

  function step(now) {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    const value = initial + (targetPct - initial) * eased;
    probValue.textContent = `${value.toFixed(2)}%`;
    if (t < 1) {
      currentAnimFrame = requestAnimationFrame(step);
    } else {
      probValue.textContent = `${targetPct.toFixed(2)}%`;
    }
  }
  currentAnimFrame = requestAnimationFrame(step);
}

function renderResult(data) {
  const pct = Math.min(100, Math.max(0, data.fraud_probability * 100));
  const tier = data.risk_tier;

  emptyState.classList.add("hidden");
  resultContent.classList.remove("hidden");

  animateCounter(pct);

  const dashOffset = GAUGE_CIRCUMFERENCE * (1 - pct / 100);
  gaugeProgress.style.strokeDashoffset = `${dashOffset}`;
  meterFill.style.width = `${Math.max(pct, 1.5)}%`;

  tierText.textContent = tier;
  isFraudText.textContent = data.is_fraud ? "Yes" : "No";
  thresholdText.textContent = data.threshold_used.toFixed(4);

  statusBadge.textContent = tier;
  statusBadge.className = "badge";

  if (tier === "BLOCK") {
    statusBadge.classList.add("badge-block");
    gaugeProgress.style.stroke = "var(--block-bar)";
    meterFill.style.backgroundColor = "var(--block-bar)";
    decisionNote.textContent =
      "High fraud risk detected. Transaction should be blocked automatically and escalated.";
  } else if (tier === "REVIEW") {
    statusBadge.classList.add("badge-review");
    gaugeProgress.style.stroke = "var(--review-bar)";
    meterFill.style.backgroundColor = "var(--review-bar)";
    decisionNote.textContent =
      "Moderate fraud risk detected. Route transaction to manual analyst review before clearing.";
  } else {
    statusBadge.classList.add("badge-approve");
    gaugeProgress.style.stroke = "var(--approve-bar)";
    meterFill.style.backgroundColor = "var(--approve-bar)";
    decisionNote.textContent =
      "Low fraud risk detected. Safe to auto-approve based on validation-tuned thresholds.";
  }
}

// Keep engineered features updated live while typing
form.addEventListener("input", () => updateEngineeredFeatures(getPayloadFromForm()));
form.addEventListener("change", () => updateEngineeredFeatures(getPayloadFromForm()));
updateEngineeredFeatures(getPayloadFromForm());

document.getElementById("btn-legit").addEventListener("click", () => applyPreset(PRESETS.legit));
document.getElementById("btn-fraud").addEventListener("click", () => applyPreset(PRESETS.fraud));

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideError();

  const payload = getPayloadFromForm();
  updateEngineeredFeatures(payload);

  if (Object.values(payload).some((val) => typeof val === "number" && Number.isNaN(val))) {
    showError("Please enter valid numeric values for all fields.");
    return;
  }

  submitBtn.disabled = true;
  btnLabel.textContent = "Scoring transaction...";
  btnSpinner.classList.remove("hidden");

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
    btnLabel.textContent = "Analyze Transaction";
    btnSpinner.classList.add("hidden");
  }
});
