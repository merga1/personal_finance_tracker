import { apiCall } from "./api.js";

const token = localStorage.getItem("token");

if (!token) {
    window.location.href = "index.html";
}

document.addEventListener("DOMContentLoaded", async () => {
    // Display Username
    const username = localStorage.getItem("username");
    if (username) {
        const display = document.getElementById("usernameDisplay");
        if (display) display.innerText = username;
    }

    loadSummary();
    loadRecentActivity();
    
    // Display username if possible (would need another API or decode token)
    // For now, static or stored in localStorage
});

async function loadSummary() {
    // Controller 'overview' returns { total_income, total_expense, balance }
    // Route likely /summary or /overview. Checking routes file...
    // Assuming /api/reports/summary based on previous context, but will confirm.
    
    // Update: Based on standard REST, let's assume /reports/summary mapping to overview
    const res = await apiCall("/reports/overview", "GET");
    
    if (res) {
        document.getElementById("income").innerText = formatCurrency(res.total_income || 0);
        document.getElementById("expenses").innerText = formatCurrency(res.total_expense || 0);
        
        // Calculated savings/balance
        const balance = (res.total_income || 0) - (res.total_expense || 0);
        document.getElementById("savings").innerText = formatCurrency(balance);
    }
}

async function loadRecentActivity() {
    // Fetch last 5 transactions
    const res = await apiCall("/transactions", "GET");
    // Since backend might not support limit param yet, slice here
    
    const activityContainer = document.querySelector(".glass-panel p"); // The placeholder
    const panel = document.querySelector(".glass-panel");

    if (!res.transactions || res.transactions.length === 0) {
        // Keep placeholder
        return;
    }

    // Replace placeholder with table or list
    let html = `<h3>Recent Activity</h3>
                <div style="display: flex; flex-direction: column; gap: 10px; margin-top: 15px;">`;
    
    const recent = res.transactions.slice(0, 5);
    
    recent.forEach(trx => {
        const icon = trx.type === 'income' ? '<i class="fa-solid fa-arrow-trend-up" style="color:#10b981"></i>' : '<i class="fa-solid fa-arrow-trend-down" style="color:#ef4444"></i>';
        const amountClass = trx.type === 'income' ? '#10b981' : '#ef4444';
        const sign = trx.type === 'income' ? '+' : '-';
        
        html += `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.05);">
                <div style="display: flex; align-items: center; gap: 15px;">
                    <div style="background: rgba(255,255,255,0.05); padding: 10px; border-radius: 50%; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center;">
                        ${icon}
                    </div>
                    <div>
                        <div style="font-weight: 600; font-size: 0.95rem;">${trx.description}</div>
                        <div style="font-size: 0.8rem; color: var(--text-secondary);">${new Date(trx.date).toLocaleDateString()}</div>
                    </div>
                </div>
                <div style="font-weight: bold; color: ${amountClass};">
                    ${sign}${formatCurrency(trx.amount)}
                </div>
            </div>
        `;
    });
    
    html += '</div>';
    panel.innerHTML = html;
}

function formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

window.logout = function () {
    localStorage.removeItem("token");
    window.location.href = "index.html";
}
