/**
 * Express App Configuration
 * Contains middleware setup and API route definitions
 */

const express = require('express');
const cors = require('cors');

// Import routes
const authRoutes = require('./routes/auth');
const eventRoutes = require('./routes/events');
const restaurantRoutes = require('./routes/restaurants');
const bookingRoutes = require('./routes/bookings');
const marketplaceRoutes = require('./routes/marketplace');
const adminRoutes = require('./routes/admin');

const app = express();

// ==================== Middleware ====================
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ==================== API Routes ====================
app.use('/api/auth', authRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/restaurants', restaurantRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/marketplace', marketplaceRoutes);
app.use('/api/admin', adminRoutes);

// ==================== Health Check ====================
app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        message: 'StepOut API is running',
        timestamp: new Date().toISOString()
    });
});

// ==================== Error Handler ====================
app.use((err, req, res, next) => {
    console.error('❌ Server Error:', err.message);
    res.status(500).json({
        success: false,
        message: 'Something went wrong on the server'
    });
});

module.exports = app;