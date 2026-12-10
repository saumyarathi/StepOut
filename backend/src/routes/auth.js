/**
 * Authentication Routes
 * Handles user registration, login, profile management,
 * password changes, and seller application processing
 */

const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool, generateId } = require('../config/database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

/**
 * Validates password against security requirements
 * Returns an array of error messages for unmet requirements
 */
function validatePassword(password) {
    var errors = [];
    if (password.length < 8) errors.push('At least 8 characters');
    if (!/[A-Z]/.test(password)) errors.push('One uppercase letter');
    if (!/[a-z]/.test(password)) errors.push('One lowercase letter');
    if (!/[0-9]/.test(password)) errors.push('One number');
    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) errors.push('One special character');
    return errors;
}

/**
 * POST /api/auth/register
 * Creates a new user account
 */
router.post('/register', async function(req, res) {
    try {
        var { 
            firstName, lastName, email, password, 
            phoneNumber, dateOfBirth, city, street, pinCode
        } = req.body;

        console.log('Registration attempt:', { firstName: firstName, email: email, phoneNumber: phoneNumber });

        // Validate required fields
        if (!firstName || !email || !password) {
            return res.status(400).json({ 
                success: false, 
                message: 'First name, email and password are required' 
            });
        }

        // Validate email format
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({ 
                success: false, 
                message: 'Please enter a valid email address' 
            });
        }

        // Validate phone number if provided
        if (phoneNumber && !/^\d{10}$/.test(phoneNumber)) {
            return res.status(400).json({ 
                success: false, 
                message: 'Phone number must be exactly 10 digits' 
            });
        }

        // Validate password strength
        var passwordErrors = validatePassword(password);
        if (passwordErrors.length > 0) {
            return res.status(400).json({ 
                success: false, 
                message: passwordErrors[0]
            });
        }

        // Check if email is already registered
        var [existing] = await pool.query(
            'SELECT uid FROM users WHERE email = ?',
            [email]
        );
        
        if (existing.length) {
            return res.status(409).json({ 
                success: false, 
                message: 'This email is already registered' 
            });
        }

        // Hash password and create user
        var hashedPassword = await bcrypt.hash(password, 10);
        var uid = generateId('user');

        await pool.query(
            'INSERT INTO users (uid, first_name, last_name, email, phone_number, date_of_birth, city, street, pin_code, password_hash, is_seller) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)',
            [uid, firstName, lastName || '', email, phoneNumber || null, dateOfBirth || null, city || null, street || null, pinCode || null, hashedPassword]
        );

        // Generate JWT token
        var token = jwt.sign(
            { uid: uid, email: email },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        console.log('User registered:', { uid: uid, email: email });

        res.status(201).json({
            success: true,
            message: 'Account created successfully!',
            token: token,
            user: {
                uid: uid,
                firstName: firstName,
                lastName: lastName || '',
                email: email,
                phoneNumber: phoneNumber || '',
                city: city || '',
                street: street || '',
                pin_code: pinCode || '',
                isSeller: 0,
                seller_status: 'none',
                name: (firstName + ' ' + (lastName || '')).trim() || 'User'
            }
        });

    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Registration failed: ' + error.message 
        });
    }
});

/**
 * POST /api/auth/login
 * Authenticates a user and returns a JWT token
 */
router.post('/login', async function(req, res) {
    try {
        var { email, password } = req.body;

        console.log('Login attempt:', { email: email });

        if (!email || !password) {
            return res.status(400).json({ 
                success: false, 
                message: 'Email and password are required' 
            });
        }

        // Retrieve user by email
        var [users] = await pool.query(
            'SELECT uid, first_name, last_name, email, phone_number, is_seller, seller_status, is_active, password_hash, avatar_url, date_of_birth, city, street, pin_code, bio FROM users WHERE email = ?',
            [email]
        );
        
        if (!users.length) {
            console.log('User not found:', email);
            return res.status(401).json({ 
                success: false, 
                message: 'Invalid email or password' 
            });
        }

        var user = users[0];
        console.log('User found:', { uid: user.uid, email: user.email });

        // Check if account is active
        if (user.is_active !== 1) {
            return res.status(401).json({ 
                success: false, 
                message: 'Your account has been deactivated' 
            });
        }

        // Verify password
        var isValidPassword = await bcrypt.compare(password, user.password_hash);
        console.log('Password valid:', isValidPassword);

        if (!isValidPassword) {
            console.log('Invalid password for:', email);
            return res.status(401).json({ 
                success: false, 
                message: 'Invalid email or password' 
            });
        }

        // Generate JWT token
        var token = jwt.sign(
            { uid: user.uid, email: user.email },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        // Remove sensitive data
        delete user.password_hash;

        var userData = {
            uid: user.uid,
            firstName: user.first_name || '',
            lastName: user.last_name || '',
            email: user.email,
            phoneNumber: user.phone_number || '',
            city: user.city || '',
            street: user.street || '',
            pin_code: user.pin_code || '',
            date_of_birth: user.date_of_birth || '',
            bio: user.bio || '',
            avatar_url: user.avatar_url || '',
            isSeller: user.is_seller || 0,
            seller_status: user.seller_status || 'none',
            name: (user.first_name || '' + ' ' + user.last_name || '').trim() || 'User',
            phone: user.phone_number || ''
        };

        console.log('Login successful:', { uid: user.uid, email: email });

        res.json({
            success: true,
            message: 'Welcome back!',
            token: token,
            user: userData
        });

    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Login failed. Please try again.' 
        });
    }
});

/**
 * GET /api/auth/me
 * Retrieves the current authenticated user's profile
 */
router.get('/me', authenticate, async function(req, res) {
    try {
        var [users] = await pool.query(
            'SELECT uid, first_name, last_name, email, phone_number, is_seller, seller_status, avatar_url, date_of_birth, city, street, pin_code, bio FROM users WHERE uid = ? AND is_active = 1',
            [req.uid]
        );
        
        if (!users.length) {
            return res.status(404).json({ 
                success: false, 
                message: 'User not found' 
            });
        }
        
        var user = {
            ...users[0],
            name: (users[0].first_name || '' + ' ' + users[0].last_name || '').trim() || 'User',
            phone: users[0].phone_number
        };
        
        res.json({ success: true, user: user });
        
    } catch (error) {
        console.error('Get user error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch user data' 
        });
    }
});

/**
 * PUT /api/auth/profile
 * Updates the current user's profile information
 */
router.put('/profile', authenticate, async function(req, res) {
    try {
        var { 
            firstName, lastName, phoneNumber, dateOfBirth, 
            city, street, pinCode, bio, avatarUrl 
        } = req.body;

        var updates = [];
        var values = [];

        // Build dynamic update query
        if (firstName !== undefined) { updates.push('first_name = ?'); values.push(firstName); }
        if (lastName !== undefined) { updates.push('last_name = ?'); values.push(lastName); }
        if (phoneNumber !== undefined) { 
            if (phoneNumber && !/^\d{10}$/.test(phoneNumber)) {
                return res.status(400).json({ 
                    success: false, 
                    message: 'Phone number must be exactly 10 digits' 
                });
            }
            updates.push('phone_number = ?'); 
            values.push(phoneNumber); 
        }
        if (dateOfBirth !== undefined) { updates.push('date_of_birth = ?'); values.push(dateOfBirth); }
        if (city !== undefined) { updates.push('city = ?'); values.push(city); }
        if (street !== undefined) { updates.push('street = ?'); values.push(street); }
        if (pinCode !== undefined) { updates.push('pin_code = ?'); values.push(pinCode); }
        if (bio !== undefined) { updates.push('bio = ?'); values.push(bio); }
        if (avatarUrl !== undefined) { updates.push('avatar_url = ?'); values.push(avatarUrl); }

        if (!updates.length) {
            return res.status(400).json({ 
                success: false, 
                message: 'No fields to update' 
            });
        }

        values.push(req.uid);
        await pool.query(
            'UPDATE users SET ' + updates.join(', ') + ' WHERE uid = ?',
            values
        );

        // Retrieve updated user data
        var [users] = await pool.query(
            'SELECT uid, first_name, last_name, email, phone_number, is_seller, seller_status, avatar_url, date_of_birth, city, street, pin_code, bio FROM users WHERE uid = ?',
            [req.uid]
        );

        var user = {
            ...users[0],
            name: (users[0].first_name || '' + ' ' + users[0].last_name || '').trim() || 'User',
            phone: users[0].phone_number
        };

        res.json({ 
            success: true, 
            message: 'Profile updated successfully!',
            user: user 
        });
    } catch (error) {
        console.error('Update profile error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to update profile' 
        });
    }
});

/**
 * PUT /api/auth/change-password
 * Changes the current user's password
 */
router.put('/change-password', authenticate, async function(req, res) {
    try {
        var { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({ 
                success: false, 
                message: 'Both current and new password are required' 
            });
        }

        // Validate new password strength
        var errors = validatePassword(newPassword);
        if (errors.length > 0) {
            return res.status(400).json({ 
                success: false, 
                message: errors[0] 
            });
        }

        // Verify current password
        var [users] = await pool.query(
            'SELECT password_hash FROM users WHERE uid = ?',
            [req.uid]
        );
        
        if (!users.length) {
            return res.status(404).json({ 
                success: false, 
                message: 'User not found' 
            });
        }

        var isValid = await bcrypt.compare(currentPassword, users[0].password_hash);
        if (!isValid) {
            return res.status(401).json({ 
                success: false, 
                message: 'Current password is incorrect' 
            });
        }

        // Hash and save new password
        var hashedPassword = await bcrypt.hash(newPassword, 10);
        await pool.query(
            'UPDATE users SET password_hash = ? WHERE uid = ?',
            [hashedPassword, req.uid]
        );

        res.json({ 
            success: true, 
            message: 'Password changed successfully!' 
        });
    } catch (error) {
        console.error('Change password error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to change password' 
        });
    }
});

/**
 * POST /api/auth/seller/apply
 * Submits a seller application for the current user
 */
router.post('/seller/apply', authenticate, async function(req, res) {
    try {
        var { contactNumber, reason } = req.body;

        console.log('Seller application:', { uid: req.uid });

        if (!contactNumber || !reason) {
            return res.status(400).json({ 
                success: false, 
                message: 'Contact number and reason are required' 
            });
        }

        if (reason.length < 20) {
            return res.status(400).json({ 
                success: false, 
                message: 'Please provide a detailed reason (at least 20 characters)' 
            });
        }

        // Check for existing pending or approved application
        var [existing] = await pool.query(
            'SELECT status FROM seller_requests WHERE user_uid = ? AND status IN ("pending", "approved")',
            [req.uid]
        );
        
        if (existing.length) {
            var status = existing[0].status;
            var message = status === 'approved' 
                ? 'You are already a verified seller' 
                : 'You already have a pending application';
            return res.status(409).json({ success: false, message: message });
        }

        // Create seller request
        var requestId = generateId('sr');
        await pool.query(
            'INSERT INTO seller_requests (request_id, user_uid, name, email, contact_number, reason) VALUES (?, ?, ?, ?, ?, ?)',
            [requestId, req.uid, req.user.first_name || 'User', req.user.email, contactNumber, reason]
        );

        // Update user's seller status
        await pool.query(
            'UPDATE users SET seller_status = ? WHERE uid = ?',
            ['pending', req.uid]
        );

        console.log('Seller application submitted:', { uid: req.uid, requestId: requestId });

        res.json({ 
            success: true, 
            message: 'Application submitted successfully! The admin will review it.' 
        });

    } catch (error) {
        console.error('Seller application error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to submit application: ' + error.message 
        });
    }
});

/**
 * GET /api/auth/seller/status
 * Retrieves the current user's seller status
 */
router.get('/seller/status', authenticate, async function(req, res) {
    try {
        var [users] = await pool.query(
            'SELECT is_seller, seller_status FROM users WHERE uid = ?',
            [req.uid]
        );
        
        if (!users.length) {
            return res.status(404).json({ 
                success: false, 
                message: 'User not found' 
            });
        }
        
        res.json({ 
            success: true, 
            is_seller: users[0].is_seller === 1,
            seller_status: users[0].seller_status || 'none'
        });
        
    } catch (error) {
        console.error('Get seller status error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to get seller status' 
        });
    }
});

module.exports = router;