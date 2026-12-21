import { apiCall, requireAuth } from "./api.js";
import {
  formatCurrency,
  formatDate,
  escapeHtml,
  getDateRangePreset,
  buildQueryString,
  renderEmptyState,
} from "./utils.js";

if (!requireAuth()) {
  throw new Error("Redirecting to login");
}

document.addEventListener("DOMContentLoaded", () => {
  const monthLabel = new Date().toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
  const periodBadge = document.getElementById("currentMonthLabel");
  if (periodBadge) periodBadge.textContent = monthLabel;

  loadDashboard();
});

async function loadDashboard() {
  const { startDate, endDate } = getDateRangePreset("this_month");

  await Promise.all([
    loadSummaryAndStatus(startDate, endDate),
    loadBudgetRemaining(),
    loadTopCategories(startDate, endDate),
    loadRecentActivity(),
  ]);
}

async function loadSummaryAndStatus(startDate, endDate) {
  const rangeQS = buildQueryString({ startDate, endDate });
  const res = await apiCall(`/reports/overview${rangeQS}`, "GET");
  const statusEl = document.getElementById("statusMessage");

  if (!res || res.error) {
    if (statusEl) {
      statusEl.className = "status-banner status-banner-warning";
      statusEl.innerHTML = `<p><i class="fa-solid fa-triangle-exclamation"></i> ${escapeHtml(
        res?.message || "Could not load monthly summary."
      )}</p>`;
    }
    return;
  }

  const income = Number(res.total_income || 0);
  const expenses = Number(res.total_expense || 0);
  const balance = income - expenses;

  document.getElementById("income").textContent = formatCurrency(income);
  document.getElementById("expenses").textContent = formatCurrency(expenses);
  const savingsEl = document.getElementById("savings");
  savingsEl.textContent = formatCurrency(balance);
  savingsEl.className = `stat-value ${balance >= 0 ? "text-income" : "text-expense"}`;

  const savingsRateEl = document.getElementById("savingsRate");
  const rate = income > 0 ? (balance / income) * 100 : null;
  if (savingsRateEl) {
    savingsRateEl.textContent =
      rate !== null ? `Savings rate: ${rate.toFixed(1)}%` : "Add income to track savings rate";
  }

  if (statusEl) {
    if (income === 0 && expenses === 0) {
      statusEl.className = "status-banner";
      statusEl.innerHTML =
        '<p><i class="fa-solid fa-circle-info"></i> No transactions recorded this month yet. Add your first income or expense to start tracking.</p>';
    } else if (balance > 0) {
      statusEl.className = "status-banner status-banner-success";
      statusEl.innerHTML = `<p><i class="fa-solid fa-circle-check"></i> On track this month! You have saved <strong>${formatCurrency(
        balance
      )}</strong>${rate !== null ? ` (${rate.toFixed(1)}% of income)` : ""}.</p>`;
    } else if (balance === 0) {
      statusEl.className = "status-banner status-banner-warning";
      statusEl.innerHTML =
        '<p><i class="fa-solid fa-scale-balanced"></i> You are breaking even this month — expenses match your income.</p>';
    } else {
      statusEl.className = "status-banner status-banner-danger";
      statusEl.innerHTML = `<p><i class="fa-solid fa-triangle-exclamation"></i> Spending alert: your expenses exceed your income by <strong>${formatCurrency(
        Math.abs(balance)
      )}</strong> this month.</p>`;
    }
  }
}

async function loadBudgetRemaining() {
  const widget = document.getElementById("remainingWidget");
  const sub = document.getElementById("remainingSub");
  const res = await apiCall("/reports/budgets", "GET");

  if (!res || res.error || !Array.isArray(res.results) || res.results.length === 0) {
    widget.textContent = "$0.00";
    if (sub) sub.textContent = "No active budgets set";
    return;
  }

  let totalLimit = 0;
  let totalSpent = 0;
  res.results.forEach((item) => {
    totalLimit += Number(item.budget?.amount || 0);
    totalSpent += Number(item.spent || 0);
  });

  const remaining = totalLimit - totalSpent;
  widget.textContent = formatCurrency(remaining);
  widget.className = `stat-value ${remaining >= 0 ? "" : "text-expense"}`;
  if (sub) {
    sub.textContent = `${formatCurrency(totalSpent)} spent of ${formatCurrency(totalLimit)}`;
  }
}

async function loadTopCategories(startDate, endDate) {
  const container = document.getElementById("topCategories");
  if (!container) return;

  const qs = buildQueryString({ type: "expense", startDate, endDate });
  const res = await apiCall(`/reports/categories${qs}`, "GET");
  const items = res && !res.error && Array.isArray(res.breakdown) ? res.breakdown.slice(0, 3) : [];

  if (items.length === 0) {
    container.innerHTML = renderEmptyState(
      "fa-solid fa-chart-pie",
      "No spending data yet",
      "Your top 3 expense categories for this month will appear here."
    );
    return;
  }

  const maxTotal = Math.max(...items.map((i) => Number(i.total || 0)), 1);
  const grandTotal = items.reduce((sum, i) => sum + Number(i.total || 0), 0);

  container.innerHTML = `
    <div class="category-breakdown-list">
      ${items
        .map((item) => {
          const val = Number(item.total || 0);
          const pct = Math.min((val / maxTotal) * 100, 100);
          const share = grandTotal > 0 ? ((val / grandTotal) * 100).toFixed(0) : "0";
          return `
            <div class="category-breakdown-row">
              <div class="category-breakdown-meta">
                <span>${escapeHtml(item.category)}</span>
                <span>${formatCurrency(val)} <span class="badge">${share}%</span></span>
              </div>
              <div class="progress-bar">
                <div class="progress-fill" style="width: ${pct}%; background-color: var(--primary-color);"></div>
              </div>
            </div>
          `;
        })
        .join("")}
    </div>
  `;
}

async function loadRecentActivity() {
  const container = document.getElementById("recentActivity");
  if (!container) return;

  const res = await apiCall("/transactions", "GET");
  const transactions = res && !res.error && Array.isArray(res.transactions) ? res.transactions : [];

  if (transactions.length === 0) {
    container.innerHTML = renderEmptyState(
      "fa-solid fa-receipt",
      "No recent activity",
      "Transactions you add will show up right here."
    );
    return;
  }

  const recent = transactions.slice(0, 5);
  container.innerHTML = `
    <div class="activity-list">
      ${recent
        .map((trx) => {
          const isIncome = trx.type === "income";
          const icon = isIncome
            ? '<i class="fa-solid fa-arrow-trend-up text-income"></i>'
            : '<i class="fa-solid fa-arrow-trend-down text-expense"></i>';
          const amountClass = isIncome ? "text-income" : "text-expense";
          const sign = isIncome ? "+" : "-";
          const label = trx.description || trx.category_name || (isIncome ? "Income" : "Expense");
          return `
            <div class="activity-item">
              <div class="activity-item-left">
                <div class="activity-icon">${icon}</div>
                <div style="min-width: 0;">
                  <div class="activity-desc">${escapeHtml(label)}</div>
                  <div class="activity-date">${formatDate(trx.date)}${
            trx.category_name ? ` · ${escapeHtml(trx.category_name)}` : ""
          }</div>
                </div>
              </div>
              <div class="activity-amount ${amountClass}">
                ${sign}${formatCurrency(trx.amount)}
              </div>
            </div>
          `;
        })
        .join("")}
    </div>
  `;
}
