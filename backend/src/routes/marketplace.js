/**
 * Marketplace Routes - C2C Ticket Resale
 * Enables users to list and purchase tickets from other users
 * Listing: seller pays ₹40 fee, price ≤ original event price
 * Purchase: buyer pays listing price + ₹40 fee, seller gets listing price × qty
 * C2C purchases are NON-CANCELLABLE
 */

const express = require('express');
const { pool, generateId } = require('../config/database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

const PLATFORM_FEE_PER_TICKET = 40;

function safeParseJSON(value) {
    if (!value) return [];
    if (Array.isArray(value)) return value;
    try {
        return JSON.parse(value);
    } catch (e) {
        if (typeof value === 'string' && value.startsWith('http')) {
            return [value];
        }
        return [];
    }
}

/**
 * GET /api/marketplace
 * Retrieves all available ticket listings with seller information
 */
router.get('/', async function(req, res) {
    try {
        var [listings] = await pool.query(`
            SELECT 
                m.*,
                u.first_name as seller_first_name,
                u.last_name as seller_last_name,
                u.phone_number as seller_contact
            FROM marketplace_listings m
            LEFT JOIN users u ON m.seller_uid = u.uid
            WHERE m.status = 'available' 
              AND m.quantity_available > 0
            ORDER BY m.created_at DESC
        `);

        var formatted = listings.map(function(l) {
            return {
                ...l,
                seller_name: `${l.seller_first_name || ''} ${l.seller_last_name || ''}`.trim() || 'Seller',
                seller_contact: l.seller_contact || 'Not provided'
            };
        });

        res.json({ success: true, data: formatted });
    } catch (error) {
        console.error('Get marketplace error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch marketplace listings' 
        });
    }
});

/**
 * GET /api/marketplace/eligible-listings
 * Retrieves events where the user can list tickets for resale
 */
router.get('/eligible-listings', authenticate, async function(req, res) {
    try {
        var uid = req.uid;

        var [users] = await pool.query(
            'SELECT is_seller, seller_status FROM users WHERE uid = ?',
            [uid]
        );

        if (!users.length || users[0].is_seller !== 1 || users[0].seller_status !== 'approved') {
            return res.status(403).json({ 
                success: false, 
                message: 'You must be a verified seller. Apply for seller status first.' 
            });
        }

        var [bookings] = await pool.query(`
            SELECT 
                b.*,
                e.event_id,
                e.name,
                e.event_date,
                e.location,
                e.price,
                e.total_seats,
                e.booked_seats,
                e.images
            FROM bookings b
            INNER JOIN events e ON b.event_id = e.event_id
            WHERE b.user_uid = ? 
              AND b.status = 'confirmed'
              AND b.quantity > 0  
              AND (e.total_seats - e.booked_seats) <= 0
              AND e.event_date >= CURDATE()
              AND e.is_active = 1
        `, [uid]);

        var eligible = [];
        for (var i = 0; i < bookings.length; i++) {
            var booking = bookings[i];
            
            var [listed] = await pool.query(`
                SELECT 
                    SUM(quantity_available) as total_listed,
                    SUM(CASE WHEN status = 'sold' THEN quantity_available ELSE 0 END) as total_sold
                FROM marketplace_listings 
                WHERE seller_uid = ? AND event_id = ? AND status IN ('available', 'sold')
            `, [uid, booking.event_id]);

            var totalListed = parseInt(listed[0]?.total_listed) || 0;
            var totalSold = parseInt(listed[0]?.total_sold) || 0;
            var originalQty = booking.quantity || 1;
            
            var remainingTickets = originalQty - totalListed;

            if (remainingTickets > 0) {
                var [active] = await pool.query(
                    'SELECT ticket_id FROM marketplace_listings WHERE event_id = ? AND seller_uid = ? AND status = "available"',
                    [booking.event_id, uid]
                );

                var parsedImages = safeParseJSON(booking.images);
                
                eligible.push({
                    ...booking,
                    event_id: booking.event_id,
                    name: booking.name,
                    event_date: booking.event_date,
                    location: booking.location,
                    price: booking.price,
                    images: parsedImages,
                    user_ticket_count: remainingTickets,
                    original_ticket_count: originalQty,
                    total_listed: totalListed,
                    has_active_listing: active.length > 0
                });
            }
        }

        res.json({ success: true, data: eligible });
    } catch (error) {
        console.error('Get eligible listings error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch eligible listings: ' + error.message 
        });
    }
});

/**
 * POST /api/marketplace/list
 * Lists a ticket for resale in the marketplace
 */
router.post('/list', authenticate, async function(req, res) {
    try {
        var { event_id, quantity_to_sell, selling_price } = req.body;
        var uid = req.uid;

        if (!event_id) {
            return res.status(400).json({ success: false, message: 'Event ID is required' });
        }

        if (!quantity_to_sell || quantity_to_sell < 1 || quantity_to_sell > 5) {
            return res.status(400).json({ success: false, message: 'Quantity must be between 1 and 5' });
        }

        if (!selling_price || selling_price <= 0) {
            return res.status(400).json({ success: false, message: 'Valid selling price is required' });
        }

        var [users] = await pool.query(
            'SELECT is_seller, seller_status, phone_number, first_name, last_name FROM users WHERE uid = ?',
            [uid]
        );

        if (!users.length || users[0].is_seller !== 1 || users[0].seller_status !== 'approved') {
            return res.status(403).json({ success: false, message: 'You must be a verified seller.' });
        }

        var [events] = await pool.query(`
            SELECT name, event_date, location, price, total_seats, booked_seats, images 
            FROM events 
            WHERE event_id = ? AND is_active = 1
        `, [event_id]);

        if (!events.length) {
            return res.status(404).json({ success: false, message: 'Event not found' });
        }

        var event = events[0];
        var available = (event.total_seats || 0) - (event.booked_seats || 0);

        if (available > 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'Tickets are still available on the platform. You can only resell sold-out events.' 
            });
        }

        var [bookings] = await pool.query(
            'SELECT booking_id, quantity FROM bookings WHERE user_uid = ? AND event_id = ? AND status = "confirmed" AND quantity > 0',
            [uid, event_id]
        );

        if (!bookings.length) {
            return res.status(403).json({ 
                success: false, 
                message: 'You must have a confirmed booking for this event to list tickets.' 
            });
        }

        var [listed] = await pool.query(`
            SELECT SUM(quantity_available) as total_listed
            FROM marketplace_listings 
            WHERE seller_uid = ? AND event_id = ? AND status IN ('available', 'sold')
        `, [uid, event_id]);

        var totalListed = parseInt(listed[0]?.total_listed) || 0;
        var originalQty = bookings[0].quantity || 1;
        var remainingTickets = originalQty - totalListed;

        if (remainingTickets <= 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'You have already listed all your tickets for this event.' 
            });
        }

        if (quantity_to_sell > remainingTickets) {
            return res.status(400).json({ 
                success: false, 
                message: 'You only have ' + remainingTickets + ' ticket(s) left to list.' 
            });
        }

        var originalPrice = Number(event.price) || 0;

        // Selling price cannot exceed original ticket price (excluding fee)
        if (Number(selling_price) > originalPrice && originalPrice > 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'Selling price (₹' + selling_price + ') cannot exceed original price (₹' + originalPrice + ')' 
            });
        }

        var [active] = await pool.query(
            'SELECT ticket_id FROM marketplace_listings WHERE event_id = ? AND seller_uid = ? AND status = "available"',
            [event_id, uid]
        );

        if (active.length) {
            return res.status(409).json({ 
                success: false, 
                message: 'You already have an active listing for this event.' 
            });
        }

        var ticketId = generateId('tkt');
        var eventImages = safeParseJSON(event.images);
        var eventImage = eventImages.length > 0 ? eventImages[0] : '';

        await pool.query(`
            INSERT INTO marketplace_listings (
                ticket_id, seller_uid, event_id, event_name, event_date,
                event_location, event_image, quantity_available, original_price,
                selling_price, platform_fee, listing_fee_paid, seller_contact, booking_id, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'available')
        `, [
            ticketId, uid, event_id, event.name, event.event_date,
            event.location || 'Indore', eventImage, quantity_to_sell, originalPrice,
            Number(selling_price), PLATFORM_FEE_PER_TICKET, 1, users[0].phone_number || 'Not provided',
            bookings[0].booking_id
        ]);

        res.status(201).json({
            success: true,
            message: 'Ticket listed successfully! 🎫',
            ticket_id: ticketId,
            platform_fee: PLATFORM_FEE_PER_TICKET,
            listing_fee_paid: true,
            remaining_tickets: remainingTickets - quantity_to_sell
        });
    } catch (error) {
        console.error('List ticket error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to list ticket: ' + error.message 
        });
    }
});

/**
 * GET /api/marketplace/my-listings
 */
router.get('/my-listings', authenticate, async function(req, res) {
    try {
        var [listings] = await pool.query(`
            SELECT * FROM marketplace_listings 
            WHERE seller_uid = ?
            ORDER BY created_at DESC
        `, [req.uid]);

        res.json({ success: true, data: listings });
    } catch (error) {
        console.error('Get my listings error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch your listings' 
        });
    }
});

/**
 * DELETE /api/marketplace/listing/:id
 */
router.delete('/listing/:id', authenticate, async function(req, res) {
    try {
        var [listings] = await pool.query(
            'SELECT * FROM marketplace_listings WHERE ticket_id = ? AND seller_uid = ? AND status = "available"',
            [req.params.id, req.uid]
        );

        if (!listings.length) {
            return res.status(404).json({ 
                success: false, 
                message: 'Listing not found or already sold' 
            });
        }

        await pool.query(
            'UPDATE marketplace_listings SET status = ? WHERE ticket_id = ?',
            ['cancelled', req.params.id]
        );

        res.json({
            success: true,
            message: 'Listing cancelled successfully'
        });
    } catch (error) {
        console.error('Cancel listing error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to cancel listing' 
        });
    }
});

/**
 * POST /api/marketplace/:id/buy
 * Purchases a ticket from the marketplace
 * Buyer pays: (selling_price × qty) + ₹40 fee
 * Seller gets: selling_price × qty (no fee deduction from seller here — seller paid ₹40 at listing time)
 * Creates a non-cancellable booking for buyer
 */
router.post('/:id/buy', authenticate, async function(req, res) {
    try {
        var { quantity_purchased, payment_method } = req.body;
        var ticketId = req.params.id;
        var buyerUid = req.uid;

        if (!quantity_purchased || quantity_purchased < 1) {
            return res.status(400).json({ success: false, message: 'Valid quantity required' });
        }

        var [listings] = await pool.query(`
            SELECT 
                m.*,
                u.first_name as seller_first_name,
                u.last_name as seller_last_name,
                u.phone_number as seller_contact
            FROM marketplace_listings m
            LEFT JOIN users u ON m.seller_uid = u.uid
            WHERE m.ticket_id = ? AND m.status = 'available' AND m.quantity_available > 0
        `, [ticketId]);

        if (!listings.length) {
            return res.status(404).json({ success: false, message: 'Listing not available' });
        }

        var listing = listings[0];

        if (listing.seller_uid === buyerUid) {
            return res.status(400).json({ success: false, message: 'You cannot buy your own listing' });
        }

        if (quantity_purchased > listing.quantity_available) {
            return res.status(409).json({ 
                success: false, 
                message: 'Only ' + listing.quantity_available + ' ticket(s) available' 
            });
        }

        var [existingBookings] = await pool.query(`
            SELECT SUM(quantity) as total_tickets
            FROM bookings 
            WHERE user_uid = ? AND event_id = ? AND status = 'confirmed'
        `, [buyerUid, listing.event_id]);

        var existingTickets = Number(existingBookings[0]?.total_tickets) || 0;
        var totalAfterPurchase = existingTickets + quantity_purchased;

        if (totalAfterPurchase > 5) {
            return res.status(400).json({ 
                success: false, 
                message: 'You already have ' + existingTickets + ' ticket(s) for this event. Maximum 5 tickets per user.' 
            });
        }

        var sellingPricePerTicket = Number(listing.selling_price) || 0;
        var totalSellingPrice = sellingPricePerTicket * quantity_purchased;
        var buyerPlatformFee = PLATFORM_FEE_PER_TICKET;
        var buyerPays = totalSellingPrice + buyerPlatformFee;
        var sellerReceives = totalSellingPrice;

        var newQuantity = listing.quantity_available - quantity_purchased;
        var newStatus = newQuantity === 0 ? 'sold' : 'available';

        await pool.query(`
            UPDATE marketplace_listings 
            SET quantity_available = ?, status = ? 
            WHERE ticket_id = ?
        `, [newQuantity, newStatus, ticketId]);

        // ---------- Create Buyer Booking (C2C, non-cancellable) ----------
        var buyerBookingId = generateId('book');
        var buyerPaymentId = generateId('pay');
        
        var [eventData] = await pool.query(
            'SELECT price FROM events WHERE event_id = ?',
            [listing.event_id]
        );
        
        // price_per_seat = selling price (what buyer actually paid per ticket, excluding ₹40 fee)
        var buyerPricePerSeat = sellingPricePerTicket;
        
        // total_cost = (selling_price × qty) + ₹40 fee
        var buyerTotalCost = buyerPays;

        await pool.query(`
            INSERT INTO bookings (
                booking_id, user_uid, event_id, quantity,
                booking_date, booking_time, total_cost,
                price_per_seat, payment_id, status,
                refund_eligible, refund_percentage,
                refund_amount, cancellation_charge,
                original_quantity
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', 0, 0.00, 0.00, 0.00, ?)
        `, [
            buyerBookingId, buyerUid, listing.event_id, quantity_purchased,
            new Date().toISOString().split('T')[0],
            null,
            buyerTotalCost,
            buyerPricePerSeat,
            buyerPaymentId,
            quantity_purchased
        ]);

        // ---------- Reduce Seller's Booking ----------
        var [sellerBookings] = await pool.query(`
            SELECT booking_id, quantity FROM bookings 
            WHERE user_uid = ? AND event_id = ? AND status = 'confirmed'
            ORDER BY created_at ASC
            LIMIT 1
        `, [listing.seller_uid, listing.event_id]);

        if (sellerBookings.length) {
            var sellerBooking = sellerBookings[0];
            var newBookingQty = Math.max(0, Number(sellerBooking.quantity) - quantity_purchased);
            
            if (newBookingQty === 0) {
                await pool.query(
                    'UPDATE bookings SET status = ? WHERE booking_id = ?',
                    ['cancelled', sellerBooking.booking_id]
                );
            } else {
                await pool.query(
                    'UPDATE bookings SET quantity = ? WHERE booking_id = ?',
                    [newBookingQty, sellerBooking.booking_id]
                );
            }
        }

        // NOTE: booked_seats is intentionally NOT updated here.
        // The seat was already counted when the seller originally booked it.
        // C2C resale only transfers ownership — the seat count remains the same.

        // ---------- Create Resale Transaction ----------
        var transactionId = generateId('trans');
        await pool.query(`
            INSERT INTO resale_transactions (
                transaction_id, ticket_id, buyer_uid, seller_uid,
                quantity, price_per_ticket, original_price,
                platform_fee, total_amount, seller_gets,
                platform_profit, payment_method, status,
                booking_id
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed', ?)
        `, [
            transactionId, ticketId, buyerUid, listing.seller_uid,
            quantity_purchased, sellingPricePerTicket, listing.original_price,
            buyerPlatformFee, buyerPays, sellerReceives,
            buyerPlatformFee, payment_method || 'upi',
            buyerBookingId
        ]);

        // ---------- Payment Record (with booking_id) ----------
        var paymentId = generateId('pay');
        await pool.query(`
            INSERT INTO payments (
                payment_id, user_uid, booking_id, amount, method, status
            ) VALUES (?, ?, ?, ?, ?, 'completed')
        `, [paymentId, buyerUid, buyerBookingId, buyerPays, payment_method || 'upi']);

        res.json({
            success: true,
            message: 'Purchase confirmed! 🎉',
            transaction_id: transactionId,
            booking_id: buyerBookingId,
            total_amount: buyerPays,
            platform_fee: buyerPlatformFee,
            seller_receives: sellerReceives,
            original_price: listing.original_price,
            selling_price: sellingPricePerTicket,
            buyer_total_tickets: totalAfterPurchase
        });
    } catch (error) {
        console.error('Buy ticket error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Purchase failed: ' + error.message 
        });
    }
});

/**
 * GET /api/marketplace/my-purchases
 */
router.get('/my-purchases', authenticate, async function(req, res) {
    try {
        var [purchases] = await pool.query(`
            SELECT 
                rt.*,
                t.event_name,
                t.event_date,
                t.event_image,
                t.event_location
            FROM resale_transactions rt
            LEFT JOIN marketplace_listings t ON rt.ticket_id = t.ticket_id
            WHERE rt.buyer_uid = ?
            ORDER BY rt.transaction_date DESC
        `, [req.uid]);

        res.json({ success: true, data: purchases });
    } catch (error) {
        console.error('Get purchases error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch purchases' 
        });
    }
});

module.exports = router;