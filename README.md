# STAYNEST — Hotel Booking Web Application

**Tagline:** *"Find your stay. Feel at home."*

STAYNEST is a responsive, multi-page Indian hotel booking web application built for a **BCA 5th Semester academic project** using strictly:

- **HTML5** (semantic multi-page markup)
- **CSS3** (custom responsive design system, no frameworks)
- **Vanilla JavaScript (ES6+)** (clean, modular, commented scripts)
- **Supabase** (PostgreSQL relational database, Row Level Security, RPC transactions, Auth)
- **Vercel** (static deployment)

No React, Next.js, Vue, Angular, Tailwind, Bootstrap, or TypeScript is used in the application itself.

---

## 1. Architecture Overview

```
Browser (HTML5 + CSS3 + Vanilla JS ES6+)
        │
        ├── Public Pages: index, hotels, hotel-details
        ├── Auth & User Pages: login, signup, booking, booking-confirmation, my-bookings, profile
        ├── Admin Console: admin/dashboard, admin/hotels, admin/rooms, admin/bookings
        │
        ▼
  js/supabase.js  (Unified Data Adapter)
        ├── Live Mode (Supabase URL + anon key configured)
        │     ├── Supabase Auth (JWT session, email/password)
        │     ├── PostgreSQL Tables + RLS Policies (is_admin(), auth.uid())
        │     └── Atomic RPCs: create_booking_safe() & cancel_booking_safe()
        │
        └── Academic Demo Mode (before Supabase credentials are added)
              └── Clear Demo banner + seeded sample hotels/rooms/reviews in localStorage
```

### Key Security & Concurrency Design
- **Never exposes the `service_role` key**: Browser uses only the public Supabase `anon` key.
- **Row Level Security (RLS)** protects all 5 tables (`profiles`, `hotels`, `rooms`, `bookings`, `reviews`).
- **Concurrency-safe bookings**: `create_booking_safe()` locks the selected `rooms` row (`SELECT ... FOR UPDATE`), checks overlapping reservations inside a PostgreSQL transaction, computes the total price server-side, and prevents overbooking.
- **XSS & URL safety**: Dynamic text is escaped via `escapeHTML()` and image URLs pass through `sanitizeUrl()`.

---

## 2. Project Folder Structure

```
staynest/
├── index.html                  # Homepage (hero, search, destinations, popular stays)
├── hotels.html                 # Search, price/star filter & sort listing
├── hotel-details.html          # Gallery, amenities, room types, reviews
├── login.html                  # Sign in (+ Demo Mode quick login when unconfigured)
├── signup.html                 # Registration with strength & email validation
├── booking.html                # Multi-step reservation with live price calculation
├── booking-confirmation.html   # Confirmation receipt & print button
├── my-bookings.html            # User reservations & cancellation
├── profile.html                # User profile editor & stay counts
├── admin/
│   ├── dashboard.html          # Admin KPIs, recent bookings, registered users
│   ├── hotels.html             # Add / Edit / Delete hotels
│   ├── rooms.html              # Manage room types, pricing & inventory
│   └── bookings.html           # View & update reservation statuses
├── css/
│   ├── style.css               # Global design tokens & components
│   ├── responsive.css          # Tablet & mobile layouts
│   └── admin.css               # Admin sidebar, KPI & table styles
├── js/
│   ├── validation.js           # Pure validation, pricing, overlap & XSS helpers
│   ├── supabase.js             # Supabase client + Demo Mode data adapter
│   ├── auth.js                 # Auth, session, header dropdown & route guards
│   ├── hotels.js               # Homepage, listing filters & hotel details
│   ├── bookings.js             # Multi-step booking & receipt logic
│   ├── dashboard.js            # My Bookings & Profile logic
│   └── admin.js                # Role-guarded admin CRUD console
├── assets/
│   └── images/                 # Local bespoke architectural photography
├── supabase/
│   └── schema.sql              # Complete PostgreSQL schema, RLS, RPCs & sample data
├── vercel.json                 # Vercel static deployment & security headers
└── README.md                   # Setup, architecture & deployment guide
```

---

## 3. Supabase Setup Instructions

1. Create a free project at **https://supabase.com**.
2. Open **SQL Editor → New Query**, paste the full contents of `supabase/schema.sql`, and click **Run**.
   - Creates `profiles`, `hotels`, `rooms`, `bookings`, and `reviews`.
   - Adds indexes, triggers, `is_admin()`, `get_room_availability()`, `create_booking_safe()`, and `cancel_booking_safe()`.
   - Enables Row Level Security (RLS) policies on all tables.
   - Seeds 8 Indian cities (Jaipur, Goa, Kochi, Manali, Bengaluru, Mumbai, Delhi, Hyderabad), 16 room types, and 5 sample reviews.
3. Open **Settings → API** and copy your **Project URL** and **anon (publishable) key**.
4. Open `js/supabase.js` and replace `YOUR_SUPABASE_URL` and `YOUR_SUPABASE_ANON_KEY`.
5. Register your admin email through `signup.html`, verify the email, and promote that account in SQL Editor:
   ```sql
   UPDATE public.profiles SET role = 'admin' WHERE email = 'your-admin@example.com';
   ```
6. In **Authentication → URL Configuration**, set your **Site URL** and add Redirect URLs:
   - `https://your-project.vercel.app/login.html`
   - `http://localhost:3000/login.html`

---

## 4. Vercel Deployment Instructions

1. Push this folder to a GitHub repository.
2. Go to **https://vercel.com → Add New Project** and import the repository.
3. Choose **Framework Preset: Other** (no build command required for pure static HTML/CSS/JS; `vercel.json` handles clean URLs and security headers).
4. Deploy. Update Supabase **Authentication → URL Configuration** with your live `.vercel.app` domain.

> Note: Simulated payment confirmation is used throughout for academic demonstration. No real payment card details are ever collected.
