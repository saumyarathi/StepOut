<div align="center">

# StepOut

*Don't stay in — StepOut. The city's waiting.*

A unified platform for discovering events, reserving dining experiences, and trading tickets peer-to-peer — built for Indore.

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express.js](https://img.shields.io/badge/Express.js-4.x-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![MySQL](https://img.shields.io/badge/MySQL-8.x-4479A1?logo=mysql&logoColor=white)](https://www.mysql.com/)
[![JWT](https://img.shields.io/badge/JWT-Auth-000000?logo=jsonwebtokens&logoColor=white)](https://jwt.io/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

</div>

---

## Table of contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Quick Start](#quick-start)
- [Screenshots](#screenshots)
- [API Endpoints](#api-endpoints)
- [Pricing Model](#pricing-model)
- [Important Notes](#important-notes)
- [Academic Context](#academic-context)
- [License](#license)

---

<a id="overview"></a>
## Overview

StepOut is a full-stack web platform that brings three distinct experiences together into a single ecosystem.

| Module | Purpose |
|--------|---------|
| **Event Discovery** | Browse and book tickets for music, comedy, and sports events |
| **Dining Reservations** | Reserve tables at curated restaurants |
| **C2C Marketplace** | List and purchase resale tickets for events that are sold-out from the platform |


---

<a id="features"></a>
## Features

### User Portal
- **Authentication** — JWT-based registration and login with strong password enforcement
- **Profile Management** —  Edit your personal details,view or cancel past bookings and track resale purchases.
- **Event Booking** — Real-time seat availability with transparent fee breakdown
- **Restaurant Reservations** — Date & time selection with per-seat booking charges
- **Cancellations** — 50% refund on event tickets; non-refundable restaurant fees
- **Resale Purchases** — Dedicated C2C marketplace to list and buy sold-out event tickets.

### Admin Dashboard
- **Live Metrics** — Users, bookings, events, and pending seller requests
- **User Oversight** — Approve or reject seller applications
- **Event & Restaurant CRUD** — Full lifecycle management
- **Booking Intelligence** — Total spent, cancellation details, and platform earnings
- **C2C Marketplace Monitor** — Separate views for active listings and completed sales

### C2C Marketplace
- **Seller Verification** — Admin-approved applications required before listing
- **Price Ceiling** — Listing price cannot exceed the original ticket price
- **Platform Fees** — ₹40 listing fee (seller) + ₹40 purchase fee (buyer)
- **Non-Cancellable** — Peer-to-peer transfers are final; no platform-side cancellation

---

<a id="tech-stack"></a>
## Tech Stack

| Category | Technologies |
|----------|--------------|
| **Backend** | Node.js, Express.js, MySQL, JWT, bcryptjs, multer, uuid, cors, dotenv |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript, Font Awesome, Google Fonts |
| **Dev Tools** | Nodemon, Concurrently |

---

<a id="project-structure"></a>
## Project Structure

```text
stepout/
├── admin/                          # Admin dashboard (Port 5001)
│   ├── public/index.html
│   ├── .env.example
│   ├── package.json
│   ├── package-lock.json
│   └── server.js
│
├── backend/                        # API + User frontend (Port 5000)
│   ├── public/                     # User-facing pages
│   │   ├── index.html
│   │   ├── profile.html
│   │   └── seller.html
│   ├── src/
│   │   ├── config/database.js
│   │   ├── middleware/{auth,validation}.js
│   │   ├── routes/{admin,auth,bookings,events,marketplace,restaurants}.js
│   │   ├── utils/helpers.js
│   │   └── app.js
│   ├── .env.example
│   ├── package.json
│   ├── package-lock.json
│   └── server.js
│
├── database/
│   ├── schema.sql                  # Fresh setup (drops database)
│   └── fix-dates.sql               # Safe date updater (non-destructive)
│
├── docs/
│   ├── API.md
│   ├── DATABASE.md
│   └── screenshots/
│
├── .gitignore
├── LICENSE
├── package.json
├── package-lock.json
├── README.md
└── SETUP.md
```

---

<a id="quick-start"></a>
## Quick Start

```bash
git clone https://github.com/saumyarathi/StepOut.git
cd StepOut
npm run install:all
```

Then follow the **Detailed Setup Guide** → [SETUP.md](SETUP.md) for:

- Environment variable configuration
- MySQL database initialization
- Running the servers
- Troubleshooting common issues

**Admin credentials:** `admin@stepout.com` / `admin123`

---

<a id="screenshots"></a>
## Screenshots

Screenshots are available in [`docs/screenshots/`](docs/screenshots/). Browse the folder to see the user portal and admin dashboard.

---

<a id="api-endpoints"></a>
## API Endpoints

Full API documentation is available in [docs/API.md](docs/API.md).

| Category | Endpoints | Count |
|----------|-----------|-------|
| **Authentication** | register, login, me, profile, change-password, seller/apply, seller/status | 7 |
| **Events** | list, get, create, update, delete | 5 |
| **Restaurants** | list, get, create, update, delete | 5 |
| **Bookings** | create, list, cancel | 3 |
| **Marketplace** | list, list-all, buy, my-purchases, eligible-listings | 5 |
| **Admin** | stats, users, bookings, marketplace/listed, marketplace/sold, seller-requests | 6 |
| **Total** | | **31** |

---

<a id="pricing-model"></a>
## Pricing Model

### Event Booking

| Component | Amount |
|-----------|--------|
| Ticket price | As listed per event |
| Platform fee | ₹15 per ticket |
| **Total** | **(ticket price + ₹15) × quantity** |

### Event Cancellation

| Component | Amount |
|-----------|--------|
| User refund | 50% of (ticket price + ₹15) per cancelled ticket |
| Platform retains | 50% |

### Restaurant Booking

| Component | Amount |
|-----------|--------|
| Booking fee | ₹30 per seat |
| Cancellation | Non-refundable (fee retained by platform) |
| Total after partial cancel | Unchanged (only seat count updates) |

### C2C Marketplace

| Component | Amount |
|-----------|--------|
| Seller listing fee | ₹40 (one-time, non-refundable) |
| Maximum listing price | Original ticket price (no markup) |
| Buyer platform fee | ₹40 (per transaction) |
| **Buyer pays** | **(selling price × quantity) + ₹40** |
| Seller receives | selling price × quantity |
| Cancellation | Not permitted |

---

<a id="important-notes"></a>
## Important Notes

### `schema.sql` vs `fix-dates.sql`

| File | Purpose | Data Loss |
|------|---------|-----------|
| `database/schema.sql` | Fresh setup — drops and recreates database | **Yes** |
| `database/fix-dates.sql` | Refresh event dates without touching other data | **No** |

> **Rule:** Use `schema.sql` only for first-time setup. For ongoing use, run `fix-dates.sql` to refresh event dates.

### Environment Variables

The `.env` files contain sensitive credentials and are **not** committed to Git. Use `.env.example` as a template. See [SETUP.md](SETUP.md) for configuration details.

### Troubleshooting

For common issues (port conflicts, database errors, missing modules, event dates), see the **Troubleshooting** section in [SETUP.md](SETUP.md).

---

<a id="academic-context"></a>
## Academic Context

This project was developed as part of the **Software Engineering** course (Academic Year 2026–27) at **SVKM's NMIMS, Indore**.

---

<a id="license"></a>
## License

Licensed under **MIT** — see the [LICENSE](LICENSE) file for details.