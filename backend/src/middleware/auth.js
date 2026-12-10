/**
 * Authentication Middleware
 * Verifies JWT tokens and protects API routes
 * Provides both user authentication and admin authorization
 */

const jwt = require('jsonwebtoken');
const { pool } = require('../config/database');

/**
 * Middleware to authenticate users
 * Validates JWT token and attaches user data to the request object
 */
async function authenticate(req, res, next) {
    try {
        var authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ 
                success: false, 
                message: 'Please log in to continue' 
            });
        }

        var token = authHeader.split(' ')[1];
        var decoded = jwt.verify(token, process.env.JWT_SECRET);
        
        var [users] = await pool.query(
            'SELECT uid, first_name, last_name, email, is_seller, seller_status, avatar_url, phone_number, city, street, pin_code, date_of_birth, bio FROM users WHERE uid = ? AND is_active = 1',
            [decoded.uid]
        );
        
        if (!users.length) {
            return res.status(401).json({ 
                success: false, 
                message: 'User not found' 
            });
        }
        
        req.user = users[0];
        req.uid = users[0].uid;
        next();
        
    } catch (error) {
        if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({ 
                success: false, 
                message: 'Invalid token. Please log in again.' 
            });
        }
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ 
                success: false, 
                message: 'Session expired. Please log in again.' 
            });
        }
        
        console.error('Authentication error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Authentication failed' 
        });
    }
}

/**
 * Middleware to verify admin privileges
 * Checks if the authenticated user has admin access
 */
async function isAdmin(req, res, next) {
    try {
        var [users] = await pool.query(
            'SELECT email FROM users WHERE uid = ? AND is_active = 1',
            [req.uid]
        );
        
        if (!users.length) {
            return res.status(403).json({ 
                success: false, 
                message: 'Admin access required' 
            });
        }
        
        var adminEmails = ['admin@stepout.com'];
        
        if (!adminEmails.includes(users[0].email)) {
            return res.status(403).json({ 
                success: false, 
                message: 'Admin access required' 
            });
        }
        
        next();
    } catch (error) {
        console.error('Admin authorization error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Authorization failed' 
        });
    }
}

module.exports = { authenticate: authenticate, isAdmin: isAdmin };