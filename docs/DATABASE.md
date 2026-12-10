# StepOut Database Schema

## Overview
Relational database with **10 tables** supporting Events, Dining, and C2C Marketplace.

---

## Tables

### 1. users
Stores user accounts and profile information.

| Field | Type | Description |
|-------|------|-------------|
| uid | VARCHAR(100) | Primary Key |
| first_name | VARCHAR(50) | User's first name |
| last_name | VARCHAR(50) | User's last name |
| email | VARCHAR(100) | Unique email |
| phone_number | VARCHAR(20) | 10-digit phone number |
| password_hash | VARCHAR(255) | bcrypt hashed password |
| date_of_birth | DATE | User's date of birth |
| avatar_url | TEXT | Profile picture URL |
| bio | TEXT | User bio |
| city | VARCHAR(100) | City |
| street | VARCHAR(200) | Street address |
| pin_code | VARCHAR(20) | PIN code |
| is_seller | TINYINT | 0=No, 1=Yes |
| seller_status | ENUM | none / pending / approved / rejected |
| is_active | TINYINT | 0=Inactive, 1=Active |
| created_at | TIMESTAMP | Account creation date |
| updated_at | TIMESTAMP | Last update date |

---

### 2. categories
Event categories.

| Field | Type | Description |
|-------|------|-------------|
| category_id | VARCHAR(50) | Primary Key |
| name | VARCHAR(100) | Category name |
| icon | VARCHAR(50) | Icon name |
| sort_order | INT | Display order |
| is_active | TINYINT | 1=Active |

---

### 3. events
Event management.

| Field | Type | Description |
|-------|------|-------------|
| event_id | VARCHAR(100) | Primary Key |
| name | VARCHAR(200) | Event name |
| description | TEXT | Event description |
| category_id | VARCHAR(50) | Foreign Key → categories |
| artist | VARCHAR(100) | Artist/Performer |
| venue | VARCHAR(200) | Venue name |
| location | VARCHAR(200) | Location |
| address | TEXT | Full address |
| event_date | DATE | Event date |
| event_time | VARCHAR(20) | Start time |
| event_end_time | VARCHAR(20) | End time |
| duration | VARCHAR(20) | Duration |
| total_seats | INT | Total capacity |
| booked_seats | INT | Seats already booked |
| price | DECIMAL(10,2) | Ticket price |
| age_restriction | VARCHAR(50) | Age limit |
| images | JSON | Array of image URLs |
| is_active | TINYINT | 1=Active |
| created_at | TIMESTAMP | Event creation date |

---

### 4. restaurants
Restaurant listings.

| Field | Type | Description |
|-------|------|-------------|
| restaurant_id | VARCHAR(100) | Primary Key |
| name | VARCHAR(200) | Restaurant name |
| cuisine_type | VARCHAR(100) | Cuisine type |
| description | TEXT | Description |
| city | VARCHAR(100) | City (Default: Indore) |
| veg_type | VARCHAR(50) | Pure Veg / Non-Veg / Both |
| address | TEXT | Full address |
| contact_number | VARCHAR(20) | Phone number |
| open_time | VARCHAR(20) | Opening time |
| close_time | VARCHAR(20) | Closing time |
| discount | DECIMAL(5,2) | Discount percentage |
| images | JSON | Array of image URLs |
| is_active | TINYINT | 1=Active |
| created_at | TIMESTAMP | Restaurant creation date |

---

### 5. bookings
Booking records for events and restaurants.

| Field | Type | Description |
|-------|------|-------------|
| booking_id | VARCHAR(100) | Primary Key |
| user_uid | VARCHAR(100) | Foreign Key → users |
| event_id | VARCHAR(100) | Foreign Key → events |
| restaurant_id | VARCHAR(100) | Foreign Key → restaurants |
| quantity | INT | Number of tickets/seats |
| booking_date | DATE | Booking date |
| booking_time | VARCHAR(20) | Time (for restaurants) |
| total_cost | DECIMAL(10,2) | Total amount paid |
| price_per_seat | DECIMAL(10,2) | Per-unit price. Events: ticket price + ₹15 fee. Restaurants: ₹30 |
| status | ENUM | pending / confirmed / cancelled / partially_cancelled |
| payment_id | VARCHAR(100) | Foreign Key → payments |
| refund_eligible | TINYINT | 1=Yes, 0=No |
| refund_percentage | DECIMAL(5,2) | Refund percentage |
| refund_amount | DECIMAL(10,2) | Amount refunded (50% of ticket+fee for events) |
| cancellation_charge | DECIMAL(10,2) | Amount kept by platform (50% for events; ₹30/seat for restaurants) |
| cancellation_date | TIMESTAMP | When cancelled |
| original_quantity | INT | Tracks partial cancellations |
| created_at | TIMESTAMP | Booking creation date |

---

### 6. payments
Payment records.

| Field | Type | Description |
|-------|------|-------------|
| payment_id | VARCHAR(100) | Primary Key |
| user_uid | VARCHAR(100) | Foreign Key → users |
| booking_id | VARCHAR(100) | Foreign Key → bookings (nullable for C2C payments) |
| amount | DECIMAL(10,2) | Payment amount |
| method | VARCHAR(50) | Payment method (upi/card/netbanking/wallet) |
| status | ENUM | pending / completed / failed / refunded / cancelled_no_refund |
| transaction_date | TIMESTAMP | Transaction date |

---

### 7. marketplace_listings
C2C ticket listings.

| Field | Type | Description |
|-------|------|-------------|
| ticket_id | VARCHAR(100) | Primary Key |
| seller_uid | VARCHAR(100) | Foreign Key → users |
| event_id | VARCHAR(100) | Foreign Key → events |
| event_name | VARCHAR(200) | Event name |
| event_date | DATE | Event date |
| event_location | VARCHAR(200) | Location |
| event_image | TEXT | Event image URL |
| quantity_available | INT | Available tickets |
| original_price | DECIMAL(10,2) | Original ticket price |
| selling_price | DECIMAL(10,2) | Seller's price |
| platform_fee | DECIMAL(10,2) | ₹40 platform fee |
| listing_fee_paid | TINYINT | 0=No, 1=Yes |
| seller_contact | VARCHAR(20) | Seller's contact |
| booking_id | VARCHAR(100) | Foreign Key → bookings |
| status | ENUM | available / sold / cancelled |
| created_at | TIMESTAMP | Listing creation date |

---

### 8. resale_transactions
C2C ticket purchase transactions.

| Field | Type | Description |
|-------|------|-------------|
| transaction_id | VARCHAR(100) | Primary Key |
| ticket_id | VARCHAR(100) | Foreign Key → marketplace_listings |
| buyer_uid | VARCHAR(100) | Foreign Key → users |
| seller_uid | VARCHAR(100) | Foreign Key → users |
| quantity | INT | Number of tickets bought |
| price_per_ticket | DECIMAL(10,2) | Price paid per ticket |
| original_price | DECIMAL(10,2) | Original event price |
| platform_fee | DECIMAL(10,2) | ₹40 fee |
| total_amount | DECIMAL(10,2) | Total paid by buyer |
| seller_gets | DECIMAL(10,2) | Amount seller receives |
| platform_profit | DECIMAL(10,2) | Platform profit |
| payment_method | VARCHAR(50) | Payment method |
| status | ENUM | completed / pending |
| transaction_date | TIMESTAMP | Transaction date |
| booking_id | VARCHAR(100) | Foreign Key → bookings |

---

### 9. seller_requests
Seller application requests.

| Field | Type | Description |
|-------|------|-------------|
| request_id | VARCHAR(100) | Primary Key |
| user_uid | VARCHAR(100) | Foreign Key → users |
| name | VARCHAR(100) | Applicant name |
| email | VARCHAR(100) | Applicant email |
| contact_number | VARCHAR(20) | Contact number |
| ticket_type | VARCHAR(100) | Ticket type |
| reason | TEXT | Why they want to sell |
| status | ENUM | pending / approved / rejected |
| created_at | TIMESTAMP | Request date |

---

### 10. activity_log
Admin activity log.

| Field | Type | Description |
|-------|------|-------------|
| log_id | VARCHAR(100) | Primary Key |
| admin_uid | VARCHAR(100) | Admin user ID |
| action | VARCHAR(100) | Action performed |
| entity_type | VARCHAR(50) | Entity type |
| entity_id | VARCHAR(100) | Entity ID |
| details | JSON | Additional details |
| created_at | TIMESTAMP | Timestamp |

---

## Key Relationships

| Relationship | Type | Description |
|--------------|------|-------------|
| users → bookings | One-to-Many | One user can have multiple bookings |
| users → marketplace_listings | One-to-Many | One user (seller) can list multiple tickets |
| users → resale_transactions | One-to-Many | One user can be buyer or seller in multiple C2C transactions |
| users → activity_log | One-to-Many | One admin can log multiple activities |
| events → bookings | One-to-Many | One event can have multiple bookings |
| events → marketplace_listings | One-to-Many | One event can have multiple ticket listings |
| categories → events | One-to-Many | One category (Music/Comedy/Sports) can have multiple events |
| restaurants → bookings | One-to-Many | One restaurant can have multiple table reservations |
| bookings → payments | One-to-One | Each booking has exactly one payment |