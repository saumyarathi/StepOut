# StepOut API Documentation

## Base URL
```
http://localhost:5000/api
```

## Authentication
**Header:** `Authorization: Bearer <token>`  
**Expiry:** 7 days

---

## Response Format

### Success
```json
{ "success": true, "data": {}, "message": "..." }
```

### Error
```json
{ "success": false, "message": "Error description" }
```

---

## 1. Authentication

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/auth/register` | Create account | No |
| POST | `/auth/login` | Login user | No |
| GET | `/auth/me` | Get profile | Yes |
| PUT | `/auth/profile` | Update profile | Yes |
| PUT | `/auth/change-password` | Change password | Yes |
| POST | `/auth/seller/apply` | Apply as seller | Yes |
| GET | `/auth/seller/status` | Check seller status | Yes |

**Register:**
```json
// POST /auth/register
{
  "firstName": "John",
  "lastName": "Doe",
  "email": "john@example.com",
  "password": "Secure@123",
  "phoneNumber": "9876543210"
}
```

**Register Response:**
```json
{
  "success": true,
  "token": "jwt_token_here",
  "user": {
    "uid": "user_xxx",
    "firstName": "John",
    "email": "john@example.com",
    "isSeller": 0
  }
}
```

**Login:**
```json
// POST /auth/login
{
  "email": "john@example.com",
  "password": "Secure@123"
}
```

**Login Response:**
```json
{
  "success": true,
  "token": "jwt_token_here",
  "user": {
    "uid": "user_xxx",
    "firstName": "John",
    "isSeller": 0,
    "seller_status": "none"
  }
}
```

**Update Profile:**
```json
// PUT /auth/profile
{
  "firstName": "John",
  "lastName": "Smith",
  "phoneNumber": "9876543210",
  "city": "Indore",
  "bio": "Event enthusiast"
}
```

**Apply as Seller:**
```json
// POST /auth/seller/apply
{
  "contactNumber": "9876543210",
  "reason": "I want to resell tickets I cannot use"
}
```

---

## 2. Events

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/events` | Get all events | No |
| GET | `/events/:id` | Get event by ID | No |
| POST | `/events` | Create event | Admin |
| PUT | `/events/:id` | Update event | Admin |
| DELETE | `/events/:id` | Delete event | Admin |

**Get Events:**
```
GET /events?category=music
GET /events?category=comedy
GET /events?category=sports
```

**Get Events Response:**
```json
{
  "success": true,
  "data": [
    {
      "event_id": "evt_xxx",
      "name": "Sufi Ghazal Jamming",
      "artist": "Jagat Singh",
      "event_date": "2026-07-13",
      "price": 800,
      "available_seats": 250,
      "is_sold_out": false
    }
  ]
}
```

**Create Event:**
```json
// POST /events
{
  "name": "New Music Fest",
  "category_id": "music",
  "event_date": "2026-08-01",
  "total_seats": 500,
  "price": 1000,
  "description": "Amazing music festival",
  "artist": "Various Artists"
}
```

---

## 3. Restaurants

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/restaurants` | Get all restaurants | No |
| GET | `/restaurants/:id` | Get restaurant by ID | No |
| POST | `/restaurants` | Create restaurant | Admin |
| PUT | `/restaurants/:id` | Update restaurant | Admin |
| DELETE | `/restaurants/:id` | Delete restaurant | Admin |

**Get Restaurants Response:**
```json
{
  "success": true,
  "data": [
    {
      "restaurant_id": "rst_xxx",
      "name": "Shreemaya Celebration",
      "cuisine_type": "North Indian",
      "veg_type": "Pure Veg",
      "address": "Indore",
      "contact_number": "+919630044402"
    }
  ]
}
```

---

## 4. Bookings

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/bookings` | Create booking | Yes |
| GET | `/bookings` | Get my bookings | Yes |
| GET | `/bookings/:id` | Get booking details | Yes |
| PUT | `/bookings/:id/cancel` | Cancel booking | Yes |

**Rules:**
- Maximum 5 tickets per event (includes marketplace purchases)
- Restaurant booking costs ₹30 per seat

**Create Event Booking:**
```json
// POST /bookings
{
  "event_id": "evt_xxx",
  "quantity": 2,
  "payment_method": "upi"
}
```

**Event Booking Response:**
```json
{
  "success": true,
  "booking_id": "book_xxx",
  "total_cost": 1630,
  "message": "Booking confirmed!"
}
```

> `total_cost` = (ticket_price + ₹15) × quantity. Example: ₹800 ticket × 2 + ₹30 fee = **₹1630**.

**Create Restaurant Booking:**
```json
// POST /bookings
{
  "restaurant_id": "rst_xxx",
  "quantity": 4,
  "booking_date": "2026-07-10",
  "booking_time": "19:00",
  "payment_method": "upi"
}
```

**Cancel Booking:**
```json
// PUT /bookings/:id/cancel
{
  "quantity_to_cancel": 1  // Omit to cancel entire booking
}
```

**Refund Rules:**
| Type | Refund |
|------|--------|
| Event | 50% refund (50% platform keeps) — of (ticket price + ₹15 fee) per cancelled ticket |
| Restaurant | ₹30 per seat (non-refundable, total unchanged) |

**Cancel Response:**
```json
{
  "success": true,
  "refund_amount": 407.50,
  "cancellation_charge": 407.50,
  "remaining_quantity": 1
}
```

---

## 5. C2C Marketplace

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/marketplace` | Get all listings | No |
| GET | `/marketplace/eligible-listings` | Get listable events | Yes |
| POST | `/marketplace/list` | List ticket for resale | Yes |
| GET | `/marketplace/my-listings` | Get my listings | Yes |
| DELETE | `/marketplace/listing/:id` | Cancel listing | Yes |
| POST | `/marketplace/:id/buy` | Buy ticket | Yes |
| GET | `/marketplace/my-purchases` | Get purchase history | Yes |

**Requirements:**
- Must be approved seller
- Event must be sold out
- Selling price cannot exceed original price
- Platform fee: ₹40 per ticket

**List Ticket:**
```json
// POST /marketplace/list
{
  "event_id": "evt_xxx",
  "quantity_to_sell": 2,
  "selling_price": 700
}
```

**List Response:**
```json
{
  "success": true,
  "message": "Ticket listed successfully!",
  "ticket_id": "tkt_xxx",
  "platform_fee": 40
}
```

**Buy Ticket:**
```json
// POST /marketplace/:id/buy
{
  "quantity_purchased": 1,
  "payment_method": "upi"
}
```

**Buy Response:**
```json
{
  "success": true,
  "message": "Purchase confirmed!",
  "total_amount": 740,
  "platform_fee": 40,
  "seller_receives": 700,
  "original_price": 800
}
```

---

## 6. Admin

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/admin/stats` | Dashboard statistics |
| GET | `/admin/users` | All users |
| GET | `/admin/seller-requests` | Seller applications |
| PUT | `/admin/seller-requests/:id` | Approve/reject seller |
| GET | `/admin/bookings` | All bookings |
| GET | `/admin/events` | All events |
| GET | `/admin/restaurants` | All restaurants |

**Stats Response:**
```json
{
  "success": true,
  "stats": {
    "totalEvents": 18,
    "totalRestaurants": 10,
    "totalUsers": 5,
    "totalBookings": 45,
    "pendingSellerRequests": 2
  }
}
```

**Approve Seller:**
```json
// PUT /admin/seller-requests/:id
{
  "status": "approved",
  "user_uid": "user_xxx"
}
```

---

## Status Codes

| Code | Meaning |
|------|---------|
| 200 | Success |
| 201 | Created |
| 400 | Bad Request |
| 401 | Unauthorized |
| 403 | Forbidden |
| 404 | Not Found |
| 409 | Conflict |
| 500 | Server Error |