"""
Run once to create auth.db and seed roles + a default admin user.

    python init_auth_db.py

Default admin credentials:
    username : admin
    password : admin123   <-- change this after first login
"""

import os
import sqlite3

from werkzeug.security import generate_password_hash

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "auth.db")

SCHEMA = """
CREATE TABLE IF NOT EXISTS roles (
    id   INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT    NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS users (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    username       TEXT    NOT NULL UNIQUE,
    email          TEXT    NOT NULL UNIQUE,
    password_hash  TEXT    NOT NULL,
    role_id        INTEGER NOT NULL REFERENCES roles(id),
    institution    TEXT    DEFAULT '',
    specialization TEXT    DEFAULT '',
    created_at     TEXT    DEFAULT (datetime('now'))
);
"""

MIGRATIONS = [
    "ALTER TABLE users ADD COLUMN institution TEXT DEFAULT ''",
    "ALTER TABLE users ADD COLUMN specialization TEXT DEFAULT ''",
    "ALTER TABLE users ADD COLUMN created_at TEXT DEFAULT ''",
]


def init_db():
    con = sqlite3.connect(DB_PATH)
    con.execute("PRAGMA foreign_keys = ON")
    con.executescript(SCHEMA)

    for sql in MIGRATIONS:
        try:
            con.execute(sql)
        except sqlite3.OperationalError:
            pass

    # Seed roles
    con.execute("INSERT OR IGNORE INTO roles (name) VALUES ('admin')")
    con.execute("INSERT OR IGNORE INTO roles (name) VALUES ('standard')")

    # Seed default admin (skip if already exists)
    con.execute(
        """
        INSERT OR IGNORE INTO users (username, email, password_hash, role_id)
        VALUES (
            'admin',
            'admin@example.com',
            ?,
            (SELECT id FROM roles WHERE name = 'admin')
        )
        """,
        (generate_password_hash("admin123"),),
    )

    con.commit()
    con.close()
    print(f"Auth database initialised at {DB_PATH}")


if __name__ == "__main__":
    init_db()
