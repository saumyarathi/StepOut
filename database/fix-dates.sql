-- ==========================================
-- STEPOUT — ONE-TIME DATE FIX SCRIPT
-- ==========================================
-- Purpose: Updates all event dates to be in the future
--          relative to today, so they appear in the UI.
--
-- ⚠️  SAFE: This does NOT delete any data.
--     It only runs UPDATE queries on the `events` table.
--     Your users, bookings, marketplace listings,
--     payments — everything stays intact.
--
-- When to run:
--   - Once, on your local machine, after cloning the repo
--   - Any time event dates have gone stale (all past)
--
-- How to run:
--   mysql -u root -p stepout_db < database/fix-dates.sql
--   OR paste into MySQL Workbench and execute.
-- ==========================================

USE stepout_db;

-- ------------------------------------------
-- MUSIC EVENTS
-- ------------------------------------------
UPDATE events SET event_date = DATE_ADD(CURDATE(), INTERVAL 3 DAY)  WHERE event_id = 'evt_m1';
UPDATE events SET event_date = DATE_ADD(CURDATE(), INTERVAL 5 DAY)  WHERE event_id = 'evt_m2';
UPDATE events SET event_date = DATE_ADD(CURDATE(), INTERVAL 1 DAY)  WHERE event_id = 'evt_m3';
UPDATE events SET event_date = DATE_ADD(CURDATE(), INTERVAL 7 DAY)  WHERE event_id = 'evt_m4';
UPDATE events SET event_date = DATE_ADD(CURDATE(), INTERVAL 10 DAY) WHERE event_id = 'evt_m5';
UPDATE events SET event_date = DATE_ADD(CURDATE(), INTERVAL 4 DAY)  WHERE event_id = 'evt_m6';
UPDATE events SET event_date = DATE_ADD(CURDATE(), INTERVAL 13 DAY) WHERE event_id = 'evt_m7';

-- ------------------------------------------
-- COMEDY EVENTS
-- ------------------------------------------
UPDATE events SET event_date = DATE_ADD(CURDATE(), INTERVAL 2 DAY)  WHERE event_id = 'evt_c1';
UPDATE events SET event_date = DATE_ADD(CURDATE(), INTERVAL 5 DAY)  WHERE event_id = 'evt_c2';
UPDATE events SET event_date = DATE_ADD(CURDATE(), INTERVAL 7 DAY)  WHERE event_id = 'evt_c3';
UPDATE events SET event_date = DATE_ADD(CURDATE(), INTERVAL 10 DAY) WHERE event_id = 'evt_c4';
UPDATE events SET event_date = DATE_ADD(CURDATE(), INTERVAL 9 DAY)  WHERE event_id = 'evt_c5';
UPDATE events SET event_date = DATE_ADD(CURDATE(), INTERVAL 12 DAY) WHERE event_id = 'evt_c6';
UPDATE events SET event_date = DATE_ADD(CURDATE(), INTERVAL 16 DAY) WHERE event_id = 'evt_c7';

-- ------------------------------------------
-- SPORTS EVENTS
-- ------------------------------------------
UPDATE events SET event_date = DATE_ADD(CURDATE(), INTERVAL 4 DAY)  WHERE event_id = 'evt_s1';
UPDATE events SET event_date = DATE_ADD(CURDATE(), INTERVAL 8 DAY)  WHERE event_id = 'evt_s2';
UPDATE events SET event_date = DATE_ADD(CURDATE(), INTERVAL 2 DAY)  WHERE event_id = 'evt_s3';
UPDATE events SET event_date = DATE_ADD(CURDATE(), INTERVAL 6 DAY)  WHERE event_id = 'evt_s4';

-- ------------------------------------------
-- VERIFY: Show all events with new dates
-- ------------------------------------------
SELECT 
    event_id, 
    name, 
    category_id, 
    event_date,
    DATEDIFF(event_date, CURDATE()) AS days_from_today
FROM events 
WHERE is_active = 1
ORDER BY event_date;

SELECT '✅ Date fix complete! All events are now in the future.' AS Status;