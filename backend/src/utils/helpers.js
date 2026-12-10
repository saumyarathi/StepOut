/**
 * Helper Utilities
 */

function generateId(prefix) {
    prefix = prefix || '';
    var timestamp = Date.now();
    var random = Math.random().toString(36).substring(2, 8);
    return prefix ? prefix + '_' + timestamp + '_' + random : timestamp + '_' + random;
}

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

function calculateRefund(totalAmount) {
    return parseFloat((totalAmount * 0.5).toFixed(2));
}

function calculatePlatformFee(totalAmount) {
    return parseFloat((totalAmount * 0.5).toFixed(2));
}

var PLATFORM_FEE = 40;
var RESTAURANT_BOOKING_FEE = 30;
var EVENT_PLATFORM_FEE = 15;
var EVENT_REFUND_PERCENTAGE = 50;
var MAX_TICKETS_PER_USER = 5;

module.exports = {
    generateId: generateId,
    safeParseJSON: safeParseJSON,
    calculateRefund: calculateRefund,
    calculatePlatformFee: calculatePlatformFee,
    PLATFORM_FEE: PLATFORM_FEE,
    RESTAURANT_BOOKING_FEE: RESTAURANT_BOOKING_FEE,
    EVENT_PLATFORM_FEE: EVENT_PLATFORM_FEE,
    EVENT_REFUND_PERCENTAGE: EVENT_REFUND_PERCENTAGE,
    MAX_TICKETS_PER_USER: MAX_TICKETS_PER_USER
};