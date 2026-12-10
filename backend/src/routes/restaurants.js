/**
 * Restaurants Routes
 * Handles restaurant CRUD operations for dining venues in Indore
 */

const express = require('express');
const { pool, generateId, safeParseJSON } = require('../config/database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

/**
 * GET /api/restaurants
 * Retrieves all active restaurants in Indore
 */
router.get('/', async function(req, res) {
    try {
        var [restaurants] = await pool.query(`
            SELECT * FROM restaurants 
            WHERE is_active = 1 
            ORDER BY name ASC
        `);

        var formatted = restaurants.map(function(r) {
            return {
                ...r,
                images: safeParseJSON(r.images)
            };
        });

        res.json({ success: true, data: formatted });
    } catch (error) {
        console.error('Get restaurants error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch restaurants' 
        });
    }
});

/**
 * GET /api/restaurants/:id
 * Retrieves a single restaurant by its ID
 */
router.get('/:id', async function(req, res) {
    try {
        var [restaurants] = await pool.query(
            'SELECT * FROM restaurants WHERE restaurant_id = ? AND is_active = 1',
            [req.params.id]
        );

        if (!restaurants.length) {
            return res.status(404).json({ 
                success: false, 
                message: 'Restaurant not found' 
            });
        }

        var restaurant = {
            ...restaurants[0],
            images: safeParseJSON(restaurants[0].images)
        };

        res.json({ success: true, data: restaurant });
    } catch (error) {
        console.error('Get restaurant error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch restaurant' 
        });
    }
});

/**
 * POST /api/restaurants
 * Creates a new restaurant (Admin only)
 */
router.post('/', authenticate, async function(req, res) {
    try {
        var {
            name, cuisine_type, description, address,
            contact_number, open_time, close_time,
            discount, images, veg_type
        } = req.body;

        if (!name || !cuisine_type) {
            return res.status(400).json({ 
                success: false, 
                message: 'Name and cuisine type are required' 
            });
        }

        var restaurantId = generateId('rst');
        var imagesJson = JSON.stringify(images || []);

        await pool.query(`
            INSERT INTO restaurants (
                restaurant_id, name, cuisine_type, description,
                city, address, contact_number,
                open_time, close_time, discount, images, veg_type, is_active
            ) VALUES (?, ?, ?, ?, 'Indore', ?, ?, ?, ?, ?, ?, ?, 1)
        `, [
            restaurantId, name, cuisine_type, description || null,
            address || null, contact_number || null,
            open_time || null, close_time || null,
            discount || 0, imagesJson, veg_type || 'Pure Veg'
        ]);

        res.status(201).json({
            success: true,
            message: 'Restaurant created successfully',
            restaurant_id: restaurantId
        });
    } catch (error) {
        console.error('Create restaurant error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to create restaurant' 
        });
    }
});

/**
 * PUT /api/restaurants/:id
 * Updates an existing restaurant (Admin only)
 */
router.put('/:id', authenticate, async function(req, res) {
    try {
        console.log('Updating restaurant:', req.params.id);
        console.log('Request body:', req.body);

        var {
            name, cuisine_type, description, address,
            contact_number, open_time, close_time,
            discount, images, veg_type
        } = req.body;

        // Verify restaurant exists
        var [existing] = await pool.query(
            'SELECT restaurant_id FROM restaurants WHERE restaurant_id = ?',
            [req.params.id]
        );

        if (!existing.length) {
            return res.status(404).json({ 
                success: false, 
                message: 'Restaurant not found' 
            });
        }

        // Build dynamic update query
        var updates = [];
        var values = [];

        if (name !== undefined && name !== '') { updates.push('name = ?'); values.push(name); }
        if (cuisine_type !== undefined) { updates.push('cuisine_type = ?'); values.push(cuisine_type); }
        if (description !== undefined) { updates.push('description = ?'); values.push(description); }
        if (address !== undefined) { updates.push('address = ?'); values.push(address); }
        if (contact_number !== undefined) { updates.push('contact_number = ?'); values.push(contact_number); }
        if (open_time !== undefined) { updates.push('open_time = ?'); values.push(open_time); }
        if (close_time !== undefined) { updates.push('close_time = ?'); values.push(close_time); }
        if (discount !== undefined) { updates.push('discount = ?'); values.push(discount); }
        if (veg_type !== undefined) { updates.push('veg_type = ?'); values.push(veg_type); }
        if (images !== undefined) { 
            var imagesJson = JSON.stringify(images || []);
            updates.push('images = ?'); 
            values.push(imagesJson); 
        }

        if (!updates.length) {
            return res.status(400).json({ 
                success: false, 
                message: 'No fields to update' 
            });
        }

        values.push(req.params.id);
        var updateQuery = 'UPDATE restaurants SET ' + updates.join(', ') + ' WHERE restaurant_id = ?';
        console.log('Update query:', updateQuery);
        console.log('Values:', values);

        await pool.query(updateQuery, values);

        console.log('Restaurant updated:', req.params.id);

        var [updated] = await pool.query(
            'SELECT * FROM restaurants WHERE restaurant_id = ?',
            [req.params.id]
        );

        res.json({
            success: true,
            message: 'Restaurant updated successfully',
            data: updated[0]
        });
    } catch (error) {
        console.error('Update restaurant error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to update restaurant: ' + error.message 
        });
    }
});

/**
 * DELETE /api/restaurants/:id
 * Soft deletes a restaurant by setting is_active to 0 (Admin only)
 */
router.delete('/:id', authenticate, async function(req, res) {
    try {
        await pool.query(
            'UPDATE restaurants SET is_active = 0 WHERE restaurant_id = ?',
            [req.params.id]
        );

        res.json({
            success: true,
            message: 'Restaurant deleted successfully'
        });
    } catch (error) {
        console.error('Delete restaurant error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to delete restaurant' 
        });
    }
});

module.exports = router;