import datetime
import sqlite3

from auth_database import get_auth_db


def _row_to_dict(row):
    return dict(row) if row else None


# ---------------------------------------------------------------------------
# Read
# ---------------------------------------------------------------------------

def get_user_by_username(username):
    db = get_auth_db()
    row = db.execute(
        "SELECT u.id, u.username, u.email, u.password_hash, r.name AS role "
        "FROM users u JOIN roles r ON u.role_id = r.id "
        "WHERE u.username = ?",
        (username,),
    ).fetchone()
    return _row_to_dict(row)


def get_user_by_id(user_id):
    db = get_auth_db()
    row = db.execute(
        "SELECT u.id, u.username, u.email, r.name AS role, "
        "u.institution, u.specialization, u.created_at "
        "FROM users u JOIN roles r ON u.role_id = r.id "
        "WHERE u.id = ?",
        (user_id,),
    ).fetchone()
    return _row_to_dict(row)


def get_all_users():
    db = get_auth_db()
    rows = db.execute(
        "SELECT u.id, u.username, u.email, r.name AS role, "
        "u.institution, u.specialization, u.created_at "
        "FROM users u JOIN roles r ON u.role_id = r.id "
        "ORDER BY u.id"
    ).fetchall()
    return [dict(r) for r in rows]


# ---------------------------------------------------------------------------
# Create
# ---------------------------------------------------------------------------

def create_user(username, email, password_hash, role_name="standard",
                 institution="", specialization="", created_at=""):
    db = get_auth_db()
    role_row = db.execute(
        "SELECT id FROM roles WHERE name = ?", (role_name,)
    ).fetchone()
    if not role_row:
        return None, f"Role '{role_name}' not found"
    try:
        cur = db.execute(
            "INSERT INTO users (username, email, password_hash, role_id, institution, specialization, created_at) "
            "VALUES (?, ?, ?, ?, ?, ?, ?)",
            (username, email, password_hash, role_row["id"], institution, specialization,
             created_at or datetime.datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")),
        )
        db.commit()
        return get_user_by_id(cur.lastrowid), None
    except sqlite3.IntegrityError as exc:
        return None, str(exc)


# ---------------------------------------------------------------------------
# Update
# ---------------------------------------------------------------------------

def update_user(user_id, username=None, email=None, password_hash=None,
                role_name=None, institution=None, specialization=None):
    db = get_auth_db()

    if not get_user_by_id(user_id):
        return None, "User not found"

    fields, params = [], []

    if username is not None:
        fields.append("username = ?")
        params.append(username)
    if email is not None:
        fields.append("email = ?")
        params.append(email)
    if password_hash is not None:
        fields.append("password_hash = ?")
        params.append(password_hash)
    if institution is not None:
        fields.append("institution = ?")
        params.append(institution)
    if specialization is not None:
        fields.append("specialization = ?")
        params.append(specialization)
    if role_name is not None:
        role_row = db.execute(
            "SELECT id FROM roles WHERE name = ?", (role_name,)
        ).fetchone()
        if not role_row:
            return None, f"Role '{role_name}' not found"
        fields.append("role_id = ?")
        params.append(role_row["id"])

    if not fields:
        return get_user_by_id(user_id), None

    params.append(user_id)
    try:
        db.execute(f"UPDATE users SET {', '.join(fields)} WHERE id = ?", params)
        db.commit()
    except sqlite3.IntegrityError as exc:
        return None, str(exc)

    return get_user_by_id(user_id), None


# ---------------------------------------------------------------------------
# Delete
# ---------------------------------------------------------------------------

def delete_user(user_id):
    db = get_auth_db()
    if not get_user_by_id(user_id):
        return False, "User not found"
    db.execute("DELETE FROM users WHERE id = ?", (user_id,))
    db.commit()
    return True, None
