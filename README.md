# Attendance System — Backend

Mobile-first attendance system with **geofencing**. Node.js + Express + MySQL + JWT.

The backend is the **source of truth**: the mobile app streams live GPS, and the
server decides check-in / check-out based on the user's assigned geofence.

---

## Folder structure

```
attendance-backend/
├── server.js                 # Entry point (boots DB + HTTP server)
├── package.json
├── .env.example              # Copy to .env and fill in
├── db/
│   ├── schema.sql            # MySQL schema (users, geofences, attendance_logs)
│   ├── migrate.js            # Applies schema.sql        (npm run migrate)
│   └── seed.js               # Demo admin/user/geofence  (npm run seed)
└── src/
    ├── app.js                # Express app + route mounting
    ├── config/
    │   └── db.js             # mysql2 connection pool
    ├── middleware/
    │   ├── auth.js           # JWT authenticate + requireAdmin
    │   └── errorHandler.js   # validation, 404, error handler
    ├── utils/
    │   └── geo.js            # Haversine distance + inside-geofence check
    ├── controllers/
    │   ├── authController.js
    │   ├── geofenceController.js
    │   ├── attendanceController.js   # <-- core geofencing logic
    │   └── reportController.js
    └── routes/
        ├── authRoutes.js
        ├── geofenceRoutes.js
        ├── attendanceRoutes.js
        └── reportRoutes.js
```

---

## Setup

### 1. Prerequisites
- Node.js 18+
- MySQL 8+ running locally (or remote)

### 2. Install
```bash
cd attendance-backend
npm install
```

### 3. Configure environment
```bash
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
```
Edit `.env` and set `DB_PASSWORD`, and a strong `JWT_SECRET`.

### 4. Create the database schema
```bash
npm run migrate
```
This runs `db/schema.sql` (creates `attendance_db` and all tables).

### 5. (Optional) Seed demo data
```bash
npm run seed
```
Creates:
- Admin — `admin@demo.com` / `admin123`
- User  — `user@demo.com` / `user123` (assigned to "Head Office" geofence)

### 6. Run
```bash
npm run dev     # auto-reload (nodemon)
# or
npm start
```
Server: `http://localhost:4000` — health check at `GET /health`.

---

## How geofencing works

`POST /api/attendance/location` is called repeatedly by the mobile app with the
user's live GPS. The server:

1. Loads the user's assigned geofence (lat, lng, radius).
2. Computes Haversine distance from the geofence center.
3. Transitions attendance state — **idempotent** against repeated pings:

| Position | Open session? | Action |
|----------|---------------|--------|
| inside   | no            | **CHECK-IN** (open a new log) |
| outside  | yes           | **CHECK-OUT** (close log, compute `duration_seconds`) |
| inside   | yes           | none (still present) |
| outside  | no            | none (still away) |

Sending the same location 100 times will **not** create duplicate check-ins.

---

## API reference

All protected routes require `Authorization: Bearer <token>`.

### Auth
| Method | Path | Body | Notes |
|--------|------|------|-------|
| POST | `/api/auth/signup` | `name, email, password, role?, geofence_id?` | Returns `{ token, user }` |
| POST | `/api/auth/login`  | `email, password` | Returns `{ token, user }` |
| GET  | `/api/auth/me`     | — | Current user + assigned geofence |

### Geofences (admin only)
| Method | Path | Body |
|--------|------|------|
| GET    | `/api/geofences` | — |
| GET    | `/api/geofences/:id` | — |
| POST   | `/api/geofences` | `name, latitude, longitude, radius?` |
| PUT    | `/api/geofences/:id` | any of `name, latitude, longitude, radius` |
| DELETE | `/api/geofences/:id` | — |
| POST   | `/api/geofences/:id/assign` | `user_id` |

### Attendance (authenticated)
| Method | Path | Body | Notes |
|--------|------|------|-------|
| POST | `/api/attendance/location` | `latitude, longitude` | Core check-in/out engine |
| GET  | `/api/attendance/status`   | — | Is the user currently checked in? |
| GET  | `/api/attendance/my?from=&to=` | — | User's own logs |

### Reports (authenticated; location report is admin-only)
| Method | Path | Query | Notes |
|--------|------|-------|-------|
| GET | `/api/reports/daily`    | `date=YYYY-MM-DD` | Per-user totals for a day |
| GET | `/api/reports/monthly`  | `month=YYYY-MM`   | Days present + hours |
| GET | `/api/reports/location` | `date=YYYY-MM-DD?` | Per-geofence totals (admin) |

> Admins see all users in daily/monthly reports; regular users see only themselves.

---

## Quick test with curl

```bash
# 1. Login as the seeded employee
curl -s -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@demo.com","password":"user123"}'

# 2. Send a location INSIDE the geofence -> check-in
curl -s -X POST http://localhost:4000/api/attendance/location \
  -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" \
  -d '{"latitude":31.5203690,"longitude":74.3587280}'

# 3. Send a location FAR AWAY -> check-out
curl -s -X POST http://localhost:4000/api/attendance/location \
  -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" \
  -d '{"latitude":31.6000000,"longitude":74.5000000}'
```

---

## Next steps (other components)
- **Mobile app** (React Native / Expo) — streams GPS to `/api/attendance/location`.
- **Web dashboard** (HTML/CSS/JS) — admin login, geofence management, reports.

Build order: **backend (this) → mobile → web**.
```
