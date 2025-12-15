const db = require('../config/db');

const GLOBAL_CATEGORIES = [
  { name: 'Groceries', keywords: 'grocery,supermarket,whole foods,aldi,tesco' },
  { name: 'Rent', keywords: 'rent,landlord' },
  { name: 'Transport', keywords: 'uber,lyft,taxi,train,bus,metro' },
  { name: 'Utilities', keywords: 'electricity,water,gas,utility,phone,internet' },
  { name: 'Entertainment', keywords: 'netflix,movie,concert,spotify' },
  { name: 'Health', keywords: 'doctor,pharmacy,pharm,clinic' },
  { name: 'Travel', keywords: 'flight,hotel,airbnb,booking' },
  { name: 'Salary', keywords: 'salary,payroll,paycheck' },
  { name: 'Shopping', keywords: 'amazon,store,mall,shopping' },
  { name: 'Subscriptions', keywords: 'subscription,sub,monthly fee' },
  { name: 'Education', keywords: 'tuition,course,school' },
  { name: 'Gifts', keywords: 'gift,present' },
  { name: 'Insurance', keywords: 'insurance,premium' },
  { name: 'Taxes', keywords: 'tax,tax refund' }
];

async function seed() {
  for (const c of GLOBAL_CATEGORIES) {
    // insert only if not exists
    const [rows] = await db.execute('SELECT id FROM categories WHERE name = ? AND user_id IS NULL LIMIT 1', [c.name]);
    if (!rows || rows.length === 0) {
      console.log('Inserting global category', c.name);
      await db.execute('INSERT INTO categories (name, keywords, user_id) VALUES (?, ?, NULL)', [c.name, c.keywords]);
    } else {
      console.log('Global category exists:', c.name);
    }
  }
  console.log('Seeding complete');
  process.exit(0);
}

seed().catch(err => { console.error('Seeding failed', err); process.exit(1); });
