import { apiCall } from "./api.js";

document.addEventListener("DOMContentLoaded", () => {
    loadCharts();
    loadInsights();
    
    const username = localStorage.getItem("username");
    if (username && document.getElementById("usernameDisplay")) {
        document.getElementById("usernameDisplay").innerText = username;
    }
});

async function loadCharts() {
    // 1. Expense Breakdown (Pie)
    const catRes = await apiCall("/reports/categories?type=expense", "GET");
    if (catRes && catRes.breakdown) {
        const labels = catRes.breakdown.map(item => item.category);
        const data = catRes.breakdown.map(item => item.total);
        const backgroundColors = [
            '#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#6366f1'
        ]; // colors matching theme roughly

        new Chart(document.getElementById('expenseChart'), {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: backgroundColors,
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'right', labels: { color: '#e5e7eb' } }
                }
            }
        });
    }

    // 2. Trends (Line)
    const trendRes = await apiCall("/reports/timeseries?period=monthly", "GET");
    // Note: The timeseries endpoint returns data for one type. We want both.
    // Let's fetch both income and expense series.
    const incomeRes = await apiCall("/reports/timeseries?period=monthly&type=income", "GET");
    const expenseRes = await apiCall("/reports/timeseries?period=monthly&type=expense", "GET");

    if (incomeRes && expenseRes) {
        // Merge labels (periods)
        const periods = [...new Set([...incomeRes.data.map(d => d.period), ...expenseRes.data.map(d => d.period)])].sort();
        
        // Map data to periods
        const incomeData = periods.map(p => {
            const found = incomeRes.data.find(d => d.period === p);
            return found ? found.total : 0;
        });
        const expenseData = periods.map(p => {
            const found = expenseRes.data.find(d => d.period === p);
            return found ? found.total : 0;
        });

        new Chart(document.getElementById('trendChart'), {
            type: 'line',
            data: {
                labels: periods,
                datasets: [
                    {
                        label: 'Income',
                        data: incomeData,
                        borderColor: '#10b981',
                        backgroundColor: 'rgba(16, 185, 129, 0.2)',
                        tension: 0.4,
                        fill: true
                    },
                    {
                        label: 'Expenses',
                        data: expenseData,
                        borderColor: '#ef4444',
                        backgroundColor: 'rgba(239, 68, 68, 0.2)',
                        tension: 0.4,
                        fill: true
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#9ca3af' } },
                    x: { grid: { display: false }, ticks: { color: '#9ca3af' } }
                },
                plugins: {
                    legend: { labels: { color: '#e5e7eb' } }
                }
            }
        });
    }
}

async function loadInsights() {
    const res = await apiCall("/reports/insights", "GET");
    const container = document.getElementById("insightsContainer");
    
    if (res) {
        let text = "<ul style='padding-left: 20px; line-height: 1.6;'>";
        
        // Total stats
        text += `<li>Total Income: <strong style="color: #10b981;">${formatCurrency(res.total_income)}</strong></li>`;
        text += `<li>Total Expenses: <strong style="color: #ef4444;">${formatCurrency(res.total_expense)}</strong></li>`;
        
        const balance = res.total_income - res.total_expense;
        text += `<li>Net Balance: <strong style="color: ${balance >= 0 ? '#10b981' : '#ef4444'};">${formatCurrency(balance)}</strong></li>`;
        
        // Top categories
        if (res.avg_spending_per_category && res.avg_spending_per_category.length > 0) {
            text += "<li>Average Spending per Category:<ul>";
            res.avg_spending_per_category.slice(0, 3).forEach(c => {
                 text += `<li>${c.category}: ${formatCurrency(c.avg_spent)}</li>`;
            });
            text += "</ul></li>";
        }
        
        if (res.budget_adherence_percent !== null) {
            text += `<li>Overall Budget Adherence: <strong>${parseFloat(res.budget_adherence_percent).toFixed(1)}%</strong></li>`;
        }

        text += "</ul>";
        container.innerHTML = text;
    } else {
        container.innerHTML = "<p>Could not load insights.</p>";
    }
}

// Download function that handles Auth Token
window.downloadCSV = async () => {
    downloadFile("/export/transactions.csv", "transactions.csv");
};

window.downloadPDF = async () => {
    downloadFile("/export/transactions.pdf", "transactions.pdf");
};

// Helper to download with Bearer token
async function downloadFile(endpoint, filename) {
    const token = localStorage.getItem("token");
    if (!token) return alert("Please login first");

    try {
        const response = await fetch(`http://localhost:3000/api${endpoint}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) throw new Error("Export failed");

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
    } catch (err) {
        alert("Error downloading file: " + err.message);
    }
}

function formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

window.logout = function () {
    localStorage.removeItem("token");
    window.location.href = "index.html";
}
