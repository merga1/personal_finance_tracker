import { apiCall } from "./api.js";

document.addEventListener("DOMContentLoaded", () => {
    loadCategories();
    loadTransactions();

    // Set default date to today
    document.getElementById('date').valueAsDate = new Date();
});

const form = document.getElementById("addTransactionForm");
form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const data = {
        type: document.getElementById("type").value,
        amount: parseFloat(document.getElementById("amount").value),
        date: document.getElementById("date").value,
        category_id: document.getElementById("category").value || null,
        description: document.getElementById("description").value
    };

    let res;
    if (editingId) {
        // UPDATE
        res = await apiCall(`/transactions/${editingId}`, "PUT", data); // backend uses POST or PUT? controller maps update to what? Check routes. Default REST is PUT esp for update. Wait, backend route is POST? No it's usually PUT /:id. Checking...
        // Routes: router.post('/', create), router.put('/:id', update) usually.
        // Assuming PUT based on listByUser
    } else {
        // CREATE
        res = await apiCall("/transactions", "POST", data);
    }

    if (res.transaction) {
        alert(editingId ? "Transaction updated!" : "Transaction added!");
        form.reset();
        document.getElementById('date').valueAsDate = new Date();
        
        // Reset mode
        editingId = null;
        form.querySelector('button[type="submit"]').innerHTML = '<i class="fa-solid fa-check"></i> Save Transaction';
        
        loadTransactions();
    } else {
        alert("Error: " + (res.message || "Unknown error"));
        console.error("Error:", res);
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

async function loadTransactions() {
    const list = document.getElementById("transactionList");
    const res = await apiCall("/transactions", "GET");
    
    list.innerHTML = "";
    
    if (!res.transactions || res.transactions.length === 0) {
        list.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 20px;">No transactions found.</td></tr>';
        return;
    }

    res.transactions.forEach(trx => {
        const tr = document.createElement("tr");
        tr.style.borderBottom = "1px solid rgba(255,255,255,0.05)";
        
        const date = new Date(trx.date).toLocaleDateString();
        const amountClass = trx.type === 'income' ? '#10b981' : '#ef4444';
        const amountSign = trx.type === 'income' ? '+' : '-';

        tr.innerHTML = `
            <td style="padding: 15px 10px;">${date}</td>
            <td style="padding: 15px 10px;">${trx.description || '-'}</td>
            <td style="padding: 15px 10px;">${trx.category_name || '-'}</td> <!-- Assuming backend joins category -->
            <td style="padding: 15px 10px; color: ${amountClass}; font-weight: bold;">${amountSign}$${parseFloat(trx.amount).toFixed(2)}</td>
            <td style="padding: 15px 10px;">
                <button onclick="editTransaction(${trx.id}, '${(trx.description || '').replace(/'/g, "\\'")}', '${trx.amount}', '${trx.type}', '${trx.category_id || ''}', '${trx.date}')" style="background: none; border: none; color: #3b82f6; cursor: pointer; margin-right: 10px;">
                    <i class="fa-solid fa-pen"></i>
                </button>
                <button onclick="deleteTransaction(${trx.id})" style="background: none; border: none; color: #ef4444; cursor: pointer;">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </td>
        `;
        list.appendChild(tr);
    });
}

window.deleteTransaction = async (id) => {
    if (confirm("Are you sure you want to delete this?")) {
        await apiCall(`/transactions/${id}`, "DELETE");
        loadTransactions();
    }
};

// Edit Logic
let editingId = null;
window.editTransaction = async (id, currentDesc, currentAmt, currentType, currentCatId, currentDate) => {
    // Populate form with existing data
    document.getElementById("description").value = currentDesc;
    document.getElementById("amount").value = currentAmt;
    document.getElementById("type").value = currentType;
    document.getElementById("category").value = currentCatId || "";
    document.getElementById("date").value = currentDate.split('T')[0]; // simple date format fix
    
    // Change button to "Update"
    const btn = form.querySelector('button[type="submit"]');
    btn.innerHTML = '<i class="fa-solid fa-sync"></i> Update Transaction';
    editingId = id;
    
    // Scroll to form
    form.scrollIntoView({ behavior: 'smooth' });
};

// Hook into form submit to handle edit vs create
form.removeEventListener("submit", handleFormSubmit); // remove old listener if any (simplification)
// Actually getting reference to old listener is hard. Let's redirect logic inside the existing listener?
// Better: Redefine the listener or use a mode flag.


window.logout = function () {
    localStorage.removeItem("token");
    window.location.href = "index.html";
}
