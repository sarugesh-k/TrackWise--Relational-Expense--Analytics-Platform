const express = require('express');
const router = express.Router();
const db = require('../config/db');

router.get('/weekly', async (req, res) => {
    const userId = req.session.userId;
    if (!userId) return res.status(401).json({ error: 'Not authenticated' });

    try {
        const today = new Date();
        const firstDayOfWeek = new Date(today.setDate(today.getDate() - today.getDay()));
        const lastDayOfWeek = new Date(today.setDate(today.getDate() - today.getDay() + 6));

        // Total expenses this week
        const [[{ totalWeekly }]] = await db.execute(
            'SELECT COALESCE(SUM(amount), 0) as totalWeekly FROM transactions WHERE user_id = ? AND type = "expense" AND date BETWEEN ? AND ?',
            [userId, firstDayOfWeek, lastDayOfWeek]
        );

        // Category-wise spending this week
        const [categoryWeekly] = await db.execute(
            `SELECT c.name, COALESCE(SUM(t.amount), 0) as total
             FROM categories c
             LEFT JOIN transactions t ON c.id = t.category_id AND t.type = 'expense' AND t.date BETWEEN ? AND ?
             WHERE c.user_id = ?
             GROUP BY c.id`,
            [firstDayOfWeek, lastDayOfWeek, userId]
        );

        // Daily spending trend this week
        const [dailyTrend] = await db.execute(
            `SELECT date, SUM(amount) as amount FROM transactions 
             WHERE user_id = ? AND type = 'expense' AND date BETWEEN ? AND ?
             GROUP BY date ORDER BY date`,
            [userId, firstDayOfWeek, lastDayOfWeek]
        );

        // Most used category
        const [[mostUsed]] = await db.execute(
            `SELECT c.name, COUNT(t.id) as count
             FROM categories c
             JOIN transactions t ON c.id = t.category_id
             WHERE t.user_id = ? AND t.type = 'expense' AND t.date BETWEEN ? AND ?
             GROUP BY c.id ORDER BY count DESC LIMIT 1`,
            [userId, firstDayOfWeek, lastDayOfWeek]
        );

        // Number of transactions this week
        const [[{ transactionCount }]] = await db.execute(
            'SELECT COUNT(*) as transactionCount FROM transactions WHERE user_id = ? AND date BETWEEN ? AND ?',
            [userId, firstDayOfWeek, lastDayOfWeek]
        );

        res.json({
            totalWeekly,
            categoryWeekly,
            dailyTrend,
            mostUsed: mostUsed ? mostUsed.name : 'N/A',
            transactionCount,
            weekRange: `${firstDayOfWeek.toLocaleDateString()} - ${lastDayOfWeek.toLocaleDateString()}`
        });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
