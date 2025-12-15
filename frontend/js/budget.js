import { apiCall } from "./api.js";

document.addEventListener("DOMContentLoaded", () => {
    loadCategories();
    loadBudgets();
    document.getElementById('start_date').valueAsDate = new Date();
});

const form = document.getElementById("addBudgetForm");
form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const data = {
        category_id: document.getElementById("category").value,
        amount: parseFloat(document.getElementById("amount").value),
        period: document.getElementById("period").value,
        start_date: document.getElementById("start_date").value
    };

    let res;
    if (editingId) {
        res = await apiCall(`/budgets/${editingId}`, "PUT", data);
    } else {
        res = await apiCall("/budgets", "POST", data);
    }

    if (res.budget) {
        alert(editingId ? "Budget updated!" : "Budget set!");
        form.reset();
        document.getElementById('start_date').valueAsDate = new Date();
        
        editingId = null;
        form.querySelector('button[type="submit"]').innerHTML = '<i class="fa-solid fa-save"></i> Save Budget';

        loadBudgets();
    } else {
        alert("Error: " + (res.message || "Unknown error"));
    }
});

async function loadCategories() {
    const res = await apiCall("/categories", "GET");
    const select = document.getElementById("category");
    if (res.categories) {
        select.innerHTML = '<option value="" style="color: black;">Select Category...</option>';
        res.categories.forEach(cat => {
            const opt = document.createElement("option");
            opt.value = cat.id;
            opt.textContent = cat.name;
            opt.style.color = "black";
            select.appendChild(opt);
        });
    }
}

async function loadBudgets() {
    const list = document.getElementById("budgetList");
    const res = await apiCall("/budgets", "GET");
    
    list.innerHTML = "";
    
    if (!res.budgets || res.budgets.length === 0) {
        list.innerHTML = '<p>No active budgets.</p>';
        return;
    }

    // For real progress bars, we would need 'spent' amount from backend.
    // Assuming backend might 'join' this or we'd calculate it.
    // For now, let's just show the limit. If backend doesn't send 'spent', we show 0%.
    
    res.budgets.forEach(b => {
        const spent = b.spent || 0; // Backend needs to provide this!
        const limit = parseFloat(b.amount);
        const percent = Math.min((spent / limit) * 100, 100);
        
        let color = '#10b981'; // Green
        if (percent > 75) color = '#f59e0b'; // Orange
        if (percent > 90) color = '#ef4444'; // Red

        const div = document.createElement("div");
        div.className = "glass-panel"; // reuse glass style but smaller
        div.style.padding = "20px";
        div.style.border = "1px solid rgba(255,255,255,0.1)";

        div.innerHTML = `
            <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
                <span style="font-weight: bold; color: white;">${b.category_name || 'Category'}</span>
                <span style="color: var(--text-secondary); text-transform: capitalize;">${b.period}</span>
            </div>
            <div style="margin-bottom: 5px; font-size: 0.9rem; color: var(--text-secondary);">
                Spent: $${spent.toFixed(2)} / $${limit.toFixed(2)}
            </div>
            <div class="progress-bar">
                <div class="progress-fill" style="width: ${percent}%; background-color: ${color};"></div>
            </div>
            <div style="margin-top: 10px; text-align: right;">
                 <button onclick="deleteBudget(${b.id})" style="background: none; border: none; color: #ef4444; cursor: pointer; font-size: 0.8rem;">
                    Delete
                </button>
            </div>
        `;
        list.appendChild(div);
    });
}

window.deleteBudget = async (id) => {
    if (confirm("Delete this budget?")) {
        await apiCall(`/budgets/${id}`, "DELETE");
        loadBudgets();
    }
};

let editingId = null;
window.editBudget = (id, catId, amount, period, startDate) => {
    document.getElementById("category").value = catId;
    document.getElementById("amount").value = amount;
    document.getElementById("period").value = period;
    document.getElementById("start_date").value = startDate;
    
    editingId = id;
    const btn = form.querySelector('button[type="submit"]');
    btn.innerHTML = '<i class="fa-solid fa-sync"></i> Update Budget';
    form.scrollIntoView({ behavior: 'smooth' });
};

window.logout = function () {
    localStorage.removeItem("token");
    window.location.href = "index.html";
}
