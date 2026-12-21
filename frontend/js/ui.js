// Shared UI shell, responsive mobile drawer, toast notifications, and button touch ripple motion

(function initUI() {
  const NAV_ITEMS = [
    { href: "dashboard.html", icon: "fa-solid fa-house", label: "Dashboard" },
    { href: "transactions.html", icon: "fa-solid fa-money-bill-transfer", label: "Transactions" },
    { href: "budget.html", icon: "fa-solid fa-chart-pie", label: "Budgets" },
    { href: "categories.html", icon: "fa-solid fa-tags", label: "Categories" },
    { href: "reports.html", icon: "fa-solid fa-file-invoice-dollar", label: "Reports" },
    { href: "reminders.html", icon: "fa-solid fa-bell", label: "Reminders" },
  ];

  const prefersReducedMotion = () =>
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function getCurrentPage() {
    const file = window.location.pathname.split("/").pop() || "index.html";
    return file.toLowerCase();
  }

  function escapeAttr(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // 1. Reusable App Shell (Mobile Topbar + Blue Sidebar)
  function renderAppShell() {
    const container = document.querySelector(".dashboard-container");
    if (!container) return;

    const currentPage = getCurrentPage();
    const existingTopbar = container.querySelector(".mobile-topbar");
    const existingSidebar = container.querySelector("sidebar");

    if (!existingTopbar) {
      const topbar = document.createElement("header");
      topbar.className = "mobile-topbar";
      topbar.innerHTML = `
        <div class="mobile-topbar-left">
          <button type="button" class="menu-toggle" data-menu-toggle aria-label="Open navigation menu" aria-expanded="false">
            <i class="fa-solid fa-bars"></i>
          </button>
          <a href="dashboard.html" class="mobile-brand">FinanceTracker</a>
        </div>
        <a href="reminders.html" class="menu-toggle" aria-label="Notifications and reminders">
          <i class="fa-solid fa-bell"></i>
        </a>
      `;
      container.prepend(topbar);
    }

    const navHtml = NAV_ITEMS.map((item) => {
      const isActive = currentPage === item.href.toLowerCase();
      return `
        <li>
          <a href="${escapeAttr(item.href)}" class="${isActive ? "active" : ""}" ${isActive ? 'aria-current="page"' : ""}>
            <i class="${escapeAttr(item.icon)}"></i>
            <span>${escapeAttr(item.label)}</span>
          </a>
        </li>
      `;
    }).join("");

    const sidebarInner = `
      <div class="sidebar-header">
        <a href="dashboard.html" class="sidebar-brand">FinanceTracker</a>
        <button type="button" class="sidebar-close" data-menu-close aria-label="Close navigation menu">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
      <ul class="nav-links">${navHtml}</ul>
      <div class="sidebar-footer">
        <button type="button" data-logout class="btn btn-nav-logout">
          <i class="fa-solid fa-right-from-bracket"></i>
          <span>Logout</span>
        </button>
      </div>
    `;

    if (existingSidebar) {
      existingSidebar.innerHTML = sidebarInner;
    } else {
      const sidebar = document.createElement("sidebar");
      sidebar.innerHTML = sidebarInner;
      const topbar = container.querySelector(".mobile-topbar");
      if (topbar && topbar.nextSibling) {
        container.insertBefore(sidebar, topbar.nextSibling);
      } else {
        container.prepend(sidebar);
      }
    }

    // Bind username badge if present
    const username = localStorage.getItem("username");
    const display = document.getElementById("usernameDisplay");
    if (username && display) {
      display.textContent = username;
    }

    // Bind logout
    container.querySelectorAll("[data-logout]").forEach((btn) => {
      btn.addEventListener("click", () => window.logout());
    });
  }

  // Global logout helper
  window.logout = function () {
    localStorage.removeItem("token");
    localStorage.removeItem("username");
    window.location.href = "index.html";
  };

  // 2. Toast Notifications (replaces blocking alert())
  function ensureToastContainer() {
    let el = document.getElementById("toastContainer");
    if (!el) {
      el = document.createElement("div");
      el.id = "toastContainer";
      el.className = "toast-container";
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    return el;
  }

  window.showToast = function (message, type = "info", duration = 3200) {
    const container = ensureToastContainer();
    const icons = {
      success: "fa-solid fa-circle-check",
      error: "fa-solid fa-circle-exclamation",
      warning: "fa-solid fa-triangle-exclamation",
      info: "fa-solid fa-circle-info",
    };

    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <i class="${icons[type] || icons.info}"></i>
      <span class="toast-message">${escapeAttr(message)}</span>
      <button type="button" class="toast-close" aria-label="Dismiss notification">&times;</button>
    `;

    const dismiss = () => {
      toast.classList.add("toast-out");
      toast.addEventListener("animationend", () => toast.remove(), { once: true });
      setTimeout(() => toast.remove(), 350);
    };

    toast.querySelector(".toast-close").addEventListener("click", dismiss);
    container.appendChild(toast);

    if (duration > 0) {
      setTimeout(dismiss, duration);
    }
  };

  // 3. Mobile Sidebar Drawer
  function setupDrawer() {
    const sidebar = document.querySelector("sidebar");
    if (!sidebar) return;

    const openBtn = document.querySelector("[data-menu-toggle]");
    const closeBtn = sidebar.querySelector("[data-menu-close]");
    let overlay = document.querySelector(".sidebar-overlay");

    if (!overlay) {
      overlay = document.createElement("div");
      overlay.className = "sidebar-overlay";
      document.body.appendChild(overlay);
    }

    const setOpen = (isOpen) => {
      sidebar.classList.toggle("open", isOpen);
      overlay.classList.toggle("open", isOpen);
      document.body.style.overflow = isOpen ? "hidden" : "";
      if (openBtn) {
        openBtn.setAttribute("aria-expanded", String(isOpen));
      }
    };

    if (openBtn) {
      openBtn.addEventListener("click", () => {
        setOpen(!sidebar.classList.contains("open"));
      });
    }

    if (closeBtn) {
      closeBtn.addEventListener("click", () => setOpen(false));
    }

    overlay.addEventListener("click", () => setOpen(false));

    sidebar.querySelectorAll(".nav-links a").forEach((link) => {
      link.addEventListener("click", () => {
        if (window.innerWidth <= 900) {
          setOpen(false);
        }
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && sidebar.classList.contains("open")) {
        setOpen(false);
      }
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 900 && sidebar.classList.contains("open")) {
        setOpen(false);
      }
    });
  }

  // 4. Delegated Touch / Click Ripple Motion for All Buttons
  function setupRipples() {
    document.addEventListener("pointerdown", (e) => {
      if (prefersReducedMotion()) return;

      const target = e.target.closest(".btn, .btn-icon, .menu-toggle");
      if (!target || target.disabled) return;

      const rect = target.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height);
      const ripple = document.createElement("span");
      ripple.className = "btn-ripple";
      ripple.style.width = `${size}px`;
      ripple.style.height = `${size}px`;
      ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
      ripple.style.top = `${e.clientY - rect.top - size / 2}px`;

      target.appendChild(ripple);
      ripple.addEventListener("animationend", () => ripple.remove(), {
        once: true,
      });
    });
  }

  function boot() {
    renderAppShell();
    setupDrawer();
    setupRipples();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
