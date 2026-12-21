import { apiCall, requireAuth } from "./api.js";
import {
  formatCurrency,
  formatDate,
  toInputDate,
  escapeHtml,
  buildQueryString,
  debounce,
  renderEmptyState,
} from "./utils.js";

if (!requireAuth()) {
  throw new Error("Redirecting to login");
}

let editingId = null;
let allTransactions = [];

const form = document.getElementById("addTransactionForm");
const submitBtn = document.getElementById("submitTxBtn");
const cancelBtn = document.getElementById("cancelEditBtn");
const formTitle = document.getElementById("txFormTitle");

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("date").value = toInputDate(new Date());
  bindFilters();
  loadCategories();
  loadTransactions();
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const data = {
    type: document.getElementById("type").value,
    amount: parseFloat(document.getElementById("amount").value),
    date: document.getElementById("date").value,
    category_id: document.getElementById("category").value || null,
    description: document.getElementById("description").value.trim(),
  };

  if (!Number.isFinite(data.amount) || data.amount <= 0) {
    window.showToast("Please enter an amount greater than 0.", "warning");
    return;
  }

  submitBtn.disabled = true;
  const res = editingId
    ? await apiCall(`/transactions/${editingId}`, "PUT", data)
    : await apiCall("/transactions", "POST", data);
  submitBtn.disabled = false;

  if (res && !res.error && res.transaction) {
    window.showToast(
      editingId ? "Transaction updated." : "Transaction added.",
      "success"
    );
    resetFormMode();
    loadTransactions();
  } else {
    window.showToast(res.message || "Could not save transaction.", "error");
  }
});

if (cancelBtn) {
  cancelBtn.addEventListener("click", resetFormMode);
}

function resetFormMode() {
  editingId = null;
  form.reset();
  document.getElementById("date").value = toInputDate(new Date());
  submitBtn.innerHTML = '<i class="fa-solid fa-check"></i> Save Transaction';
  if (cancelBtn) cancelBtn.classList.add("hidden");
  if (formTitle) formTitle.innerHTML = '<i class="fa-solid fa-plus-circle"></i> Add New Transaction';
}

function bindFilters() {
  const reload = () => loadTransactions();
  ["filterType", "filterCategory", "filterStart", "filterEnd"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener("change", reload);
  });

  const searchInput = document.getElementById("filterSearch");
  if (searchInput) {
    searchInput.addEventListener(
      "input",
      debounce(() => renderTransactions(getSearchFiltered()), 150)
    );
  }

  const clearBtn = document.getElementById("clearFiltersBtn");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      document.getElementById("filterSearch").value = "";
      document.getElementById("filterType").value = "";
      document.getElementById("filterCategory").value = "";
      document.getElementById("filterStart").value = "";
      document.getElementById("filterEnd").value = "";
      loadTransactions();
    });
  }
}

async function loadCategories() {
  const res = await apiCall("/categories", "GET");
  const select = document.getElementById("category");
  const filterSelect = document.getElementById("filterCategory");
  const categories = res && !res.error && Array.isArray(res.categories) ? res.categories : [];

  select.innerHTML = '<option value="">Auto-detect (by description)</option>';
  if (filterSelect) {
    filterSelect.innerHTML = '<option value="">All Categories</option>';
  }

  categories.forEach((cat) => {
    const opt = document.createElement("option");
    opt.value = cat.id;
    opt.textContent = cat.name;
    select.appendChild(opt);

    if (filterSelect) {
      const fopt = document.createElement("option");
      fopt.value = cat.id;
      fopt.textContent = cat.name;
      filterSelect.appendChild(fopt);
    }
  });
}

async function loadTransactions() {
  const list = document.getElementById("transactionList");
  const qs = buildQueryString({
    type: document.getElementById("filterType")?.value || "",
    categoryId: document.getElementById("filterCategory")?.value || "",
    startDate: document.getElementById("filterStart")?.value || "",
    endDate: document.getElementById("filterEnd")?.value || "",
  });

  const res = await apiCall(`/transactions${qs}`, "GET");
  if (!res || res.error) {
    list.innerHTML = `<tr><td colspan="5">${renderEmptyState(
      "fa-solid fa-circle-exclamation",
      "Could not load transactions",
      res?.message || "Please check your connection."
    )}</td></tr>`;
    return;
  }

  allTransactions = Array.isArray(res.transactions) ? res.transactions : [];
  renderTransactions(getSearchFiltered());
}

function getSearchFiltered() {
  const q = (document.getElementById("filterSearch")?.value || "").trim().toLowerCase();
  if (!q) return allTransactions;
  return allTransactions.filter(
    (t) =>
      (t.description || "").toLowerCase().includes(q) ||
      (t.category_name || "").toLowerCase().includes(q)
  );
}

function renderTransactions(transactions) {
  const list = document.getElementById("transactionList");
  const summaryEl = document.getElementById("filteredSummary");

  const totalIncome = transactions
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const totalExpense = transactions
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const net = totalIncome - totalExpense;

  if (summaryEl) {
    summaryEl.innerHTML = `
      <span>Showing <strong>${transactions.length}</strong> record${transactions.length === 1 ? "" : "s"}</span>
      <span>Income: <strong class="text-income">${formatCurrency(totalIncome)}</strong></span>
      <span>Expenses: <strong class="text-expense">${formatCurrency(totalExpense)}</strong></span>
      <span>Net: <strong class="${net >= 0 ? "text-income" : "text-expense"}">${formatCurrency(net)}</strong></span>
    `;
  }

  if (transactions.length === 0) {
    list.innerHTML = `<tr><td colspan="5">${renderEmptyState(
      "fa-solid fa-receipt",
      "No transactions found",
      "Try adjusting your filters or add a new transaction above."
    )}</td></tr>`;
    return;
  }

  list.innerHTML = "";
  transactions.forEach((trx) => {
    const tr = document.createElement("tr");
    const isIncome = trx.type === "income";
    const amountClass = isIncome ? "text-income" : "text-expense";
    const amountSign = isIncome ? "+" : "-";

    tr.innerHTML = `
      <td>${formatDate(trx.date)}</td>
      <td>${escapeHtml(trx.description || "-")}</td>
      <td><span class="badge">${escapeHtml(trx.category_name || "Uncategorized")}</span></td>
      <td class="${amountClass}">${amountSign}${formatCurrency(trx.amount)}</td>
      <td class="actions-cell">
        <button type="button" class="btn-icon btn-edit" data-action="edit" aria-label="Edit transaction">
          <i class="fa-solid fa-pen"></i>
        </button>
        <button type="button" class="btn-icon btn-delete" data-action="delete" aria-label="Delete transaction">
          <i class="fa-solid fa-trash"></i>
        </button>
      </td>
    `;

    tr.querySelector('[data-action="edit"]').addEventListener("click", () => startEdit(trx));
    tr.querySelector('[data-action="delete"]').addEventListener("click", () => deleteTransaction(trx.id));
    list.appendChild(tr);
  });
}

function startEdit(trx) {
  editingId = trx.id;
  document.getElementById("type").value = trx.type || "expense";
  document.getElementById("amount").value = trx.amount;
  document.getElementById("date").value = toInputDate(trx.date);
  document.getElementById("category").value = trx.category_id || "";
  document.getElementById("description").value = trx.description || "";

  submitBtn.innerHTML = '<i class="fa-solid fa-sync"></i> Update Transaction';
  if (cancelBtn) cancelBtn.classList.remove("hidden");
  if (formTitle) formTitle.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> Edit Transaction';
  form.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function deleteTransaction(id) {
  if (!confirm("Delete this transaction?")) return;
  const res = await apiCall(`/transactions/${id}`, "DELETE");
  if (res && !res.error) {
    window.showToast("Transaction deleted.", "success");
    if (editingId === id) resetFormMode();
    loadTransactions();
  } else {
    window.showToast(res.message || "Could not delete transaction.", "error");
  }
}
