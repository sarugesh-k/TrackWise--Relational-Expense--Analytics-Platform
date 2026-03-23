const express = require('express');
const router = express.Router();
const db = require('../config/db');

// Get all transactions for current user
router.get('/', async (req, res) => {
    const { categoryId } = req.query;
    const userId = req.session.userId;
    try {
        let query = `
            SELECT t.*, c.name as category_name, c.color as category_color 
            FROM transactions t 
            LEFT JOIN categories c ON t.category_id = c.id 
            WHERE t.user_id = ?`;
        let params = [userId];

        if (categoryId) {
            query += ` AND t.category_id = ?`;
            params.push(categoryId);
        }

        query += ` ORDER BY t.date DESC`;

        const [transactions] = await db.execute(query, params);

        // Fetch tags for these transactions
        for (const t of transactions) {
            const [tags] = await db.execute(
                `SELECT tg.id, tg.name 
                 FROM tags tg 
                 JOIN transaction_tags tt ON tg.id = tt.tag_id 
                 WHERE tt.transaction_id = ?`,
                [t.id]
            );
            t.tags = tags;
        }

        res.json(transactions);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Add transaction
router.post('/', async (req, res) => {
    const { description, amount, category_id, date, type, tags, title } = req.body;
    const userId = req.session.userId;
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        const [result] = await conn.execute(
            'INSERT INTO transactions (user_id, category_id, amount, description, date, type) VALUES (?, ?, ?, ?, ?, ?)',
            [userId, category_id, amount, title || description, date, type || 'expense']
        );

        const transactionId = result.insertId;

        if (tags && Array.isArray(tags) && tags.length > 0) {
            for (const tagId of tags) {
                await conn.execute(
                    'INSERT INTO transaction_tags (transaction_id, tag_id) VALUES (?, ?)',
                    [transactionId, tagId]
                );
            }
        }

        await conn.commit();
        res.status(201).json({ id: transactionId });
    } catch (error) {
        await conn.rollback();
        res.status(500).json({ error: error.message });
    } finally {
        conn.release();
    }
});

// Update transaction
router.put('/:id', async (req, res) => {
    const { description, amount, category_id, date, type, tags, title } = req.body;
    const userId = req.session.userId;
    const transactionId = req.params.id;
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        await conn.execute(
            'UPDATE transactions SET category_id = ?, amount = ?, description = ?, date = ?, type = ? WHERE id = ? AND user_id = ?',
            [category_id, amount, title || description, date, type || 'expense', transactionId, userId]
        );

        // Update tags: Clear and re-insert
        await conn.execute('DELETE FROM transaction_tags WHERE transaction_id = ?', [transactionId]);
        if (tags && Array.isArray(tags) && tags.length > 0) {
            for (const tagId of tags) {
                await conn.execute(
                    'INSERT INTO transaction_tags (transaction_id, tag_id) VALUES (?, ?)',
                    [transactionId, tagId]
                );
            }
        }

        await conn.commit();
        res.json({ message: 'Transaction updated' });
    } catch (error) {
        await conn.rollback();
        res.status(500).json({ error: error.message });
    } finally {
        conn.release();
    }
});

// Delete transaction
router.delete('/:id', async (req, res) => {
    try {
        await db.execute('DELETE FROM transactions WHERE id = ? AND user_id = ?', [req.params.id, req.session.userId]);
        res.json({ message: 'Transaction deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
