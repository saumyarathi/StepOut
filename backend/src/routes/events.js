/**
 * Events Routes
 * Handles event creation, retrieval, updating, and deletion
 * Includes category filtering and sold-out status detection
 */

const express = require('express');
const { pool, generateId, safeParseJSON } = require('../config/database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

/**
 * GET /api/events
 * Retrieves all upcoming events with optional category filtering
 * Includes both available and sold-out events
 */
router.get('/', async function(req, res) {
    try {
        var { category } = req.query;
        var query = `
            SELECT 
                e.*,
                c.name as category_name,
                c.icon as category_icon
            FROM events e
            LEFT JOIN categories c ON e.category_id = c.category_id
            WHERE e.is_active = 1
        `;
        var params = [];

        if (category) {
            query += ' AND e.category_id = ?';
            params.push(category);
        }

        query += ' ORDER BY e.event_date ASC';

        var [events] = await pool.query(query, params);

        var formatted = events.map(function(event) {
            var available = Math.max(0, (event.total_seats || 0) - (event.booked_seats || 0));
            return {
                ...event,
                images: safeParseJSON(event.images),
                available_seats: available,
                is_available: available > 0,
                is_sold_out: available <= 0,
                time_range: event.event_end_time ? event.event_time + ' - ' + event.event_end_time : event.event_time
            };
        });

        res.json({ success: true, data: formatted });
    } catch (error) {
        console.error('Get events error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch events' 
        });
    }
});

/**
 * GET /api/events/:id
 * Retrieves a single event by its ID
 */
router.get('/:id', async function(req, res) {
    try {
        var [events] = await pool.query(`
            SELECT 
                e.*,
                c.name as category_name,
                c.icon as category_icon
            FROM events e
            LEFT JOIN categories c ON e.category_id = c.category_id
            WHERE e.event_id = ? AND e.is_active = 1
        `, [req.params.id]);

        if (!events.length) {
            return res.status(404).json({ 
                success: false, 
                message: 'Event not found' 
            });
        }

        var event = {
            ...events[0],
            images: safeParseJSON(events[0].images),
            available_seats: Math.max(0, (events[0].total_seats || 0) - (events[0].booked_seats || 0)),
            time_range: events[0].event_end_time ? events[0].event_time + ' - ' + events[0].event_end_time : events[0].event_time
        };

        res.json({ success: true, data: event });
    } catch (error) {
        console.error('Get event error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch event' 
        });
    }
});

/**
 * POST /api/events
 * Creates a new event (Admin only)
 */
router.post('/', authenticate, async function(req, res) {
    try {
        var {
            name, description, category_id, artist, venue,
            location, address, event_date, event_time,
            event_end_time, duration, total_seats, price,
            age_restriction, images
        } = req.body;

        if (!name || !event_date || !total_seats) {
            return res.status(400).json({ 
                success: false, 
                message: 'Name, date, and total seats are required' 
            });
        }

        var eventId = generateId('evt');
        var imagesJson = JSON.stringify(images || []);

        await pool.query(`
            INSERT INTO events (
                event_id, name, description, category_id, artist,
                venue, location, address, event_date, event_time,
                event_end_time, duration, total_seats, price,
                age_restriction, images, is_active
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
        `, [
            eventId, name, description || null, category_id || null,
            artist || null, venue || null, location || null,
            address || null, event_date, event_time || null,
            event_end_time || null, duration || null,
            total_seats, price || 0,
            age_restriction || 'All Ages', imagesJson
        ]);

        res.status(201).json({
            success: true,
            message: 'Event created successfully',
            event_id: eventId
        });
    } catch (error) {
        console.error('Create event error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to create event' 
        });
    }
});

/**
 * PUT /api/events/:id
 * Updates an existing event (Admin only)
 */
router.put('/:id', authenticate, async function(req, res) {
    try {
        console.log('Updating event:', req.params.id);
        console.log('Request body:', req.body);

        var {
            name, description, category_id, artist, venue,
            location, address, event_date, event_time,
            event_end_time, duration, total_seats, price,
            age_restriction, images
        } = req.body;

        // Verify event exists
        var [existing] = await pool.query(
            'SELECT event_id FROM events WHERE event_id = ?',
            [req.params.id]
        );

        if (!existing.length) {
            return res.status(404).json({ 
                success: false, 
                message: 'Event not found' 
            });
        }

        // Build dynamic update query
        var updates = [];
        var values = [];

        if (name !== undefined && name !== '') { updates.push('name = ?'); values.push(name); }
        if (description !== undefined) { updates.push('description = ?'); values.push(description); }
        if (category_id !== undefined) { updates.push('category_id = ?'); values.push(category_id); }
        if (artist !== undefined) { updates.push('artist = ?'); values.push(artist); }
        if (venue !== undefined) { updates.push('venue = ?'); values.push(venue); }
        if (location !== undefined) { updates.push('location = ?'); values.push(location); }
        if (address !== undefined) { updates.push('address = ?'); values.push(address); }
        if (event_date !== undefined && event_date !== '') { updates.push('event_date = ?'); values.push(event_date); }
        if (event_time !== undefined) { updates.push('event_time = ?'); values.push(event_time); }
        if (event_end_time !== undefined) { updates.push('event_end_time = ?'); values.push(event_end_time); }
        if (duration !== undefined) { updates.push('duration = ?'); values.push(duration); }
        if (total_seats !== undefined && total_seats > 0) { updates.push('total_seats = ?'); values.push(total_seats); }
        if (price !== undefined) { updates.push('price = ?'); values.push(price); }
        if (age_restriction !== undefined) { updates.push('age_restriction = ?'); values.push(age_restriction); }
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
        var updateQuery = 'UPDATE events SET ' + updates.join(', ') + ' WHERE event_id = ?';
        console.log('Update query:', updateQuery);
        console.log('Values:', values);

        await pool.query(updateQuery, values);

        console.log('Event updated:', req.params.id);

        var [updated] = await pool.query(
            'SELECT * FROM events WHERE event_id = ?',
            [req.params.id]
        );

        res.json({
            success: true,
            message: 'Event updated successfully',
            data: updated[0]
        });
    } catch (error) {
        console.error('Update event error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to update event: ' + error.message 
        });
    }
});

/**
 * DELETE /api/events/:id
 * Soft deletes an event by setting is_active to 0 (Admin only)
 */
router.delete('/:id', authenticate, async function(req, res) {
    try {
        await pool.query(
            'UPDATE events SET is_active = 0 WHERE event_id = ?',
            [req.params.id]
        );

        res.json({
            success: true,
            message: 'Event deleted successfully'
        });
    } catch (error) {
        console.error('Delete event error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to delete event' 
        });
    }
});

module.exports = router;