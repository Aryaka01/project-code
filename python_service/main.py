"""
FastAPI — AI Form Generate Service
Runs on port 8001 alongside the NestJS backend (port 3001).

Endpoints:
  GET  /health                 - Service + Ollama status
  GET  /api/meta               - Departments, services, form types, existing categories/fields
  POST /api/srs/upload         - Upload SRS file → extract text
  POST /api/srs/generate       - SRS text + context → Ollama JSON
  POST /api/srs/insert         - Approve generated JSON → DB insert (with versioning)
  GET  /api/forms              - List all generated forms
"""
import os
import json
from typing import Any

from fastapi import FastAPI, HTTPException, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv

from srs_reader     import extract_text
from ai_service     import srs_text_to_json, check_ollama_connection
from db_insert      import insert_form
from versioning     import check_version, deactivate_old_form
from db             import get_connection, get_cursor
from validate_json  import validate_generated_json
from json_fixer     import fix_generated_json

load_dotenv()

app = FastAPI(
    title="SWCS AI Form Generator",
    version="1.0.0",
    description="Upload SRS → Ollama (qwen2.5-coder) → DB-ready JSON → Insert into m_fb_* tables",
)

FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL, "http://localhost:3000", "http://localhost:3001"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Pydantic Models ───────────────────────────────────────────────────────────

# In-memory cache: filename → bytes (cleared after generate call)
_file_cache: dict[str, bytes] = {}


class GenerateRequest(BaseModel):
    srs_text:      str
    department_id: int
    service_id:    str
    form_type_id:  int
    filename:      str = ""   # original filename — used for File API on large SRS


class InsertRequest(BaseModel):
    generated_json: dict[str, Any]
    force_new_version: bool = False   # True = skip no-change check


# ── Debug ─────────────────────────────────────────────────────────────────────

@app.get("/api/debug")
def debug_meta():
    """Raw query debug — shows exact errors and column names for each table."""
    conn = get_connection()
    conn.autocommit = True
    cur  = get_cursor(conn)
    results = {}

    queries = {
        "services_active":    'SELECT id, service_id, service_name, department_id FROM m_service WHERE "isActive" = true LIMIT 3',
        "services_all":       "SELECT id, service_id, service_name, department_id FROM m_service LIMIT 3",
        "form_types_active":  'SELECT id, name, abbr FROM m_fb_form_types WHERE "isActive" = true LIMIT 5',
        "form_types_all":     "SELECT id, name, abbr FROM m_fb_form_types LIMIT 5",
        "service_columns":    "SELECT column_name FROM information_schema.columns WHERE table_name='m_service' ORDER BY ordinal_position",
        "formtypes_columns":  "SELECT column_name FROM information_schema.columns WHERE table_name='m_fb_form_types' ORDER BY ordinal_position",
    }

    for key, sql in queries.items():
        try:
            cur.execute(sql)
            results[key] = {"ok": True, "rows": [dict(r) for r in cur.fetchall()]}
        except Exception as e:
            results[key] = {"ok": False, "error": str(e)}

    cur.close()
    conn.close()
    return results


# ── Health ────────────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    ollama = check_ollama_connection()
    return {
        "service": "SWCS AI Form Generator",
        "status":  "ok",
        "ollama":  ollama,
    }


# ── Meta — Dropdowns for upload form ─────────────────────────────────────────

@app.get("/api/meta")
def get_meta():
    """Return departments, services, form types, existing categories and fields."""
    conn = get_connection()
    conn.autocommit = True          # each query runs independently — no aborted-tx cascade
    cur  = get_cursor(conn)

    try:
        cur.execute('SELECT id, name FROM m_departments WHERE "isActive" = true ORDER BY id')
        departments = [dict(r) for r in cur.fetchall()]
    except Exception:
        try:
            cur.execute("SELECT id, name FROM m_departments ORDER BY id")
            departments = [dict(r) for r in cur.fetchall()]
        except Exception:
            departments = []

    try:
        cur.execute(
            'SELECT s.id, s.service_id, s.service_name AS name, s.department_id'
            ' FROM m_service s WHERE s."isActive" = true ORDER BY s.id'
        )
        services = [dict(r) for r in cur.fetchall()]
    except Exception:
        try:
            cur.execute(
                "SELECT s.id, s.service_id, s.service_name AS name, s.department_id"
                " FROM m_service s ORDER BY s.id"
            )
            services = [dict(r) for r in cur.fetchall()]
        except Exception:
            services = []

    try:
        cur.execute('SELECT id, name, abbr FROM m_fb_form_types WHERE "isActive" = true ORDER BY id')
        form_types = [dict(r) for r in cur.fetchall()]
    except Exception:
        try:
            cur.execute("SELECT id, name, abbr FROM m_fb_form_types ORDER BY id")
            form_types = [dict(r) for r in cur.fetchall()]
        except Exception:
            form_types = []

    try:
        cur.execute(
            "SELECT id, category_name, category_code FROM m_fb_form_categories "
            "WHERE is_active = true ORDER BY id"
        )
        categories = [dict(r) for r in cur.fetchall()]
    except Exception:
        categories = []

    try:
        cur.execute(
            "SELECT id, name, formchk_id FROM m_fb_form_field "
            "WHERE is_formvar_active = true ORDER BY id"
        )
        fields = [dict(r) for r in cur.fetchall()]
    except Exception:
        fields = []

    cur.close()
    conn.close()

    return {
        "departments":          departments,
        "services":             services,
        "form_types":           form_types,
        "existing_categories":  categories,
        "existing_fields":      fields,
    }


# ── Step 1: Upload SRS file → extract text ───────────────────────────────────

@app.post("/api/srs/upload")
async def upload_srs(file: UploadFile = File(...)):
    """
    Upload PDF, DOCX, or TXT file.
    Returns extracted text for review before AI processing.
    """
    allowed = {"pdf", "docx", "doc", "txt"}
    ext = file.filename.lower().rsplit(".", 1)[-1] if "." in file.filename else ""

    if ext not in allowed:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '.{ext}'. Allowed: {', '.join(allowed)}"
        )

    content = await file.read()
    if len(content) > 10 * 1024 * 1024:  # 10 MB limit
        raise HTTPException(status_code=400, detail="File too large (max 10MB)")

    try:
        text = extract_text(file.filename, content)
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Failed to read file: {str(e)}")

    # Cache file bytes for File API usage in generate step (large SRS)
    _file_cache[file.filename] = content

    return {
        "success":   True,
        "filename":  file.filename,
        "file_size": len(content),
        "text":      text,
        "text_length": len(text),
    }


# ── Step 2: Generate JSON from SRS text via Ollama ───────────────────────────

@app.post("/api/srs/generate")
def generate_json(req: GenerateRequest):
    """
    Send SRS text + context to Ollama (qwen2.5-coder) → DB-ready JSON.
    Returns JSON for admin preview before DB insert.
    """
    if not req.srs_text.strip():
        raise HTTPException(status_code=400, detail="srs_text cannot be empty")

    # Fetch existing DB data for AI context
    conn = get_connection()
    conn.autocommit = True
    cur  = get_cursor(conn)
    try:
        cur.execute(
            "SELECT id, category_name, category_code FROM m_fb_form_categories "
            "WHERE is_active = true ORDER BY id"
        )
        existing_cats = [dict(r) for r in cur.fetchall()]

        cur.execute(
            "SELECT id, name, formchk_id FROM m_fb_form_field "
            "WHERE is_formvar_active = true ORDER BY id"
        )
        existing_fields = [dict(r) for r in cur.fetchall()]

        cur.execute(
            "select id,master_name,master_code,description from master_tables WHERE is_active='1' ORDER BY id ASC"
        )
        existing_masters = [dict(r) for r in cur.fetchall()]
    finally:
        cur.close()
        conn.close()

    # Retrieve cached file bytes (set during /api/srs/upload)
    cached_bytes = _file_cache.pop(req.filename, None) if req.filename else None

    try:
        generated = srs_text_to_json(
            srs_text=req.srs_text,
            department_id=req.department_id,
            service_id=req.service_id,
            form_type_id=req.form_type_id,
            existing_categories=existing_cats,
            existing_fields=existing_fields,
            existing_masters=existing_masters,
            file_bytes=cached_bytes,
            filename=req.filename or None,
        )
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI generation failed: {str(e)}")

    # Auto-fix common AI mistakes before validation
    generated, fixes_applied = fix_generated_json(generated)

    # Auto-validate the fixed JSON
    try:
        validation = validate_generated_json(generated)
    except Exception as val_err:
        validation = {
            "is_valid": True,
            "errors": [],
            "warnings": [f"Validation skipped due to internal error: {val_err}"],
            "stats": {},
        }

    # Check versioning status
    version_info = check_version(
        department_id=req.department_id,
        service_id=req.service_id,
        form_type_id=req.form_type_id,
        new_payload=generated,
    )

    return {
        "success":        True,
        "generated_json": generated,
        "version_info":   version_info,
        "validation":     validation,   # ← errors/warnings shown in preview
        "fixes_applied":  fixes_applied,  # ← what was auto-corrected
        "summary":        validation["stats"],
    }


# ── Step 3: Approve & Insert into DB ─────────────────────────────────────────

@app.post("/api/srs/insert")
def insert_to_db(req: InsertRequest):
    """
    Admin approves generated JSON → insert into m_fb_* tables.
    Handles versioning automatically.
    """
    payload = req.generated_json
    meta    = payload.get("meta", {})

    dept_id     = meta.get("department_id")
    service_id  = meta.get("service_id")
    form_type_id = meta.get("form_type_id")

    if not all([dept_id, service_id, form_type_id]):
        raise HTTPException(
            status_code=400,
            detail="generated_json.meta must include department_id, service_id, form_type_id"
        )

    # Auto-fix before validation (handles any edits made in preview)
    payload, _ = fix_generated_json(payload)

    # Validate before insert — block if critical errors found
    validation = validate_generated_json(payload)
    if not validation["is_valid"]:
        raise HTTPException(
            status_code=422,
            detail={
                "message": "JSON validation failed. Fix errors before inserting.",
                "errors":  validation["errors"],
                "warnings": validation["warnings"],
            }
        )

    # Determine version
    version_info = check_version(dept_id, service_id, form_type_id, payload)

    if version_info["action"] == "NO_CHANGE" and not req.force_new_version:
        return {
            "success": False,
            "action":  "NO_CHANGE",
            "message": "Form already exists with no changes detected. "
                       "No new version created. Pass force_new_version=true to override.",
            "existing_version": version_info["version"],
        }

    if version_info["action"] == "NEW_VERSION":
        # Deactivate old form first
        deactivate_old_form(version_info["old_mapping_id"], service_id, form_type_id)

    form_version = version_info["version"]

    try:
        result = insert_form(payload, form_version=form_version)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"DB insert failed: {str(e)}")

    return {
        "success":      True,
        "action":       version_info["action"],
        "form_version": form_version,
        "mapping_id":   result["mapping_id"],
        "form_code":    result["form_code"],
        "service_id":   result["service_id"],
        "changes":      version_info.get("changes", []),
        "validation":   {"warnings": validation["warnings"]},
        "message": (
            f"Form inserted successfully as {form_version}."
            if version_info["action"] == "INSERT_NEW"
            else f"Form updated to {form_version}. Previous version deactivated."
        ),
    }


# ── List generated forms ──────────────────────────────────────────────────────

@app.get("/api/forms")
def list_forms():
    """List all AI-generated forms in m_fb_form_mapping."""
    conn = get_connection()
    cur  = get_cursor(conn)
    try:
        cur.execute(
            """SELECT
                   fm.id, fm.department_id, fm.service_id, fm.form_type_id,
                   fm.form_name, fm.form_code, fm.form_version, fm.is_active,
                   ft.name AS form_type_name,
                   COUNT(DISTINCT pm.id) AS page_count,
                   COUNT(DISTINCT bf.id) AS field_count
               FROM m_fb_form_mapping fm
               LEFT JOIN m_fb_form_types ft ON ft.id = fm.form_type_id
               LEFT JOIN m_fb_page_master pm ON pm.form_id = fm.id
               LEFT JOIN m_fb_form_builder_fields bf ON bf.form_id = fm.id
               GROUP BY fm.id, fm.department_id, fm.service_id, fm.form_type_id,
                        fm.form_name, fm.form_code, fm.form_version, fm.is_active, ft.name
               ORDER BY fm.id DESC"""
        )
        forms = [dict(r) for r in cur.fetchall()]
        return {"forms": forms, "total": len(forms)}
    finally:
        cur.close()
        conn.close()


# ── Entry point ───────────────────────────────────────────────────────────────

if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 8001))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=True)
