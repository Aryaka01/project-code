"""
FormBuilder JSON Auto-Fixer
Automatically fixes common AI generation mistakes before validation & DB insert.

Fixes applied:
1. "null" string → null (JSON null)
2. max_length: 0 → null
3. min_length: 0 → null
4. builder_fields: add missing validation_rule: null and layout_type: null
5. form_fields INSERT_NEW: add missing is_editable, is_active, category_ref (if derivable)
6. categories INSERT_NEW: add missing is_active: true
7. addmore_groups: [[], []] → [] (fix array-of-arrays bug)
8. page_masters/page_category_mappings: name_in_hindi/help_text "null" → null
9. field_options source_type=MASTER: clear static_options → null
10. select/radio/checkbox/multiselect missing field_options: add placeholder STATIC entry
"""


def _fix_null_strings(obj):
    """Recursively replace string "null" with JSON null."""
    if isinstance(obj, dict):
        return {k: _fix_null_strings(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_fix_null_strings(v) for v in obj]
    if obj == "null":
        return None
    return obj


def fix_generated_json(data: dict) -> tuple[dict, list[str]]:
    """
    Auto-fix common AI JSON mistakes.
    Returns: (fixed_data, list_of_fixes_applied)
    """
    fixes = []
    data = dict(data)  # shallow copy at root

    # ── Fix 1: Replace all "null" strings with JSON null ──────────────────────
    fixed = _fix_null_strings(data)
    if fixed != data:
        fixes.append('Replaced all "null" strings with JSON null')
    data = fixed

    # ── Fix 2: Ensure all 10 root keys exist ──────────────────────────────────
    for key in ["categories", "form_fields", "page_masters", "page_category_mappings",
                "builder_fields", "field_options", "addmore_groups", "addmore_columns",
                "form_rules"]:
        if key not in data:
            data[key] = []
            fixes.append(f"Added missing root key: {key}: []")

    # ── Fix 3a: Detect AI output truncation ────────────────────────────────────
    bf_count = len(data.get("builder_fields", []))
    ff_count = len(data.get("form_fields", []))
    if ff_count > 0 and bf_count < ff_count:
        missing = ff_count - bf_count
        fixes.append(
            f"TRUNCATION DETECTED: Only {bf_count}/{ff_count} builder_fields were generated. "
            f"{missing} fields are missing. Regenerate the form — the AI hit its output token limit."
        )

    # ── Fix 3: addmore_groups — remove empty arrays [[], [], ...] ─────────────
    ag = data.get("addmore_groups", [])
    if isinstance(ag, list) and ag and all(isinstance(x, list) for x in ag):
        data["addmore_groups"] = []
        data["addmore_columns"] = []
        fixes.append("Fixed addmore_groups: was array-of-arrays, replaced with []")

    # ── Fix 4: builder_fields — add missing keys ───────────────────────────────
    bf_defaults = {
        "validation_rule": None,
        "layout_type": None,
        "placeholder": None,
        "help_text": None,
        "pattern": None,
        "is_readonly": "N",
        "is_editable": "Y",
        "is_active": "Y",
    }
    null_to_none_keys = {"min_length", "max_length"}

    for bf in data.get("builder_fields", []):
        if not isinstance(bf, dict):
            continue
        ref = bf.get("ref", "?")
        for key, default in bf_defaults.items():
            if key not in bf:
                bf[key] = default
                fixes.append(f"builder_field {ref}: added missing {key}: {default}")
        # Fix max_length/min_length = 0 → null
        for key in null_to_none_keys:
            if bf.get(key) == 0:
                bf[key] = None
                fixes.append(f"builder_field {ref}: {key} 0 → null")

    # ── Fix 5: form_fields INSERT_NEW — add missing keys ──────────────────────
    # Build category_ref lookup from builder_fields (field_ref → category_ref)
    field_to_cat = {}
    for bf in data.get("builder_fields", []):
        if isinstance(bf, dict):
            fr = bf.get("field_ref")
            cr = bf.get("category_ref")
            if fr and cr:
                field_to_cat[fr] = cr

    for ff in data.get("form_fields", []):
        if not isinstance(ff, dict) or ff.get("action") != "INSERT_NEW":
            continue
        ref = ff.get("ref", "?")
        if "is_editable" not in ff:
            ff["is_editable"] = "Y"
            fixes.append(f"form_field {ref}: added missing is_editable: Y")
        if "is_active" not in ff:
            ff["is_active"] = True
            fixes.append(f"form_field {ref}: added missing is_active: true")
        if "category_ref" not in ff:
            # Try to derive from builder_fields
            derived = field_to_cat.get(ref)
            if derived:
                ff["category_ref"] = derived
                fixes.append(f"form_field {ref}: derived category_ref: {derived}")
            else:
                ff["category_ref"] = None
                fixes.append(f"form_field {ref}: added category_ref: null (could not derive)")
        if "name_in_hindi" not in ff:
            ff["name_in_hindi"] = None

    # ── Fix 6: categories INSERT_NEW — add missing keys ───────────────────────
    for cat in data.get("categories", []):
        if not isinstance(cat, dict) or cat.get("action") != "INSERT_NEW":
            continue
        ref = cat.get("ref", "?")
        if "is_active" not in cat:
            cat["is_active"] = True
            fixes.append(f"category {ref}: added missing is_active: true")
        if "parent_id" not in cat:
            cat["parent_id"] = 0
        if "name_in_hindi" not in cat:
            cat["name_in_hindi"] = None

    # ── Fix 7: page_masters — ensure name_in_hindi exists ─────────────────────
    for pm in data.get("page_masters", []):
        if not isinstance(pm, dict):
            continue
        if "name_in_hindi" not in pm:
            pm["name_in_hindi"] = None

    # ── Fix 8: page_category_mappings — ensure help_text exists ───────────────
    for pcm in data.get("page_category_mappings", []):
        if not isinstance(pcm, dict):
            continue
        if "help_text" not in pcm:
            pcm["help_text"] = None

    # ── Fix 9: field_options — ensure required keys exist ─────────────────────
    fo_refs = set()
    for fo in data.get("field_options", []):
        if not isinstance(fo, dict):
            continue
        fo_refs.add(fo.get("builder_field_ref"))
        if "master_table_id" not in fo:
            fo["master_table_id"] = None
        if "parent_builder_field_ref" not in fo:
            fo["parent_builder_field_ref"] = None
        # Fix: source_type=MASTER with no master_table_id but has static_options → switch to STATIC
        if fo.get("source_type") == "MASTER":
            has_static = fo.get("static_options") not in (None, [], "null")
            has_master = fo.get("master_table_id") not in (None, 0, "null")
            if has_static and not has_master:
                # AI wrote MASTER but gave static options and no master table — use STATIC
                fo["source_type"] = "STATIC"
                fixes.append(
                    f"field_options for {fo.get('builder_field_ref', '?')}: "
                    f"source_type MASTER→STATIC (had static_options but no master_table_id)"
                )
            elif not has_static:
                # True MASTER with no static options — ensure static_options is null
                fo["static_options"] = None

    # ── Fix 10: select/radio/checkbox/multiselect missing field_options entry ──
    select_types = {"select", "radio", "checkbox", "multiselect"}
    for bf in data.get("builder_fields", []):
        if not isinstance(bf, dict):
            continue
        if bf.get("input_type") in select_types and bf.get("ref") not in fo_refs:
            # Add a placeholder STATIC entry so validation passes
            placeholder = {
                "builder_field_ref": bf["ref"],
                "source_type": "STATIC",
                "static_options": [{"label": "Option 1", "value": "option_1"}],
                "master_table_id": None,
                "parent_builder_field_ref": None,
            }
            data["field_options"].append(placeholder)
            fixes.append(
                f"field_options for {bf['ref']} ({bf.get('input_type')}): "
                f"added placeholder STATIC entry — replace with real options"
            )

    return data, fixes
