const db = require('../config/db');
require('dotenv').config();

// Transactions CSV export
async function transactionsCsv(req, res, next) {
  try {
    const user_id = req.user.id;
    const { startDate, endDate } = req.query;
    const params = [user_id];
    let where = 't.user_id = ?';
    if (startDate) { where += ' AND t.date >= ?'; params.push(startDate); }
    if (endDate) { where += ' AND t.date <= ?'; params.push(endDate); }

    const [rows] = await db.execute(
      `SELECT t.id, t.date, t.type, t.amount, COALESCE(c.name,'Uncategorized') AS category, t.description
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE ${where}
       ORDER BY t.date DESC`,
      params
    );

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="transactions_${Date.now()}.csv"`);

    // simple CSV
    const header = ['id', 'date', 'type', 'amount', 'category', 'description'];
    res.write(header.join(',') + '\n');
    for (const r of rows) {
      const line = [
        r.id,
        `"${r.date.toISOString ? r.date.toISOString() : r.date}"`,
        r.type,
        r.amount,
        `"${(r.category || '').replace(/"/g, '""')}"`,
        `"${(r.description || '').replace(/"/g, '""')}"`,
      ].join(',');
      res.write(line + '\n');
    }
    res.end();
  } catch (err) {
    next(err);
  }
}

// Transactions PDF export (uses pdfkit if available)
async function transactionsPdf(req, res, next) {
  try {
    let PDFDocument;
    try { PDFDocument = require('pdfkit'); } catch (e) { PDFDocument = null; }
    if (!PDFDocument) return res.status(501).json({ message: 'PDF export not available (pdfkit not installed)' });

    const user_id = req.user.id;
    const { startDate, endDate } = req.query;
    const params = [user_id];
    let where = 't.user_id = ?';
    if (startDate) { where += ' AND t.date >= ?'; params.push(startDate); }
    if (endDate) { where += ' AND t.date <= ?'; params.push(endDate); }

    const [rows] = await db.execute(
      `SELECT t.id, t.date, t.type, t.amount, COALESCE(c.name,'Uncategorized') AS category, t.description
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE ${where}
       ORDER BY t.date DESC`,
      params
    );

    const doc = new PDFDocument({ margin: 30, size: 'A4' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="transactions_${Date.now()}.pdf"`);
    doc.pipe(res);

    doc.fontSize(18).text('Transactions Export', { align: 'center' });
    doc.moveDown();

    // table header
    doc.fontSize(10);
    for (const r of rows) {
      const dateStr = (r.date.toISOString ? r.date.toISOString() : String(r.date));
      doc.text(`${dateStr} | ${r.type.toUpperCase()} | ${r.amount} | ${r.category}`);
      if (r.description) doc.text(`  - ${r.description}`);
      doc.moveDown(0.2);
    }

    doc.end();
  } catch (err) {
    next(err);
  }
}

module.exports = { transactionsCsv, transactionsPdf };
