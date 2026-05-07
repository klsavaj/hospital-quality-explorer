# Project Proposal

**Team members:**
1. Krunal Savaj
2. Honey Virani
3. Akash Dhande

**GitHub Classroom repo:** [project-spring26-akashd-98](https://github.com/nuwebdev/project-spring26-akashd-98.git)

**Date:** March 20, 2026

---

## Team

### Akash Dhande
Akash is a Data Science graduate student with a primary focus on machine learning and computer vision. He has built REST APIs occasionally as part of research tooling but has not shipped a production web backend before this project. He is taking the lead on backend development and will grow into Flask, SQL query design, and JWT auth from a relatively junior starting point on the web side.

### Krunal Savaj
Krunal is a Computer Science graduate student with broad experience across full-stack development, DevOps, and cloud engineering from a prior software developer internship. He is the most experienced web developer on the team and owns frontend architecture, charting, and CI/configuration work.

### Honey Virani
Honey is a Computer Science graduate student specializing in frontend development and UI/UX design, with experience building user-centric web applications in React. She is comfortable in React but new to working with a real data-heavy backend. She owns page design, routing, and the administrative UI.

---

## Project

We are building the **Hospital Quality Explorer**, a full-stack web application that consolidates publicly available hospital quality data from the Centers for Medicare & Medicaid Services (CMS) into a unified, queryable platform. The target users are healthcare researchers and administrators who need to search, filter, and analyze hospital quality metrics across the United States.

The application solves the problem of fragmented CMS data: today a researcher must download and cross-reference multiple CSVs to compare hospitals on mortality, readmissions, patient experience, safety, and cost. Our platform loads all of this into a single database and exposes it through a clean search interface and an analytics dashboard. A stretch goal is a natural-language query interface (Text2SQL) that lets users ask data questions in plain English without knowing SQL or the schema.

---

## Technical design

### Back end
- **Framework:** Flask (Python) with SQLite
- **Auth:** JWT HS256, 24-hour expiry, role-based (`admin` / `standard`). Two decorators: `require_auth` (any valid token) and `require_admin` (token + admin role).
- **Two-database setup:**
  - `hospital_quality.db` — read-only. Contains the CMS dataset: 5,426 hospitals across 7 tables (`hospitals`, `complications`, `readmissions`, `infections`, `patient_experience`, `payment`, `timely_care`) and one view (`hospitals_rated`).
  - `auth.db` — read-write. User accounts and roles.
- **API surface:**
  - `POST /api/auth/login` — returns JWT
  - `GET /api/hospitals` — search by `name`, `state`, `q_type`, `limit`
  - `GET /api/hospitals/<facility_id>` — full hospital record
  - `GET /api/states` and `GET /api/hospital-types` — lookup lists for dropdowns
  - `GET /api/dashboard/kpis` — aggregate KPI cards (total hospitals, avg rating, 5-star count, states covered)
  - `GET /api/dashboard/rating-distribution` — count per star rating for bar chart
  - `GET /api/dashboard/hospital-type-ratings` — star distribution per hospital type for stacked bar
  - `GET /api/dashboard/state-quality` — avg rating + hospital count per state
  - `GET /api/dashboard/quality-profile` — 5-axis normalized quality score (0–100) for radar chart
  - `GET /api/dashboard/cost-vs-quality` — payment vs. star rating scatter data
  - `GET /api/dashboard/ed-wait-times` — ER wait time histogram with mean and median
  - `GET/POST /api/admin/users` and `GET/PUT/DELETE /api/admin/users/<id>` — admin user management

### Front end
- **Framework:** React + Vite
- **Routing:** React Router v6, protected routes for authenticated users, admin-only routes for the admin panel
- **Pages and navigation flow:**
  1. `/login` — JWT login form; redirects to `/admin` for admins or `/` for standard users
  2. `/` — Search page: filter hospitals by name/city, state, hospital type, minimum rating; results rendered as cards with link to detail
  3. `/hospital/:id` — Hospital detail: overall star rating, quality metrics (mortality/safety/readmission progress bars), quick stats (type, ownership, address, phone)
  4. `/dashboard` — Analytics dashboard: KPI cards, star rating distribution bar chart, quality by hospital type stacked bar chart (state-filterable)
  5. `/admin` — Admin overview with user counts and activity feed
  6. `/admin/users` — CRUD user management table (admin only)
- **Charts:** Recharts library

### Data
- Source: CMS Hospital Compare public dataset, provided as a pre-built SQLite database
- 5,426 hospitals across all 50 US states and territories, with coordinates (lat/lon) on every record
- All numeric quality fields stored as TEXT in the source data — SQL casts required in every query
- No user-generated data in the main dataset; user accounts are separate in `auth.db`

---

## Scope and stretch goals

### Committed scope
- JWT authentication with admin and standard roles
- Hospital search filtered by name/city, state, hospital type, and minimum overall rating
- Hospital detail page showing overall rating, quality metric breakdown (mortality, safety, readmission), and facility information
- Analytics dashboard with: KPI summary cards, star rating distribution, quality breakdown by hospital type — all filterable by state
- Admin panel: view all users, create users, update roles, delete accounts

### Stretch goals
- **Text2SQL natural-language query interface** — users type a question in plain English; the app generates and executes a safe SQL query against the hospital database and returns results. This is the hardest feature on the list: it requires either integrating a local LLM or calling an external inference API, sanitizing generated SQL to prevent injection, and building a UI for freeform query input and result display.
- Additional dashboard charts: 5-axis quality profile radar chart, cost-vs-quality scatter plot, ED wait time histogram
- Map view (lat/lon coordinates are already available on every hospital record — no data work needed)

---

## Roles and responsibilities

### Akash Dhande
- Flask application setup and configuration
- All backend API endpoints (hospital search, detail, dashboard queries, admin user CRUD)
- Database query design across both databases
- JWT implementation and auth middleware

### Krunal Savaj
- Frontend architecture (Vite + React Router setup)
- Analytics dashboard page: chart selection, Recharts integration, state filter
- CI/environment configuration

### Honey Virani
- Login page design and implementation
- Search page and hospital card components
- Hospital detail page
- Admin layout, admin dashboard page, and user management page

---

## Risks

1. **Text2SQL quality and safety** — LLM-generated SQL can hallucinate column names, produce non-terminating queries, or be manipulated into data exfiltration. Getting this right requires careful prompt design, output validation, and query sandboxing. This is the most technically uncertain part of the project. Contingency in `plan.md`.

2. **CMS data quality** — Many numeric fields are stored as TEXT and contain values like `"Not Available"`, `"N/A"`, or empty strings. Failing to handle these in every query path causes NULL/zero errors that are hard to catch without end-to-end testing. Contingency in `plan.md`.

3. **Query performance on large tables** — `patient_experience` has 325,652 rows and `infections` has 172,404 rows. Unindexed joins or full scans could make dashboard queries unacceptably slow. Contingency in `plan.md`.

4. **Scope creep on the dashboard** — There are seven detailed data tables in the database and many possible visualizations. Without discipline about what to implement, the dashboard work could expand to fill all remaining time and crowd out Text2SQL. Contingency in `plan.md`.
