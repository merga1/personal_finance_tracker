import { apiCall, requireAuth, downloadExport } from "./api.js";
import {
  formatCurrency,
  escapeHtml,
  getDateRangePreset,
  buildQueryString,
  renderEmptyState,
} from "./utils.js";

if (!requireAuth()) {
  throw new Error("Redirecting to login");
}

let expenseChartInstance = null;
let trendChartInstance = null;
let categoryMap = {};

document.addEventListener("DOMContentLoaded", () => {
  bindFilters();
  loadCategoriesMap().then(() => loadAllReports());

  document.getElementById("downloadCsvBtn")?.addEventListener("click", async () => {
    const res = await downloadExport("/export/transactions.csv", "transactions.csv");
    if (res.error) window.showToast(res.message, "error");
    else window.showToast("CSV export downloaded.", "success");
  });

  document.getElementById("downloadPdfBtn")?.addEventListener("click", async () => {
    const res = await downloadExport("/export/transactions.pdf", "transactions.pdf");
    if (res.error) window.showToast(res.message, "error");
    else window.showToast("PDF export downloaded.", "success");
  });
});

function bindFilters() {
  const presetEl = document.getElementById("reportPreset");
  const startEl = document.getElementById("reportStart");
  const endEl = document.getElementById("reportEnd");
  const periodEl = document.getElementById("reportPeriod");

  if (presetEl) {
    presetEl.addEventListener("change", () => {
      const range = getDateRangePreset(presetEl.value);
      startEl.value = range.startDate;
      endEl.value = range.endDate;
      loadAllReports();
    });
  }

  [startEl, endEl, periodEl].forEach((el) => {
    if (el) el.addEventListener("change", loadAllReports);
  });
}

async function loadCategoriesMap() {
  const res = await apiCall("/categories", "GET");
  if (res && !res.error && Array.isArray(res.categories)) {
    res.categories.forEach((c) => {
      categoryMap[c.id] = c.name;
    });
  }
}

function getFilterState() {
  return {
    startDate: document.getElementById("reportStart")?.value || "",
    endDate: document.getElementById("reportEnd")?.value || "",
    period: document.getElementById("reportPeriod")?.value || "monthly",
  };
}

async function loadAllReports() {
  const filters = getFilterState();
  await Promise.all([
    loadCharts(filters),
    loadInsights(),
    loadBudgetComparison(),
  ]);
}

async function loadCharts({ startDate, endDate, period }) {
  // 1. Expense Breakdown (Doughnut)
  const catQS = buildQueryString({ type: "expense", startDate, endDate });
  const catRes = await apiCall(`/reports/categories${catQS}`, "GET");
  const expenseCanvas = document.getElementById("expenseChart");
  const expenseEmpty = document.getElementById("expenseEmpty");

  if (expenseChartInstance) {
    expenseChartInstance.destroy();
    expenseChartInstance = null;
  }

  const breakdown =
    catRes && !catRes.error && Array.isArray(catRes.breakdown) ? catRes.breakdown : [];

  if (breakdown.length === 0) {
    expenseCanvas.classList.add("hidden");
    if (expenseEmpty) {
      expenseEmpty.classList.remove("hidden");
      expenseEmpty.innerHTML = renderEmptyState(
        "fa-solid fa-chart-pie",
        "No expenses in this range",
        "Add expenses or widen the date range to see the breakdown."
      );
    }
  } else {
    expenseCanvas.classList.remove("hidden");
    if (expenseEmpty) expenseEmpty.classList.add("hidden");

    const labels = breakdown.map((item) => item.category);
    const data = breakdown.map((item) => Number(item.total || 0));
    const backgroundColors = [
      "#4f46e5", "#059669", "#d97706", "#dc2626", "#2563eb", "#0891b2", "#64748b",
    ];

    expenseChartInstance = new Chart(expenseCanvas, {
      type: "doughnut",
      data: {
        labels,
        datasets: [
          {
            data,
            backgroundColor: backgroundColors,
            borderWidth: 2,
            borderColor: "#ffffff",
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: window.innerWidth < 640 ? "bottom" : "right",
            labels: { color: "#334155", padding: 14 },
          },
        },
      },
    });
  }

  // 2. Income vs Expense Trend (Line)
  const [incomeRes, expenseRes] = await Promise.all([
    apiCall(
      `/reports/timeseries${buildQueryString({ period, type: "income", startDate, endDate })}`,
      "GET"
    ),
    apiCall(
      `/reports/timeseries${buildQueryString({ period, type: "expense", startDate, endDate })}`,
      "GET"
    ),
  ]);

  const trendCanvas = document.getElementById("trendChart");
  const trendEmpty = document.getElementById("trendEmpty");

  if (trendChartInstance) {
    trendChartInstance.destroy();
    trendChartInstance = null;
  }

  const incomeRows =
    incomeRes && !incomeRes.error && Array.isArray(incomeRes.data) ? incomeRes.data : [];
  const expenseRows =
    expenseRes && !expenseRes.error && Array.isArray(expenseRes.data) ? expenseRes.data : [];

  const periods = [
    ...new Set([...incomeRows.map((d) => d.period), ...expenseRows.map((d) => d.period)]),
  ].sort();

  if (periods.length === 0) {
    trendCanvas.classList.add("hidden");
    if (trendEmpty) {
      trendEmpty.classList.remove("hidden");
      trendEmpty.innerHTML = renderEmptyState(
        "fa-solid fa-chart-line",
        "No trend data in this range",
        "Record income and expenses to visualize cash flow trends."
      );
    }
  } else {
    trendCanvas.classList.remove("hidden");
    if (trendEmpty) trendEmpty.classList.add("hidden");

    const incomeData = periods.map((p) => {
      const found = incomeRows.find((d) => d.period === p);
      return found ? Number(found.total) : 0;
    });
    const expenseData = periods.map((p) => {
      const found = expenseRows.find((d) => d.period === p);
      return found ? Number(found.total) : 0;
    });

    trendChartInstance = new Chart(trendCanvas, {
      type: "line",
      data: {
        labels: periods,
        datasets: [
          {
            label: "Income",
            data: incomeData,
            borderColor: "#059669",
            backgroundColor: "rgba(5, 150, 105, 0.12)",
            tension: 0.35,
            fill: true,
          },
          {
            label: "Expenses",
            data: expenseData,
            borderColor: "#dc2626",
            backgroundColor: "rgba(220, 38, 38, 0.12)",
            tension: 0.35,
            fill: true,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: "rgba(15, 23, 42, 0.08)" },
            ticks: { color: "#64748b" },
          },
          x: {
            grid: { display: false },
            ticks: { color: "#64748b" },
          },
        },
        plugins: {
          legend: { labels: { color: "#334155" } },
        },
      },
    });
  }
}

async function loadInsights() {
  const res = await apiCall("/reports/insights", "GET");
  const container = document.getElementById("insightsContainer");

  if (!res || res.error) {
    container.innerHTML = renderEmptyState(
      "fa-solid fa-circle-exclamation",
      "Could not load insights",
      res?.message || "Please try again."
    );
    return;
  }

  const income = Number(res.total_income || 0);
  const expense = Number(res.total_expense || 0);
  const balance = income - expense;
  const savingsRate = income > 0 ? ((balance / income) * 100).toFixed(1) : null;

  let html = "<ul>";
  html += `<li>Total Income: <strong class="text-income">${formatCurrency(income)}</strong></li>`;
  html += `<li>Total Expenses: <strong class="text-expense">${formatCurrency(expense)}</strong></li>`;
  html += `<li>Net Balance: <strong class="${balance >= 0 ? "text-income" : "text-expense"}">${formatCurrency(balance)}</strong>${savingsRate !== null ? ` (${savingsRate}% savings rate)` : ""}</li>`;

  if (Array.isArray(res.avg_spending_per_category) && res.avg_spending_per_category.length > 0) {
    html += "<li>Average Monthly Spending per Category:<ul>";
    res.avg_spending_per_category.slice(0, 5).forEach((c) => {
      html += `<li>${escapeHtml(c.category)}: <strong>${formatCurrency(c.avg_spent)}</strong></li>`;
    });
    html += "</ul></li>";
  }

  if (res.budget_adherence_percent !== null && res.budget_adherence_percent !== undefined) {
    html += `<li>Overall Budget Adherence: <strong>${parseFloat(res.budget_adherence_percent).toFixed(1)}%</strong></li>`;
  }

  html += "</ul>";
  container.innerHTML = html;
}

async function loadBudgetComparison() {
  const container = document.getElementById("budgetComparison");
  if (!container) return;

  const res = await apiCall("/reports/budgets", "GET");
  const results = res && !res.error && Array.isArray(res.results) ? res.results : [];

  if (results.length === 0) {
    container.innerHTML = renderEmptyState(
      "fa-solid fa-scale-balanced",
      "No budgets to compare",
      "Create budgets on the Budgets page to see planned vs. actual spending."
    );
    return;
  }

  container.innerHTML = `
    <div class="category-breakdown-list">
      ${results
        .map((r) => {
          const limit = Number(r.budget?.amount || 0);
          const spent = Number(r.spent || 0);
          const pct = Math.min(Number(r.adherence || 0), 100);
          const color = pct >= 100 ? "#dc2626" : pct >= 85 ? "#d97706" : "#059669";
          const name = categoryMap[r.budget?.category_id] || `Category #${r.budget?.category_id}`;
          return `
            <div class="category-breakdown-row">
              <div class="category-breakdown-meta">
                <span>${escapeHtml(name)} <span class="badge">${escapeHtml(r.budget?.period || "monthly")}</span></span>
                <span>${formatCurrency(spent)} / ${formatCurrency(limit)} (${Number(r.adherence || 0).toFixed(0)}%)</span>
              </div>
              <div class="progress-bar">
                <div class="progress-fill" style="width: ${pct}%; background-color: ${color};"></div>
              </div>
            </div>
          `;
        })
        .join("")}
    </div>
  `;
}
