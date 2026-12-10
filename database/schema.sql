-- ==========================================
-- ⚠️ WARNING: This file DROPS the database!
-- Use this ONLY for fresh setup. For updating dates, use fix-dates.sql instead.
-- To preserve existing data, run: database/fix-dates.sql
-- ==========================================

DROP DATABASE IF EXISTS stepout_db;
CREATE DATABASE stepout_db;
USE stepout_db;

-- ==========================================
-- USERS TABLE
-- ==========================================
CREATE TABLE users (
    uid VARCHAR(100) PRIMARY KEY,
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50),
    email VARCHAR(100) UNIQUE NOT NULL,
    phone_number VARCHAR(20),
    password_hash VARCHAR(255) NOT NULL,
    date_of_birth DATE,
    avatar_url TEXT,
    bio TEXT,
    city VARCHAR(100),
    street VARCHAR(200),
    pin_code VARCHAR(20),
    is_seller TINYINT DEFAULT 0,
    seller_status ENUM('none', 'pending', 'approved', 'rejected') DEFAULT 'none',
    is_active TINYINT DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ==========================================
-- CATEGORIES TABLE
-- ==========================================
CREATE TABLE categories (
    category_id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    icon VARCHAR(50),
    sort_order INT DEFAULT 0,
    is_active TINYINT DEFAULT 1
);

-- ==========================================
-- EVENTS TABLE
-- ==========================================
CREATE TABLE events (
    event_id VARCHAR(100) PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    category_id VARCHAR(50),
    artist VARCHAR(100),
    venue VARCHAR(200),
    location VARCHAR(200),
    address TEXT,
    event_date DATE NOT NULL,
    event_time VARCHAR(20),
    event_end_time VARCHAR(20),
    duration VARCHAR(20),
    total_seats INT DEFAULT 0,
    booked_seats INT DEFAULT 0,
    price DECIMAL(10,2) DEFAULT 0,
    age_restriction VARCHAR(50) DEFAULT 'All Ages',
    images JSON,
    is_active TINYINT DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(category_id)
);

-- ==========================================
-- RESTAURANTS TABLE
-- ==========================================
CREATE TABLE restaurants (
    restaurant_id VARCHAR(100) PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    cuisine_type VARCHAR(100),
    description TEXT,
    city VARCHAR(100) DEFAULT 'Indore',
    veg_type VARCHAR(50) DEFAULT 'Pure Veg',
    address TEXT,
    contact_number VARCHAR(20),
    open_time VARCHAR(20),
    close_time VARCHAR(20),
    discount DECIMAL(5,2) DEFAULT 0,
    images JSON,
    is_active TINYINT DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ==========================================
-- BOOKINGS TABLE
-- ==========================================
CREATE TABLE bookings (
    booking_id VARCHAR(100) PRIMARY KEY,
    user_uid VARCHAR(100) NOT NULL,
    event_id VARCHAR(100),
    restaurant_id VARCHAR(100),
    quantity INT DEFAULT 1,
    booking_date DATE NOT NULL,
    booking_time VARCHAR(20),
    total_cost DECIMAL(10,2) DEFAULT 0,
    price_per_seat DECIMAL(10,2) DEFAULT 0,
    status ENUM('pending', 'confirmed', 'cancelled', 'partially_cancelled') DEFAULT 'confirmed',
    payment_id VARCHAR(100),
    refund_eligible TINYINT DEFAULT 0,
    refund_percentage DECIMAL(5,2) DEFAULT 0,
    refund_amount DECIMAL(10,2) DEFAULT 0,
    cancellation_charge DECIMAL(10,2) DEFAULT 0,
    cancellation_date TIMESTAMP NULL,
    original_quantity INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_uid) REFERENCES users(uid),
    FOREIGN KEY (event_id) REFERENCES events(event_id),
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(restaurant_id)
);

-- ==========================================
-- PAYMENTS TABLE
-- ==========================================
CREATE TABLE payments (
    payment_id VARCHAR(100) PRIMARY KEY,
    user_uid VARCHAR(100) NOT NULL,
    booking_id VARCHAR(100),
    amount DECIMAL(10,2) NOT NULL,
    method VARCHAR(50),
    status ENUM('pending', 'completed', 'failed', 'refunded', 'cancelled_no_refund') DEFAULT 'completed',
    transaction_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_uid) REFERENCES users(uid),
    FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
);

-- ==========================================
-- MARKETPLACE LISTINGS TABLE
-- ==========================================
CREATE TABLE marketplace_listings (
    ticket_id VARCHAR(100) PRIMARY KEY,
    seller_uid VARCHAR(100) NOT NULL,
    event_id VARCHAR(100) NOT NULL,
    event_name VARCHAR(200),
    event_date DATE,
    event_location VARCHAR(200),
    event_image TEXT,
    quantity_available INT DEFAULT 1,
    original_price DECIMAL(10,2),
    selling_price DECIMAL(10,2) NOT NULL,
    platform_fee DECIMAL(10,2) DEFAULT 40,
    listing_fee_paid TINYINT DEFAULT 0,
    seller_contact VARCHAR(20),
    booking_id VARCHAR(100),
    status ENUM('available', 'sold', 'cancelled') DEFAULT 'available',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (seller_uid) REFERENCES users(uid),
    FOREIGN KEY (event_id) REFERENCES events(event_id),
    FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
);

-- ==========================================
-- RESALE TRANSACTIONS TABLE
-- ==========================================
CREATE TABLE resale_transactions (
    transaction_id VARCHAR(100) PRIMARY KEY,
    ticket_id VARCHAR(100) NOT NULL,
    buyer_uid VARCHAR(100) NOT NULL,
    seller_uid VARCHAR(100) NOT NULL,
    quantity INT DEFAULT 1,
    price_per_ticket DECIMAL(10,2),
    original_price DECIMAL(10,2),
    platform_fee DECIMAL(10,2) DEFAULT 40,
    total_amount DECIMAL(10,2) NOT NULL,
    seller_gets DECIMAL(10,2) NOT NULL,
    platform_profit DECIMAL(10,2) DEFAULT 40,
    payment_method VARCHAR(50),
    status ENUM('completed', 'pending') DEFAULT 'completed',
    transaction_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    booking_id VARCHAR(100) NULL,
    FOREIGN KEY (ticket_id) REFERENCES marketplace_listings(ticket_id),
    FOREIGN KEY (buyer_uid) REFERENCES users(uid),
    FOREIGN KEY (seller_uid) REFERENCES users(uid)
);

-- ==========================================
-- SELLER REQUESTS TABLE
-- ==========================================
CREATE TABLE seller_requests (
    request_id VARCHAR(100) PRIMARY KEY,
    user_uid VARCHAR(100) NOT NULL,
    name VARCHAR(100),
    email VARCHAR(100),
    contact_number VARCHAR(20),
    ticket_type VARCHAR(100),
    reason TEXT,
    status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_uid) REFERENCES users(uid)
);

-- ==========================================
-- ACTIVITY LOG TABLE
-- ==========================================
CREATE TABLE activity_log (
    log_id VARCHAR(100) PRIMARY KEY,
    admin_uid VARCHAR(100),
    action VARCHAR(100),
    entity_type VARCHAR(50),
    entity_id VARCHAR(100),
    details JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ==========================================
-- SEED DATA
-- ==========================================

-- Admin user (Password: admin123)
-- The bcrypt hash below is a valid hash for "admin123"
INSERT INTO users (uid, first_name, last_name, email, phone_number, password_hash, is_seller, seller_status, is_active) 
VALUES (
    'admin_definitive_001',
    'Admin',
    'StepOut',
    'admin@stepout.com',
    '9999999999',
    '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
    1,
    'approved',
    1
);

-- Categories
INSERT INTO categories (category_id, name, icon, sort_order, is_active) VALUES
('music', 'Music', 'music', 1, 1),
('comedy', 'Comedy', 'comedy', 2, 1),
('sports', 'Sports', 'sports', 3, 1);

-- Music Events
INSERT INTO events (event_id, name, description, category_id, artist, venue, location, address, event_date, event_time, event_end_time, duration, total_seats, price, age_restriction, images, is_active) VALUES
('evt_m1', 'Sufi Ghazal Jamming', 'An enchanting evening of soulful Sufi ghazals by legendary artists Jagat Singh and Gulam Ali. Experience the magic of classical Sufi music.', 'music', 'Jagat Singh & Gulam Ali', 'Berlin-Haus De Gourmet', 'Berlin-Haus De Gourmet', 'Berlin-Haus De Gourmet, Indore', DATE_ADD(CURDATE(), INTERVAL 3 DAY), '20:00', '23:00', '3 hours', 300, 800, 'All Ages', '["https://weddingsutra.com/images/wedding-images/entertaining/sufi-singers/sufi-singers-pic1.jpg"]', 1),
('evt_m2', 'Music and Masala Fest', 'A vibrant fusion of music and flavors featuring various artists. Enjoy a spectacular musical journey with diverse performances.', 'music', 'Various Artists', 'Phoenix Citadel', 'Phoenix Citadel', 'Phoenix Citadel, Indore', DATE_ADD(CURDATE(), INTERVAL 5 DAY), '14:00', '18:00', '4 hours', 350, 1000, 'All Ages', '["https://media.insider.in/image/upload/c_crop,g_custom/v1774592130/uezefg4dufnkxhvd1t76.png"]', 1),
('evt_m3', 'Classical Music Evening', 'A mesmerizing evening of Indian classical music by the talented Mukul Sharma. Perfect for classical music lovers.', 'music', 'Mukul Sharma', 'Studio XO Bar', 'Studio XO Bar', 'Studio XO Bar, Indore', DATE_ADD(CURDATE(), INTERVAL 1 DAY), '19:30', '22:00', '2.5 hours', 200, 700, 'All Ages', '["https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTsgBO9n4zjkWJ10k8AJd6UTllS8bxNXc5nMqNbXRCE4xS4jUhmbl8U1s8&s=10"]', 1),
('evt_m4', 'Melodious Tunes', 'A soul-stirring musical performance by the renowned Niladri Kumaar. Experience the magic of melodious tunes.', 'music', 'Niladri Kumaar', 'Phoenix Citadel', 'Phoenix Citadel', 'Phoenix Citadel, Indore', DATE_ADD(CURDATE(), INTERVAL 7 DAY), '17:00', '20:00', '3 hours', 400, 1200, 'All Ages', '["https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQVoCuQOqSt1_-YbX8jboRypXr2DlZ33tn_mFRpaUAILHCCrYnbMXsl-IDL&s=10"]', 1),
('evt_m5', 'Bollywood Night', 'A spectacular Bollywood musical night featuring Pratyush Dubey and Nehal Goyal. Dance to the rhythm of Bollywood beats.', 'music', 'Pratyush Dubey & Nehal Goyal', 'Treasure Fantasy', 'Treasure Fantasy', 'Treasure Fantasy, Indore', DATE_ADD(CURDATE(), INTERVAL 10 DAY), '20:30', '23:30', '3 hours', 100, 900, 'All Ages', '["https://www.shutterstock.com/image-vector/bollywood-night-party-movie-banner-260nw-2520350085.jpg"]', 1),
('evt_m6', 'Hollywood Song Night', 'A night of international music featuring global artists. Experience the best of Hollywood hits.', 'music', 'International Artists', 'Phoenix Citadel', 'Phoenix Citadel', 'Phoenix Citadel, Indore', DATE_ADD(CURDATE(), INTERVAL 4 DAY), '18:00', '21:00', '3 hours', 20,1200, 'All Ages', '["https://images.genius.com/3a6cfb9df823c256e125ae01587c68e3.1000x425x1.jpg"]', 1),
('evt_m7', 'Hit Mahupsongs', 'A grand musical evening with Sagar Pardhan and Amrita Jain performing the biggest hit songs. A night of unforgettable music.', 'music', 'Sagar Pardhan & Amrita Jain', 'New Palasia Lux Hall', 'New Palasia Lux Hall', 'New Palasia Lux Hall, Indore', DATE_ADD(CURDATE(), INTERVAL 13 DAY), '19:00', '23:00', '4 hours', 200, 1500, 'All Ages', '["https://images.stockcake.com/public/8/b/8/8b8a459d-badc-4520-b027-b9d692f3a25a_large/dj-at-party-stockcake.jpg"]', 1);

-- Comedy Events 
INSERT INTO events (event_id, name, description, category_id, artist, venue, location, address, event_date, event_time, event_end_time, duration, total_seats, price, age_restriction, images, is_active) VALUES
('evt_c1', 'Stand Up Comedy by Vivek Samtani', 'A hilarious stand-up comedy show by the talented Vivek Samtani. Get ready for an evening of laughter and entertainment.', 'comedy', 'Vivek Samtani', 'Wow Crest', 'Wow Crest', 'Wow Crest, Indore', DATE_ADD(CURDATE(), INTERVAL 2 DAY), '17:30', '21:00', '3.5 hours', 250, 1500, '10+', '["https://beyondbash.in/wp-content/uploads/2025/04/vivek4.jpg"]', 1),
('evt_c2', 'New Jokes Night', 'A fresh comedy night featuring the witty Naina Mittal. Enjoy an evening of new jokes and laughter.', 'comedy', 'Naina Mittal', 'Scheme 78 Vijay Nagar', 'Scheme 78 Vijay Nagar', 'Scheme 78 Vijay Nagar, Indore', DATE_ADD(CURDATE(), INTERVAL 5 DAY), '20:00', '22:30', '2.5 hours', 300, 1300, '16+', '["https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQi-8F0GrnJ3SnXlSjdzHVEZawiPfaouI4pC3gaICOWz-RD6BvQ83gBL4Y&s=10"]', 1),
('evt_c3', 'Three of Us (Stand-up Comedy)', 'A unique stand-up comedy show featuring three talented comedians - Arya Sanghvi, Navya Jain, and Anisha Trivedi. Three perspectives, one stage.', 'comedy', 'Arya Sanghvi, Navya Jain & Anisha Trivedi', 'Sayaji', 'Sayaji', 'Sayaji, Indore', DATE_ADD(CURDATE(), INTERVAL 7 DAY), '19:30', '22:30', '3 hours', 350, 1600, 'All Ages', '["https://pub-28ef1672737d46bfab8726ed1576e07a.r2.dev/images/79e4be03-80e6-46d6-8417-8cb285746ff1/large.webp"]', 1),
('evt_c4', 'Comedy nights with Abhishek Thakur', 'A comedy night featuring the brilliant Abhishek Thakur. Get ready for a rollercoaster of laughter and entertainment.', 'comedy', 'Abhishek Thakur', 'Treasure Island', 'Treasure Island', 'Treasure Island, Indore', DATE_ADD(CURDATE(), INTERVAL 10 DAY), '19:00', '23:00', '4 hours', 400, 1500, '13+', '["https://i.redd.it/my-top-10-list-of-indian-standup-comedians-v0-rjdlj3uc6fwf1.jpg?width=496&format=pjpg&auto=webp&s=8bfaa4ad49a259d78c651f12c8614ae1dae4ab93"]', 1),
('evt_c5', 'Laugh Out Loudly', 'A comedy show by Aishwarya Singh that will make you laugh out loud. An evening of pure entertainment and humor.', 'comedy', 'Aishwarya Singh', 'Blue Leaf', 'Blue Leaf', 'Blue Leaf, Indore', DATE_ADD(CURDATE(), INTERVAL 9 DAY), '19:00', '22:00', '3 hours', 200, 1200, 'All Ages', '["https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcS4x3JJZv9Nzuy0yvQYGWMB3834JdzurZkAJEx0aZY8TQ&s"]', 1),
('evt_c6', 'Stand Up Comedy by Abhimanyu Somani', 'A stand-up comedy special by Abhimanyu Somani. Known for his sharp wit and hilarious observations.', 'comedy', 'Abhimanyu Somani', 'Papaya Tree', 'Papaya Tree', 'Papaya Tree, Indore', DATE_ADD(CURDATE(), INTERVAL 12 DAY), '20:30', '22:00', '1.5 hours', 150, 700, '18+', '["https://imgmedia.lbb.in/media/2020/03/5e7cb4af7a4bc11faeca7656_1585231023992.jpg"]', 1),
('evt_c7', 'Thahake Night', 'A comedy night featuring Anaya Jain and Atharv Joshi. A laughter-filled evening with the best of Indian comedy.', 'comedy', 'Anaya Jain & Atharv Joshi', 'Wow Taj', 'Wow Taj', 'Wow Taj, Indore', DATE_ADD(CURDATE(), INTERVAL 16 DAY), '18:30', '22:00', '3.5 hours', 200, 1800, '16+', '["https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRASfy0BrKMwrfwCk8YEgeDxqN2lP2IGil4E88jm4OEBSFFlGiw4F_Isu8V&s=10"]', 1);

-- Sports Events 
INSERT INTO events (event_id, name, description, category_id, artist, venue, location, address, event_date, event_time, event_end_time, duration, total_seats, price, age_restriction, images, is_active) VALUES
('evt_s1', 'Basketball Tournament: Royals vs Tigers', 'An exciting basketball match between Team Royals and Team Tigers. Witness the thrill of live basketball action.', 'sports', 'Team Royals vs Team Tigers', 'Yeshwant Club', 'Yeshwant Club', 'Yeshwant Club, Indore', DATE_ADD(CURDATE(), INTERVAL 4 DAY), '17:00', '19:00', '2 hours', 200, 750, 'All Ages', '["https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQc3xqUFd1GHxBTnIfrx5RU3NWDeHT4ri_Ge53uhX2tj2yR_oU49Unpbfg&s=10"]', 1),
('evt_s2', 'Football Tournament: Golden Knights vs Blue Typhoons', 'A thrilling football match between Team Golden Knights and Team Blue Typhoons. Experience the excitement of live football.', 'sports', 'Golden Knights vs Blue Typhoons', 'Daly College', 'Daly College', 'Daly College, Indore', DATE_ADD(CURDATE(), INTERVAL 8 DAY), '18:00', '20:00', '2 hours', 350, 900, 'All Ages', '["https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRH2ypFw-Wu340aGVhcY2zOeoLE0i4KxXWC6sp7NWQG50WpUFeFxSm0e4c&s=10"]', 1),
('evt_s3', 'Badminton Tournament: Aditya Joshi vs Sourabh Verma', 'A competitive badminton match between Aditya Joshi and Sourabh Verma. Witness high-quality badminton action.', 'sports', 'Aditya Joshi vs Sourabh Verma', 'IBA, Scheme No. 54, Vijay Nagar', 'IBA, Scheme No. 54, Vijay Nagar', 'IBA, Scheme No. 54, Vijay Nagar, Indore', DATE_ADD(CURDATE(), INTERVAL 2 DAY), '19:00', '21:00', '2 hours', 350, 1200, 'All Ages', '["https://newsarenaindia.com/_next/image?url=https%3A%2F%2Fimages.newsarenaindia.com%2Fbadminton-asiajpg_1761476128431.jpg&w=1920&q=75"]', 1),
('evt_s4', 'Swimming Tournament: MP Top Players Competition', 'A competitive swimming tournament featuring top swimming players of Madhya Pradesh. Watch the best swimmers compete.', 'sports', 'Top MP Swimmers', 'Deva Swimming Institute, Ring Road', 'Deva Swimming Institute, Ring Road', 'Deva Swimming Institute, Ring Road, Indore', DATE_ADD(CURDATE(), INTERVAL 6 DAY), '14:00', '16:00', '2 hours', 15, 1500, 'All Ages', '["https://images.deccanchronicle.com/dc-Cover-bsnudco08r3igtj44duecnr7m4-20170202230236.Medi.jpeg"]', 1);

-- Restaurants
INSERT INTO restaurants (restaurant_id, name, cuisine_type, description, city, veg_type, address, contact_number, open_time, close_time, discount, images, is_active) VALUES
('rst_1', 'Shreemaya Celebration', 'North Indian, South Indian, Chinese, Continental', 'Serving quality food since decades. A legacy of taste and hospitality. Known for its consistent quality and extensive menu. 100% Pure Vegetarian.', 'Indore', 'Pure Veg', 'Sadguru Prime II, Opposite Vaishnav Dham Temple, Pipliyanana, Indore', '+919630044402', '08:00', '23:00', 10, '["https://www.mappls.com/place/KUJA81_1648726214321_3.jpeg"]', 1),
('rst_2', 'Maple Tree', 'Multi-Cuisine', 'A cozy dining spot known for its warm ambiance and delicious food. Perfect for family dinners and casual hangouts. 100% Pure Vegetarian.', 'Indore', 'Pure Veg', 'A-18, Survey 116/1/1, VA 116/2, Gajdhar Nagar, Airport Road, Indore', '+917389456123', '11:00', '22:30', 15, '["https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSf2It7pnmC7zxYUml7Ug8n9kQX30PNDCsJ6XcTopGBvVGlMRcu_PpfA98&s=10"]', 1),
('rst_3', 'Skyloom - Restro & Cafe', 'Cafe, Continental, Italian', 'A beautiful rooftop cafe with stunning views. Perfect for dates, hangouts, and casual dining. 100% Pure Vegetarian.', 'Indore', 'Pure Veg', 'WB 93, Scheme 94, Ring Road, Near Bombay Hospital Service Lane, Mahalaxmi Nagar, Indore', '+919898765432', '10:00', '23:00', 20, '["https://b.zmtcdn.com/data/pictures/1/22690211/56f093cdbd3248e639116a1f29cd8a1a.jpeg"]', 1),
('rst_4', 'Namo Sandwich', 'Sandwich, Fast Food, Cafe', 'Indore\'s favorite spot for delicious sandwiches and quick bites. 100% Pure Vegetarian.', 'Indore', 'Pure Veg', '610, Narendra Tiwari Marg, Usha Nagar, Near Sudama Nagar, Indore', '+919876543210', '10:00', '22:00', 10, '["https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTHxuUZ6s-o4iC7E0tsWoJhbKlfMaRK4iJB3sEza5vG7OGAM1XVEpS3S0Oq&s=10"]', 1),
('rst_5', 'The Urban Rasoi', 'North Indian, Chinese, Fast Food', 'Urban dining experience with a modern twist on traditional Indian cuisine. 100% Pure Vegetarian.', 'Indore', 'Pure Veg', '622, Ushanagar, Narendra Tiwari Marg, Annapurna Road, Indore', '+917834561234', '11:00', '23:00', 15, '["https://b.zmtcdn.com/data/pictures/5/22021095/4898c74448e4c7cacc0a706aa874c07a.jpeg?fit=around|750:500&crop=750:500;*,*"]', 1),
('rst_6', 'Tinku\'s', 'Indian, Fast Food, Street Food', 'Popular local favorite known for its delicious street food style dishes. 100% Pure Vegetarian.', 'Indore', 'Pure Veg', '570, G-34, City Centre, YN Road, Indore', '+919823456789', '10:00', '22:30', 10, '["https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTb3rWDaDJmmT0kmjd51HDynuRsCuero_SGCIBIDwIU5dGR7j1I7h8ZUhWt&s=10"]', 1),
('rst_7', 'The Village - By Maa Ki Rasoi', 'Indian, Home Style, Traditional', 'Authentic home-style Indian cooking. Experience the taste of traditional village recipes. 100% Pure Vegetarian.', 'Indore', 'Pure Veg', '2563-E, Sector-E, Ring Road, Sudama Nagar, Indore', '+917894561230', '11:00', '22:00', 10, '["https://b.zmtcdn.com/data/pictures/1/21955681/ba7519875d32bd18c7033af2329d2710.jpg"]', 1),
('rst_8', 'Trikaay Delight', 'North Indian, Chinese, Italian', 'A delightful dining experience with a diverse menu. Known for its fusion dishes. 100% Pure Vegetarian.', 'Indore', 'Pure Veg', '30/1, Sriram Nagar, Near High Court, South Tukoganj, Indore', '+919567891234', '11:00', '23:00', 10, '["https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRFq_2wWY-FL2uTZE2Q7ZwP1T5C1huTDoMO28qMAjcfTmBRLnNWghyDVtA&s=10"]', 1),
('rst_9', 'Trijal', 'North Indian, Continental, Chinese', 'Premium dining experience with elegant ambiance. Perfect for special occasions. 100% Pure Vegetarian.', 'Indore', 'Pure Veg', 'Plot no. 25, Bypass, near Sampat Palace, opposite of Hotel Pride, By Pass Road (North), Indore', '+919234567890', '11:00', '23:30', 15, '["https://b.zmtcdn.com/data/pictures/7/21748427/422c2343b202436cb98288a66327ecb2.jpg"]', 1),
('rst_10', 'Avante Dine And Cafe', 'Cafe, Continental, Italian', 'A modern cafe with a sophisticated ambiance. Known for its coffee, desserts, and European-inspired dishes. 100% Pure Vegetarian.', 'Indore', 'Pure Veg', '6/7, Radhika Palace, Mahalaxmi Nagar Main Road, Nipania, Indore', '+917845612390', '10:00', '23:00', 15, '["https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSa5NyMUifMbi0ah2VY47koejcytY08TmVz8uxn_um5cePcJdNBGShxLaxH&s=10"]', 1);

-- Verify Data
SELECT 'Database setup complete!' AS Status;
SELECT COUNT(*) as Total_Users FROM users;
SELECT COUNT(*) as Total_Events FROM events;
SELECT COUNT(*) as Total_Restaurants FROM restaurants;
SELECT COUNT(*) as Total_Categories FROM categories;

-- Admin Credentials
SELECT 'Admin Login:' as Info, 'admin@stepout.com' as Email, 'admin123' as Password;
SELECT uid, first_name, email, is_seller FROM users WHERE email = 'admin@stepout.com';

-- Event Counts by Category
SELECT 
    (SELECT COUNT(*) FROM events WHERE category_id = 'music') as Music_Events,
    (SELECT COUNT(*) FROM events WHERE category_id = 'comedy') as Comedy_Events,
    (SELECT COUNT(*) FROM events WHERE category_id = 'sports') as Sports_Events;