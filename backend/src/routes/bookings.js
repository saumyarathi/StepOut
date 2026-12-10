/**
 * Bookings Routes
 * Handles event ticket bookings and restaurant table reservations
 * Event bookings include ₹15 per-ticket platform fee
 * Cancellation: 50% refund to user, 50% platform (event), ₹30/seat non-refundable (restaurant)
 * C2C purchases are non-cancellable
 */

const express = require('express');
const { pool, generateId } = require('../config/database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// Event platform fee per ticket
const EVENT_PLATFORM_FEE = 15;
// Restaurant booking fee per seat
const RESTAURANT_FEE_PER_SEAT = 30;

/**
 * Ensures all required columns exist in the bookings table
 */
async function ensureBookingColumns() {
    try {
        var [columns] = await pool.query(`
            SELECT COLUMN_NAME 
            FROM INFORMATION_SCHEMA.COLUMNS 
            WHERE TABLE_NAME = 'bookings' 
            AND COLUMN_NAME = 'refund_eligible'
        `);
        
        if (columns.length === 0) {
            console.log('Adding missing columns to bookings table...');
            await pool.query(`
                ALTER TABLE bookings 
                ADD COLUMN refund_eligible TINYINT DEFAULT 0,
                ADD COLUMN refund_percentage DECIMAL(5,2) DEFAULT 0,
                ADD COLUMN refund_amount DECIMAL(10,2) DEFAULT 0,
                ADD COLUMN cancellation_charge DECIMAL(10,2) DEFAULT 0,
                ADD COLUMN cancellation_date TIMESTAMP NULL,
                ADD COLUMN price_per_seat DECIMAL(10,2) DEFAULT 0,
                ADD COLUMN original_quantity INT DEFAULT 1
            `);
            console.log('Columns added successfully');
        } else {
            var [origCol] = await pool.query(`
                SELECT COLUMN_NAME 
                FROM INFORMATION_SCHEMA.COLUMNS 
                WHERE TABLE_NAME = 'bookings' 
                AND COLUMN_NAME = 'original_quantity'
            `);
            
            if (origCol.length === 0) {
                console.log('Adding original_quantity column...');
                await pool.query(`
                    ALTER TABLE bookings 
                    ADD COLUMN original_quantity INT DEFAULT 1
                `);
                console.log('original_quantity column added');
            }
        }
    } catch (error) {
        console.error('Error ensuring columns:', error.message);
    }
}

/**
 * Checks whether a booking is a C2C marketplace purchase (non-cancellable)
 */
async function isC2CBooking(bookingId) {
    try {
        var [rows] = await pool.query(
            'SELECT 1 FROM resale_transactions WHERE booking_id = ? AND status = "completed" LIMIT 1',
            [bookingId]
        );
        return rows.length > 0;
    } catch (error) {
        console.error('isC2CBooking error:', error);
        return false;
    }
}

/**
 * Calculates the total tickets a user has for an event
 */
async function getUserTotalTickets(userUid, eventId) {
    var [bookings] = await pool.query(
        'SELECT SUM(quantity) as total FROM bookings WHERE user_uid = ? AND event_id = ? AND status = "confirmed"',
        [userUid, eventId]
    );
    var bookingTotal = Number(bookings[0]?.total) || 0;
    
    var [resalePurchases] = await pool.query(
        'SELECT SUM(quantity) as total FROM resale_transactions WHERE buyer_uid = ? AND ticket_id IN (SELECT ticket_id FROM marketplace_listings WHERE event_id = ?) AND status = "completed"',
        [userUid, eventId]
    );
    var resaleTotal = Number(resalePurchases[0]?.total) || 0;
    
    return bookingTotal + resaleTotal;
}

/**
 * Retrieves detailed booking information including event price
 */
async function getBookingDetails(bookingId) {
    var [bookings] = await pool.query(`
        SELECT 
            b.*,
            e.price as event_price,
            e.name as event_name
        FROM bookings b
        LEFT JOIN events e ON b.event_id = e.event_id
        WHERE b.booking_id = ?
    `, [bookingId]);
    return bookings[0] || null;
}

// Initialize database columns
ensureBookingColumns();

/**
 * POST /api/bookings
 * Creates a new booking for an event or restaurant
 * Event bookings: total = (ticketPrice + ₹15) × qty
 * Restaurant bookings: total = ₹30 × qty
 * Response includes full breakdown for frontend display
 */
router.post('/', authenticate, async function(req, res) {
    try {
        var { 
            event_id, restaurant_id, quantity, 
            booking_date, booking_time, payment_method
        } = req.body;

        var uid = req.uid;

        console.log('Booking request:', { uid: uid, event_id: event_id, restaurant_id: restaurant_id, quantity: quantity });

        if (!event_id && !restaurant_id) {
            return res.status(400).json({ 
                success: false, 
                message: 'Event or restaurant is required' 
            });
        }

        if (!quantity || quantity < 1) {
            return res.status(400).json({ 
                success: false, 
                message: 'Valid quantity is required' 
            });
        }

        var bookingId = generateId('book');
        var paymentId = generateId('pay');
        var finalTotalCost = 0;
        var pricePerSeat = 0;

        // Breakdown variables
        var ticketPrice = 0;
        var platformFeePerTicket = 0;
        var platformFeeTotal = 0;
        var ticketSubtotal = 0;
        var bookingType = 'event';

        // ---------- Event Booking ----------
        if (event_id) {
            bookingType = 'event';
            var alreadyBooked = await getUserTotalTickets(uid, event_id);
            var totalAfterBooking = alreadyBooked + quantity;

            if (totalAfterBooking > 5) {
                return res.status(400).json({ 
                    success: false, 
                    message: 'You can book maximum 5 tickets total for this event. You already have ' + alreadyBooked + ' tickets booked/purchased from marketplace.' 
                });
            }

            var [events] = await pool.query(`
                SELECT name, price, total_seats, booked_seats 
                FROM events 
                WHERE event_id = ? AND is_active = 1
            `, [event_id]);

            if (!events.length) {
                return res.status(404).json({ 
                    success: false, 
                    message: 'Event not found' 
                });
            }

            var event = events[0];
            var available = (event.total_seats || 0) - (event.booked_seats || 0);

            if (available < quantity) {
                return res.status(409).json({ 
                    success: false, 
                    message: 'Only ' + available + ' seats available' 
                });
            }

            ticketPrice = Number(event.price) || 0;
            platformFeePerTicket = EVENT_PLATFORM_FEE;
            platformFeeTotal = platformFeePerTicket * quantity;
            ticketSubtotal = ticketPrice * quantity;
            
            // price_per_seat = ticket price + ₹15 platform fee
            pricePerSeat = parseFloat((ticketPrice + EVENT_PLATFORM_FEE).toFixed(2));
            // total_cost = (ticket + fee) × qty
            finalTotalCost = parseFloat((pricePerSeat * quantity).toFixed(2));

            await pool.query(
                'UPDATE events SET booked_seats = booked_seats + ? WHERE event_id = ?',
                [quantity, event_id]
            );

            await pool.query(`
                INSERT INTO bookings (
                    booking_id, user_uid, event_id, quantity,
                    booking_date, booking_time, total_cost,
                    price_per_seat, payment_id, status,
                    refund_eligible, refund_percentage,
                    refund_amount, cancellation_charge,
                    original_quantity
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', 1, 50.00, 0.00, 0.00, ?)
            `, [
                bookingId, uid, event_id, quantity,
                booking_date || new Date().toISOString().split('T')[0],
                booking_time || null,
                finalTotalCost, pricePerSeat, paymentId,
                quantity
            ]);

            console.log('Event booking created:', bookingId, 'Total:', finalTotalCost, 'PricePerSeat:', pricePerSeat);
        }

        // ---------- Restaurant Booking ----------
        if (restaurant_id) {
            bookingType = 'restaurant';
            var [restaurants] = await pool.query(
                'SELECT name FROM restaurants WHERE restaurant_id = ? AND is_active = 1',
                [restaurant_id]
            );

            if (!restaurants.length) {
                return res.status(404).json({ 
                    success: false, 
                    message: 'Restaurant not found' 
                });
            }

            ticketPrice = 0;
            platformFeePerTicket = RESTAURANT_FEE_PER_SEAT;
            platformFeeTotal = platformFeePerTicket * quantity;
            ticketSubtotal = 0;
            
            pricePerSeat = RESTAURANT_FEE_PER_SEAT;
            finalTotalCost = parseFloat((pricePerSeat * quantity).toFixed(2));

            await pool.query(`
                INSERT INTO bookings (
                    booking_id, user_uid, restaurant_id, quantity,
                    booking_date, booking_time, total_cost,
                    price_per_seat, payment_id, status,
                    refund_eligible, refund_percentage,
                    refund_amount, cancellation_charge,
                    original_quantity
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', 0, 0.00, 0.00, 0.00, ?)
            `, [
                bookingId, uid, restaurant_id, quantity,
                booking_date || new Date().toISOString().split('T')[0],
                booking_time || null,
                finalTotalCost, pricePerSeat, paymentId,
                quantity
            ]);

            console.log('Restaurant booking created:', bookingId, 'Total:', finalTotalCost);
        }

        // ---------- Create Payment Record ----------
        await pool.query(`
            INSERT INTO payments (
                payment_id, user_uid, booking_id, amount, method, status
            ) VALUES (?, ?, ?, ?, ?, 'completed')
        `, [
            paymentId, uid, bookingId, finalTotalCost,
            payment_method || 'upi'
        ]);

        // ✅ RESPONSE with full breakdown
        res.status(201).json({
            success: true,
            message: 'Booking confirmed! 🎉',
            booking_id: bookingId,
            payment_id: paymentId,
            total_cost: finalTotalCost,
            ticket_price: ticketPrice,
            platform_fee_per_ticket: platformFeePerTicket,
            platform_fee_total: platformFeeTotal,
            ticket_subtotal: ticketSubtotal,
            quantity: quantity,
            booking_type: bookingType
        });

    } catch (error) {
        console.error('Create booking error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to create booking: ' + error.message 
        });
    }
});

/**
 * GET /api/bookings
 * Retrieves all bookings for the authenticated user
 * Excludes C2C purchases (they show in "Resale Purchases" tab)
 * Each booking includes ticket_price, platform_fee_per_ticket, platform_fee_total, ticket_subtotal
 */
router.get('/', authenticate, async function(req, res) {
    try {
        var [bookings] = await pool.query(`
            SELECT 
                b.*,
                e.name as event_name,
                e.event_date as display_date,
                e.event_time as display_time,
                e.event_end_time,
                e.duration,
                e.location as event_location,
                e.age_restriction,
                e.total_seats,
                e.booked_seats,
                e.price as event_price,
                r.name as restaurant_name
            FROM bookings b
            LEFT JOIN events e ON b.event_id = e.event_id
            LEFT JOIN restaurants r ON b.restaurant_id = r.restaurant_id
            WHERE b.user_uid = ?
              AND b.booking_id NOT IN (
                  SELECT booking_id FROM resale_transactions 
                  WHERE status = 'completed' AND booking_id IS NOT NULL
              )
            ORDER BY b.booking_date DESC, b.booking_time DESC
        `, [req.uid]);

        var formatted = bookings.map(function(b) {
            var isEvent = !!b.event_id;
            var isRestaurant = !!b.restaurant_id;
            var qty = Number(b.quantity) || 0;
            var pricePerSeat = Number(b.price_per_seat) || 0;
            var totalCost = Number(b.total_cost) || 0;
            
            // Calculate breakdown
            var ticketPrice = 0;
            var feePerTicket = 0;
            var platformFeeTotal = 0;
            var ticketSubtotal = 0;
            
            if (isEvent) {
                feePerTicket = EVENT_PLATFORM_FEE;
                ticketPrice = Math.max(0, pricePerSeat - feePerTicket);
                platformFeeTotal = feePerTicket * qty;
                ticketSubtotal = ticketPrice * qty;
            } else if (isRestaurant) {
                ticketPrice = 0;
                feePerTicket = RESTAURANT_FEE_PER_SEAT;
                platformFeeTotal = feePerTicket * qty;
                ticketSubtotal = 0;
            }
            
            return {
                ...b,
                display_name: b.event_name || b.restaurant_name || 'Booking',
                display_date: b.display_date || b.booking_date,
                display_time: b.display_time || b.booking_time,
                is_event: isEvent,
                is_restaurant: isRestaurant,
                age_restriction: b.age_restriction || 'All Ages',
                available_seats: (b.total_seats || 0) - (b.booked_seats || 0),
                refund_eligible: b.refund_eligible === 1,
                refund_percentage: Number(b.refund_percentage) || 0,
                refund_amount: Number(b.refund_amount) || 0,
                cancellation_charge: Number(b.cancellation_charge) || 0,
                price_per_seat: pricePerSeat,
                original_quantity: Number(b.original_quantity) || qty || 1,
                total_cost: totalCost,
                // ✅ Breakdown fields for frontend
                ticket_price: ticketPrice,
                platform_fee_per_ticket: feePerTicket,
                platform_fee_total: platformFeeTotal,
                ticket_subtotal: ticketSubtotal,
                quantity: qty
            };
        });

        res.json({ success: true, data: formatted });
    } catch (error) {
        console.error('Get bookings error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch bookings' 
        });
    }
});

/**
 * PUT /api/bookings/:id/cancel
 * Cancels a booking (full or partial)
 * Event: 50% refund of (ticket + ₹15) per cancelled ticket, 50% platform
 * Restaurant: ₹30/seat non-refundable (total unchanged)
 * C2C: Non-cancellable
 */
router.put('/:id/cancel', authenticate, async function(req, res) {
    try {
        var { quantity_to_cancel } = req.body;
        var bookingId = req.params.id;
        var uid = req.uid;

        console.log('Cancel request:', { bookingId: bookingId, uid: uid, quantity_to_cancel: quantity_to_cancel });

        // Check if C2C purchase — non-cancellable
        var isC2C = await isC2CBooking(bookingId);
        if (isC2C) {
            return res.status(400).json({
                success: false,
                message: 'C2C marketplace purchases cannot be cancelled. Please list the ticket for resale instead.'
            });
        }

        var [bookings] = await pool.query(`
            SELECT 
                b.*, 
                e.price as event_price,
                e.name as event_name
            FROM bookings b
            LEFT JOIN events e ON b.event_id = e.event_id
            WHERE b.booking_id = ? AND b.user_uid = ? AND b.status IN ('confirmed', 'partially_cancelled')
        `, [bookingId, uid]);

        if (!bookings.length) {
            return res.status(404).json({ 
                success: false, 
                message: 'Booking not found or already cancelled' 
            });
        }

        var booking = bookings[0];
        
        var originalQty = Number(booking.original_quantity) || Number(booking.quantity) || 1;
        var currentQty = Number(booking.quantity) || 0;
        
        if (originalQty === 0 && currentQty > 0) {
            originalQty = currentQty;
            await pool.query(
                'UPDATE bookings SET original_quantity = ? WHERE booking_id = ?',
                [originalQty, bookingId]
            );
        }

        var cancelQty = quantity_to_cancel ? Math.min(Number(quantity_to_cancel), currentQty) : currentQty;

        if (cancelQty <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid cancellation quantity'
            });
        }

        var isEvent = !!booking.event_id;
        var isRestaurant = !!booking.restaurant_id;
        var remainingQty = currentQty - cancelQty;

        var refundAmount = 0;
        var cancellationCharge = 0;
        var message = '';

        // ---------- Event Cancellation ----------
        if (isEvent) {
            var pricePerSeat = Number(booking.price_per_seat) || 0;
            if (pricePerSeat === 0) {
                var ticketPrice = Number(booking.event_price) || 0;
                pricePerSeat = ticketPrice + EVENT_PLATFORM_FEE;
            }
            
            var totalCancelledAmount = pricePerSeat * cancelQty;
            refundAmount = parseFloat((totalCancelledAmount * 0.5).toFixed(2));
            cancellationCharge = parseFloat((totalCancelledAmount * 0.5).toFixed(2));

            await pool.query(
                'UPDATE events SET booked_seats = booked_seats - ? WHERE event_id = ?',
                [cancelQty, booking.event_id]
            );

            if (remainingQty > 0) {
                var newTotalCost = parseFloat((pricePerSeat * remainingQty).toFixed(2));
                await pool.query(`
                    UPDATE bookings 
                    SET quantity = ?,
                        total_cost = ?,
                        status = 'confirmed',
                        cancellation_charge = COALESCE(cancellation_charge, 0) + ?,
                        refund_amount = COALESCE(refund_amount, 0) + ?,
                        original_quantity = ?
                    WHERE booking_id = ?
                `, [remainingQty, newTotalCost, cancellationCharge, refundAmount, originalQty, bookingId]);

                message = 'Partial cancellation: ' + cancelQty + ' ticket(s) cancelled. ₹' + refundAmount.toFixed(2) + ' refunded (50%). Remaining: ' + remainingQty + ' ticket(s). Original: ' + originalQty + ' ticket(s).';
            } else {
                await pool.query(`
                    UPDATE bookings 
                    SET status = 'cancelled',
                        quantity = 0,
                        total_cost = 0,
                        cancellation_charge = COALESCE(cancellation_charge, 0) + ?,
                        refund_amount = COALESCE(refund_amount, 0) + ?,
                        cancellation_date = NOW(),
                        original_quantity = ?
                    WHERE booking_id = ?
                `, [cancellationCharge, refundAmount, originalQty, bookingId]);

                await pool.query(
                    'UPDATE payments SET status = ? WHERE booking_id = ?',
                    ['refunded', bookingId]
                );

                message = 'Booking fully cancelled. ' + cancelQty + ' ticket(s) cancelled. ₹' + refundAmount.toFixed(2) + ' refunded (50%). Platform keeps ₹' + cancellationCharge.toFixed(2) + '. Original: ' + originalQty + ' ticket(s).';
            }

            console.log('Event cancellation:', bookingId, 'Refund: ₹' + refundAmount, 'Platform: ₹' + cancellationCharge, 'Remaining:', remainingQty);
        }

        // ---------- Restaurant Cancellation ----------
        if (isRestaurant) {
            cancellationCharge = RESTAURANT_FEE_PER_SEAT * cancelQty;

            if (remainingQty > 0) {
                await pool.query(`
                    UPDATE bookings 
                    SET quantity = ?,
                        status = 'confirmed',
                        cancellation_charge = COALESCE(cancellation_charge, 0) + ?,
                        original_quantity = ?
                    WHERE booking_id = ?
                `, [remainingQty, cancellationCharge, originalQty, bookingId]);

                message = 'Partial cancellation: ' + cancelQty + ' seat(s) cancelled. ₹' + cancellationCharge + ' charged (₹30/seat, non-refundable). Remaining: ' + remainingQty + ' seat(s). Original: ' + originalQty + ' seat(s).';
            } else {
                await pool.query(`
                    UPDATE bookings 
                    SET status = 'cancelled',
                        quantity = 0,
                        cancellation_charge = COALESCE(cancellation_charge, 0) + ?,
                        cancellation_date = NOW(),
                        original_quantity = ?
                    WHERE booking_id = ?
                `, [cancellationCharge, originalQty, bookingId]);

                await pool.query(
                    'UPDATE payments SET status = ? WHERE booking_id = ?',
                    ['cancelled_no_refund', bookingId]
                );

                message = 'Restaurant reservation fully cancelled. ' + cancelQty + ' seat(s) cancelled. ₹' + cancellationCharge + ' non-refundable charge applied. Original: ' + originalQty + ' seat(s).';
            }

            console.log('Restaurant cancellation:', bookingId, 'Charge: ₹' + cancellationCharge, 'Remaining:', remainingQty);
        }

        var [updatedBooking] = await pool.query(`
            SELECT b.*, 
                   (SELECT name FROM events WHERE event_id = b.event_id) as event_name,
                   (SELECT name FROM restaurants WHERE restaurant_id = b.restaurant_id) as restaurant_name
            FROM bookings b
            WHERE b.booking_id = ?
        `, [bookingId]);

        res.json({
            success: true,
            message: message,
            refund_amount: refundAmount,
            cancellation_charge: cancellationCharge,
            quantity_cancelled: cancelQty,
            remaining_quantity: remainingQty,
            original_quantity: originalQty,
            booking: updatedBooking[0],
            booking_id: bookingId
        });
    } catch (error) {
        console.error('Cancel booking error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to cancel booking: ' + error.message 
        });
    }
});

/**
 * GET /api/bookings/:id
 * Retrieves a single booking by ID
 */
router.get('/:id', authenticate, async function(req, res) {
    try {
        var booking = await getBookingDetails(req.params.id);
        
        if (!booking || booking.user_uid !== req.uid) {
            return res.status(404).json({
                success: false,
                message: 'Booking not found'
            });
        }

        res.json({
            success: true,
            data: booking
        });
    } catch (error) {
        console.error('Get booking error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch booking details'
        });
    }
});

module.exports = router;