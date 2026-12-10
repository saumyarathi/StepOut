/**
 * Admin Routes
 * Handles administrative functions including dashboard statistics,
 * user management, seller request approvals, and booking oversight
 */

const express = require('express');
const { pool } = require('../config/database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

const isAdmin = async (req, res, next) => {
    try {
        const [users] = await pool.query(
            'SELECT email FROM users WHERE uid = ? AND is_active = 1',
            [req.uid]
        );
        
        if (!users.length) {
            return res.status(403).json({ success: false, message: 'Admin access required' });
        }
        
        if (users[0].email !== 'admin@stepout.com') {
            return res.status(403).json({ success: false, message: 'Admin access required' });
        }
        next();
    } catch (error) {
        console.error('Admin authorization error:', error);
        res.status(500).json({ success: false, message: 'Authorization failed' });
    }
};

/**
 * GET /api/admin/stats
 */
router.get('/stats', authenticate, isAdmin, async (req, res) => {
    try {
        const [events] = await pool.query('SELECT COUNT(*) as count FROM events WHERE is_active = 1');
        const [musicEvents] = await pool.query('SELECT COUNT(*) as count FROM events WHERE category_id = "music" AND is_active = 1');
        const [comedyEvents] = await pool.query('SELECT COUNT(*) as count FROM events WHERE category_id = "comedy" AND is_active = 1');
        const [sportsEvents] = await pool.query('SELECT COUNT(*) as count FROM events WHERE category_id = "sports" AND is_active = 1');
        const [restaurants] = await pool.query('SELECT COUNT(*) as count FROM restaurants WHERE is_active = 1');
        
        // Exclude admin from user count
        const [users] = await pool.query(
            "SELECT COUNT(*) as count FROM users WHERE is_active = 1 AND email != 'admin@stepout.com'"
        );
        
        const [eventBookings] = await pool.query('SELECT SUM(quantity) as total FROM bookings WHERE event_id IS NOT NULL AND status IN ("confirmed", "partially_cancelled")');
        const [restaurantBookings] = await pool.query('SELECT SUM(quantity) as total FROM bookings WHERE restaurant_id IS NOT NULL AND status IN ("confirmed", "partially_cancelled")');
        const [totalBookings] = await pool.query('SELECT SUM(quantity) as total FROM bookings WHERE status IN ("confirmed", "partially_cancelled")');
        const [pendingSellers] = await pool.query('SELECT COUNT(*) as count FROM seller_requests WHERE status = "pending"');

        res.json({
            success: true,
            stats: {
                totalEvents: Number(events[0]?.count) || 0,
                musicEvents: Number(musicEvents[0]?.count) || 0,
                comedyEvents: Number(comedyEvents[0]?.count) || 0,
                sportsEvents: Number(sportsEvents[0]?.count) || 0,
                totalRestaurants: Number(restaurants[0]?.count) || 0,
                totalUsers: Number(users[0]?.count) || 0,
                totalBookings: Number(totalBookings[0]?.total) || 0,
                eventBookings: Number(eventBookings[0]?.total) || 0,
                restaurantBookings: Number(restaurantBookings[0]?.total) || 0,
                pendingSellerRequests: Number(pendingSellers[0]?.count) || 0
            }
        });
    } catch (error) {
        console.error('Stats error:', error);
        res.status(500).json({ success: false, message: 'Failed to load statistics: ' + error.message });
    }
});

/**
 * GET /api/admin/users
 * Excludes admin
 */
router.get('/users', authenticate, isAdmin, async (req, res) => {
    try {
        const [users] = await pool.query(`
            SELECT 
                u.uid,
                u.first_name,
                u.last_name,
                u.email,
                u.phone_number,
                u.city,
                u.is_seller,
                u.seller_status,
                u.created_at,
                sr.request_id as seller_request_id,
                sr.status as seller_request_status,
                sr.reason as seller_reason,
                sr.created_at as seller_request_date
            FROM users u
            LEFT JOIN (
                SELECT 
                    sr1.*
                FROM seller_requests sr1
                INNER JOIN (
                    SELECT user_uid, MAX(created_at) as max_date
                    FROM seller_requests
                    GROUP BY user_uid
                ) sr2 ON sr1.user_uid = sr2.user_uid AND sr1.created_at = sr2.max_date
            ) sr ON u.uid = sr.user_uid
            WHERE u.is_active = 1
              AND u.email != 'admin@stepout.com'
            ORDER BY u.created_at DESC
        `);

        const formatted = users.map(function(u) {
            return {
                uid: u.uid,
                name: `${u.first_name || ''} ${u.last_name || ''}`.trim() || 'User',
                email: u.email || '—',
                phone_number: u.phone_number || '—',
                city: u.city || '—',
                is_seller: u.is_seller || 0,
                seller_status: u.seller_status || 'none',
                seller_request_id: u.seller_request_id || null,
                seller_request_status: u.seller_request_status || null,
                seller_reason: u.seller_reason || null,
                seller_request_date: u.seller_request_date || null,
                joined: u.created_at
            };
        });

        res.json({ success: true, data: formatted });
    } catch (error) {
        console.error('Get users error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch users: ' + error.message });
    }
});

/**
 * GET /api/admin/seller-requests
 */
router.get('/seller-requests', authenticate, isAdmin, async (req, res) => {
    try {
        const [requests] = await pool.query(`
            SELECT sr.*, u.first_name, u.last_name, u.email as user_email
            FROM seller_requests sr
            LEFT JOIN users u ON sr.user_uid = u.uid
            ORDER BY sr.created_at DESC
        `);

        const formatted = requests.map(function(r) {
            return {
                request_id: r.request_id,
                user_uid: r.user_uid,
                name: r.name || `${r.first_name || ''} ${r.last_name || ''}`.trim() || 'User',
                email: r.email || r.user_email || '—',
                contact_number: r.contact_number || '—',
                reason: r.reason || '—',
                status: r.status || 'pending',
                created_at: r.created_at
            };
        });

        res.json({ success: true, data: formatted });
    } catch (error) {
        console.error('Get seller requests error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch seller requests: ' + error.message });
    }
});

/**
 * PUT /api/admin/seller-requests/:id
 */
router.put('/seller-requests/:id', authenticate, isAdmin, async (req, res) => {
    try {
        const { status, user_uid } = req.body;

        if (!status || !['approved', 'rejected'].includes(status)) {
            return res.status(400).json({ success: false, message: 'Valid status (approved/rejected) is required' });
        }

        await pool.query(
            'UPDATE seller_requests SET status = ? WHERE request_id = ?',
            [status, req.params.id]
        );

        if (user_uid) {
            await pool.query(
                'UPDATE users SET is_seller = ?, seller_status = ? WHERE uid = ?',
                [status === 'approved' ? 1 : 0, status, user_uid]
            );
        }

        res.json({ success: true, message: 'Seller request ' + status + ' successfully' });
    } catch (error) {
        console.error('Update seller request error:', error);
        res.status(500).json({ success: false, message: 'Failed to update seller request: ' + error.message });
    }
});

/**
 * GET /api/admin/bookings
 * - Excludes C2C purchases (they're in marketplace section)
 * - Event: platform_earnings = cancellation_charge (50% of ticket+fee)
 * - Restaurant: platform_earnings = ₹30/seat, total_cost unchanged
 * - Fallback calc uses 50/50 (not 25/75)
 */
router.get('/bookings', authenticate, isAdmin, async (req, res) => {
    try {
        const [bookings] = await pool.query(`
            SELECT 
                b.*,
                u.first_name,
                u.last_name,
                u.email as user_email,
                e.name as event_name,
                e.price as event_price,
                r.name as restaurant_name
            FROM bookings b
            LEFT JOIN users u ON b.user_uid = u.uid
            LEFT JOIN events e ON b.event_id = e.event_id
            LEFT JOIN restaurants r ON b.restaurant_id = r.restaurant_id
            WHERE b.booking_id NOT IN (
                SELECT booking_id FROM resale_transactions 
                WHERE status = 'completed' AND booking_id IS NOT NULL
            )
            ORDER BY b.created_at DESC
        `);

        if (!bookings.length) {
            return res.json({ success: true, data: [] });
        }

        var formatted = bookings.map(function(b) {
            var isEvent = !!b.event_id;
            var isRestaurant = !!b.restaurant_id;
            var status = b.status || 'confirmed';
            
            var currentQty = Number(b.quantity) || 0;
            var originalQty = Number(b.original_quantity) || currentQty;
            
            var isPartiallyCancelled = (originalQty > currentQty && currentQty > 0);
            var isFullyCancelled = status === 'cancelled';
            
            var cancelledSeats = 0;
            var platformEarnings = 0;
            var refundAmount = 0;
            
            if (isFullyCancelled || isPartiallyCancelled) {
                if (isFullyCancelled) {
                    cancelledSeats = originalQty > 0 ? originalQty : currentQty;
                } else {
                    cancelledSeats = originalQty - currentQty;
                }
                
                platformEarnings = Number(b.cancellation_charge) || 0;
                refundAmount = Number(b.refund_amount) || 0;
                
                // Fallback for legacy bookings: 50/50 (not 25/75)
                if (platformEarnings === 0 && cancelledSeats > 0) {
                    if (isEvent) {
                        var pricePerSeat = Number(b.price_per_seat) || 0;
                        if (pricePerSeat === 0 && b.event_price) {
                            pricePerSeat = Number(b.event_price) + 15;
                        }
                        var totalCancelled = pricePerSeat * cancelledSeats;
                        platformEarnings = Math.round((totalCancelled * 0.5) * 100) / 100;
                        refundAmount = Math.round((totalCancelled * 0.5) * 100) / 100;
                    } else if (isRestaurant) {
                        platformEarnings = 30 * cancelledSeats;
                    }
                }
            }

            var displayStatus = status;
            if (isPartiallyCancelled && status !== 'cancelled') {
                displayStatus = 'partially_cancelled';
            }

            return {
                booking_id: b.booking_id,
                user_name: `${b.first_name || ''} ${b.last_name || ''}`.trim() || 'User',
                user_email: b.user_email || '—',
                entity_name: b.event_name || b.restaurant_name || '—',
                booking_date: b.booking_date ? new Date(b.booking_date).toLocaleDateString('en-IN', {day:'numeric', month:'short', year:'numeric'}) : '—',
                booking_time: b.booking_time || '—',
                quantity: currentQty,
                original_quantity: originalQty,
                total_cost: Number(b.total_cost) || 0,
                cancellation_charge: Number(b.cancellation_charge) || 0,
                refund_amount: refundAmount,
                platform_earnings: platformEarnings,
                status: displayStatus,
                created_at: b.created_at,
                is_event: isEvent,
                is_restaurant: isRestaurant,
                is_cancelled: isFullyCancelled,
                is_partially_cancelled: isPartiallyCancelled,
                cancelled_seats: cancelledSeats,
                cancellation_date: b.cancellation_date
            };
        });

        res.json({ success: true, data: formatted });
    } catch (error) {
        console.error('Get admin bookings error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch bookings: ' + error.message });
    }
});

/**
 * GET /api/admin/marketplace/listed
 * For the new C2C Marketplace section — active listings
 */
router.get('/marketplace/listed', authenticate, isAdmin, async (req, res) => {
    try {
        const [listings] = await pool.query(`
            SELECT 
                m.*,
                u.first_name as seller_first_name,
                u.last_name as seller_last_name,
                c.name as category_name
            FROM marketplace_listings m
            LEFT JOIN users u ON m.seller_uid = u.uid
            LEFT JOIN events e ON m.event_id = e.event_id
            LEFT JOIN categories c ON e.category_id = c.category_id
            WHERE m.status = 'available' AND m.quantity_available > 0
            ORDER BY m.created_at DESC
        `);

        const formatted = listings.map(function(l) {
            return {
                ticket_id: l.ticket_id,
                seller_name: `${l.seller_first_name || ''} ${l.seller_last_name || ''}`.trim() || 'Seller',
                event_name: l.event_name,
                category_name: l.category_name || '—',
                listing_date: l.created_at,
                quantity: l.quantity_available,
                selling_price: Number(l.selling_price) || 0,
                original_price: Number(l.original_price) || 0,
                platform_earnings: Number(l.platform_fee) || 40
            };
        });

        res.json({ success: true, data: formatted });
    } catch (error) {
        console.error('Get admin listed tickets error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch listings: ' + error.message });
    }
});

/**
 * GET /api/admin/marketplace/sold
 * For the new C2C Marketplace section — sold tickets
 */
router.get('/marketplace/sold', authenticate, isAdmin, async (req, res) => {
    try {
        const [transactions] = await pool.query(`
            SELECT 
                rt.*,
                m.event_name,
                c.name as category_name,
                seller.first_name as seller_first_name,
                seller.last_name as seller_last_name,
                buyer.first_name as buyer_first_name,
                buyer.last_name as buyer_last_name
            FROM resale_transactions rt
            LEFT JOIN marketplace_listings m ON rt.ticket_id = m.ticket_id
            LEFT JOIN events e ON m.event_id = e.event_id
            LEFT JOIN categories c ON e.category_id = c.category_id
            LEFT JOIN users seller ON rt.seller_uid = seller.uid
            LEFT JOIN users buyer ON rt.buyer_uid = buyer.uid
            WHERE rt.status = 'completed'
            ORDER BY rt.transaction_date DESC
        `);

        const formatted = transactions.map(function(t) {
            return {
                transaction_id: t.transaction_id,
                seller_name: `${t.seller_first_name || ''} ${t.seller_last_name || ''}`.trim() || 'Seller',
                buyer_name: `${t.buyer_first_name || ''} ${t.buyer_last_name || ''}`.trim() || 'Buyer',
                event_name: t.event_name,
                category_name: t.category_name || '—',
                quantity: Number(t.quantity) || 0,
                price_paid_to_seller: Number(t.price_per_ticket) || 0,
                platform_earning: (Number(t.platform_fee) || 40) * (Number(t.quantity) || 1),
                transaction_date: t.transaction_date
            };
        });

        res.json({ success: true, data: formatted });
    } catch (error) {
        console.error('Get admin sold tickets error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch sold tickets: ' + error.message });
    }
});

/**
 * GET /api/admin/events
 */
router.get('/events', authenticate, isAdmin, async (req, res) => {
    try {
        const [events] = await pool.query(`
            SELECT e.*, c.name as category_name
            FROM events e
            LEFT JOIN categories c ON e.category_id = c.category_id
            ORDER BY e.created_at DESC
        `);

        var formatted = events.map(function(e) {
            return {
                ...e,
                images: e.images ? JSON.parse(e.images) : []
            };
        });

        res.json({ success: true, data: formatted });
    } catch (error) {
        console.error('Get admin events error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch events' });
    }
});

/**
 * GET /api/admin/restaurants
 */
router.get('/restaurants', authenticate, isAdmin, async (req, res) => {
    try {
        const [restaurants] = await pool.query('SELECT * FROM restaurants ORDER BY created_at DESC');

        var formatted = restaurants.map(function(r) {
            return {
                ...r,
                images: r.images ? JSON.parse(r.images) : []
            };
        });

        res.json({ success: true, data: formatted });
    } catch (error) {
        console.error('Get admin restaurants error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch restaurants' });
    }
});

module.exports = router;