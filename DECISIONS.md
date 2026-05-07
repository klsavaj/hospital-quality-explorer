# DECISIONS.md

A running log of choices we made, things we tried that didn't work, and places where we changed direction. Updated throughout the project.

---

## Stack Selection — March 20

**Choice: Flask + React + Vite + SQLite**

We went with Flask because it's lightweight and we didn't need an ORM — all our queries are just SQL against a read-only dataset. SQLAlchemy felt like overkill when we're not doing any writes to the hospital database.

For the frontend, plain HTML wasn't going to cut it for a dashboard with live state filtering across multiple charts. React made sense, and we picked Vite over Create React App because CRA seems to be pretty much abandoned at this point and Vite's dev server is noticeably faster.

SQLite over PostgreSQL was an easy call — the hospital dataset is a file the professor gave us, so there's no real write workload on the main database. Kept things simple.

---

## Two-Database Pattern — March 20

**Choice: `hospital_quality.db` (read-only) + `auth.db` (read-write) as separate files**

We wanted to make sure no bug in our auth code could accidentally touch the hospital data, so we kept them as completely separate files. We did think about just having one database with separate tables, but the hospital data comes from an external source and mixing it with our own app tables felt messy.

We open the hospital DB with `?mode=ro` in the URI so SQLite itself refuses any write — not just our code.

---

## JWT in localStorage — March 20

**Choice: JWT in localStorage over session cookies**

We went with JWT over session cookies mainly because of simplicity. Session cookies require server-side session storage and more involved setup — we didn't want to spend a lot of time on auth implementation and debugging when authentication wasn't the core focus of the project. JWT is stateless, so the server just signs a token on login and verifies it on every request with no session state to manage.

---

## CMS Data: All Numeric Fields Stored as TEXT — discovered during v0.1

**Dead end: queries were returning NULL or garbage for most aggregations**

This one caught us off guard. The CMS dataset stores every numeric quality field as TEXT and uses strings like `"Not Available"`, `"N/A"`, and `""` for missing values instead of actual NULLs. Our first dashboard queries were returning NULL for almost everything because SQLite's `AVG()` just skips non-numeric strings — and when all values are non-numeric it returns NULL.

We fixed it by adding `NULLIF(CAST(col AS REAL), 0)` on every numeric field in every query so bad strings get treated as NULL and excluded from aggregations. Had to go through `queries.py` and apply it manually everywhere — there's no single place to fix it globally.

Lesson learned: look at the raw data before writing queries. We assumed the CSV-to-SQLite conversion would handle types. It didn't.

---

## Minimum Rating Filter — v0.1

**Choice: filter in SQL, not in JavaScript**

Our first version of the search page was fetching all hospitals and then filtering by rating in JavaScript. That's obviously wasteful — no point sending thousands of rows to the browser just to throw most of them away. Moved the filter to the SQL query. The `overall_rating` column is stored as TEXT (same problem as above), so we use `CAST(overall_rating AS INTEGER) >= ?` in the WHERE clause.

---

## Tooling: Postman for API Development — v0.1

**Choice: keep a Postman collection in the repo and update it with every endpoint change**

We used Postman to test and document all our API endpoints as we built them. The collection lives in `postman_collection.json` at the repo root so everyone on the team can import it. The rule we set for ourselves was: if you add, change, or remove an endpoint, update the collection. It's not useful if it drifts from what the API actually does.

---

## Styling: Plain CSS → TailwindCSS — v0.1

**Dead end: started with plain CSS, switched to Tailwind pretty quickly**

We started styling components with plain CSS files. Once a few components were being built at the same time it got annoying fast — coming up with consistent class names, worrying about specificity, checking what values someone else used for spacing or colors. We switched to TailwindCSS early in v0.1 before too much CSS had built up, so the migration wasn't painful. Having utility classes directly in JSX means you don't have to jump between files, and Tailwind's default scale keeps spacing and colors consistent without any extra effort.

---

## Tooling: Figma for UI Design — v0.1

**Choice: design the main pages in Figma before writing React code**

We mocked up the login page, search page, hospital detail page, and admin layout in Figma before touching any React. This helped a lot — the person implementing a page had a clear target to aim at and we didn't have to make design decisions in the middle of coding. It also made team discussions easier since we could point at something concrete. We didn't mock every single component — once the overall layouts were figured out, smaller things like the navbar and cards were just built directly in code.

---

## Search Page Scope — grew during v0.2

**Original plan:** name/city input, state dropdown, hospital type dropdown, minimum rating filter.

**What actually shipped:** quick filters (4+ rating, emergency services, non-profit), sort by rating, card/list/map view toggle, and CSV export on top of the original filters.

The quick filters and sort were small additions that made the page a lot more usable. The three view modes — card, list, and map — came out of wanting to give users different ways to browse results. The map view was technically a stretch goal in our proposal but it made more sense to put it right on the search page rather than as a separate page. CSV export was added near the end when we thought about the actual target users — researchers who'd want to take data somewhere else.

No regrets here — each addition was small and the page is better for it.

---

## Charting: Recharts over Observable Framework — v0.2

**Choice: Recharts instead of Observable**

We considered Observable for the dashboard charts but decided against it. Observable works with `.md` files and has its own reactive runtime — mixing that into a React + Vite project would have meant jumping between `.jsx` and `.md` files and managing two different programming models in the same codebase. For a full SPA, Observable feels more at home as a standalone data notebook than as an embedded piece of a larger app.

Recharts was the natural fit for a few reasons. Everything stays in `.jsx` — charts are just React components, so they live alongside the rest of the UI with no context switching. Chart data comes in as props directly from React state, which means the state filter dropdown on the dashboard just triggers a re-fetch and all charts re-render automatically — no extra wiring needed. Recharts also handles responsiveness internally, adapting chart dimensions to different screen sizes without us managing resize listeners or recalculating layout manually. For a dashboard with multiple charts that all respond to the same filter, that made things considerably simpler.

---

## Admin Dashboard: Placeholder Content Removed — v0.2

**Removed hardcoded stat cards and activity feed**

Early on we added some placeholder content to the admin dashboard — things like "Queries This Week: 12.4k" and a fake activity feed — just to get a feel for what the layout might look like. We never intended for that to actually ship. Once we had the layout figured out, we pulled all of it out since we had no real data to back those numbers up. The user count card stayed because that one actually pulls from the API.

---

## Map Libraries: Two Different Ones — v0.2 / v0.3

**Ended up using Leaflet for search and react-simple-maps for the dashboard state chart**

For the search page map we used Leaflet — it's great for plotting individual hospital locations as clickable markers with popups. For the state quality chart on the dashboard we needed a choropleth (color each US state by its average rating), and doing that in Leaflet means loading and manually styling GeoJSON. react-simple-maps gives you a pre-built composable US map that's much easier to color per state.

Having two different map libraries in the same project isn't ideal, but each one handles its use case well and using the wrong one for either job would have been more work.

---

## Cost-vs-Quality Chart: Scatter → Bar — v0.3

**Original plan:** scatter plot, one point per hospital, x = payment, y = rating.

**What we built:** bar chart showing average payment per star rating bucket.

We tried rendering a scatter plot first and it was basically unreadable — with 5,000+ hospitals all the points just pile up on each other. Switched to aggregating average payment per star rating and showing that as a bar chart instead. It actually answers the question more clearly ("do higher-rated hospitals cost more?") than a cloud of dots would.

One thing we didn't clean up: the backend still returns individual per-hospital rows and the frontend does the averaging in JavaScript. It would be cleaner to do the aggregation in SQL, but it works and we ran out of time to refactor it.

---

## Text2SQL: Cut Entirely — v0.3

**Original plan:** a natural-language query interface where users could ask questions in plain English and get results back.

**What happened:** we cut it.

When we actually started looking into how to build it, it was clearly much more involved than we'd estimated. You need a model that understands the schema well enough not to hallucinate column names, you need to validate the generated SQL before running it to prevent injection or runaway queries, and hooking up an external LLM API adds a whole layer of complexity (API keys, error handling, latency). The CMS schema also has non-obvious column names and all the TEXT-encoded numeric fields, which makes it harder for a general model to get right.

Our proposal had a contingency for exactly this: if time got short, finish the dashboard charts before touching Text2SQL. The charts were lower risk and more useful for the demo. Text2SQL would have been cool but it wasn't worth shipping something half-broken.

---

## Profile Page: Redirect Instead of Separate Page — v0.3

**`/profile` redirects to `/dashboard` instead of being its own page**

We had `/profile` in our routing plan but it was never in the original proposal scope. The backend endpoint for updating profile info (`PUT /api/auth/profile`) exists and works. Rather than rush a full profile page at the end, we surfaced profile editing through the navbar popover instead. The `/profile` route is kept as a redirect so nothing breaks if something links to it.

---

## What We Would Do Differently

- **Do the SQL aggregation server-side for cost-vs-quality** — right now the backend sends all individual hospital rows and the frontend averages them in JavaScript. That's unnecessary data transfer and should have been a SQL GROUP BY from the start.
- **Look at the raw data before writing any queries** — the CMS TEXT encoding issue cost us real time. If we'd opened the database and inspected a few rows before starting `queries.py`, we'd have known about it on day one.
- **Break Text2SQL into real tasks before committing to it** — "add a natural language interface" is not a task. If we'd scoped out what it actually required (model choice, schema injection, SQL validation, API integration), we'd have cut it much earlier or not included it at all.
- **Test with the full dataset from the start** — the map lag problem only showed up late in v0.3 when we tested with all 5,000+ hospitals loaded. If we'd been testing against the real data size from the beginning, we'd have caught it way earlier.
