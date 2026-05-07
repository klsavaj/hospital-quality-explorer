# Hospital Quality Explorer

A full-stack web application that consolidates hospital quality data into a unified, queryable platform. Healthcare researchers and administrators can search, filter, and analyze hospital quality metrics across the United States through a clean search interface and an analytics dashboard.

**Team:** Krunal Savaj · Honey Virani · Akash Dhande

---

<div align="center" style="position: relative; display: inline-block; width: 100%;">
  <img
    src="assets/dashboard.png"
    alt="Clinical Quality Dashboard"
    width="100%"
    style="
      border-radius: 12px;
      display: block;
      -webkit-mask-image: linear-gradient(to bottom, black 60%, transparent 100%);
      mask-image: linear-gradient(to bottom, black 60%, transparent 100%);
    "
  />
</div>

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite, React Router v6, TailwindCSS, Recharts, Leaflet |
| Backend | Flask 3 (Python 3.12), PyJWT, Werkzeug |
| Database | SQLite (two databases — see below) |
| Auth | JWT HS256, 24-hour expiry, role-based (`admin` / `standard`) |

---

## Prerequisites

- **Python 3.12** — via [Conda](https://docs.conda.io/en/latest/) (recommended) or system Python
- **Node.js 18+** and **npm**
- The pre-built `hospital_quality.db` SQLite file must be present in the `server/` directory (not tracked in git — the dataset may grow significantly in size and may contain sensitive information)

---

## Setup

### 1. Clone the repository

```bash
git clone <repo-url>
cd project-spring26-akashd-98
```

### 2. Set up the Python environment

```bash
conda env create -f environment.yml
conda activate hospital-explorer   # name defined in environment.yml
```

Alternatively, install manually:

```bash
pip install flask pyjwt werkzeug
```

### 3. Initialize the authentication database

Run this once. It creates `server/auth.db`, seeds the `admin` and `standard` roles, and creates a default admin account.

```bash
cd server
python init_auth_db.py
```

Default credentials created by this script:

| Username | Password | Role |
|---|---|---|
| `admin` | `admin123` | admin |

> Change the admin password after first login via the Admin > Users panel.

### 4. (Optional) Set a JWT secret

By default the backend uses the string `"change-me-in-production"` as the JWT signing secret. For any deployment beyond local development, set the environment variable before starting the server:

```bash
export JWT_SECRET="your-secret-here"
```

### 5. Install frontend dependencies

```bash
cd client
npm install
```

---

## Running the Application

Two servers must run at the same time: the Flask API on port 8000 and the Vite dev server on port 3000.

### Backend (Flask)

```bash
cd server
flask --app app run --port 8000
```

The API will be available at `http://localhost:8000/api`.

### Frontend (Vite)

In a separate terminal:

```bash
cd client
npm run dev
```

The app will be available at `http://localhost:3000`.

The Vite dev server proxies all `/api` requests to `http://localhost:8000`, so no manual CORS configuration is needed during development.

---

## Features

### Search
- Search hospitals by name or city with state, hospital type, and minimum star rating filters
- Results displayed as cards and on an interactive Leaflet map
- Click any hospital to view its full quality profile

### Hospital Detail
- Overall CMS star rating (1–5)
- Quality metric breakdown: mortality, safety, readmission rates, patient experience, timely care
- Facility info: type, ownership, address, phone, and emergency services indicator

### Analytics Dashboard
- **KPI cards:** total hospitals, average national rating, percent 5-star, states covered
- **Rating distribution:** bar chart of hospitals per star rating
- **Quality by hospital type:** stacked bar chart comparing quality across facility types
- **State quality:** average rating and hospital count per state
- **Quality profile:** 5-axis radar chart (mortality, safety, readmissions, patient experience, timely care)
- **Cost vs. quality:** scatter plot of Medicare payment vs. star rating
- **ED wait times:** histogram of emergency department wait times with mean and median
- All charts support optional state filter

### Admin Panel
- User list with search and pagination
- Create, edit, and delete user accounts
- Assign roles (`admin` / `standard`)

---

## Project Structure

```
project-spring26-akashd-98/
├── client/                  # React + Vite frontend
│   ├── src/
│   │   ├── App.jsx          # Routes and protected route wrappers
│   │   ├── context/
│   │   │   └── AuthContext.jsx
│   │   ├── pages/           # LoginPage, SearchPage, HospitalDetail, DashboardPage, AdminDashboard, UserManagement
│   │   ├── components/      # Navbar, HospitalCard, StarRating, ProfilePopover
│   │   └── layouts/
│   │       └── AdminLayout.jsx
│   └── package.json
├── server/                  # Flask backend
│   ├── app.py               # Application factory, all route definitions
│   ├── auth.py              # JWT generation and @require_auth / @require_admin decorators
│   ├── database.py          # hospital_quality.db connection (read-only)
│   ├── auth_database.py     # auth.db connection (read-write)
│   ├── queries.py           # All hospital data query functions
│   ├── auth_queries.py      # User CRUD query functions
│   ├── init_auth_db.py      # One-time DB init script
│   ├── hospital_quality.db  # CMS hospital dataset (not in git)
│   └── auth.db              # User accounts (generated by init_auth_db.py, not in git)
├── environment.yml          # Conda Python environment
├── postman_collection.json  # Importable Postman collection for all API endpoints
└── README.md
```

---

## API Overview

All endpoints are prefixed with `/api`. All endpoints except `/api/auth/login` require a valid JWT in the `Authorization: Bearer <token>` header. Admin endpoints additionally require the `admin` role.

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/login` | None | Log in, returns JWT |
| GET | `/api/auth/profile` | User | Get current user profile |
| PUT | `/api/auth/profile` | User | Update current user profile |
| GET | `/api/hospitals` | User | Search hospitals (`name`, `state`, `q_type`, `limit`) |
| GET | `/api/hospitals/:id` | User | Full hospital record |
| GET | `/api/states` | User | All states for dropdown |
| GET | `/api/hospital-types` | User | All hospital types for dropdown |
| GET | `/api/dashboard/kpis` | User | KPI aggregate cards |
| GET | `/api/dashboard/rating-distribution` | User | Star rating histogram |
| GET | `/api/dashboard/hospital-type-ratings` | User | Quality by hospital type |
| GET | `/api/dashboard/state-quality` | User | Avg rating + count per state |
| GET | `/api/dashboard/quality-profile` | User | 5-axis radar chart data |
| GET | `/api/dashboard/cost-vs-quality` | User | Payment vs. rating scatter |
| GET | `/api/dashboard/ed-wait-times` | User | ER wait time histogram |
| GET | `/api/admin/users` | Admin | List all users |
| POST | `/api/admin/users` | Admin | Create user |
| GET | `/api/admin/users/:id` | Admin | Get user detail |
| PUT | `/api/admin/users/:id` | Admin | Update user |
| DELETE | `/api/admin/users/:id` | Admin | Delete user |

A Postman collection covering all endpoints is available at `postman_collection.json` in the repo root.

---

## Database

The pre-built SQLite database (`hospital_quality.db`) was provided as part of the course and is not included in this repository. The database may grow significantly in size over time and may contain sensitive information. Obtain the database file separately and place it at `server/hospital_quality.db` before running the application.

The database contains 5,426 hospitals across 7 tables: `hospitals`, `complications`, `readmissions`, `infections`, `patient_experience`, `payment`, and `timely_care`, plus a `hospitals_rated` view.

---

## Lessons Learned

**Inspect your data before writing queries.** The CMS dataset stores every numeric field as TEXT and uses strings like `"Not Available"` and `"N/A"` instead of NULLs. We found this out only after our first dashboard queries returned NULL for almost everything. Every numeric field in our SQL queries now needs a `NULLIF(CAST(col AS REAL), 0)` guard. Looking at a few raw rows on day one would have saved us a lot of debugging time.

**Test with realistic data volumes early.** The map view on the search page lagged badly when loaded with thousands of hospital markers — but we only discovered this late in development when we tested against the full dataset. We capped map markers at 500 to fix it, but catching this earlier would have been less stressful.

**"Add a natural language interface" is not a task.** Text2SQL was listed as a stretch goal but we never broke it into concrete subtasks. When we actually looked into what it required — model selection, schema injection, SQL validation, API integration — it was clearly more than we could take on. We cut it and focused on the dashboard charts instead. Scoping it properly upfront would have made that call much earlier.

**Plain CSS doesn't scale well across a team.** We started with plain CSS files and quickly ran into issues coordinating class names and keeping styles consistent across pages. Switching to TailwindCSS early in the project made collaboration much smoother — utility classes in JSX mean no jumping between files and no disagreements over values.

**Design before you build.** Using Figma to mock up the main pages before writing any React code saved a lot of back-and-forth. Having a shared reference meant the person implementing a page had a clear target and design decisions didn't creep into code review.

**Keep your API testing collection up to date.** We committed to updating `postman_collection.json` every time an endpoint changed and it paid off — anyone on the team could test the API at any point without reconstructing requests manually. A collection that drifts from the real API is useless.
