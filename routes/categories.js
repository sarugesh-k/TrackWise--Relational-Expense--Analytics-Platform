const express = require('express');
const router = express.Router();
const db = require('../config/db');

// Get all categories for current user
router.get('/', async (req, res) => {
    try {
        const [categories] = await db.execute('SELECT * FROM categories WHERE user_id = ?', [req.session.userId]);
        res.json(categories);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Add category
router.post('/', async (req, res) => {
    const { name, icon, color } = req.body;
    try {
        const [result] = await db.execute(
            'INSERT INTO categories (user_id, name, icon, color) VALUES (?, ?, ?, ?)',
            [req.session.userId, name, icon, color]
        );
        res.status(201).json({ id: result.insertId });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Update category
router.put('/:id', async (req, res) => {
    const { name, icon, color } = req.body;
    try {
        await db.execute(
            'UPDATE categories SET name = ?, icon = ?, color = ? WHERE id = ? AND user_id = ?',
            [name, icon, color, req.params.id, req.session.userId]
        );
        res.json({ message: 'Category updated' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Delete category
router.delete('/:id', async (req, res) => {
    try {
        await db.execute('DELETE FROM categories WHERE id = ? AND user_id = ?', [req.params.id, req.session.userId]);
        res.json({ message: 'Category deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
