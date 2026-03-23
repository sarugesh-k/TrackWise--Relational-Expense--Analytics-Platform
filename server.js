const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Session Store Configuration
const sessionStore = new MySQLStore({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME
});

// Middleware
app.use(cors({ origin: true, credentials: true }));
app.use(bodyParser.json());

app.use(session({
    key: 'trackwise_session',
    secret: 'futuristic_secret_key_123',
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 1000 * 60 * 60 * 24 // 1 day
    }
}));

// Auth Middleware
const isAuthenticated = (req, res, next) => {
    if (req.session.userId) return next();
    res.status(401).json({ error: 'Unauthorized' });
};

// Debugging logger
const fs = require('fs');
app.use((req, res, next) => {
    const log = `${new Date().toISOString()} - ${req.method} ${req.url}\n`;
    console.log(log.trim());
    fs.appendFileSync('request.log', log);
    next();
});

// Routes
app.get('/api/auth/me', (req, res) => {
    console.log('Direct Session Check:', req.sessionID, req.session.userId);
    if (req.session && req.session.userId) {
        res.json({ user: { id: req.session.userId, username: req.session.username, email: req.session.email } });
    } else {
        res.status(401).json({ error: 'Not authenticated' });
    }
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/transactions', isAuthenticated, require('./routes/transactions'));
app.use('/api/categories', isAuthenticated, require('./routes/categories'));
app.use('/api/stats', isAuthenticated, require('./routes/stats'));
app.use('/api/reports', isAuthenticated, require('./routes/reports'));

// Redirect root to login
app.get('/', (req, res) => {
    res.redirect('/login.html');
});

app.use(express.static('public'));

// Basic error handling
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).send({ error: 'Something went wrong!' });
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
