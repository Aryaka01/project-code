"""
DB connection for swcs_form_builder PostgreSQL database.
Parses DATABASE_URL manually to handle special chars (e.g. '@') in password.
"""
import os
import re
import psycopg2
import psycopg2.extras
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:password@localhost:5432/swcs_form_builder")


def _parse_db_url(url: str) -> dict:
    """
    Parse postgresql://user:password@host:port/dbname
    Handles passwords that contain '@' by splitting on the LAST '@' before the host.
    """
    # Strip scheme
    url = re.sub(r"^postgresql://|^postgres://", "", url)

    # Split on LAST '@' to separate userinfo from host
    at_idx = url.rfind("@")
    userinfo = url[:at_idx]          # e.g. "postgres:P1stgr3sDB@2024"
    hostinfo = url[at_idx + 1:]      # e.g. "localhost:5432/swcs_form_builder"

    # Parse user:password
    colon_idx = userinfo.find(":")
    user     = userinfo[:colon_idx]
    password = userinfo[colon_idx + 1:]

    # Parse host:port/dbname
    slash_idx = hostinfo.find("/")
    host_port = hostinfo[:slash_idx]
    dbname    = hostinfo[slash_idx + 1:]

    if ":" in host_port:
        host, port = host_port.split(":", 1)
    else:
        host, port = host_port, "5432"

    return {"host": host, "port": int(port), "dbname": dbname, "user": user, "password": password}


_DB_PARAMS = _parse_db_url(DATABASE_URL)


def get_connection():
    conn = psycopg2.connect(**_DB_PARAMS)
    return conn


def get_cursor(conn):
    return conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
