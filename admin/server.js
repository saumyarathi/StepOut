/**
 * StepOut Admin Server
 * Serves admin dashboard on port 5001
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5001;

// Middleware
app.use(cors());
app.use(express.json());

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// Health check endpoint
app.get('/api/health', function(req, res) {
    res.json({
        success: true,
        message: 'Admin API is running',
        timestamp: new Date().toISOString()
    });
});

// Admin route - serves the admin dashboard
app.get('/admin', function(req, res) {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// 404 handler - serve admin index page
app.use(function(req, res) {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
app.listen(PORT, function() {
    console.log('\nAdmin Panel running on http://localhost:' + PORT);
    console.log('Admin Dashboard: http://localhost:' + PORT + '/admin');
});