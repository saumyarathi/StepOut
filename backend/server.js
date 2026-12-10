/**
 * StepOut - Main Application Server
 * Entry point that sets up static file serving and starts the server
 */

require('dotenv').config();
const express = require('express');
const path = require('path');
const app = require('./src/app');
const { connectDB } = require('./src/config/database');

const PORT = process.env.PORT || 5000;

// ==================== Static File Serving ====================
app.use(express.static(path.join(__dirname, 'public')));

// ==================== Page Routes ====================
app.get('/profile', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'profile.html'));
});

app.get('/seller', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'seller.html'));
});

// ==================== Admin Page Route ====================
app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'admin', 'public', 'index.html'));
});

// ==================== 404 Handler ====================
app.use((req, res) => {
    if (req.path.startsWith('/api')) {
        return res.status(404).json({
            success: false,
            message: 'API endpoint not found'
        });
    }
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ==================== Start Server ====================
async function startServer() {
    try {
        await connectDB();
        app.listen(PORT, () => {
            console.log('\n✅ StepOut Server is running!');
            console.log(`📱 User Portal: http://localhost:${PORT}`);
            console.log(`👤 Profile Page: http://localhost:${PORT}/profile`);
            console.log(`🏷️ Seller Page: http://localhost:${PORT}/seller`);
            console.log(`🔑 Admin Portal: http://localhost:${PORT}/admin`);
            console.log(`📊 Environment: ${process.env.NODE_ENV}\n`);
        });
    } catch (error) {
        console.error('❌ Failed to start server:', error.message);
        process.exit(1);
    }
}

startServer();