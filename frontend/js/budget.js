import { apiCall, requireAuth } from "./api.js";
import {
  formatCurrency,
  formatDateTime,
  toInputDate,
  escapeHtml,
  renderEmptyState,
} from "./utils.js";

if (!requireAuth()) {
  throw new Error("Redirecting to login");
}

let editingId = null;
let categoryMap = {};

const form = document.getElementById("addBudgetForm");
const submitBtn = document.getElementById("submitBudgetBtn");
const cancelBtn = document.getElementById("cancelBudgetBtn");
const formTitle = document.getElementById("budgetFormTitle");

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("start_date").value = toInputDate(new Date());
  if (cancelBtn) cancelBtn.addEventListener("click", resetFormMode);
  loadCategories().then(() => {
    loadBudgets();
    loadAlerts();
  });
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const data = {
    category_id: document.getElementById("category").value,
    amount: parseFloat(document.getElementById("amount").value),
    period: document.getElementById("period").value,
    start_date: document.getElementById("start_date").value,
    end_date: document.getElementById("end_date")?.value || null,
    threshold_percent: parseInt(document.getElementById("threshold_percent")?.value || "90", 10),
    recurring: true,
  };

  if (!data.category_id) {
    window.showToast("Please select a category.", "warning");
    return;
  }
  if (!Number.isFinite(data.amount) || data.amount <= 0) {
    window.showToast("Budget limit must be greater than 0.", "warning");
    return;
  }

  submitBtn.disabled = true;
  const res = editingId
    ? await apiCall(`/budgets/${editingId}`, "PUT", data)
    : await apiCall("/budgets", "POST", data);
  submitBtn.disabled = false;

  if (res && !res.error && res.budget) {
    window.showToast(editingId ? "Budget updated." : "Budget created.", "success");
    resetFormMode();
    loadBudgets();
    loadAlerts();
  } else {
    window.showToast(res.message || "Could not save budget.", "error");
  }
});

function resetFormMode() {
  editingId = null;
  form.reset();
  document.getElementById("start_date").value = toInputDate(new Date());
  const thresholdEl = document.getElementById("threshold_percent");
  if (thresholdEl) thresholdEl.value = "90";
  submitBtn.innerHTML = '<i class="fa-solid fa-save"></i> Save Budget';
  if (cancelBtn) cancelBtn.classList.add("hidden");
  if (formTitle) formTitle.innerHTML = '<i class="fa-solid fa-plus-circle"></i> Set New Budget';
}

async function loadCategories() {
  const res = await apiCall("/categories", "GET");
  const select = document.getElementById("category");
  const categories = res && !res.error && Array.isArray(res.categories) ? res.categories : [];

  categoryMap = {};
  select.innerHTML = '<option value="">Select Category...</option>';
  categories.forEach((cat) => {
    categoryMap[cat.id] = cat.name;
    const opt = document.createElement("option");
    opt.value = cat.id;
    opt.textContent = cat.name;
    select.appendChild(opt);
  });
}

async function loadBudgets() {
  const list = document.getElementById("budgetList");
  const [budgetsRes, compareRes] = await Promise.all([
    apiCall("/budgets", "GET"),
    apiCall("/reports/budgets", "GET"),
  ]);

  if (!budgetsRes || budgetsRes.error) {
    list.innerHTML = renderEmptyState(
      "fa-solid fa-circle-exclamation",
      "Could not load budgets",
      budgetsRes?.message || "Please try again."
    );
    return;
  }

  const budgets = Array.isArray(budgetsRes.budgets) ? budgetsRes.budgets : [];
  if (budgets.length === 0) {
    list.innerHTML = renderEmptyState(
      "fa-solid fa-chart-pie",
      "No active budgets",
      "Set a monthly or weekly spending limit above to track your progress."
    );
    return;
  }

  // Build lookup of actual spent amounts from /reports/budgets
  const spentMap = {};
  if (compareRes && !compareRes.error && Array.isArray(compareRes.results)) {
    compareRes.results.forEach((r) => {
      if (r.budget && r.budget.id !== undefined) {
        spentMap[r.budget.id] = Number(r.spent || 0);
      }
    });
  }

  list.innerHTML = "";
  budgets.forEach((b) => {
    const spent = spentMap[b.id] !== undefined ? spentMap[b.id] : Number(b.spent || 0);
    const limit = Number(b.amount || 0);
    const remaining = limit - spent;
    const rawPercent = limit > 0 ? (spent / limit) * 100 : 0;
    const barPercent = Math.min(rawPercent, 100);
    const threshold = Number(b.threshold_percent || 90);

    let color = "#059669";
    let statusBadge = '<span class="badge badge-income">On Track</span>';
    if (rawPercent >= 100) {
      color = "#dc2626";
      statusBadge = '<span class="badge badge-expense">Exceeded</span>';
    } else if (rawPercent >= threshold) {
      color = "#d97706";
      statusBadge = '<span class="badge badge-warning">Near Limit</span>';
    }

    const catName = b.category_name || categoryMap[b.category_id] || "Category";
    const card = document.createElement("div");
    card.className = "budget-card";

    card.innerHTML = `
      <div class="budget-card-header">
        <span class="budget-card-title">${escapeHtml(catName)}</span>
        <span class="budget-card-period">${escapeHtml(b.period)}</span>
      </div>
      <div class="budget-card-meta">
        ${formatCurrency(spent)} spent of ${formatCurrency(limit)} (${rawPercent.toFixed(0)}%)
      </div>
      <div class="progress-bar">
        <div class="progress-fill" style="width: ${barPercent}%; background-color: ${color};"></div>
      </div>
      <div class="budget-card-header" style="margin-top: 10px; margin-bottom: 0;">
        ${statusBadge}
        <span class="stat-sub" style="margin: 0;">${
          remaining >= 0
            ? `${formatCurrency(remaining)} left`
            : `${formatCurrency(Math.abs(remaining))} over`
        }</span>
      </div>
      <div class="budget-card-footer">
        <button type="button" data-action="edit" class="btn-icon btn-edit" aria-label="Edit budget">
          <i class="fa-solid fa-pen"></i>
        </button>
        <button type="button" data-action="delete" class="btn-icon btn-delete" aria-label="Delete budget">
          <i class="fa-solid fa-trash"></i>
        </button>
      </div>
    `;

    card.querySelector('[data-action="edit"]').addEventListener("click", () => startEdit(b));
    card.querySelector('[data-action="delete"]').addEventListener("click", () => deleteBudget(b.id));
    list.appendChild(card);
  });
}

async function loadAlerts() {
  const container = document.getElementById("budgetAlerts");
  if (!container) return;

  const res = await apiCall("/budgets/alerts", "GET");
  const alerts = res && !res.error && Array.isArray(res.alerts) ? res.alerts : [];

  if (alerts.length === 0) {
    container.innerHTML = renderEmptyState(
      "fa-solid fa-shield-halved",
      "No budget alerts",
      "You're staying within your configured budget thresholds."
    );
    return;
  }

  container.innerHTML = `
    <div class="alert-list">
      ${alerts
        .slice(0, 8)
        .map(
          (a) => `
          <div class="alert-item">
            <div>
              <div class="alert-item-title"><i class="fa-solid fa-triangle-exclamation text-expense"></i> ${escapeHtml(
                a.message || a.title || "Budget threshold alert"
              )}</div>
              ${a.percent ? `<div class="alert-item-body">${Number(a.percent).toFixed(0)}% of budget used</div>` : ""}
            </div>
            <span class="alert-item-time">${formatDateTime(a.created_at)}</span>
          </div>
        `
        )
        .join("")}
    </div>
  `;
}

function startEdit(b) {
  editingId = b.id;
  document.getElementById("category").value = b.category_id || "";
  document.getElementById("amount").value = b.amount;
  document.getElementById("period").value = b.period || "monthly";
  document.getElementById("start_date").value = toInputDate(b.start_date);
  const endEl = document.getElementById("end_date");
  if (endEl) endEl.value = toInputDate(b.end_date);
  const thresholdEl = document.getElementById("threshold_percent");
  if (thresholdEl) thresholdEl.value = b.threshold_percent || 90;

  submitBtn.innerHTML = '<i class="fa-solid fa-sync"></i> Update Budget';
  if (cancelBtn) cancelBtn.classList.remove("hidden");
  if (formTitle) formTitle.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> Edit Budget';
  form.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function deleteBudget(id) {
  if (!confirm("Delete this budget?")) return;
  const res = await apiCall(`/budgets/${id}`, "DELETE");
  if (res && !res.error) {
    window.showToast("Budget deleted.", "success");
    if (editingId === id) resetFormMode();
    loadBudgets();
    loadAlerts();
  } else {
    window.showToast(res.message || "Could not delete budget.", "error");
  }
}
