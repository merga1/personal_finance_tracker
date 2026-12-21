import { apiCall, requireAuth } from "./api.js";
import {
  formatDateTime,
  toInputDateTime,
  escapeHtml,
  renderEmptyState,
} from "./utils.js";

if (!requireAuth()) {
  throw new Error("Redirecting to login");
}

let editingId = null;

const form = document.getElementById("reminderForm");
const submitBtn = document.getElementById("submitReminderBtn");
const cancelBtn = document.getElementById("cancelReminderBtn");
const formTitle = document.getElementById("reminderFormTitle");

document.addEventListener("DOMContentLoaded", () => {
  const defaultDate = new Date();
  defaultDate.setHours(defaultDate.getHours() + 1, 0, 0, 0);
  document.getElementById("remind_at").value = toInputDateTime(defaultDate);

  if (cancelBtn) cancelBtn.addEventListener("click", resetFormMode);
  loadReminders();
  loadNotifications();
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const title = document.getElementById("remTitle").value.trim();
  const body = document.getElementById("remBody").value.trim();
  const remindAtRaw = document.getElementById("remind_at").value;
  const repeat = document.getElementById("repeat").value;

  if (!title || !remindAtRaw) {
    window.showToast("Title and date/time are required.", "warning");
    return;
  }

  const remind_at = remindAtRaw.replace("T", " ") + ":00";

  submitBtn.disabled = true;
  // Note: Reminder.create accepts `repeat`; Reminder.update accepts column `repeat_interval`
  const payload = editingId
    ? { title, body: body || null, remind_at, repeat_interval: repeat, active: 1 }
    : { title, body: body || null, remind_at, repeat };

  const res = editingId
    ? await apiCall(`/reminders/${editingId}`, "PUT", payload)
    : await apiCall("/reminders", "POST", payload);
  submitBtn.disabled = false;

  if (res && !res.error && res.reminder) {
    window.showToast(
      editingId ? "Reminder updated." : "Reminder scheduled.",
      "success"
    );
    resetFormMode();
    loadReminders();
  } else {
    window.showToast(res.message || "Could not save reminder.", "error");
  }
});

function resetFormMode() {
  editingId = null;
  form.reset();
  const defaultDate = new Date();
  defaultDate.setHours(defaultDate.getHours() + 1, 0, 0, 0);
  document.getElementById("remind_at").value = toInputDateTime(defaultDate);
  submitBtn.innerHTML = '<i class="fa-solid fa-bell"></i> Save Reminder';
  if (cancelBtn) cancelBtn.classList.add("hidden");
  if (formTitle) formTitle.innerHTML = '<i class="fa-solid fa-plus-circle"></i> Create Reminder';
}

async function loadReminders() {
  const container = document.getElementById("reminderList");
  const res = await apiCall("/reminders", "GET");

  if (!res || res.error) {
    container.innerHTML = renderEmptyState(
      "fa-solid fa-circle-exclamation",
      "Could not load reminders",
      res?.message || "Please try again."
    );
    return;
  }

  const reminders = Array.isArray(res.reminders) ? res.reminders : [];
  if (reminders.length === 0) {
    container.innerHTML = renderEmptyState(
      "fa-solid fa-bell-slash",
      "No reminders set",
      "Schedule bill due dates or savings check-ins above."
    );
    return;
  }

  container.innerHTML = "";
  const wrap = document.createElement("div");
  wrap.className = "alert-list";

  reminders.forEach((r) => {
    const isActive = Number(r.active ?? 1) === 1;
    const item = document.createElement("div");
    item.className = "alert-item";

    item.innerHTML = `
      <div style="min-width: 0;">
        <div class="alert-item-title">
          ${escapeHtml(r.title)}
          <span class="badge ${isActive ? "badge-income" : ""}">${isActive ? "Active" : "Disabled"}</span>
          ${
            r.repeat_interval && r.repeat_interval !== "none"
              ? `<span class="badge">${escapeHtml(r.repeat_interval)}</span>`
              : ""
          }
        </div>
        ${r.body ? `<div class="alert-item-body">${escapeHtml(r.body)}</div>` : ""}
        <div class="stat-sub" style="margin-top: 4px;">
          <i class="fa-regular fa-clock"></i> ${formatDateTime(r.remind_at)}
        </div>
      </div>
      <div class="actions-cell">
        <button type="button" class="btn-icon btn-edit" data-action="edit" aria-label="Edit reminder">
          <i class="fa-solid fa-pen"></i>
        </button>
        ${
          isActive
            ? `<button type="button" class="btn-icon btn-delete" data-action="disable" aria-label="Disable reminder">
                <i class="fa-solid fa-ban"></i>
              </button>`
            : ""
        }
      </div>
    `;

    item.querySelector('[data-action="edit"]').addEventListener("click", () => startEdit(r));
    const disableBtn = item.querySelector('[data-action="disable"]');
    if (disableBtn) {
      disableBtn.addEventListener("click", () => disableReminder(r.id));
    }

    wrap.appendChild(item);
  });

  container.appendChild(wrap);
}

async function loadNotifications() {
  const container = document.getElementById("notificationList");
  const res = await apiCall("/notifications", "GET");

  if (!res || res.error) {
    container.innerHTML = renderEmptyState(
      "fa-solid fa-circle-exclamation",
      "Could not load notifications",
      res?.message || "Please try again."
    );
    return;
  }

  const notifications = Array.isArray(res.notifications) ? res.notifications : [];
  if (notifications.length === 0) {
    container.innerHTML = renderEmptyState(
      "fa-regular fa-envelope-open",
      "Inbox is empty",
      "Budget alerts, reminders, and monthly summaries will appear here."
    );
    return;
  }

  container.innerHTML = `
    <div class="alert-list">
      ${notifications
        .map(
          (n) => `
          <div class="alert-item">
            <div style="min-width: 0;">
              <div class="alert-item-title">${escapeHtml(n.title || "Notification")}</div>
              <div class="alert-item-body">${escapeHtml(n.body || "")}</div>
            </div>
            <span class="alert-item-time">${formatDateTime(n.created_at)}</span>
          </div>
        `
        )
        .join("")}
    </div>
  `;
}

function startEdit(r) {
  editingId = r.id;
  document.getElementById("remTitle").value = r.title || "";
  document.getElementById("remBody").value = r.body || "";
  document.getElementById("remind_at").value = toInputDateTime(r.remind_at);
  document.getElementById("repeat").value = r.repeat_interval || "none";
  submitBtn.innerHTML = '<i class="fa-solid fa-sync"></i> Update Reminder';
  if (cancelBtn) cancelBtn.classList.remove("hidden");
  if (formTitle) formTitle.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> Edit Reminder';
  form.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function disableReminder(id) {
  if (!confirm("Disable this reminder?")) return;
  const res = await apiCall(`/reminders/${id}`, "DELETE");
  if (res && !res.error) {
    window.showToast("Reminder disabled.", "success");
    if (editingId === id) resetFormMode();
    loadReminders();
  } else {
    window.showToast(res.message || "Could not disable reminder.", "error");
  }
}
