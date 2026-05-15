import os
import json
import httpx
from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import HTMLResponse
from pydantic import BaseModel
from dotenv import load_dotenv
from google import genai
from google.genai import types
from rules_loader import SWM_RULES_TEXT

load_dotenv()

router = APIRouter(prefix="/api/waste", tags=["Waste Classifier"])

_WASTE_PROMPT_TEMPLATE = """
You are an expert waste management inspector and legal compliance officer trained under Indian CPCB guidelines.

=== OFFICIAL LEGAL REFERENCE (SWM Rules 2026, Gazette of India, 27 Jan 2026) ===
{swm_rules_text}

=== ADDITIONAL APPLICABLE RULES (for non-SWM waste types) ===
- Plastic Waste Management Rules 2016 (amended 2022):
  Rule 4(f): No littering of plastic waste in public spaces.
  Penalty: EP Act 1986 Sec 15 — ₹10,000–₹1,00,000; illegal dump escalates to Show Cause Notice. Authority: SPCB/ULB.

- Bio-Medical Waste Management Rules 2016:
  Rule 4(1): Occupier must ensure proper segregation, treatment and disposal.
  Rule 6: Colour-coded bag/container segregation mandatory.
  Penalty: EP Act 1986 Sec 15 — ₹1,00,000 + ₹5,000/day for continuing violation. Illegal dump: Closure Notice. Authority: SPCB/CPCB.

- Construction & Demolition Waste Management Rules 2016 (updated 2025):
  Rule 4(1): Bulk generators must store C&D waste separately on their premises.
  Penalty: EP Act 1986 Sec 15 — ₹5,000–₹1,00,000. Authority: ULB/Municipal Corporation.

- E-Waste (Management) Rules 2022:
  Rule 16: Consumers must deposit e-waste at authorised collection centres.
  Penalty: EP Act 1986 Sec 15 — ₹10,000–₹25,00,000. Authority: CPCB/SPCB.

- Hazardous and Other Wastes (Management and Transboundary Movement) Rules 2016:
  Rule 4(1): Occupier responsible for safe handling, storage and disposal.
  Penalty: EP Act 1986 Sec 15 — ₹1,00,000–₹25,00,000 + imprisonment up to 7 years. Authority: CPCB/SPCB.

=== TASK ===
Identify ALL waste types visible in this image from these 6 categories:
1. PLASTIC WASTE — Plastic bottles, bags, polythene, PET containers, plastic films, foam, thermocol, synthetic packaging
2. BIOMEDICAL WASTE — Hospital/medical waste, used syringes, IV bags, blood-soaked material, surgical gloves, masks, bandages, pharmaceutical waste
3. CONSTRUCTION DEBRIS — Broken bricks, concrete rubble, demolition sand/gravel, rebar/metal scrap, tiles, wood from construction or demolition sites
4. E-WASTE — Computers, laptops, mobile phones, televisions, batteries, cables/wires, circuit boards, electrical appliances, chargers
5. HAZARDOUS WASTE — Industrial chemicals, paint/solvent containers, pesticide drums, motor oil, acid/corrosive cans, industrial sludge, toxic/flammable materials
6. ORGANIC WASTE — Food scraps, vegetable/fruit peels, garden leaves, agricultural residue, biodegradable kitchen waste, compostable material

The waste may be MIXED. Identify the PRIMARY (dominant) type and ALL additional types visible.

Return a JSON response with EXACTLY this structure:
{{
  "waste_type": "dominant type — one of: Plastic Waste / Biomedical Waste / Construction Debris / E-Waste / Hazardous Waste / Organic Waste",
  "is_mixed": true or false,
  "mixed_types": ["additional types found — empty [] if not mixed"],
  "sub_category": "specific sub-type e.g. 'Mixed dump — plastic bags, food waste' or 'Scattered PET bottles'",
  "risk_level": "one of: Low / Medium / High / Critical — use WORST level if mixed",
  "confidence": "percentage e.g. 87%",
  "applicable_rule": "primary rule short name",
  "recommended_action": "specific corrective action; mention segregation if mixed",
  "illegal_dumping_suspected": true or false,
  "observations": "2-3 key visual observations",
  "rule_mapping": {{
    "primary_rule": "full official rule name cited from the legal reference above",
    "violated_clause": "exact rule clause e.g. 'SWM Rules 2026 – Rule 5(1)(f): Not to throw, burn or bury solid waste on streets or open public spaces'",
    "swm_clause": "most relevant SWM Rules 2026 clause from the legal reference above — cite exact rule number and text",
    "penalty_range": "exact penalty from the legal reference e.g. 'Environmental Compensation under SWM Rules 2026, Rule 17 + EP Act 1986 Sec 15'",
    "compliance_status": "one of: Compliant / Non-Compliant / Suspected Violation",
    "ep_act_section": "EP Act 1986 section applicable e.g. 'Section 15 — penalty up to ₹1,00,000 and/or imprisonment'",
    "issuing_authority": "authority per the cited rule e.g. 'Urban Local Body (ULB) / State Pollution Control Board (SPCB)'",
    "notice_type": "one of: No Action Required / Advisory Issued / Spot Fine Applicable / Show Cause Notice / Closure Notice"
  }},
  "inspection_report": {{
    "inspection_note": "2-3 sentence formal note for official records. Mention waste type, location context, and urgency. e.g. 'Site inspection reveals illegal open dumping of mixed plastic and organic waste on public land. Volume estimated at moderate to large scale. Immediate enforcement and clearance action required under SWM Rules 2026, Rule 5(1)(f).'",
    "observations": [
      "Observation 1: specific visual finding with detail",
      "Observation 2: specific visual finding with detail",
      "Observation 3: specific visual finding with detail"
    ],
    "violations": [
      "Rule citation — brief violation description e.g. 'SWM Rules 2026, Rule 5(1)(f) – Open dumping of solid waste on public land/streets'",
      "additional violations if any"
    ],
    "recommended_actions": [
      "Immediate (0–24 hrs): specific urgent action",
      "Short-term (1–7 days): follow-up enforcement action",
      "Long-term (1–4 weeks): systemic prevention measure"
    ],
    "risk_score": integer between 1 and 10,
    "risk_score_justification": "brief reason e.g. 'Score 7/10 — large volume illegal dump with open burning evidence and proximity to drainage'"
  }}
}}

Important: For Organic Waste or mixed waste involving household/municipal waste, cite SWM Rules 2026 (not 2016) rules from the legal reference above.
If illegal_dumping_suspected is true, escalate notice_type (minimum Show Cause Notice) and add Environmental Compensation under Rule 17.
Risk score guide: 1-3 Low, 4-5 Medium, 6-7 High, 8-10 Critical. Increase score for illegal dumping, near water body, hazardous/biomedical waste, large area.

Return ONLY valid JSON. No explanation outside JSON.
"""

WASTE_PROMPT = _WASTE_PROMPT_TEMPLATE.format(swm_rules_text=SWM_RULES_TEXT)

_SATELLITE_PROMPT_TEMPLATE = """
You are an expert remote sensing analyst and waste management inspector for India's CPCB.

=== OFFICIAL LEGAL REFERENCE (SWM Rules 2026, Gazette of India, 27 Jan 2026) ===
{swm_rules_text}

=== ADDITIONAL RULES FOR SATELLITE-DETECTED VIOLATIONS ===
- SWM Rules 2026, Rule 5(1)(f): No person shall throw, burn or bury solid waste on streets, open public spaces, or drain or water bodies.
- SWM Rules 2026, Rule 17: Environmental Compensation levied by SPCB on polluter pays principle for non-compliance. EP Act 1986 Section 15 also applicable.
- SWM Rules 2026, Rule 39(31): Urban Local Bodies shall levy spot fines for littering and dumping violations.
- Environment Protection Act 1986, Section 15: Penalty up to ₹1,00,000 and/or imprisonment up to 5 years; continuing violation ₹5,000/day.
- Water (Prevention and Control of Pollution) Act 1974, Section 24: Penalty for dumping waste near/in water bodies — ₹10,000–₹75,000 + ₹5,000/day.
- Hazardous Waste Rules 2016, Rule 4(1): If hazardous material visible — occupier liability, EP Act penalty ₹1,00,000–₹25,00,000.

=== TASK ===
Analyze this satellite/aerial image for illegal waste dumping. Return a JSON response with EXACTLY this structure:
{{
  "illegal_dumping_detected": true or false,
  "confidence": "percentage e.g. 72%",
  "risk_level": "one of: Low / Medium / High / Critical",
  "detected_features": "describe what you see — waste piles, dark patches, discoloration, unusual land use",
  "affected_area_estimate": "approximate area e.g. '200 sq meters' or 'Unknown'",
  "nearby_water_body": true or false,
  "recommended_action": "specific ground-level action recommended",
  "alert_type": "one of: No Issue / Monitor / Inspect Soon / Urgent Inspection Required",
  "rule_mapping": {{
    "primary_rule": "most applicable rule name from legal reference above e.g. 'Solid Waste Management Rules 2026'",
    "violated_clause": "exact clause from the legal reference e.g. 'SWM Rules 2026 – Rule 5(1)(f): Not to throw, burn or bury solid waste on streets or open public spaces'",
    "swm_clause": "most relevant SWM Rules 2026 clause — cite rule number and brief text",
    "penalty_range": "penalty from legal reference e.g. 'Environmental Compensation under Rule 17 + EP Act 1986 Sec 15 — up to ₹1,00,000 + ₹5,000/day'",
    "compliance_status": "one of: Compliant / Non-Compliant / Suspected Violation",
    "ep_act_section": "EP Act 1986 section applicable",
    "issuing_authority": "authority per cited rule e.g. 'State Pollution Control Board (SPCB) / Urban Local Body (ULB)'",
    "notice_type": "one of: No Action Required / Advisory Issued / Spot Fine Applicable / Show Cause Notice / Closure Notice"
  }},
  "inspection_report": {{
    "inspection_note": "2-3 sentence formal note for satellite monitoring record. Reference satellite imagery, detected features, approximate area, and urgency. e.g. 'Satellite imagery analysis dated [today] reveals suspected illegal waste dumping at the surveyed coordinates. Estimated affected area of [X] sq meters observed with visible waste accumulation and discoloration. Ground-level inspection recommended immediately under SWM Rules 2026, Rule 5(1)(f).'",
    "observations": [
      "Observation 1: specific satellite-visible feature with detail",
      "Observation 2: specific satellite-visible feature with detail",
      "Observation 3: land use, proximity to settlements or water, etc."
    ],
    "violations": [
      "Rule citation — brief violation description based on detected features",
      "additional violation if near water body or hazardous features detected"
    ],
    "recommended_actions": [
      "Immediate (0–24 hrs): specific urgent ground action",
      "Short-term (1–7 days): enforcement and verification action",
      "Long-term (1–4 weeks): systemic prevention or surveillance measure"
    ],
    "risk_score": integer between 1 and 10,
    "risk_score_justification": "brief reason e.g. 'Score 9/10 — large area illegal dump adjacent to water body with Critical risk level'"
  }}
}}

Rules:
- If illegal_dumping_detected is false → compliance_status: Compliant, notice_type: No Action Required, risk_score: 1-2
- If nearby_water_body is true and dumping detected → escalate risk to Critical, cite Water Act 1974 Sec 24 in penalty, notice_type: Closure Notice
- If dumping detected → minimum notice_type: Show Cause Notice, cite Rule 17 Environmental Compensation
- Scale penalty and notice based on risk_level and affected_area_estimate
- Risk score guide: 1-3 Low, 4-5 Medium, 6-7 High, 8-10 Critical. Water body proximity +2, large area +1, hazardous features +2.

Return ONLY valid JSON. No explanation outside JSON.
"""

SATELLITE_PROMPT = _SATELLITE_PROMPT_TEMPLATE.format(swm_rules_text=SWM_RULES_TEXT)


def _parse_gemini_json(raw: str) -> dict:
    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    return json.loads(raw.strip())


@router.post("/classify")
async def classify_waste(image: UploadFile = File(...)):
    allowed = ["image/jpeg", "image/png", "image/webp", "image/jpg"]
    if image.content_type not in allowed:
        raise HTTPException(status_code=400, detail="Only JPG, PNG, WEBP images allowed")

    image_bytes = await image.read()
    if len(image_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image too large. Max 10MB allowed")

    client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))
    try:
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=[
                types.Part.from_text(text=WASTE_PROMPT),
                types.Part.from_bytes(data=image_bytes, mime_type=image.content_type)
            ]
        )
    except Exception as e:
        msg = str(e)
        if "503" in msg or "UNAVAILABLE" in msg:
            raise HTTPException(status_code=503, detail="Gemini API busy — please try again in a few seconds")
        raise HTTPException(status_code=500, detail=f"AI error: {msg}")
    result = _parse_gemini_json(response.text)
    return {"status": "success", "filename": image.filename, "analysis": result}


class SatelliteRequest(BaseModel):
    lat: float
    lng: float
    zoom: int = 17


@router.post("/satellite")
async def satellite_analyze(req: SatelliteRequest):
    delta = 0.01 / (2 ** (req.zoom - 14))
    bbox = f"{req.lng - delta},{req.lat - delta},{req.lng + delta},{req.lat + delta}"
    esri_url = (
        "https://server.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/export"
        f"?bbox={bbox}&bboxSR=4326&size=640,640&imageSR=4326&format=png&transparent=false&f=image"
    )

    async with httpx.AsyncClient(timeout=30) as http:
        img_resp = await http.get(esri_url)

    if img_resp.status_code != 200:
        raise HTTPException(status_code=502, detail="Could not fetch satellite image")

    image_bytes = img_resp.content
    client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))
    try:
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=[
                types.Part.from_text(text=SATELLITE_PROMPT),
                types.Part.from_bytes(data=image_bytes, mime_type="image/png")
            ]
        )
    except Exception as e:
        msg = str(e)
        if "503" in msg or "UNAVAILABLE" in msg:
            raise HTTPException(status_code=503, detail="Gemini API busy — please try again in a few seconds")
        raise HTTPException(status_code=500, detail=f"AI error: {msg}")
    result = _parse_gemini_json(response.text)
    return {
        "status": "success",
        "coordinates": {"lat": req.lat, "lng": req.lng},
        "satellite_image_url": esri_url,
        "analysis": result
    }


@router.get("/ui", response_class=HTMLResponse)
async def waste_classifier_ui():
    html_path = os.path.join(os.path.dirname(__file__), "waste_classifier.html")
    with open(html_path, "r", encoding="utf-8") as f:
        return f.read()







        