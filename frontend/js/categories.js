import { apiCall, requireAuth } from "./api.js";
import { escapeHtml, renderEmptyState } from "./utils.js";

if (!requireAuth()) {
  throw new Error("Redirecting to login");
}

let editingId = null;

const form = document.getElementById("categoryForm");
const submitBtn = document.getElementById("submitCategoryBtn");
const cancelBtn = document.getElementById("cancelCategoryBtn");
const formTitle = document.getElementById("categoryFormTitle");

document.addEventListener("DOMContentLoaded", () => {
  if (cancelBtn) cancelBtn.addEventListener("click", resetFormMode);
  loadCategories();
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const data = {
    name: document.getElementById("catName").value.trim(),
    keywords: document.getElementById("catKeywords").value.trim(),
  };

  if (!data.name) {
    window.showToast("Category name is required.", "warning");
    return;
  }

  submitBtn.disabled = true;
  const res = editingId
    ? await apiCall(`/categories/${editingId}`, "PUT", data)
    : await apiCall("/categories", "POST", data);
  submitBtn.disabled = false;

  if (res && !res.error && res.category) {
    window.showToast(
      editingId ? "Category updated." : "Category created.",
      "success"
    );
    resetFormMode();
    loadCategories();
  } else {
    window.showToast(res.message || "Could not save category.", "error");
  }
});

function resetFormMode() {
  editingId = null;
  form.reset();
  submitBtn.innerHTML = '<i class="fa-solid fa-plus"></i> Save Category';
  if (cancelBtn) cancelBtn.classList.add("hidden");
  if (formTitle) formTitle.innerHTML = '<i class="fa-solid fa-plus-circle"></i> Add Custom Category';
}

async function loadCategories() {
  const list = document.getElementById("categoryList");
  const res = await apiCall("/categories", "GET");

  if (!res || res.error) {
    list.innerHTML = `<tr><td colspan="4">${renderEmptyState(
      "fa-solid fa-circle-exclamation",
      "Could not load categories",
      res?.message || "Please try again."
    )}</td></tr>`;
    return;
  }

  const categories = Array.isArray(res.categories) ? res.categories : [];
  if (categories.length === 0) {
    list.innerHTML = `<tr><td colspan="4">${renderEmptyState(
      "fa-solid fa-tags",
      "No categories yet",
      "Add custom categories with keywords to auto-tag your transactions."
    )}</td></tr>`;
    return;
  }

  list.innerHTML = "";
  categories.forEach((cat) => {
    const isGlobal = cat.user_id === null || cat.user_id === undefined;
    const tr = document.createElement("tr");

    tr.innerHTML = `
      <td><strong>${escapeHtml(cat.name)}</strong></td>
      <td>${
        cat.keywords
          ? escapeHtml(cat.keywords)
          : '<span style="color: var(--text-muted);">None</span>'
      }</td>
      <td><span class="badge">${isGlobal ? "Default" : "Custom"}</span></td>
      <td class="actions-cell">
        ${
          isGlobal
            ? '<span style="font-size: var(--font-xs); color: var(--text-muted);">Built-in</span>'
            : `
              <button type="button" class="btn-icon btn-edit" data-action="edit" aria-label="Edit category">
                <i class="fa-solid fa-pen"></i>
              </button>
              <button type="button" class="btn-icon btn-delete" data-action="delete" aria-label="Delete category">
                <i class="fa-solid fa-trash"></i>
              </button>
            `
        }
      </td>
    `;

    if (!isGlobal) {
      tr.querySelector('[data-action="edit"]').addEventListener("click", () => startEdit(cat));
      tr.querySelector('[data-action="delete"]').addEventListener("click", () => deleteCategory(cat.id));
    }

    list.appendChild(tr);
  });
}

function startEdit(cat) {
  editingId = cat.id;
  document.getElementById("catName").value = cat.name || "";
  document.getElementById("catKeywords").value = cat.keywords || "";
  submitBtn.innerHTML = '<i class="fa-solid fa-sync"></i> Update Category';
  if (cancelBtn) cancelBtn.classList.remove("hidden");
  if (formTitle) formTitle.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> Edit Category';
  form.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function deleteCategory(id) {
  if (!confirm("Delete this custom category?")) return;
  const res = await apiCall(`/categories/${id}`, "DELETE");
  if (res && !res.error) {
    window.showToast("Category deleted.", "success");
    if (editingId === id) resetFormMode();
    loadCategories();
  } else {
    window.showToast(res.message || "Could not delete category.", "error");
  }
}
