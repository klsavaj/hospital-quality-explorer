import os

from flask import Flask, jsonify, request
from werkzeug.security import check_password_hash, generate_password_hash

from auth import generate_token, require_admin, require_auth
from auth_database import init_auth_app
from auth_queries import (
    create_user,
    delete_user,
    get_all_users,
    get_user_by_id,
    get_user_by_username,
    update_user,
)
from database import init_app
from queries import fetch_cost_vs_quality, fetch_dashboard_kpis, fetch_ed_wait_times, fetch_hospital_type_ratings, fetch_hospitals, fetch_hospitals_by_id, fetch_hospital_types, fetch_quality_profile, fetch_rating_distribution, fetch_state_quality, fetch_states

app = Flask(__name__)

# ── Hospital (read-only) DB ──────────────────────────────────────────────────
DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "hospital_quality.db")
app.config["DATABASE"] = f"file:{DB_PATH}?mode=ro"

# ── Auth DB ──────────────────────────────────────────────────────────────────
AUTH_DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "auth.db")
app.config["AUTH_DATABASE"] = AUTH_DB_PATH

# ── JWT ──────────────────────────────────────────────────────────────────────
app.config["JWT_SECRET"] = os.environ.get("JWT_SECRET", "change-me-in-production")

init_app(app)
init_auth_app(app)


# ── CORS ─────────────────────────────────────────────────────────────────────
@app.after_request
def add_cors_headers(response):
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS"
    return response


@app.route("/api/auth/login", methods=["OPTIONS"])
@app.route("/api/auth/profile", methods=["OPTIONS"])
@app.route("/api/admin/users", methods=["OPTIONS"])
@app.route("/api/admin/users/<int:user_id>", methods=["OPTIONS"])
@app.route("/api/hospitals", methods=["OPTIONS"])
@app.route("/api/hospitals/<string:facility_id>", methods=["OPTIONS"])
@app.route("/api/states", methods=["OPTIONS"])
@app.route("/api/hospital-types", methods=["OPTIONS"])
@app.route("/api/dashboard/kpis", methods=["OPTIONS"])
@app.route("/api/dashboard/rating-distribution", methods=["OPTIONS"])
@app.route("/api/dashboard/hospital-type-ratings", methods=["OPTIONS"])
@app.route("/api/dashboard/state-quality", methods=["OPTIONS"])
@app.route("/api/dashboard/quality-profile", methods=["OPTIONS"])
@app.route("/api/dashboard/cost-vs-quality", methods=["OPTIONS"])
@app.route("/api/dashboard/ed-wait-times", methods=["OPTIONS"])
def handle_preflight(**kwargs):
    return "", 204


# ── Hospital endpoints ────────────────────────────────────────────────────────
@app.route("/api/hospitals")
@require_auth
def fetch_hospitals_filter():
    state = request.args.get("state")
    name = request.args.get("name")
    q_type = request.args.get("q_type")
    limit = request.args.get("limit", 50, type=int)
    hospitals = fetch_hospitals(state=state, name=name, comb_type=q_type, limit=limit)
    return jsonify(hospitals)


@app.route("/api/hospitals/<string:facility_id>")
@require_auth
def fetch_hospitals_byid(facility_id):
    hospital = fetch_hospitals_by_id(facility_id=facility_id)
    return jsonify(hospital)


@app.route("/api/states")
@require_auth
def fetch_states_response():
    return jsonify(fetch_states())


@app.route("/api/hospital-types")
@require_auth
def fetch_hospital_types_response():
    return jsonify(fetch_hospital_types())


# ── Dashboard endpoints ────────────────────────────────────────────────────────
@app.route("/api/dashboard/kpis")
@require_auth
def dashboard_kpis():
    state = request.args.get("state")
    return jsonify(fetch_dashboard_kpis(state=state))


@app.route("/api/dashboard/rating-distribution")
@require_auth
def dashboard_rating_distribution():
    state = request.args.get("state")
    return jsonify(fetch_rating_distribution(state=state))


@app.route("/api/dashboard/hospital-type-ratings")
@require_auth
def dashboard_hospital_type_ratings():
    state = request.args.get("state")
    return jsonify(fetch_hospital_type_ratings(state=state))


@app.route("/api/dashboard/state-quality")
@require_auth
def dashboard_state_quality():
    return jsonify(fetch_state_quality())


@app.route("/api/dashboard/ed-wait-times")
@require_auth
def dashboard_ed_wait_times():
    state = request.args.get("state")
    bin_size = request.args.get("bin_size", 30, type=int)
    return jsonify(fetch_ed_wait_times(state=state, bin_size=bin_size))


@app.route("/api/dashboard/cost-vs-quality")
@require_auth
def dashboard_cost_vs_quality():
    state = request.args.get("state")
    measure_id = request.args.get("measure_id")
    return jsonify(fetch_cost_vs_quality(state=state, measure_id=measure_id))


@app.route("/api/dashboard/quality-profile")
@require_auth
def dashboard_quality_profile():
    state = request.args.get("state")
    facility_id = request.args.get("facility_id")
    return jsonify(fetch_quality_profile(state=state, facility_id=facility_id))


@app.route("/api/auth/profile")
@require_auth
def get_profile():
    user_id = int(request.current_user["sub"])
    user = get_user_by_id(user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404
    return jsonify(user)


@app.route("/api/auth/profile", methods=["PUT"])
@require_auth
def update_profile():
    user_id = int(request.current_user["sub"])
    body = request.get_json(silent=True) or {}
    updated, err = update_user(
        user_id,
        username=body.get("username"),
        email=body.get("email"),
        password_hash=generate_password_hash(body["password"]) if body.get("password") else None,
        institution=body.get("institution"),
        specialization=body.get("specialization"),
    )
    if err:
        return jsonify({"error": err}), 400
    return jsonify(updated)


# ── Auth endpoints ────────────────────────────────────────────────────────────
@app.route("/api/auth/login", methods=["POST"])
def login():
    body = request.get_json(silent=True) or {}
    username = body.get("username", "").strip()
    password = body.get("password", "")

    if not username or not password:
        return jsonify({"error": "username and password are required"}), 400

    user = get_user_by_username(username)
    if not user or not check_password_hash(user["password_hash"], password):
        return jsonify({"error": "Invalid credentials"}), 401

    token = generate_token(user["id"], user["username"], user["role"])
    return jsonify({
        "token": token,
        "user": {
            "id": user["id"],
            "username": user["username"],
            "email": user["email"],
            "role": user["role"],
        },
    })


# ── Admin user-management endpoints ──────────────────────────────────────────
@app.route("/api/admin/users", methods=["GET"])
@require_admin
def admin_list_users():
    return jsonify(get_all_users())


@app.route("/api/admin/users", methods=["POST"])
@require_admin
def admin_create_user():
    body = request.get_json(silent=True) or {}
    username = body.get("username", "").strip()
    email = body.get("email", "").strip()
    password = body.get("password", "")
    role = body.get("role", "standard")

    if not username or not email or not password:
        return jsonify({"error": "username, email, and password are required"}), 400
    if role not in ("admin", "standard"):
        return jsonify({"error": "role must be 'admin' or 'standard'"}), 400

    institution = body.get("institution", "").strip()
    specialization = body.get("specialization", "").strip()
    created_at = body.get("created_at", "").strip()

    user, err = create_user(username, email, generate_password_hash(password), role,
                            institution=institution, specialization=specialization,
                            created_at=created_at)
    if err:
        return jsonify({"error": err}), 409
    return jsonify(user), 201


@app.route("/api/admin/users/<int:user_id>", methods=["GET"])
@require_admin
def admin_get_user(user_id):
    user = get_user_by_id(user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404
    return jsonify(user)


@app.route("/api/admin/users/<int:user_id>", methods=["PUT"])
@require_admin
def admin_update_user(user_id):
    body = request.get_json(silent=True) or {}
    password = body.get("password")
    role = body.get("role")

    if role and role not in ("admin", "standard"):
        return jsonify({"error": "role must be 'admin' or 'standard'"}), 400

    user, err = update_user(
        user_id,
        username=body.get("username"),
        email=body.get("email"),
        password_hash=generate_password_hash(password) if password else None,
        role_name=role,
        institution=body.get("institution"),
        specialization=body.get("specialization"),
    )
    if err:
        status = 404 if "not found" in err else 409
        return jsonify({"error": err}), status
    return jsonify(user)


@app.route("/api/admin/users/<int:user_id>", methods=["DELETE"])
@require_admin
def admin_delete_user(user_id):
    ok, err = delete_user(user_id)
    if not ok:
        return jsonify({"error": err}), 404
    return "", 204
