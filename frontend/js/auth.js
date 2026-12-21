import { apiCall, getToken, clearSession } from "./api.js";

function showAuthAlert(form, message, type = "error") {
  let alertEl = form.querySelector(".form-alert");
  if (!alertEl) {
    alertEl = document.createElement("div");
    alertEl.className = "form-alert";
    form.prepend(alertEl);
  }
  alertEl.textContent = message;
  alertEl.className = `form-alert form-alert-${type}`;
}

function setupPasswordToggles() {
  document.querySelectorAll('input[type="password"]').forEach((input) => {
    if (input.parentElement.classList.contains("password-field")) return;
    const wrapper = document.createElement("div");
    wrapper.className = "password-field";
    input.parentNode.insertBefore(wrapper, input);
    wrapper.appendChild(input);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "password-toggle";
    btn.setAttribute("aria-label", "Show password");
    btn.innerHTML = '<i class="fa-regular fa-eye"></i>';
    btn.addEventListener("click", () => {
      const hidden = input.type === "password";
      input.type = hidden ? "text" : "password";
      btn.setAttribute("aria-label", hidden ? "Hide password" : "Show password");
      btn.innerHTML = hidden
        ? '<i class="fa-regular fa-eye-slash"></i>'
        : '<i class="fa-regular fa-eye"></i>';
    });
    wrapper.appendChild(btn);
  });
}

function setSubmitting(form, isLoading, loadingText) {
  const btn = form.querySelector('button[type="submit"]');
  if (!btn) return;
  if (isLoading) {
    btn.dataset.originalHtml = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${loadingText}`;
  } else {
    btn.disabled = false;
    if (btn.dataset.originalHtml) btn.innerHTML = btn.dataset.originalHtml;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  // Redirect already authenticated users away from auth pages
  const registerForm = document.getElementById("registerForm");
  const loginForm = document.getElementById("loginForm");
  if ((registerForm || loginForm) && getToken()) {
    window.location.href = "dashboard.html";
    return;
  }

  setupPasswordToggles();

  // REGISTER
  if (registerForm) {
    registerForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const usernameEl = document.getElementById("username");
      const emailEl = document.getElementById("email");
      const passwordEl = document.getElementById("password");

      const data = {
        username: usernameEl.value.trim(),
        email: emailEl.value.trim(),
        password: passwordEl.value,
      };

      if (data.password.length < 6) {
        showAuthAlert(registerForm, "Password must be at least 6 characters long.");
        return;
      }

      setSubmitting(registerForm, true, "Creating account...");
      const res = await apiCall("/auth/register", "POST", data);
      setSubmitting(registerForm, false);

      if (res && !res.error && res.user) {
        showAuthAlert(registerForm, "Account created! Redirecting to sign in...", "success");
        setTimeout(() => {
          window.location.href = "login.html";
        }, 900);
      } else {
        showAuthAlert(registerForm, res.message || "Registration failed. Please try again.");
      }
    });
  }

  // LOGIN
  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const usernameEl = document.getElementById("username");
      const passwordEl = document.getElementById("password");

      const data = {
        username: usernameEl.value.trim(),
        password: passwordEl.value,
      };

      setSubmitting(loginForm, true, "Signing in...");
      const res = await apiCall("/auth/login", "POST", data);
      setSubmitting(loginForm, false);

      if (res && !res.error && res.accessToken) {
        localStorage.setItem("token", res.accessToken);
        localStorage.setItem("username", res.user?.username || data.username);
        window.location.href = "dashboard.html";
      } else {
        showAuthAlert(loginForm, res.message || "Invalid username or password.");
      }
    });
  }

  // LOGOUT button (if present on a page)
  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      clearSession();
      window.location.href = "index.html";
    });
  }
});
