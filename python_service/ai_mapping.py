import requests
import json
import re
import os

LEARNING_FILE = os.path.join(os.path.dirname(__file__), "learning.json")

def load_learning():
    if not os.path.exists(LEARNING_FILE):
        return []

    try:
        with open(LEARNING_FILE, "r") as f:
            return json.load(f)
    except:
        return []

def save_learning(data):
    with open(LEARNING_FILE, "w") as f:
        json.dump(data, f, indent=2)

def update_learning(mappings):
    memory = load_learning()

    for m in mappings:
        if m["source"] == "N/A":
            continue

        new_entry = {
            "source": m["source"],
            "target": m["target"],
            "confidence": m.get("confidence", 0)
        }

        found = False

        for existing in memory:
            if existing["source"] == new_entry["source"] and existing["target"] == new_entry["target"]:
                found = True

                if "confidence" not in existing:
                    existing["confidence"] = new_entry["confidence"]
                elif new_entry["confidence"] > existing["confidence"]:
                    existing["confidence"] = new_entry["confidence"]

                break

        if not found:
            memory.append(new_entry)

    save_learning(memory)

def get_learned_mapping():
    memory = load_learning()
    learned = {}

    for item in memory:
        src = item.get("source")
        tgt = item.get("target")
        conf = item.get("confidence", 0)

        if not src or not tgt:
            continue

        if src not in learned or conf > learned[src]["confidence"]:
            learned[src] = {
                "target": tgt,
                "confidence": conf
            }

    return {k: v["target"] for k, v in learned.items()}

def tokenize(name):
    name = name.lower()
    parts = re.split(r'[_\s]+', name)

    tokens = []

    for part in parts:
        part = re.sub(r'(id|date|time|code|no)$', r' \1', part)
        sub = re.findall(r'[a-z]+|[0-9]+', part)
        tokens.extend(sub)

    return list(set(tokens))

def token_similarity(src, tgt):
    src_tokens = tokenize(src)
    tgt_tokens = tokenize(tgt)

    if not src_tokens or not tgt_tokens:
        return 0

    common = set(src_tokens) & set(tgt_tokens)

    if not common:
        return 0

    return (2 * len(common)) / (len(src_tokens) + len(tgt_tokens))

def validate_mapping(mapping):
    used_targets = set()
    valid = []
    total_score = 0

    for m in mapping:
        src = m.get("source", "")
        tgt = m.get("target", "")

        if not tgt or tgt.lower() == "n/a":
            continue

        if tgt in used_targets:
            continue

        score = token_similarity(src, tgt)

        if score < 0.3:
            continue

        used_targets.add(tgt)
        total_score += score

        valid.append({
            "source": src,
            "target": tgt,
            "logic": "Token Match",
            "confidence": round(score * 100, 2)
        })

    accuracy = round((total_score / len(valid)) * 100, 2) if valid else 0

    return valid, accuracy

def extract_columns(sql):
    columns = []

    sql = sql.replace("\r", "")

    match = re.search(r'\((.*)\)', sql, re.DOTALL)
    if not match:
        return []

    body = match.group(1)

    parts = []
    current = ""
    bracket_level = 0

    for char in body:
        if char == "(":
            bracket_level += 1
        elif char == ")":
            bracket_level -= 1

        if char == "," and bracket_level == 0:
            parts.append(current.strip())
            current = ""
        else:
            current += char

    if current:
        parts.append(current.strip())

    for line in parts:
        line = line.strip()

        if not line:
            continue

        if any(x in line.upper() for x in [
            "CONSTRAINT", "PRIMARY KEY", "FOREIGN KEY", "REFERENCES"
        ]):
            continue

        match_sq = re.match(r'\[([^\]]+)\]', line)
        if match_sq:
            columns.append(match_sq.group(1))
            continue

        parts = line.split()

        if len(parts) > 0:
            col = parts[0].replace('"', '').strip()

            if col.lower() in ["constraint", "primary", "foreign"]:
                continue

            columns.append(col)

    seen = set()
    clean = []

    for c in columns:
        if c not in seen:
            seen.add(c)
            clean.append(c)

    return clean

def parse_source_columns(text):
    """
    Supports:
    1. SQL CREATE TABLE script
    2. Comma separated headers
    3. Line separated headers
    """

    text = text.strip()

    if "(" in text and ")" in text:
        cols = extract_columns(text)

        if cols:
            return cols

    # CSV headers
    if "," in text:
        cols = [
            x.strip()
            for x in text.split(",")
            if x.strip()
        ]

        if cols:
            return cols

    # line separated
    cols = [
        x.strip()
        for x in text.splitlines()
        if x.strip()
    ]

    return cols

def get_ai_mapping(ssms_script: str, pg_script: str):

    try:
        source_columns = parse_source_columns(ssms_script)
        target_columns = extract_columns(pg_script)

        learned = get_learned_mapping()

        mapping = []
        used_sources = set()

        for tgt in target_columns:
            best_match = None
            best_score = 0

            for src in source_columns:
                if src in used_sources:
                    continue

                if src in learned and learned[src] == tgt:
                    best_match = src
                    best_score = 1.0
                    break

            if not best_match:
                for src in source_columns:
                    if src in used_sources:
                        continue

                    score = token_similarity(src, tgt)

                    if score > best_score:
                        best_score = score
                        best_match = src

            if best_score < 0.3:
                mapping.append({
                    "source": "N/A",
                    "target": tgt,
                    "logic": "No Match"
                })
            else:
                mapping.append({
                    "source": best_match,
                    "target": tgt,
                    "logic": "Token Match"
                })

                used_sources.add(best_match)

        validated_mapping, accuracy = validate_mapping(mapping)

        update_learning(validated_mapping)

        return {
            "source_columns": source_columns,
            "target_columns": target_columns,
            "mapping": validated_mapping,
            "accuracy": accuracy
        }

    except Exception as e:
        raise RuntimeError(f"Mapping failed: {str(e)}")