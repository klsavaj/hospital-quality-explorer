import sqlite3
from flask import g, current_app


def get_auth_db():
    if "auth_db" not in g:
        g.auth_db = sqlite3.connect(
            current_app.config["AUTH_DATABASE"],
            detect_types=sqlite3.PARSE_DECLTYPES,
        )
        g.auth_db.row_factory = sqlite3.Row
        g.auth_db.execute("PRAGMA foreign_keys = ON")
    return g.auth_db


def close_auth_db(e=None):
    db = g.pop("auth_db", None)
    if db is not None:
        db.close()


def init_auth_app(app):
    app.teardown_appcontext(close_auth_db)
