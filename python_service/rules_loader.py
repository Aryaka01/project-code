import os
import re
import pdfplumber

PDF_PATH = os.path.join(os.path.dirname(__file__), "documents", "SWM_Act.pdf")

# Pages (0-indexed) containing the key violation/duty/penalty rules
_RULE_PAGES = [6, 7, 8, 16, 28]


def _clean(text: str) -> str:
    """Remove garbled CID encoding and excess whitespace, keep English text."""
    text = re.sub(r"\(cid:\d+\)", "", text)
    text = re.sub(r"[^\x00-\x7F]+", " ", text)
    text = re.sub(r" {2,}", " ", text)
    return text.strip()


def _extract_pages(page_indices: list) -> str:
    chunks = []
    try:
        with pdfplumber.open(PDF_PATH) as pdf:
            total = len(pdf.pages)
            for i in page_indices:
                if i < total:
                    raw = pdf.pages[i].extract_text() or ""
                    cleaned = _clean(raw)
                    if cleaned:
                        chunks.append(f"[SWM Rules 2026 — Page {i+1}]\n{cleaned}")
    except Exception as e:
        chunks.append(f"[PDF read error: {e}]")
    return "\n\n".join(chunks)


# Loaded once at import time
SWM_RULES_TEXT: str = _extract_pages(_RULE_PAGES)
