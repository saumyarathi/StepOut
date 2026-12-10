# StepOut — Detailed Setup Guide

Complete step-by-step setup for the StepOut platform. Follow **in order** to avoid errors.

> 📖 **First-time with the project?** Read the [README](README.md) for an overview.

---

## 📋 Table of Contents

1. [Prerequisites](#1-prerequisites)
2. [Clone the Repository](#2-clone-the-repository)
3. [Install Dependencies](#3-install-dependencies)
4. [Set Up MySQL Database](#4-set-up-mysql-database)
5. [Configure Environment Variables](#5-configure-environment-variables)
6. [Run the Application](#6-run-the-application)
7. [Verify Installation](#7-verify-installation)
8. [Common Issues & Fixes](#8-common-issues--fixes)
9. [Updating Event Dates](#9-updating-event-dates)
10. [Resetting the Database](#10-resetting-the-database)

---

<a id="1-prerequisites"></a>
## 1. Prerequisites

Install these **before** starting:

| Tool | Version | Download Link | Check Command |
|------|---------|---------------|---------------|
| **Node.js** | v18+ | [nodejs.org](https://nodejs.org/) | `node --version` |
| **npm** | v9+ | Bundled with Node.js | `npm --version` |
| **MySQL** | v8+ | [dev.mysql.com](https://dev.mysql.com/downloads/) | `mysql --version` |
| **Git** | Latest | [git-scm.com](https://git-scm.com/) | `git --version` |

### ✅ Verify Installations

Open **Command Prompt** (Windows) or **Terminal** (Mac/Linux):

```cmd
node --version
npm --version
mysql --version
git --version
```

**Expected output:**

```text
v18.x.x  (or higher)
9.x.x    (or higher)
mysql  Ver 8.x.x  (or higher)
git version 2.x.x
```

❌ If any command shows "not recognized", install that tool first.

---

<a id="2-clone-the-repository"></a>
## 2. Clone the Repository

Open **Command Prompt** (Windows) or **Terminal** (Mac/Linux):

```cmd
cd C:\Users\YourName\Desktop
git clone https://github.com/saumyarathi/stepout.git
cd stepout
```

**Expected:** A new folder `stepout` created with all project files.

### 📁 Verify Structure

```cmd
dir
```

You should see:

```text
admin/
backend/
database/
docs/
.gitignore
LICENSE
package.json
README.md
SETUP.md
```

---

<a id="3-install-dependencies"></a>
## 3. Install Dependencies

Install packages for root, backend, and admin in one command:

```cmd
npm run install:all
```

**What this does:**

- `npm install` (root — installs `concurrently`)
- `cd backend && npm install`
- `cd ../admin && npm install`

**Expected output:**

```text
added XX packages in Xs
```

⏱️ May take 2–5 minutes depending on internet speed.

### ✅ Verify Installation

```cmd
dir node_modules
dir backend\node_modules
dir admin\node_modules
```

All three should have many subfolders ✅

---

<a id="4-set-up-mysql-database"></a>
## 4. Set Up MySQL Database

### 4.1 Start MySQL Server

**Windows:**

```cmd
net start | findstr -i mysql
```

If nothing shows, start it:

```cmd
net start mysql
```

If service name is different (e.g. `MySQL80`), use `services.msc` to find and start it.

**Mac:**

```bash
brew services start mysql
```

**Linux:**

```bash
sudo systemctl start mysql
```

### 4.2 Create Database from Schema

**Option A — Command Line:**

```cmd
mysql -u root -p < database\schema.sql
```

When prompted, enter your MySQL password.

**Option B — MySQL Workbench:**

1. Open **MySQL Workbench**
2. Connect to **Local instance** (your MySQL server)
3. Click **File → Open SQL Script**
4. Select `database\schema.sql`
5. Click the ⚡ lightning bolt icon to execute
6. Wait for the success message

### 4.3 Verify Database Created

In MySQL Workbench, run:

```sql
USE stepout_db;
SHOW TABLES;
```

**Expected:** 10 tables listed:

```text
activity_log
bookings
categories
events
marketplace_listings
payments
resale_transactions
restaurants
seller_requests
users
```

### 4.4 Verify Seed Data

```sql
SELECT COUNT(*) AS total_users FROM users;
SELECT COUNT(*) AS total_events FROM events;
SELECT COUNT(*) AS total_restaurants FROM restaurants;
```

**Expected:**

- **Users:** 1 (admin)
- **Events:** 18 (7 music + 7 comedy + 4 sports)
- **Restaurants:** 10

⚠️ **Important:** `schema.sql` **DROPS** the existing database with the same name. If you already have a `stepout_db` with data, this will delete it. Use only for fresh setup.

---

<a id="5-configure-environment-variables"></a>
## 5. Configure Environment Variables

The project uses **two** `.env` files — one for backend, one for admin.

### 5.1 Copy Templates

**Windows:**

```cmd
copy backend\.env.example backend\.env
copy admin\.env.example admin\.env
```

**Mac/Linux:**

```bash
cp backend/.env.example backend/.env
cp admin/.env.example admin/.env
```

### 5.2 Edit `backend\.env`

Open `backend\.env` in VS Code (or any editor):

```env
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password_here
DB_NAME=stepout_db
JWT_SECRET=your_super_secret_key_here
NODE_ENV=development
```

Replace these values:

| Variable | What to put |
|----------|-------------|
| `DB_PASSWORD` | Your actual MySQL root password (e.g. `Rainbow@123`) |
| `JWT_SECRET` | A long random string (e.g. `my_super_secret_jwt_key_2024_!@#`) |

🔐 **JWT Secret tips:**

- Use 32+ characters
- Mix uppercase, lowercase, numbers, symbols
- Never share it publicly
- Example: `stepout_jwt_2024_aB3$xY9!kL2@mN5`

### 5.3 Edit `admin\.env`

Open `admin\.env`:

```env
PORT=5001
NODE_ENV=development
API_URL=http://localhost:5000/api
```

Usually **no changes needed** — defaults work.

⚠️ Only change `API_URL` if your backend runs on a different port/host.

### 5.4 Confirm `.env` Files Exist

```cmd
dir backend\.env
dir admin\.env
```

Both should show `1 File(s)` ✅

❌ If you see "File Not Found" — the copy command failed. Retry Step 5.1.

---

<a id="6-run-the-application"></a>
## 6. Run the Application

### 6.1 Start Both Servers (Development Mode)

From the **project root**:

```cmd
npm run dev
```

**Expected output:**

```text
[0] ✅ Database connected successfully
[0] ✅ StepOut Server is running!
[0] 📱 User Portal: http://localhost:5000
[1] Admin Panel running on http://localhost:5001
```

⏱️ Wait for **both** servers to show "running" messages before proceeding.

### 6.2 Open in Browser

| Portal | URL | Login |
|--------|-----|-------|
| 🛍️ **User Portal** | http://localhost:5000 | Register new account |
| 👑 **Admin Panel** | http://localhost:5001 | `admin@stepout.com` / `admin123` |

### 6.3 Production Mode (Optional)

```cmd
npm start
```

**Difference:** `npm run dev` uses `nodemon` (auto-reload on file changes), `npm start` runs plain `node` (faster, no reload).

---

<a id="7-verify-installation"></a>
## 7. Verify Installation

### ✅ Test 1 — User Portal Loads

1. Open http://localhost:5000
2. You should see:
   - Header with "STEPOUT" logo
   - Welcome banner
   - **Events** tab with event cards (7 music + 7 comedy + 4 sports)
   - **Dining** tab with restaurant cards (10 restaurants)
   - **C2C Marketplace** tab (empty initially)

### ✅ Test 2 — Admin Panel Loads

1. Open http://localhost:5001
2. Login: `admin@stepout.com` / `admin123`
3. You should see:
   - Dashboard with stats (Total Events = 18, Total Users = 0, etc.)
   - Sidebar with: Dashboard, Users, Events, Restaurants, Bookings, C2C Marketplace

### ✅ Test 3 — Register a New User

1. Go to http://localhost:5000
2. Click **Sign Up**
3. Fill in details (use strong password: `Test@1234`)
4. Click **Create Account**

**Expected:** Logged in, redirected to home page

### ✅ Test 4 — Book an Event

1. Click any **Music** event card
2. Modal opens — check ₹15 platform fee is displayed
3. Select **2 tickets** → Total = (price × 2) + ₹30
4. Click **Proceed to Payment**
5. Payment modal → confirm total
6. Click **Pay Now**

**Expected:** "Booking confirmed!" toast

### ✅ Test 5 — Book a Restaurant

1. Go to **Dining** tab
2. Click any restaurant → **Reserve**
3. Select **3 seats** → Total = ₹90
4. Complete payment

**Expected:** "Booking confirmed!" toast

### ✅ Test 6 — Admin Sees Bookings

1. Go to http://localhost:5001
2. Click **Bookings** in sidebar

**Expected:** Your test bookings appear with:

- **Total Spent** column
- **Status** (confirmed / partially cancelled)
- **Cancelled Seats** & **Platform Earnings**

### ✅ Test 7 — Cancel an Event Ticket

1. Go to http://localhost:5000/profile → **My Bookings**
2. Click **Cancel** on an event booking
3. Cancel **1 ticket** → modal shows 50% refund preview
4. Confirm cancellation

**Expected:** "Partial cancellation" message with refund amount

---

<a id="8-common-issues--fixes"></a>
## 8. Common Issues & Fixes

### ❌ "Cannot connect to server"

**Cause:** Backend not running or wrong `API_URL`.

**Fix:**

```cmd
# Check backend is running
curl http://localhost:5000/api/events
```

If this fails, check `backend\.env` and restart `npm run dev`.

### ❌ "Access denied for user 'root'@'localhost'"

**Cause:** Wrong MySQL password in `backend\.env`.

**Fix:**

1. Open `backend\.env`
2. Update `DB_PASSWORD` with correct password
3. Restart: `Ctrl+C` then `npm run dev`

### ❌ "Port 5000 already in use"

**Cause:** Another process is using the port.

**Fix Option A — Kill the process:**

```cmd
# Find process using port 5000
netstat -ano | findstr :5000

# Kill it (replace PID with actual number)
taskkill /PID <PID> /F
```

**Fix Option B — Change port:**

1. Open `backend\.env`
2. Change `PORT=5000` to `PORT=5002`
3. Also update `admin\.env` → `API_URL=http://localhost:5002/api`
4. Restart

### ❌ "Module not found: Cannot find module 'express'"

**Cause:** `node_modules` missing or corrupted.

**Fix:**

```cmd
# Delete node_modules and reinstall
rmdir /S /Q node_modules
rmdir /S /Q backend\node_modules
rmdir /S /Q admin\node_modules

npm run install:all
```

### ❌ "Admin login fails"

**Cause:** Wrong credentials or admin not in DB.

**Fix:**

1. Verify admin user exists in database:

```sql
USE stepout_db;
SELECT email, is_active FROM users WHERE email = 'admin@stepout.com';
```

If **no result** → re-run `schema.sql`

2. Login with:
   - Email: `admin@stepout.com`
   - Password: `admin123`

### ❌ "Events not showing" / "No events found"

**Cause:** Event dates are in the past (relative to your system date).

**Fix:** Run `fix-dates.sql` (see [Section 9](#9-updating-event-dates) below).

### ❌ "Cannot read properties of undefined (reading '...')"

**Cause:** Browser cached old JS.

**Fix:**

- **Hard refresh:** `Ctrl+Shift+R` (Windows) or `Cmd+Shift+R` (Mac)
- Or open **Incognito** window (`Ctrl+Shift+N`)
- Or clear cache: `F12` → **Application** → **Storage** → **Clear site data**

---

<a id="9-updating-event-dates"></a>
## 9. Updating Event Dates

If event dates have become **past dates**, events won't show on user portal.

### ✅ Safe Method — `fix-dates.sql`

```cmd
mysql -u root -p stepout_db < database\fix-dates.sql
```

Or via **MySQL Workbench:**

1. Open `database\fix-dates.sql`
2. Click ⚡ **Execute**

**What it does:**

- Updates all event dates to be **future** (today + 1 to 16 days)
- **Does NOT delete** any data
- Keeps all users, bookings, marketplace listings intact

**When to run:**

- After a few weeks of inactivity
- Before a demo or presentation
- Anytime event cards disappear from user portal

---

<a id="10-resetting-the-database"></a>
## 10. Resetting the Database

⚠️ **Destructive — deletes ALL data.**

### When to Reset

- You want a fresh start
- Testing needs clean data
- Seed data is corrupted

### How to Reset

**Command line:**

```cmd
mysql -u root -p < database\schema.sql
```

**Or in MySQL Workbench:**

1. Open `database\schema.sql`
2. Click ⚡ **Execute**
3. Wait for "Database setup complete!"

**What happens:**

1. `DROP DATABASE stepout_db` — deletes everything
2. `CREATE DATABASE stepout_db` — fresh empty DB
3. Re-inserts seed data (18 events, 10 restaurants, admin user)

### 🛡️ Backup First (Recommended)

```cmd
mysqldump -u root -p stepout_db > backup_$(date +%Y%m%d).sql
```

**Windows (PowerShell):**

```powershell
mysqldump -u root -p stepout_db > backup_20241206.sql
```

---

## 🚀 Quick Reference

### Daily Commands

```cmd
# Start dev servers
npm run dev

# Stop servers
Ctrl+C

# Restart after config changes
Ctrl+C → npm run dev
```

### Useful URLs

| Portal | URL |
|--------|-----|
| User Portal | http://localhost:5000 |
| User Profile | http://localhost:5000/profile |
| Admin Panel | http://localhost:5001 |

### Admin Credentials

| Field | Value |
|-------|-------|
| Email | `admin@stepout.com` |
| Password | `admin123` |

---

## 📞 Still Stuck?

1. **Check logs** — Read the terminal output carefully
2. **Check browser console** — `F12` → **Console** tab
3. **Check network** — `F12` → **Network** tab → refresh
4. **Verify `.env`** — Make sure passwords are correct
5. **Restart everything** — `Ctrl+C` on terminal, then `npm run dev`

If still stuck, open an issue on GitHub with:

- OS + Node version
- Error message (exact)
- What you tried

---

<div align="center">

**Happy coding! 🚀**



</div>