import datetime
from functools import wraps

import jwt
from flask import current_app, jsonify, request


# ---------------------------------------------------------------------------
# Token helpers
# ---------------------------------------------------------------------------

def generate_token(user_id, username, role):
    payload = {
        "sub": str(user_id),
        "username": username,
        "role": role,
        "iat": datetime.datetime.utcnow(),
        "exp": datetime.datetime.utcnow() + datetime.timedelta(hours=24),
    }
    return jwt.encode(payload, current_app.config["JWT_SECRET"], algorithm="HS256")


def _verify_token():
    """
    Extract and decode the Bearer token from the Authorization header.
    Returns (payload, None) on success or (None, error_response) on failure.
    """
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return None, (jsonify({"error": "Missing or invalid Authorization header"}), 401)

    token = auth_header.split(" ", 1)[1]
    try:
        payload = jwt.decode(
            token, current_app.config["JWT_SECRET"], algorithms=["HS256"]
        )
        return payload, None
    
    except jwt.ExpiredSignatureError:
        return None, (jsonify({"error": "Token expired"}), 401)
    except jwt.InvalidTokenError:
        return None, (jsonify({"error": "Invalid token"}), 401)


# ---------------------------------------------------------------------------
# Decorators
# ---------------------------------------------------------------------------

def require_auth(f):
    """Protect a route — any authenticated user may access it."""
    @wraps(f)
    def decorated(*args, **kwargs):
        payload, err = _verify_token()
        if err:
            return err
        request.current_user = payload
        return f(*args, **kwargs)
    return decorated


def require_admin(f):
    """Protect a route — only users with role='admin' may access it."""
    @wraps(f)
    def decorated(*args, **kwargs):
        payload, err = _verify_token()
        if err:
            return err
        if payload.get("role") != "admin":
            return jsonify({"error": "Admin access required"}), 403
        request.current_user = payload
        return f(*args, **kwargs)
    return decorated
