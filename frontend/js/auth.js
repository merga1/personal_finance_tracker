import { apiCall } from "./api.js";

// REGISTER
if (document.getElementById("registerForm")) {
    document.getElementById("registerForm").addEventListener("submit", async (e) => {
        e.preventDefault();

        const data = {
            username: username.value,
            email: email.value,
            password: password.value
        };

        const res = await apiCall("/auth/register", "POST", data);

        if (res.user) {
            alert("Registration successful! Please login.");
            window.location.href = "login.html"; // go to login
        }
    });
}

// LOGIN
if (document.getElementById("loginForm")) {
    document.getElementById("loginForm").addEventListener("submit", async (e) => {
        e.preventDefault();

        const data = {
            username: username.value,
            password: password.value
        };

        const res = await apiCall("/auth/login", "POST", data);

        if (res.accessToken) {
            localStorage.setItem("token", res.accessToken);
            localStorage.setItem("username", res.user.username);
            window.location.href = "dashboard.html";
        } else {
            alert(res.message || "Login failed.");
        }
    });
}
// LOGOUT
if (document.getElementById("logoutBtn")) {
    document.getElementById("logoutBtn").addEventListener("click", async () => {
        localStorage.removeItem("token");
        window.location.href = "index.html";
    });
}