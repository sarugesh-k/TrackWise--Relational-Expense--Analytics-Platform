const express = require('express');
const router = express.Router();
const db = require('../config/db');

router.get('/dashboard', async (req, res) => {
    const userId = req.session.userId;
    try {
        const [[{ totalExpense }]] = await db.execute(
            'SELECT COALESCE(SUM(amount), 0) as totalExpense FROM transactions WHERE user_id = ? AND type = "expense"',
            [userId]
        );

        const [[{ monthlyBudget }]] = await db.execute(
            'SELECT COALESCE(SUM(amount), 0) as monthlyBudget FROM budgets WHERE user_id = ? AND period = "monthly"',
            [userId]
        );

        const [[{ activeCategories }]] = await db.execute(
            'SELECT COUNT(*) as activeCategories FROM categories WHERE user_id = ?',
            [userId]
        );

        const [[{ totalTags }]] = await db.execute(
            'SELECT COUNT(*) as totalTags FROM tags WHERE user_id = ?',
            [userId]
        );

        const [categorySpending] = await db.execute(
            `SELECT c.name, c.icon, c.color, COALESCE(SUM(t.amount), 0) as total
             FROM categories c
             LEFT JOIN transactions t ON c.id = t.category_id AND t.type = 'expense'
             WHERE c.user_id = ?
             GROUP BY c.id`,
            [userId]
        );

        res.json({
            totalExpense,
            monthlyBudget,
            activeCategories,
            totalTags,
            categorySpending
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.get('/tags', async (req, res) => {
    const userId = req.session.userId;
    if (!userId) return res.status(401).json({ error: 'Not authenticated' });
    try {
        const [tags] = await db.execute('SELECT * FROM tags WHERE user_id = ?', [userId]);
        res.json(tags);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
