const express = require('express');
const router = express.Router();
const db = require('../config/db');

// Registration
router.post('/register', async (req, res) => {
    const { username, email, password } = req.body;
    try {
        const [result] = await db.execute(
            'INSERT INTO users (username, email, password) VALUES (?, ?, ?)',
            [username, email, password]
        );
        const userId = result.insertId;

        // Insert default categories
        const defaultCategories = [
            ['Food', 'fas fa-utensils', '#ff4757'],
            ['Transport', 'fas fa-car', '#3742fa'],
            ['Rent', 'fas fa-home', '#2ed573'],
            ['Shopping', 'fas fa-shopping-bag', '#eccc68']
        ];

        for (const [name, icon, color] of defaultCategories) {
            await db.execute(
                'INSERT INTO categories (user_id, name, icon, color) VALUES (?, ?, ?, ?)',
                [userId, name, icon, color]
            );
        }

        // Insert default tags
        const defaultTags = ['Essential', 'Personal', 'Business'];
        for (const name of defaultTags) {
            await db.execute(
                'INSERT INTO tags (user_id, name) VALUES (?, ?)',
                [userId, name]
            );
        }

        res.status(201).json({ message: 'User registered with default categories and tags', userId });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Login
router.post('/login', async (req, res) => {
    const { email, password } = req.body;
    try {
        const [users] = await db.execute(
            'SELECT * FROM users WHERE email = ? AND password = ?',
            [email, password]
        );
        if (users.length > 0) {
            const user = users[0];
            req.session.userId = user.id;
            req.session.username = user.username;
            req.session.email = user.email;
            res.json({ message: 'Login successful', user: { id: user.id, username: user.username, email: user.email } });
        } else {
            res.status(401).json({ message: 'Invalid credentials' });
        }
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Logout
router.post('/logout', (req, res) => {
    req.session.destroy(err => {
        if (err) return res.status(500).json({ error: 'Could not log out' });
        res.clearCookie('trackwise_session');
        res.json({ message: 'Logged out' });
    });
});

// Get Current User
router.get('/me', async (req, res) => {
    if (!req.session.userId) return res.status(401).json({ error: 'Not authenticated' });
    try {
        const [rows] = await db.execute('SELECT id, username, email, created_at FROM users WHERE id = ?', [req.session.userId]);
        if (rows.length === 0) return res.status(404).json({ error: 'User not found' });
        res.json({ user: rows[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.put('/update-profile', async (req, res) => {
    const { username, email } = req.body;
    const userId = req.session.userId;
    if (!userId) return res.status(401).json({ error: 'Not authenticated' });
    try {
        await db.execute('UPDATE users SET username = ?, email = ? WHERE id = ?', [username, email, userId]);
        req.session.username = username;
        req.session.email = email;
        res.json({ message: 'Profile updated' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.put('/change-password', async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const userId = req.session.userId;
    if (!userId) return res.status(401).json({ error: 'Not authenticated' });
    try {
        const [rows] = await db.execute('SELECT password FROM users WHERE id = ?', [userId]);
        if (rows[0].password !== currentPassword) {
            return res.status(400).json({ error: 'Incorrect current password' });
        }
        await db.execute('UPDATE users SET password = ? WHERE id = ?', [newPassword, userId]);
        res.json({ message: 'Password changed' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
