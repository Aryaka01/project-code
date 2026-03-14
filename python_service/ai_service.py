"""
AI Service — uses remote/local Ollama (qwen2.5-coder) to convert SRS text into DB-ready JSON.

Supports two modes (set in .env):
  AI_MODE=ollama      → Direct Ollama API  (port 11434)  e.g. http://93.127.194.188:11434
  AI_MODE=openwebui   → Open WebUI API     (port 8080)   e.g. http://93.127.194.188:8080

No paid API needed — free remote model on your server.
"""
import os
import json
import re
import requests
from dotenv import load_dotenv

load_dotenv()

OLLAMA_HOST    = os.getenv("OLLAMA_HOST",      "http://93.127.194.188:11434")
OLLAMA_MODEL   = os.getenv("OLLAMA_MODEL",     "qwen2.5-coder:7b-instruct-q4_K_M")
OPENWEBUI_HOST = os.getenv("OPENWEBUI_HOST",   "http://93.127.194.188:8080")
OPENWEBUI_KEY  = os.getenv("OPENWEBUI_API_KEY", "")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "AIzaSyCG4ESE2Rl-rQMLSBCG5G9yJc6JcWslfNg")
# AI_MODE: "mock" | "ollama" | "openwebui" | "gemini"
AI_MODE        = os.getenv("AI_MODE", "gemini")

SYSTEM_PROMPT_PATH = os.path.join(os.path.dirname(__file__), "prompts", "system_prompt.txt")


def load_system_prompt() -> str:
    with open(SYSTEM_PROMPT_PATH, "r", encoding="utf-8") as f:
        return f.read()


def _clean_json_response(raw: str) -> str:
    """Strip markdown code fences, then attempt json-repair if parse fails."""
    raw = raw.strip()
    raw = re.sub(r"^```(?:json)?\s*", "", raw)
    raw = re.sub(r"\s*```$", "", raw)
    raw = raw.strip()
    # Try native parse first
    try:
        json.loads(raw)
        return raw
    except json.JSONDecodeError:
        pass
    # Fallback: json-repair (handles truncated / malformed JSON)
    try:
        from json_repair import repair_json
        repaired = repair_json(raw, return_objects=False)
        json.loads(repaired)   # validate repair worked
        return repaired
    except Exception:
        return raw  # return as-is; caller will raise proper error


def _call_ollama(system_prompt: str, user_message: str) -> str:
    """Direct Ollama API call — port 11434."""
    payload = {
        "model": OLLAMA_MODEL,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user",   "content": user_message},
        ],
        "stream": False,
        "options": {"temperature": 0.1, "num_predict": 32768},
    }
    try:
        resp = requests.post(f"{OLLAMA_HOST}/api/chat", json=payload, timeout=300)
        resp.raise_for_status()
    except requests.exceptions.ConnectionError:
        raise RuntimeError(
            f"Cannot connect to Ollama at {OLLAMA_HOST}. "
            "Check server IP, port 11434, and firewall rules."
        )
    except requests.exceptions.Timeout:
        raise RuntimeError("Ollama request timed out (>5 min).")
    return resp.json()["message"]["content"]


def _call_openwebui(system_prompt: str, user_message: str) -> str:
    """
    Open WebUI OpenAI-compatible API — port 8080.
    Endpoint: POST /api/chat/completions
    """
    headers = {"Content-Type": "application/json"}
    if OPENWEBUI_KEY:
        headers["Authorization"] = f"Bearer {OPENWEBUI_KEY}"

    payload = {
        "model": OLLAMA_MODEL,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user",   "content": user_message},
        ],
        "temperature": 0.1,
        "max_tokens": 8192,
        "stream": False,
    }
    try:
        resp = requests.post(
            f"{OPENWEBUI_HOST}/api/chat/completions",
            json=payload,
            headers=headers,
            timeout=300,
        )
        resp.raise_for_status()
    except requests.exceptions.ConnectionError:
        raise RuntimeError(f"Cannot connect to Open WebUI at {OPENWEBUI_HOST}.")
    except requests.exceptions.Timeout:
        raise RuntimeError("Open WebUI request timed out (>5 min).")
    except requests.exceptions.HTTPError as e:
        raise RuntimeError(
            f"Open WebUI API error: {e.response.status_code} — {e.response.text[:200]}"
        )
    return resp.json()["choices"][0]["message"]["content"]


def _build_mock_json(department_id: int, service_id: str, form_type_id: int) -> dict:
    """
    MOCK MODE — returns a sample CAF-like form JSON without any AI call.
    Use this to test the full pipeline (upload → insert → versioning).
    Switch AI_MODE in .env when real AI is ready.
    """
    return {
        "meta": {
            "department_id": department_id,
            "service_id": service_id,
            "form_type_id": form_type_id,
            "form_name": "Mock CAF Application Form",
        },
        "categories": [
            {"ref": "$C1", "action": "INSERT_NEW", "category_name": "Company Details",
             "name_in_hindi": "कंपनी विवरण", "parent_id": 0, "is_active": True},
            {"ref": "$C2", "action": "INSERT_NEW", "category_name": "Promoter Details",
             "name_in_hindi": "प्रमोटर विवरण", "parent_id": 0, "is_active": True},
        ],
        "form_fields": [
            {"ref": "$F1", "action": "INSERT_NEW", "name": "Company Name",
             "name_in_hindi": "कंपनी का नाम", "category_ref": "$C1", "is_editable": "Y", "is_active": True},
            {"ref": "$F2", "action": "INSERT_NEW", "name": "Type of Proposal",
             "name_in_hindi": "प्रस्ताव का प्रकार", "category_ref": "$C1", "is_editable": "Y", "is_active": True},
            {"ref": "$F3", "action": "INSERT_NEW", "name": "Mobile Number",
             "name_in_hindi": "मोबाइल नंबर", "category_ref": "$C1", "is_editable": "Y", "is_active": True},
            {"ref": "$F4", "action": "INSERT_NEW", "name": "Email Address",
             "name_in_hindi": "ईमेल पता", "category_ref": "$C1", "is_editable": "Y", "is_active": True},
            {"ref": "$F5", "action": "INSERT_NEW", "name": "Promoter Name",
             "name_in_hindi": "प्रमोटर का नाम", "category_ref": "$C2", "is_editable": "Y", "is_active": True},
        ],
        "page_masters": [
            {"ref": "$P1", "page_name": "Company Details", "name_in_hindi": "कंपनी विवरण", "preference": 1},
            {"ref": "$P2", "page_name": "Promoter Details", "name_in_hindi": "प्रमोटर विवरण", "preference": 2},
        ],
        "page_category_mappings": [
            {"page_ref": "$P1", "category_ref": "$C1", "preference": 1, "help_text": None},
            {"page_ref": "$P2", "category_ref": "$C2", "preference": 1, "help_text": None},
        ],
        "builder_fields": [
            {"ref": "$BF1", "page_ref": "$P1", "category_ref": "$C1", "field_ref": "$F1",
             "preference": 1, "input_type": "text", "custom_label": "Name of Company/Unit",
             "placeholder": "Enter company name", "grid_span": 6,
             "is_required": "Y", "is_readonly": "N", "is_editable": "Y", "is_active": "Y",
             "min_length": None, "max_length": 200, "pattern": None, "validation_rule": None},
            {"ref": "$BF2", "page_ref": "$P1", "category_ref": "$C1", "field_ref": "$F2",
             "preference": 2, "input_type": "select", "custom_label": "Type of Proposal",
             "placeholder": "Select proposal type", "grid_span": 6,
             "is_required": "Y", "is_readonly": "N", "is_editable": "Y", "is_active": "Y",
             "min_length": None, "max_length": None, "pattern": None, "validation_rule": None},
            {"ref": "$BF3", "page_ref": "$P1", "category_ref": "$C1", "field_ref": "$F3",
             "preference": 3, "input_type": "tel", "custom_label": "Mobile Number",
             "placeholder": "Enter 10-digit mobile", "grid_span": 6,
             "is_required": "Y", "is_readonly": "N", "is_editable": "Y", "is_active": "Y",
             "min_length": 10, "max_length": 15, "pattern": None, "validation_rule": None},
            {"ref": "$BF4", "page_ref": "$P1", "category_ref": "$C1", "field_ref": "$F4",
             "preference": 4, "input_type": "email", "custom_label": "Email Address",
             "placeholder": "Enter email", "grid_span": 6,
             "is_required": "Y", "is_readonly": "N", "is_editable": "Y", "is_active": "Y",
             "min_length": None, "max_length": 100, "pattern": None, "validation_rule": None},
            {"ref": "$BF5", "page_ref": "$P2", "category_ref": "$C2", "field_ref": "$F5",
             "preference": 1, "input_type": "text", "custom_label": "Promoter Name",
             "placeholder": "Enter promoter name", "grid_span": 6,
             "is_required": "Y", "is_readonly": "N", "is_editable": "Y", "is_active": "Y",
             "min_length": None, "max_length": 100, "pattern": None, "validation_rule": None},
        ],
        "field_options": [
            {
                "builder_field_ref": "$BF2",
                "source_type": "STATIC",
                "static_options": [
                    {"label": "New Project",      "value": "new"},
                    {"label": "Expansion",        "value": "expansion"},
                    {"label": "Diversification",  "value": "diversification"},
                    {"label": "Modernization",    "value": "modernization"},
                ],
                "master_table_id": None,
                "parent_builder_field_ref": None,
            }
        ],
        "addmore_groups":   [],
        "addmore_columns":  [],
        "form_rules":       [],
    }


def _FORM_SCHEMA():
    """Strict JSON schema enforced by Gemini — prevents type errors in DB insert."""
    return {
        "type": "object",
        "properties": {
            "meta": {
                "type": "object",
                "properties": {
                    "department_id": {"type": "integer"},
                    "service_id":    {"type": "string"},
                    "form_type_id":  {"type": "integer"},
                    "form_name":     {"type": "string"},
                },
                "required": ["department_id", "service_id", "form_type_id", "form_name"],
            },
            "categories": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "ref":           {"type": "string"},
                        "action":        {"type": "string", "enum": ["INSERT_NEW", "USE_EXISTING"]},
                        "existing_id":   {"type": "integer"},
                        "category_name": {"type": "string"},
                        "name_in_hindi": {"type": "string"},
                        "parent_id":     {"type": "integer"},
                        "is_active":     {"type": "boolean"},
                    },
                    "required": ["ref", "action", "category_name"],
                },
            },
            "form_fields": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "ref":          {"type": "string"},
                        "action":       {"type": "string", "enum": ["INSERT_NEW", "USE_EXISTING"]},
                        "existing_id":  {"type": "integer"},
                        "name":         {"type": "string"},
                        "name_in_hindi":{"type": "string"},
                        "category_ref": {"type": "string"},
                        "is_editable":  {"type": "string", "enum": ["Y", "N"]},
                        "is_active":    {"type": "boolean"},
                    },
                    "required": ["ref", "action", "name"],
                },
            },
            "page_masters": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "ref":          {"type": "string"},
                        "page_name":    {"type": "string"},
                        "name_in_hindi":{"type": "string"},
                        "preference":   {"type": "integer"},
                    },
                    "required": ["ref", "page_name", "preference"],
                },
            },
            "page_category_mappings": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "page_ref":     {"type": "string"},
                        "category_ref": {"type": "string"},
                        "preference":   {"type": "integer"},
                        "help_text":    {"type": "string"},
                    },
                    "required": ["page_ref", "category_ref", "preference"],
                },
            },
            "builder_fields": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "ref":          {"type": "string"},
                        "page_ref":     {"type": "string"},
                        "category_ref": {"type": "string"},
                        "field_ref":    {"type": "string"},
                        "preference":   {"type": "integer"},
                        "input_type":   {"type": "string", "enum": ["text","number","select","date","radio","checkbox","textarea","file","tel","email","hidden","multiselect","datetime-local"]},
                        "custom_label": {"type": "string"},
                        "placeholder":  {"type": "string"},
                        "help_text":    {"type": "string"},
                        "grid_span":    {"type": "integer"},
                        "is_required":  {"type": "string", "enum": ["Y", "N"]},
                        "is_readonly":  {"type": "string", "enum": ["Y", "N"]},
                        "is_editable":  {"type": "string", "enum": ["Y", "N"]},
                        "is_active":    {"type": "string", "enum": ["Y", "N"]},
                        "min_length":   {"type": "integer"},
                        "max_length":   {"type": "integer"},
                        "pattern":      {"type": "string"},
                    },
                    "required": ["ref", "page_ref", "category_ref", "field_ref", "preference", "input_type", "is_required", "is_active"],
                },
            },
            "field_options": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "builder_field_ref":        {"type": "string"},
                        "source_type":              {"type": "string", "enum": ["STATIC", "MASTER"]},
                        "static_options": {
                            "type": "array",
                            "description": "REAL options extracted from SRS document. NEVER use placeholder values like 'Option 1'. Each label must be the actual option text from SRS; value must be lowercase_snake_case.",
                            "items": {
                                "type": "object",
                                "properties": {
                                    "label": {"type": "string", "description": "Actual option text from SRS document (e.g. 'New Project', 'Manufacturing', 'Yes')"},
                                    "value": {"type": "string", "description": "Lowercase snake_case of label (e.g. 'new_project', 'manufacturing', 'yes')"},
                                },
                                "required": ["label", "value"],
                            },
                        },
                        "master_table_id":          {"type": "integer"},
                        "parent_builder_field_ref": {"type": "string"},
                    },
                    "required": ["builder_field_ref", "source_type"],
                },
            },
            "addmore_groups": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "ref":                       {"type": "string"},
                        "page_ref":                  {"type": "string"},
                        "category_ref":              {"type": "string"},
                        "trigger_builder_field_ref": {"type": "string"},
                        "label":                     {"type": "string"},
                        "min_rows":                  {"type": "integer"},
                        "max_rows":                  {"type": "integer"},
                    },
                    "required": ["ref", "page_ref", "category_ref", "trigger_builder_field_ref", "label"],
                },
            },
            "addmore_columns": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "group_ref":         {"type": "string"},
                        "builder_field_ref": {"type": "string"},
                        "col_order":         {"type": "integer"},
                    },
                    "required": ["group_ref", "builder_field_ref", "col_order"],
                },
            },
            "form_rules": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "scope": {
                            "type": "string",
                            "enum": ["field", "page", "form"],
                        },
                        "when_json": {
                            "type": "object",
                            "properties": {
                                "field_ref":  {"type": "string"},
                                "operator":   {"type": "string"},
                                "value":      {"type": "string"},
                            },
                            "required": ["field_ref", "operator", "value"],
                        },
                        "then_json": {
                            "type": "object",
                            "properties": {
                                "action":      {"type": "string"},
                                "target_refs": {"type": "array", "items": {"type": "string"}},
                            },
                            "required": ["action", "target_refs"],
                        },
                    },
                    "required": ["scope", "when_json", "then_json"],
                },
            },
        },
        "required": ["meta", "categories", "form_fields", "page_masters",
                     "page_category_mappings", "builder_fields",
                     "field_options", "addmore_groups", "addmore_columns", "form_rules"],
    }


def _extract_options_from_srs(srs_text: str, file_bytes: bytes = None, filename: str = None) -> str:
    """
    Pass 1 (Gemini, NO response_schema): extract field-name → options mapping from SRS.
    Returns a plain text summary that gets injected into the main generation prompt.
    Example output:
      Type Of Proposal: New Project | Diversification | Modernization | Expansion | Closure
      Primary Activity Of Project: Manufacturing | Service
      Constitution Of Establishment: LLP | Private Limited | Society | Public Limited | Trust
    """
    try:
        import google.generativeai as genai
        import tempfile
    except ImportError:
        return ""

    if not GEMINI_API_KEY:
        return ""

    genai.configure(api_key=GEMINI_API_KEY)

    extraction_prompt = (
        "Read the SRS document carefully. "
        "Find every dropdown, select box, radio button, and multi-select field. "
        "For each one, list the field name and all its available options. "
        "Output ONLY a plain text list, one field per line, in this exact format:\n"
        "  Field Name: Option A | Option B | Option C\n\n"
        "Do NOT include text, number, date, file, or textarea fields. "
        "Do NOT add any explanation or headings. Just the field-options list."
    )

    model = genai.GenerativeModel(model_name="gemini-2.5-flash")

    try:
        if file_bytes and filename:
            ext = filename.rsplit(".", 1)[-1].lower()
            mime = {
                "pdf": "application/pdf",
                "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                "txt": "text/plain",
            }.get(ext, "application/octet-stream")
            with tempfile.NamedTemporaryFile(delete=False, suffix=f".{ext}") as tmp:
                tmp.write(file_bytes)
                tmp_path = tmp.name
            try:
                import os as _os
                uploaded = genai.upload_file(path=tmp_path, display_name=filename, mime_type=mime)
                resp = model.generate_content(
                    [uploaded, extraction_prompt],
                    generation_config={"temperature": 0.0, "max_output_tokens": 8192},
                )
                try:
                    genai.delete_file(uploaded.name)
                except Exception:
                    pass
                return resp.text or ""
            finally:
                _os.unlink(tmp_path)
        else:
            resp = model.generate_content(
                f"{extraction_prompt}\n\nSRS TEXT:\n{srs_text[:40000]}",
                generation_config={"temperature": 0.0, "max_output_tokens": 8192},
            )
            return resp.text or ""
    except Exception:
        return ""


def _call_gemini(system_prompt: str, user_message: str) -> str:
    """Gemini API call using extracted SRS text."""
    try:
        import google.generativeai as genai
    except ImportError:
        raise RuntimeError("google-generativeai not installed. Run: pip install google-generativeai")

    if not GEMINI_API_KEY:
        raise RuntimeError("GEMINI_API_KEY not set in .env")

    genai.configure(api_key=GEMINI_API_KEY)
    model = genai.GenerativeModel(
        model_name="gemini-2.5-flash",
        system_instruction=system_prompt,
    )
    response = model.generate_content(
        user_message,
        generation_config={
            "temperature": 0.0,
            "max_output_tokens": 65536,
            "response_mime_type": "application/json",
            "response_schema": _FORM_SCHEMA(),
        },
    )
    return response.text


def _call_gemini_with_file(
    system_prompt: str, user_message: str,
    file_bytes: bytes, filename: str
) -> str:
    """
    Gemini File API — upload PDF/DOCX directly to Gemini (no text extraction).
    Handles large SRS files (up to 2GB) without truncation.
    """
    try:
        import google.generativeai as genai
    except ImportError:
        raise RuntimeError("google-generativeai not installed.")

    import tempfile, os, mimetypes

    genai.configure(api_key=GEMINI_API_KEY)

    # Write bytes to temp file for upload
    ext = filename.rsplit(".", 1)[-1].lower()
    mime = {"pdf": "application/pdf", "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "txt": "text/plain"}.get(ext, "application/octet-stream")

    with tempfile.NamedTemporaryFile(delete=False, suffix=f".{ext}") as tmp:
        tmp.write(file_bytes)
        tmp_path = tmp.name

    try:
        uploaded = genai.upload_file(path=tmp_path, display_name=filename, mime_type=mime)
        model = genai.GenerativeModel(
            model_name="gemini-2.5-flash",
            system_instruction=system_prompt,
        )
        response = model.generate_content(
            [uploaded, user_message],
            generation_config={
                "temperature": 0.0,
                "max_output_tokens": 65536,
                "response_mime_type": "application/json",
                "response_schema": _FORM_SCHEMA(),
            },
        )

        print(response.text)
        # Clean up uploaded file from Gemini
        try:
            genai.delete_file(uploaded.name)
        except Exception:
            pass
        return response.text
    finally:
        os.unlink(tmp_path)


def srs_text_to_json(
    srs_text: str,
    department_id: int,
    service_id: str,
    form_type_id: int,
    existing_categories: list,
    existing_fields: list,
    existing_masters:list,
    file_bytes: bytes = None,
    filename: str = None,
) -> dict:
    """
    Send SRS text to Ollama/OpenWebUI (qwen2.5-coder) → DB-ready JSON.

    Args:
        srs_text: Extracted text from PDF/DOCX/TXT
        department_id: Department ID from swcs DB
        service_id: Service ID string e.g. "1.0"
        form_type_id: Form type ID from m_fb_form_types
        existing_categories: [{id, category_name, category_code}]
        existing_fields: [{id, name, formchk_id}]
        existing_masters: [{id, master_name, master_code,description}]
    """
    system_prompt = load_system_prompt()

    # Build context about existing DB data so AI can reuse them
    existing_context = ""
    if existing_categories:
        cats = "\n".join(
            f"  id={c['id']}: {c['category_name']} (code: {c['category_code']})"
            for c in existing_categories
        )
        existing_context += f"\n\nEXISTING CATEGORIES IN DB (reuse with USE_EXISTING if matching):\n{cats}"

    if existing_fields:
        fields = "\n".join(
            f"  id={f['id']}: {f['name']} (formchk_id: {f['formchk_id']})"
            for f in existing_fields
        )
        existing_context += f"\n\nEXISTING FORM FIELDS IN DB (reuse with USE_EXISTING if matching):\n{fields}"

    if existing_masters:
        masters = "\n".join(
            f"  id={f['id']}: {f['master_name']} (master_code: {f['master_code']}) (description: {f['description']})"
            for f in existing_masters
        )

        existing_context += (
            f"\n\nEXISTING Masters IN DB (reuse with USE_EXISTING if matching):\n{masters}"
        )

    print(existing_context)

    # Limit SRS text to prevent exceeding model output token budget
    MAX_SRS_CHARS = 40000
    if len(srs_text) > MAX_SRS_CHARS:
        srs_text = srs_text[:MAX_SRS_CHARS] + "\n...[truncated for brevity]"

    user_message = f"""Convert the following SRS document into the DB-ready JSON format.

CONTEXT:
- department_id: {department_id}
- service_id: "{service_id}"
- form_type_id: {form_type_id}
{existing_context}

SRS DOCUMENT TEXT:
---
{srs_text}
---

CRITICAL REMINDERS:
- static_options: NEVER use placeholder options like "Option 1" / "option_1".
  For EVERY select/radio/multiselect/checkbox field, READ the SRS document and extract the ACTUAL options listed there.
  Options in SRS are typically pipe-separated: e.g. "New Project | Diversification | Modernization | Expansion | Closure"
  Convert each to: {{"label": "New Project", "value": "new_project"}} (value = lowercase_snake_case of label).
  If you cannot find specific options in the SRS, use source_type="MASTER" instead of inventing placeholder options.
- form_rules: Include an entry for EVERY conditional/show/hide rule found in the SRS.
  Format: {{ "scope": "field", "when_json": {{"field_ref":"$BFx","operator":"equals","value":"v"}}, "then_json": {{"action":"show","target_refs":["$BFy"]}} }}
  Only use form_rules: [] if the SRS truly has zero conditional rules.
- addmore_groups: If the SRS has ANY repeatable/add-more table section, you MUST populate addmore_groups and addmore_columns.
  addmore_groups format: {{ "ref": "$AG1", "page_ref": "$Px", "category_ref": "$Cx", "trigger_builder_field_ref": "$BFy", "label": "Section label", "min_rows": 1, "max_rows": 10 }}
  addmore_columns format: {{ "group_ref": "$AG1", "builder_field_ref": "$BFz", "col_order": 1 }}
  Only use addmore_groups: [] if the SRS has NO repeatable sections at all.

Return ONLY the valid JSON object. No explanation, no markdown, no code fences."""

    if AI_MODE == "mock":
        return _build_mock_json(department_id, service_id, form_type_id)

    if AI_MODE == "gemini":
        # ── Pass 1: Extract real field options from SRS (no schema constraint) ──
        # This runs BEFORE the main generation so Gemini doesn't invent placeholders.
        extracted_options = _extract_options_from_srs(
            srs_text=srs_text,
            file_bytes=file_bytes,
            filename=filename,
        )
        if extracted_options.strip():
            user_message = user_message.replace(
                "CRITICAL REMINDERS:",
                f"FIELD OPTIONS EXTRACTED FROM SRS DOCUMENT (use these EXACTLY for static_options):\n"
                f"--- OPTIONS MAP ---\n{extracted_options.strip()}\n---\n\n"
                f"For each field above, convert each option to {{\"label\": \"Option Name\", \"value\": \"option_name\"}} "
                f"(value = lowercase_snake_case). Use ONLY these options in static_options — do NOT invent any others.\n\n"
                f"CRITICAL REMINDERS:",
            )

        # ── Pass 2: Main JSON generation (with schema constraint) ──
        # Use File API for large files (>40KB text), else use text mode
        if file_bytes and filename and len(srs_text) >= MAX_SRS_CHARS:
            raw_text = _call_gemini_with_file(system_prompt, user_message, file_bytes, filename)
            # print(raw_text)
        else:
            raw_text = _call_gemini(system_prompt, user_message)
    elif AI_MODE == "openwebui":
        raw_text = _call_openwebui(system_prompt, user_message)
    else:
        raw_text = _call_ollama(system_prompt, user_message)

    cleaned = _clean_json_response(raw_text)

    try:
        return json.loads(cleaned)
    except json.JSONDecodeError as e:
        raise ValueError(
            f"Model returned invalid JSON.\n"
            f"Error: {e}\n"
            f"Raw response (first 500 chars):\n{cleaned[:500]}"
        )


def check_ollama_connection() -> dict:
    """Check if Ollama/OpenWebUI is reachable and model is available."""
    if AI_MODE == "openwebui":
        try:
            resp = requests.get(f"{OPENWEBUI_HOST}/api/models", timeout=10)
            resp.raise_for_status()
            models = [m.get("id", "") for m in resp.json().get("data", [])]
            return {
                "connected": True,
                "mode": "openwebui",
                "host": OPENWEBUI_HOST,
                "model": OLLAMA_MODEL,
                "model_available": any(OLLAMA_MODEL in m for m in models),
                "available_models": models,
            }
        except Exception as e:
            return {"connected": False, "mode": "openwebui", "host": OPENWEBUI_HOST, "error": str(e)}
    else:
        try:
            resp = requests.get(f"{OLLAMA_HOST}/api/tags", timeout=10)
            resp.raise_for_status()
            models = [m["name"] for m in resp.json().get("models", [])]
            return {
                "connected": True,
                "mode": "ollama",
                "host": OLLAMA_HOST,
                "model": OLLAMA_MODEL,
                "model_available": any(OLLAMA_MODEL in m for m in models),
                "available_models": models,
            }
        except Exception as e:
            return {"connected": False, "mode": "ollama", "host": OLLAMA_HOST, "error": str(e)}
