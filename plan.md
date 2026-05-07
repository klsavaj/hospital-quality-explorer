# Project Plan

**Team members:** Akash Dhande, Krunal Savaj, Honey Virani

**GitHub Classroom repo:** [project-spring26-akashd-98](https://github.com/nuwebdev/project-spring26-akashd-98.git)

**Date:** March 20, 2026

---

## Milestones

### v0.1 — March 20: Search and Detail

Goal: A working authenticated app where users can search hospitals and drill into a detail page.

| What | Who | Done? |
|------|-----|-------|
| Flask app skeleton, SQLite connection, CORS | Akash | Yes |
| `GET /api/hospitals` — search by name/city and state, `limit` param | Akash | Yes |
| `GET /api/hospitals/<facility_id>` — full hospital record | Akash | Yes |
| `GET /api/states` and `GET /api/hospital-types` — dropdown lookup lists | Akash | Yes |
| `POST /api/auth/login` — returns JWT; `require_auth` decorator on all hospital routes | Akash | Yes |
| Auth database (`auth.db`) setup with `users` and `roles` tables; seed script | Akash | Yes |
| Login page — form, error handling, JWT stored in context | Honey | Yes |
| Search page — name/city input, state dropdown, hospital type dropdown, minimum rating filter | Honey | Yes |
| Hospital card component with overall star rating | Honey | Yes |
| Hospital detail page — overall star rating, mortality/safety/readmission progress bars, quick stats card | Honey | Yes |
| React Router setup: `/login`, `/`, `/hospital/:id`; protected routes redirect to login | Krunal | Yes |
| Navbar component | Krunal | Yes |
| Vite project scaffold, proxy config for local API calls | Krunal | Yes |

### v0.2 — April 3: Dashboard and Role-Based Access

Goal: A live analytics dashboard filterable by state, and full role-based access control separating admin and standard users.

| What | Who | Done? |
|------|-----|-------|
| `require_admin` decorator; admin role check on all `/api/admin/*` routes | Akash | Yes |
| `GET/POST /api/admin/users` — list all users, create new user | Akash | Yes |
| `GET/PUT/DELETE /api/admin/users/<id>` — fetch, update role, delete user | Akash | Yes |
| `GET /api/dashboard/kpis` — total rated hospitals, avg star rating, 5-star count, states covered; `?state=` filter | Akash | Yes |
| `GET /api/dashboard/rating-distribution` — count per star (1–5); `?state=` filter | Akash | Yes |
| `GET /api/dashboard/hospital-type-ratings` — star distribution per hospital type; `?state=` filter | Akash | Yes |
| Dashboard page: KPI cards (total hospitals, avg rating, 5-star facilities, states covered) | Krunal | Yes |
| Dashboard page: star rating distribution bar chart (Recharts) | Krunal | Yes |
| Dashboard page: quality by hospital type 100% stacked horizontal bar chart with hover tooltip showing counts | Krunal | Yes |
| Dashboard page: state dropdown filter wired to all three data fetches | Krunal | Yes |
| Admin layout with sidebar navigation (Dashboard / Users) | Honey | Yes |
| Admin dashboard page — stat cards, recent activity feed | Honey | Yes |
| User management page — table listing all users, create/edit/delete actions | Honey | Yes |
| React Router: `/dashboard` protected route; `/admin` and `/admin/users` admin-only routes | Krunal | Yes |
| Login redirect: admin → `/admin`, standard user → `/` | Krunal | Yes |

### v0.3 — April 17: Text2SQL and Dashboard Completion

Goal: A natural-language query interface backed by an LLM, plus the remaining dashboard charts. The app should be complete and polished.

| What | Who | Done? |
|------|-----|-------|
| `GET /api/dashboard/state-quality` — avg rating + hospital count per state | Akash | Yes |
| `GET /api/dashboard/quality-profile` — 5-axis normalized quality score (mortality, safety, readmissions, patient experience, timely care) for radar chart; `?state=` and `?facility_id=` | Akash | Yes |
| `GET /api/dashboard/cost-vs-quality` — payment amount + star rating per hospital for scatter; `?state=` and `?measure_id=` | Akash | Yes |
| `GET /api/dashboard/ed-wait-times` — ER wait time histogram bins + mean/median; `?state=` and `?bin_size=` | Akash | Yes |
| Dashboard: state quality chart (chart 4) | Krunal | Yes |
| Dashboard: quality profile radar chart using 5-axis quality-profile endpoint (chart 5) | Krunal | Yes |
| Dashboard: cost-vs-quality scatter plot (chart 6) | Krunal | Yes |
| Dashboard: ED wait time histogram with mean/median annotation (chart 7) | Krunal | Yes |
| Text2SQL: research and choose approach (local model vs. API call) | Everyone | No |
| Text2SQL: backend route that accepts a natural-language question, generates SQL, validates it, executes it read-only, returns results | Akash | No |
| Text2SQL: frontend query input and results display | Honey | No |

---

## Contingencies

| Risk | Contingency |
|------|-------------|
| Text2SQL quality — LLM hallucinates column names or produces unsafe queries | Restrict generated SQL to SELECT-only statements validated against a whitelist of allowed tables and columns before execution. If reliability remains too low to ship, cut the feature and document it as a known limitation; prioritize dashboard chart completion instead. |
| CMS data quality — TEXT columns containing "Not Available", "N/A", or "" break numeric aggregations | All queries already use `NULLIF` + `CAST` guards. If a new query hits an unexpected value, add it to the exclusion list in the WHERE clause. The dashboard should gracefully display `N/A` when an axis returns null rather than crashing. |
| Query performance on large tables (patient_experience: 325k rows, infections: 172k rows) | All production queries filter on indexed columns (`facility_id`, `state`, `measure_id`) before aggregating. If a slow query is identified, add a targeted index or pre-aggregate into a view — no schema migration needed for a read-only database. |
| Scope creep on the dashboard crowding out Text2SQL | Dashboard backend APIs (state-quality, quality-profile, cost-vs-quality, ed-wait-times) are already implemented. If time runs short, ship the four remaining charts first — they are lower-risk — and cut Text2SQL rather than leaving charts half-built. |
