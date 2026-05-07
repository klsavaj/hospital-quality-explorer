from database import get_db


def fetch_hospitals(state=None, name=None, comb_type="AND", limit=50):
    db = get_db()
    cur = db.cursor()

    base = (
        "SELECT facility_id, facility_name, citytown, state, "
        "hospital_type, hospital_overall_rating, "
        "emergency_services, hospital_ownership, "
        "count_of_mort_measures_better, count_of_mort_measures_no_different, count_of_mort_measures_worse, "
        "count_of_safety_measures_better, count_of_safety_measures_no_different, count_of_safety_measures_worse, "
        "count_of_readm_measures_better, count_of_readm_measures_no_different, count_of_readm_measures_worse, "
        "lat, lon"
        " FROM hospitals"
    )

    conditions = []
    params = []

    if state:
        conditions.append("state = ?")
        params.append(state)

    # search both name and city so the user can type either
    if name:
        conditions.append(
            "(facility_name LIKE ? COLLATE NOCASE OR citytown LIKE ? COLLATE NOCASE)"
        )
        params.extend([f"%{name}%", f"%{name}%"])

    if conditions:
        joiner = " AND " if comb_type == "AND" else " OR "
        base += " WHERE " + joiner.join(conditions)

    base += " LIMIT ?"
    params.append(limit)

    cur.execute(base, params)
    columns = [desc[0] for desc in cur.description]
    rows = cur.fetchall()
    data = [dict(zip(columns, row)) for row in rows]

    cur.close()
    return data


def fetch_hospitals_by_id(facility_id=None):
    db = get_db()
    cur = db.cursor()
    cur.execute("SELECT * FROM hospitals WHERE facility_id = ?", (facility_id,))
    columns = [desc[0] for desc in cur.description]
    rows = cur.fetchall()
    data = [dict(zip(columns, row)) for row in rows]
    cur.close()
    return data[0] if data else {"error": f"Hospital {facility_id} not found"}


def fetch_states():
    db = get_db()
    cur = db.cursor()
    cur.execute("SELECT DISTINCT state FROM hospitals ORDER BY state;")
    rows = cur.fetchall()
    data = [state[0] for state in rows]
    cur.close()
    return data


def fetch_hospital_types():
    db = get_db()
    cur = db.cursor()
    cur.execute("SELECT DISTINCT hospital_type FROM hospitals ORDER BY hospital_type;")
    rows = cur.fetchall()
    data = [t[0] for t in rows]
    cur.close()
    return data


def fetch_rating_distribution(state=None):
    db = get_db()
    cur = db.cursor()

    conditions = []
    params = []

    if state:
        conditions.append("state = ?")
        params.append(state)

    where = " WHERE " + " AND ".join(conditions) if conditions else ""

    cur.execute(
        f"""
        SELECT rating_int AS rating, COUNT(*) AS count
        FROM hospitals_rated{where}
        GROUP BY rating_int
        ORDER BY rating_int
        """,
        params,
    )

    columns = [desc[0] for desc in cur.description]
    rows = cur.fetchall()
    cur.close()
    return [dict(zip(columns, row)) for row in rows]


def fetch_hospital_type_ratings(state=None):
    db = get_db()
    cur = db.cursor()

    conditions = []
    params = []

    if state:
        conditions.append("state = ?")
        params.append(state)

    where = " WHERE " + " AND ".join(conditions) if conditions else ""

    cur.execute(
        f"""
        SELECT
            hospital_type,
            rating_int  AS rating,
            COUNT(*)    AS count
        FROM hospitals_rated{where}
        GROUP BY hospital_type, rating_int
        ORDER BY hospital_type, rating_int
        """,
        params,
    )

    columns = [desc[0] for desc in cur.description]
    rows = cur.fetchall()
    cur.close()
    return [dict(zip(columns, row)) for row in rows]


def fetch_quality_profile(state=None, facility_id=None):
    """
    Returns a 5-axis quality profile (0-100 each) for the radar/spider chart.

    Scoring:
      - Mortality / Safety / Readmissions: weighted CMS comparison score
          (better=100pts, no_different=50pts, worse=0pts) averaged across measures
      - Patient Experience: avg HCAHPS overall star rating (1-5) normalised to 0-100
      - Timely Care: avg SEP-1 sepsis care compliance % (already 0-100)

    All axes share the same direction: higher = better.
    National average hospitals land near 50 on the first three axes.
    """
    db = get_db()
    cur = db.cursor()

    # Build WHERE clauses — facility_id takes priority over state
    hr_conditions, hr_params = [], []
    pe_conditions = [
        "hcahps_measure_id = 'H_STAR_RATING'",
        "patient_survey_star_rating NOT IN ('', 'Not Available')",
    ]
    pe_params = []
    tc_conditions = [
        "measure_id = 'SEP_1'",
        "score NOT IN ('', 'Not Available', 'N/A')",
    ]
    tc_params = []

    if facility_id:
        hr_conditions.append("facility_id = ?");  hr_params.append(facility_id)
        pe_conditions.append("facility_id = ?");  pe_params.append(facility_id)
        tc_conditions.append("facility_id = ?");  tc_params.append(facility_id)
    elif state:
        hr_conditions.append("state = ?");  hr_params.append(state)
        pe_conditions.append("state = ?");  pe_params.append(state)
        tc_conditions.append("state = ?");  tc_params.append(state)

    hr_where = (" WHERE " + " AND ".join(hr_conditions)) if hr_conditions else ""

    # --- Mortality / Safety / Readmissions ---
    cur.execute(
        f"""
        SELECT
            ROUND(100.0 * (
                SUM(CAST(COALESCE(NULLIF(count_of_mort_measures_better, ''), '0') AS REAL))
                + 0.5 * SUM(CAST(COALESCE(NULLIF(count_of_mort_measures_no_different, ''), '0') AS REAL))
            ) / NULLIF(SUM(CAST(COALESCE(NULLIF(count_of_facility_mort_measures, ''), '0') AS REAL)), 0), 1)
            AS mortality,
            ROUND(100.0 * (
                SUM(CAST(COALESCE(NULLIF(count_of_safety_measures_better, ''), '0') AS REAL))
                + 0.5 * SUM(CAST(COALESCE(NULLIF(count_of_safety_measures_no_different, ''), '0') AS REAL))
            ) / NULLIF(SUM(CAST(COALESCE(NULLIF(count_of_facility_safety_measures, ''), '0') AS REAL)), 0), 1)
            AS safety,
            ROUND(100.0 * (
                SUM(CAST(COALESCE(NULLIF(count_of_readm_measures_better, ''), '0') AS REAL))
                + 0.5 * SUM(CAST(COALESCE(NULLIF(count_of_readm_measures_no_different, ''), '0') AS REAL))
            ) / NULLIF(SUM(CAST(COALESCE(NULLIF(count_of_facility_readm_measures, ''), '0') AS REAL)), 0), 1)
            AS readmissions
        FROM hospitals_rated{hr_where}
        """,
        hr_params,
    )
    row = cur.fetchone()
    result = {"mortality": row[0], "safety": row[1], "readmissions": row[2]}

    # --- Patient Experience (H_STAR_RATING 1-5 → 0-100) ---
    cur.execute(
        f"""
        SELECT ROUND(AVG(CAST(patient_survey_star_rating AS REAL)) / 5.0 * 100, 1)
        FROM patient_experience
        WHERE {' AND '.join(pe_conditions)}
        """,
        pe_params,
    )
    result["patient_experience"] = cur.fetchone()[0]

    # --- Timely Care (SEP-1 sepsis compliance %, 0-100) ---
    cur.execute(
        f"""
        SELECT ROUND(AVG(CAST(score AS REAL)), 1)
        FROM timely_care
        WHERE {' AND '.join(tc_conditions)}
        """,
        tc_params,
    )
    result["timely_care"] = cur.fetchone()[0]

    cur.close()
    return result


def fetch_ed_wait_times(state=None, bin_size=30):
    db = get_db()
    cur = db.cursor()

    conditions = [
        "measure_id = 'OP_18b'",
        "score NOT IN ('Not Available', 'N/A', '')",
    ]
    params = []

    if state:
        conditions.append("state = ?")
        params.append(state)

    where = " AND ".join(conditions)

    # Pre-binned histogram counts (bin_size is a trusted integer, not user string)
    cur.execute(
        f"""
        SELECT
            (CAST(score AS INTEGER) / {bin_size}) * {bin_size} AS bin_start,
            COUNT(*) AS count
        FROM timely_care
        WHERE {where}
        GROUP BY bin_start
        ORDER BY bin_start
        """,
        params,
    )
    bins = [{"bin_start": row[0], "bin_end": row[0] + bin_size - 1, "count": row[1]}
            for row in cur.fetchall()]

    # Fetch sorted scores to compute mean and median in Python
    cur.execute(
        f"SELECT CAST(score AS INTEGER) FROM timely_care WHERE {where} ORDER BY CAST(score AS INTEGER)",
        params,
    )
    scores = [row[0] for row in cur.fetchall()]
    cur.close()

    n = len(scores)
    mean = round(sum(scores) / n, 1) if n else None
    if n == 0:
        median = None
    elif n % 2 == 1:
        median = scores[n // 2]
    else:
        median = round((scores[n // 2 - 1] + scores[n // 2]) / 2, 1)

    return {"bins": bins, "mean": mean, "median": median, "total": n}


def fetch_cost_vs_quality(state=None, measure_id=None):
    db = get_db()
    cur = db.cursor()

    conditions = [
        "h.hospital_overall_rating IS NOT NULL",
        "p.payment NOT IN ('Not Available', 'N/A', '')",
    ]
    params = []

    if state:
        conditions.append("h.state = ?")
        params.append(state)
    if measure_id:
        conditions.append("p.payment_measure_id = ?")
        params.append(measure_id)

    cur.execute(
        f"""
        SELECT
            h.facility_id,
            h.facility_name,
            h.state,
            h.hospital_ownership,
            CAST(h.hospital_overall_rating AS INTEGER)              AS rating,
            CAST(REPLACE(REPLACE(p.payment, '$', ''), ',', '') AS INTEGER) AS payment,
            p.payment_category,
            p.payment_measure_id                                    AS measure_id,
            p.payment_measure_name                                  AS measure_name
        FROM hospitals h
        JOIN payment p ON h.facility_id = p.facility_id
        WHERE {' AND '.join(conditions)}
        ORDER BY h.state, h.facility_name
        """,
        params,
    )

    columns = [desc[0] for desc in cur.description]
    rows = cur.fetchall()
    cur.close()
    return [dict(zip(columns, row)) for row in rows]


def fetch_state_quality():
    db = get_db()
    cur = db.cursor()
    cur.execute(
        """
        SELECT
            state,
            ROUND(AVG(rating_int), 2) AS avg_rating,
            COUNT(*)                  AS hospital_count
        FROM hospitals_rated
        GROUP BY state
        ORDER BY state
        """
    )
    columns = [desc[0] for desc in cur.description]
    rows = cur.fetchall()
    cur.close()
    return [dict(zip(columns, row)) for row in rows]


def fetch_dashboard_kpis(state=None):
    db = get_db()
    cur = db.cursor()

    conditions = []
    params = []

    if state:
        conditions.append("state = ?")
        params.append(state)

    where = " WHERE " + " AND ".join(conditions) if conditions else ""

    cur.execute(
        f"""
        SELECT
            COUNT(*)                                                                    AS total_rated,
            ROUND(AVG(rating_int), 2)                                                  AS avg_star_rating,
            ROUND(100.0 * SUM(CASE WHEN rating_int >= 4 THEN 1 ELSE 0 END) / COUNT(*), 1) AS pct_high_rated,
            COUNT(DISTINCT state)                                                       AS states_covered
        FROM hospitals_rated{where}
        """,
        params,
    )

    row = cur.fetchone()
    columns = [desc[0] for desc in cur.description]
    cur.close()
    return dict(zip(columns, row))
