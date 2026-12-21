// Consolidated idempotent global category seeder
const db = require('../config/db');

const GLOBAL_CATEGORIES = [
  { name: 'Food & Groceries', type: 'expense', keywords: 'food,grocery,supermarket,lunch,dinner,coffee,restaurant,snack,meal,burger,pizza,injera' },
  { name: 'Housing', type: 'expense', keywords: 'rent,mortgage,lease,landlord,housing' },
  { name: 'Transportation', type: 'expense', keywords: 'transport,taxi,uber,lyft,bus,train,subway,metro,fuel,gas,parking' },
  { name: 'Utilities', type: 'expense', keywords: 'utility,electricity,electric,water,gas,internet,wifi,phone,bill' },
  { name: 'Healthcare', type: 'expense', keywords: 'health,doctor,medical,pharmacy,clinic,drug,hospital' },
  { name: 'Education', type: 'expense', keywords: 'education,tuition,book,course,school,college' },
  { name: 'Personal Care', type: 'expense', keywords: 'hair,barber,salon,cosmetic,care' },
  { name: 'Shopping', type: 'expense', keywords: 'amazon,store,mall,shopping,clothes' },
  { name: 'Entertainment', type: 'expense', keywords: 'entertainment,movie,cinema,concert,game,netflix,spotify,subscription,fun' },
  { name: 'Travel', type: 'expense', keywords: 'flight,hotel,airbnb,booking,travel' },
  { name: 'Debt & Loans', type: 'expense', keywords: 'debt,loan,credit,interest' },
  { name: 'Savings', type: 'expense', keywords: 'save,deposit,invest' },
  { name: 'Insurance', type: 'expense', keywords: 'insurance,policy,premium' },
  { name: 'Taxes', type: 'expense', keywords: 'tax,taxes' },
  { name: 'Miscellaneous', type: 'expense', keywords: 'misc,etc,other' },
  { name: 'Salary', type: 'income', keywords: 'salary,paycheck,wages,payroll' },
  { name: 'Business', type: 'income', keywords: 'business,freelance,contract' },
  { name: 'Bonus', type: 'income', keywords: 'bonus,reward' },
  { name: 'Gift', type: 'income', keywords: 'gift,present' },
  { name: 'Investment', type: 'income', keywords: 'investment,dividend,stock,crypto' },
  { name: 'Other Income', type: 'income', keywords: 'income,refund' },
];

async function seed() {
  try {
    for (const c of GLOBAL_CATEGORIES) {
      const [rows] = await db.execute(
        'SELECT id FROM categories WHERE name = ? AND user_id IS NULL LIMIT 1',
        [c.name]
      );
      if (rows.length === 0) {
        await db.execute(
          'INSERT INTO categories (name, type, keywords, user_id) VALUES (?, ?, ?, NULL)',
          [c.name, c.type, c.keywords]
        );
        console.log('Inserted:', c.name);
      } else {
        await db.execute(
          'UPDATE categories SET type = ?, keywords = ? WHERE id = ?',
          [c.type, c.keywords, rows[0].id]
        );
        console.log('Updated:', c.name);
      }
    }
    console.log('Global category seeding complete.');
  } finally {
    await db.closePool();
  }
}

seed().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
