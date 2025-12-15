const pool = require('./config/db');
require('dotenv').config();

const categories = [
    { name: 'Food & Groceries', type: 'expense', keywords: 'food,grocery,lunch,dinner,coffee,restaurant,snack,meal,burger,pizza' },
    { name: 'Housing', type: 'expense', keywords: 'rent,mortgage,lease,housing' },
    { name: 'Transportation', type: 'expense', keywords: 'transport,taxi,uber,lyft,bus,train,subway,fuel,gas,parking' },
    { name: 'Utilities', type: 'expense', keywords: 'utility,electric,water,gas,internet,wifi,phone,bill' },
    { name: 'Healthcare', type: 'expense', keywords: 'health,doctor,medical,pharmacy,drug,hospital' },
    { name: 'Education', type: 'expense', keywords: 'education,tuition,book,course,school,college' },
    { name: 'Personal Care', type: 'expense', keywords: 'hair,barber,salon,cosmetic,care' },
    { name: 'Entertainment', type: 'expense', keywords: 'entertainment,movie,cinema,game,netflix,spotify,subscription,fun' },
    { name: 'Debt & Loans', type: 'expense', keywords: 'debt,loan,credit,interest' },
    { name: 'Savings', type: 'expense', keywords: 'save,deposite,invest' },
    { name: 'Insurance', type: 'expense', keywords: 'insurance,policy' },
    { name: 'Miscellaneous', type: 'expense', keywords: 'misc,etc,other' },
    { name: 'Salary', type: 'income', keywords: 'salary,paycheck,wages,payroll' },
    { name: 'Business', type: 'income', keywords: 'business,freelance,contract' },
    { name: 'Bonus', type: 'income', keywords: 'bonus,reward' },
    { name: 'Gift', type: 'income', keywords: 'gift' },
    { name: 'Investment', type: 'income', keywords: 'investment,dividend,stock,crypto' },
    { name: 'Other Income', type: 'income', keywords: 'income' }
];

async function setup() {
    try {
        console.log("Checking Schema...");
        
        // 1. Add 'type' column if not exists
        try {
            await pool.execute("ALTER TABLE categories ADD COLUMN type ENUM('income', 'expense') DEFAULT 'expense'");
            console.log("Added 'type' column.");
        } catch (e) {
            if (e.code === 'ER_DUP_FIELDNAME') {
                console.log("'type' column already exists.");
            } else {
                console.error("Error adding type column:", e.message);
            }
        }

        // 2. Add 'keywords' column if not exists (just in case)
        try {
            await pool.execute("ALTER TABLE categories ADD COLUMN keywords TEXT");
            console.log("Added 'keywords' column.");
        } catch (e) {
             if (e.code === 'ER_DUP_FIELDNAME') {
                console.log("'keywords' column already exists.");
            }
        }

        console.log("Seeding Categories...");
        for (const cat of categories) {
            // Check if exists
            const [rows] = await pool.execute("SELECT id FROM categories WHERE name = ? AND user_id IS NULL", [cat.name]);
            if (rows.length === 0) {
                await pool.execute(
                    "INSERT INTO categories (name, type, keywords, user_id) VALUES (?, ?, ?, NULL)",
                    [cat.name, cat.type, cat.keywords]
                );
                console.log(`Inserted: ${cat.name}`);
            } else {
                // Update keywords if exists
                await pool.execute(
                    "UPDATE categories SET keywords = ?, type = ? WHERE id = ?",
                    [cat.keywords, cat.type, rows[0].id]
                );
                console.log(`Updated: ${cat.name}`);
            }
        }

        console.log("Database Setup Complete.");
        process.exit(0);

    } catch (err) {
        console.error("Setup Failed:", err);
        process.exit(1);
    }
}

setup();
