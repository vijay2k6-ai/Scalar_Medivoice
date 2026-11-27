import re
from typing import Any

EMERGENCY_KEYWORDS = [
    "chest pain",
    "shortness of breath",
    "difficulty breathing",
    "can't breathe",
    "cannot breathe",
    "unconscious",
    "fainted",
    "severe bleeding",
    "heavy bleeding",
    "stroke",
    "slurred speech",
    "paralysis",
    "seizure",
    "anaphylaxis",
    "swelling throat",
    "heart attack",
    "suicidal",
    "overdose",
    "choking",
    "सीने में दर्द",
    "सांस लेने में तकलीफ",
    "बेहोश",
    "खून बह रहा",
]

DEPARTMENTS = [
    {
        "name": "General Medicine",
        "doctors": ["Dr. Meera Nair (Demo)", "Dr. Vikram Patel (Demo)"],
        "slots": ["09:30 AM", "10:00 AM", "11:00 AM", "02:30 PM", "04:00 PM"],
    },
    {
        "name": "Cardiology",
        "doctors": ["Dr. Arjun Rao (Demo)", "Dr. Priya Menon (Demo)"],
        "slots": ["10:30 AM", "11:30 AM", "03:00 PM"],
    },
    {
        "name": "Pediatrics",
        "doctors": ["Dr. Kavita Sharma (Demo)", "Dr. Rohan Das (Demo)"],
        "slots": ["09:00 AM", "10:15 AM", "01:30 PM", "03:45 PM"],
    },
    {
        "name": "Orthopedics",
        "doctors": ["Dr. Siddharth Verma (Demo)"],
        "slots": ["11:00 AM", "02:00 PM", "04:30 PM"],
    },
    {
        "name": "Dermatology",
        "doctors": ["Dr. Ananya Iyer (Demo)"],
        "slots": ["10:00 AM", "12:00 PM", "03:30 PM"],
    },
]

GUIDANCE_TOPICS = [
    {
        "id": "registration",
        "title": "Patient Registration Process",
        "summary": "How to register your basic details, symptoms, and allergies before seeing a doctor.",
        "answer_en": (
            "To register at the clinic: 1) Share your full name, age, and preferred language. "
            "2) Describe your main symptoms and how many days you have had them. "
            "3) Mention any medicine or food allergies and past medical conditions. "
            "4) Review your summary before confirming. This helps the care team prepare for your visit."
        ),
    },
    {
        "id": "appointments",
        "title": "Booking & Managing Appointments",
        "summary": "How to choose a department, select a time slot, or cancel a demo booking.",
        "answer_en": (
            "You can request an appointment by voice or text. Choose the medical department "
            "(such as General Medicine or Cardiology), pick an available date and time slot, "
            "and confirm your booking. In MediVoice AI, appointment slots are simulated for demonstration."
        ),
    },
    {
        "id": "departments",
        "title": "Choosing the Right Department",
        "summary": "Overview of General Medicine, Cardiology, Pediatrics, Orthopedics, and Dermatology.",
        "answer_en": (
            "Visit General Medicine for fever, cough, stomach pain, or routine check-ups. "
            "Visit Pediatrics for children's health, Cardiology for heart or blood pressure concerns, "
            "Orthopedics for bone or joint pain, and Dermatology for skin issues. "
            "For sudden severe symptoms, use the Emergency section or call local emergency services immediately."
        ),
    },
    {
        "id": "checkin",
        "title": "Hospital Check-In & Consultation",
        "summary": "What to expect when arriving for your visit and using live translation.",
        "answer_en": (
            "When you arrive for check-in, confirm your name and appointment time at the front desk. "
            "During your consultation, you and your doctor can speak in your own languages using MediVoice AI "
            "two-way voice translation. Always ask the doctor to clarify any instructions you are unsure about."
        ),
    },
]


def extract_registration_field(step_field: str, user_input: str) -> dict[str, Any]:
    """
    Extracts structured field value from user input without ever inventing data.
    Returns parsed value and whether a follow-up clarification is needed.
    """
    cleaned = user_input.strip()
    if not cleaned:
        return {"value": None, "needs_followup": True, "followup_prompt": "Could you please repeat that?"}

    if step_field == "age":
        match = re.search(r"\b(\d{1,3})\b", cleaned)
        if not match:
            return {
                "value": None,
                "needs_followup": True,
                "followup_prompt": "Please share the patient's age as a number (for example, 34).",
            }
        age_val = int(match.group(1))
        if age_val < 0 or age_val > 130:
            return {
                "value": None,
                "needs_followup": True,
                "followup_prompt": "That age looks unusual. Please enter an age between 0 and 130.",
            }
        return {"value": age_val, "needs_followup": False, "followup_prompt": None}

    if step_field == "name":
        # Strip common conversational prefixes
        name_val = re.sub(
            r"^(my name is|i am|this is|patient name is|name is)\s+",
            "",
            cleaned,
            flags=re.IGNORECASE,
        ).strip(" .")
        if len(name_val) < 2:
            return {
                "value": None,
                "needs_followup": True,
                "followup_prompt": "Please provide the patient's full name.",
            }
        return {"value": name_val, "needs_followup": False, "followup_prompt": None}

    if step_field == "preferred_language":
        lower = cleaned.lower()
        lang_aliases = {
            "hindi": "hi-IN",
            "english": "en-IN",
            "bengali": "bn-IN",
            "bangla": "bn-IN",
            "tamil": "ta-IN",
            "telugu": "te-IN",
            "kannada": "kn-IN",
            "malayalam": "ml-IN",
            "marathi": "mr-IN",
            "gujarati": "gu-IN",
            "punjabi": "pa-IN",
            "odia": "od-IN",
        }
        for alias, code in lang_aliases.items():
            if alias in lower or code.lower() == lower:
                return {"value": code, "needs_followup": False, "followup_prompt": None}
        return {"value": cleaned, "needs_followup": False, "followup_prompt": None}

    return {"value": cleaned, "needs_followup": False, "followup_prompt": None}


def detect_emergency_indicators(symptoms_text: str, allergies: str = "") -> dict[str, Any]:
    lower = symptoms_text.lower()
    matched = [kw for kw in EMERGENCY_KEYWORDS if kw.lower() in lower]
    has_urgent_keywords = len(matched) > 0
    return {
        "urgent_indicators_detected": has_urgent_keywords,
        "matched_indicators": matched,
        "has_allergies_noted": bool(allergies.strip()),
        "safety_disclaimer": (
            "IMPORTANT: MediVoice AI does NOT diagnose medical emergencies or prescribe treatment. "
            "If you or someone nearby has potentially life-threatening symptoms, call local emergency "
            "services immediately or go to the nearest emergency department."
        ),
    }


def build_doctor_patient_summary(patient: dict[str, Any]) -> dict[str, Any]:
    """
    Builds a structured summary strictly from patient-supplied fields.
    Never generates diagnoses, prescriptions, or unsupported clinical conclusions.
    """
    missing_fields: list[str] = []
    if not patient.get("age") and patient.get("age") != 0:
        missing_fields.append("Age")
    if not (patient.get("contact") or "").strip():
        missing_fields.append("Contact information")
    if not (patient.get("symptoms") or "").strip():
        missing_fields.append("Reported symptoms")
    if not (patient.get("symptom_duration") or "").strip():
        missing_fields.append("Symptom duration")
    if not (patient.get("allergies") or "").strip():
        missing_fields.append("Known allergies (unconfirmed)")
    if not (patient.get("medical_history") or "").strip():
        missing_fields.append("Relevant medical history (unconfirmed)")

    return {
        "patient_id": patient["id"],
        "patient_name": patient["name"],
        "ai_assisted_label": "AI-assisted summary — requires professional clinical verification",
        "based_only_on_patient_input": True,
        "structured_points": [
            f"Demographics: {patient['name']}, Age: {patient['age'] if patient.get('age') is not None else 'Not provided'}, Language: {patient['preferred_language']}",
            f"Reported Symptoms: {patient.get('symptoms') or 'Not provided'}",
            f"Reported Duration: {patient.get('symptom_duration') or 'Not provided'}",
            f"Reported Allergies: {patient.get('allergies') or 'Not provided / Unconfirmed'}",
            f"Reported Medical History: {patient.get('medical_history') or 'Not provided / Unconfirmed'}",
        ],
        "missing_or_uncertain_fields": missing_fields,
        "is_demo": bool(patient.get("is_demo", 1)),
    }


def answer_guidance_question(question: str) -> str:
    q = question.lower()
    if any(w in q for w in ["register", "registration", "sign up", "form"]):
        return GUIDANCE_TOPICS[0]["answer_en"]
    if any(w in q for w in ["appoint", "book", "slot", "schedule", "cancel"]):
        return GUIDANCE_TOPICS[1]["answer_en"]
    if any(w in q for w in ["department", "doctor", "specialist", "cardio", "pediatric", "ortho", "skin"]):
        return GUIDANCE_TOPICS[2]["answer_en"]
    if any(w in q for w in ["check-in", "check in", "arrive", "visit", "translate", "desk"]):
        return GUIDANCE_TOPICS[3]["answer_en"]
    return (
        "General Hospital Guidance (Not Medical Advice): MediVoice AI can help you register your details, "
        "book a demo appointment, check department options, or translate during your visit. "
        "For specific medical questions or symptoms, please speak with a qualified healthcare professional."
    )
