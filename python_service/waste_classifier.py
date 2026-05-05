import os
import json
from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import HTMLResponse
from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

router = APIRouter(prefix="/api/waste", tags=["Waste Classifier"])

WASTE_PROMPT = """
You are an expert waste management inspector trained under Indian CPCB (Central Pollution Control Board) guidelines.

Analyze this image and return a JSON response with EXACTLY this structure:
{
  "waste_type": "one of: Municipal Solid Waste / Biomedical Waste / Hazardous Waste / E-Waste / Plastic Waste / Construction & Demolition Waste / Unknown",
  "sub_category": "specific sub-type e.g. 'Infectious waste - Category 1' or 'Mixed household waste'",
  "risk_level": "one of: Low / Medium / High / Critical",
  "confidence": "percentage e.g. 87%",
  "applicable_rule": "relevant Indian rule e.g. 'Solid Waste Management Rules 2016' or 'Bio-Medical Waste Management Rules 2016'",
  "recommended_action": "specific action in 1-2 sentences",
  "illegal_dumping_suspected": true or false,
  "observations": "2-3 key visual observations that led to this classification"
}

Return ONLY valid JSON. No explanation outside JSON.
"""


@router.post("/classify")
async def classify_waste(image: UploadFile = File(...)):
    allowed = ["image/jpeg", "image/png", "image/webp", "image/jpg"]
    if image.content_type not in allowed:
        raise HTTPException(status_code=400, detail="Only JPG, PNG, WEBP images allowed")

    image_bytes = await image.read()
    if len(image_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image too large. Max 10MB allowed")

    client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=[
            types.Part.from_text(text=WASTE_PROMPT),
            types.Part.from_bytes(data=image_bytes, mime_type=image.content_type)
        ]
    )

    raw = response.text.strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    raw = raw.strip()

    result = json.loads(raw)
    return {"status": "success", "filename": image.filename, "analysis": result}


@router.get("/ui", response_class=HTMLResponse)
async def waste_classifier_ui():
    html_path = os.path.join(os.path.dirname(__file__), "waste_classifier.html")
    with open(html_path, "r", encoding="utf-8") as f:
        return f.read()







        