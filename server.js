require('dotenv').config();
const express = require('express');
const axios = require('axios');
const path = require('path');
const db = require('./assets/js/database');

const app = express();
const PORT = process.env.PORT || 3000;

// Serve static files from the root of IMPACT PROJECT
app.use(express.static(__dirname));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// --- API Endpoints ---

// Products
app.get('/api/products', async (req, res) => {
    try {
        const products = await db.getAllProducts();
        res.json(products);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/products', async (req, res) => {
    try {
        const productId = await db.saveProduct(req.body);
        res.json({ success: true, id: productId });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/products/:id', async (req, res) => {
    try {
        await db.deleteProduct(req.params.id);
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Categories
app.get('/api/categories', async (req, res) => {
    try {
        const categories = await db.getAllCategories();
        res.json(categories);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/categories', async (req, res) => {
    try {
        const categoryId = await db.saveCategory(req.body);
        res.json({ success: true, id: categoryId });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/categories/:id', async (req, res) => {
    try {
        await db.deleteCategory(req.params.id);
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Settings
app.get('/api/settings', async (req, res) => {
    try {
        const settings = await db.getSettings();
        res.json(settings);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/settings', async (req, res) => {
    try {
        const data = req.body;
        if (data.key && data.value) {
            // Single setting update
            await db.updateSetting(data.key, data.value);
        } else {
            // Bulk setting update (object)
            for (const [key, value] of Object.entries(data)) {
                await db.updateSetting(key, value);
            }
        }
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Users
app.get('/api/users', async (req, res) => {
    try {
        const users = await db.getAllUsers();
        res.json(users);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/users/points', async (req, res) => {
    try {
        const { username, amount } = req.body;
        await db.updateUserPoints(username, amount);
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/users/password', async (req, res) => {
    try {
        const { username, password } = req.body;
        await db.updateUserPassword(username, password);
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/users/lock', async (req, res) => {
    try {
        const { username } = req.body;
        const newLocked = await db.toggleUserLock(username);
        res.json({ success: true, locked: newLocked });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        const user = await db.getUserByUsername(username);

        if (user && user.password_account === password) {
            if (user.locked) {
                return res.status(403).json({ error: 'บัญชีของคุณถูกล็อค กรุณาติดต่อผู้ดูแลระบบ' });
            }
            res.json({ success: true, user });
        } else {
            res.status(401).json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
        }
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/register', async (req, res) => {
    try {
        const { username, password, email } = req.body;
        await db.saveUserManual({ username, password, email });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/users/:username', async (req, res) => {
    try {
        await db.deleteUser(req.params.username);
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Transactions
app.get('/api/transactions', async (req, res) => {
    try {
        const txs = await db.getAllTransactions();
        res.json(txs);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/transactions', async (req, res) => {
    try {
        const txId = await db.saveTransaction(req.body);
        res.json({ success: true, id: txId });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/stats', async (req, res) => {
    try {
        const stats = await db.getDashboardStats();
        res.json(stats);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Discord OAuth2 URLs
const DISCORD_AUTH_URL = `https://discord.com/api/oauth2/authorize?client_id=${process.env.DISCORD_CLIENT_ID}&redirect_uri=${encodeURIComponent(process.env.DISCORD_REDIRECT_URI)}&response_type=code&scope=identify`;

app.get('/login', (req, res) => {
    res.redirect(DISCORD_AUTH_URL);
});

app.get('/callback', async (req, res) => {
    const { code } = req.query;

    if (!code) {
        return res.status(400).send('No code provided');
    }

    try {
        const tokenResponse = await axios.post('https://discord.com/api/oauth2/token', new URLSearchParams({
            client_id: process.env.DISCORD_CLIENT_ID,
            client_secret: process.env.DISCORD_CLIENT_SECRET,
            grant_type: 'authorization_code',
            code: code,
            redirect_uri: process.env.DISCORD_REDIRECT_URI,
        }).toString(), {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        });

        const { access_token } = tokenResponse.data;

        const userResponse = await axios.get('https://discord.com/api/users/@me', {
            headers: { Authorization: `Bearer ${access_token}` },
        });

        const { id, username, avatar } = userResponse.data;
        await db.saveUser(id, username, avatar);

        // Redirect back to dashboard or success page
        res.cookie('user_id', id); // Simple way to session for demo
        res.redirect('/');
    } catch (error) {
        console.error('Error during Discord OAuth2:', error.response?.data || error.message);
        res.status(500).send('Authentication failed');
    }
});

app.listen(PORT, () => {
    console.log(`Server is running at http://localhost:${PORT}`);
});
