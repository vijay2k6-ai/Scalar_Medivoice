from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


ModePreference = Literal["auto", "demo", "live"]
SpeakerRole = Literal["patient", "doctor"]


class SettingsUpdate(BaseModel):
    mode_preference: Optional[ModePreference] = None
    default_patient_lang: Optional[str] = None
    default_doctor_lang: Optional[str] = None
    emergency_contact_number: Optional[str] = None
    emergency_hospital_name: Optional[str] = None


class TranslateRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=2000)
    source_language_code: str = Field(..., min_length=2, max_length=16)
    target_language_code: str = Field(..., min_length=2, max_length=16)


class TTSRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=2500)
    language_code: str = Field(..., min_length=2, max_length=16)
    speaker: Optional[str] = None


class VoiceTurnTextRequest(BaseModel):
    conversation_id: Optional[int] = None
    speaker: SpeakerRole = "patient"
    text: str = Field(..., min_length=1, max_length=2000)
    source_language: str = Field(..., min_length=2, max_length=16)
    target_language: str = Field(..., min_length=2, max_length=16)
    generate_audio: bool = True


class PatientCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    age: Optional[int] = Field(default=None, ge=0, le=130)
    preferred_language: str = Field(default="hi-IN", min_length=2, max_length=16)
    contact: str = Field(default="", max_length=120)
    symptoms: str = Field(default="", max_length=2000)
    symptom_duration: str = Field(default="", max_length=200)
    allergies: str = Field(default="", max_length=500)
    medical_history: str = Field(default="", max_length=2000)
    original_statement: str = Field(default="", max_length=2000)
    translated_statement: str = Field(default="", max_length=2000)


class PatientUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    age: Optional[int] = Field(default=None, ge=0, le=130)
    preferred_language: Optional[str] = Field(default=None, min_length=2, max_length=16)
    contact: Optional[str] = Field(default=None, max_length=120)
    symptoms: Optional[str] = Field(default=None, max_length=2000)
    symptom_duration: Optional[str] = Field(default=None, max_length=200)
    allergies: Optional[str] = Field(default=None, max_length=500)
    medical_history: Optional[str] = Field(default=None, max_length=2000)


class RegistrationExtractRequest(BaseModel):
    step_field: Literal[
        "name",
        "age",
        "preferred_language",
        "contact",
        "symptoms",
        "symptom_duration",
        "allergies",
        "medical_history",
    ]
    user_input: str = Field(..., min_length=1, max_length=2000)
    source_language: str = Field(default="en-IN", min_length=2, max_length=16)


class AppointmentCreate(BaseModel):
    patient_id: Optional[int] = None
    patient_name: str = Field(..., min_length=1, max_length=120)
    department: str = Field(..., min_length=1, max_length=120)
    doctor_name: str = Field(default="Any Available Doctor", max_length=120)
    appointment_date: str = Field(..., min_length=4, max_length=32)
    appointment_time: str = Field(..., min_length=2, max_length=32)
    notes: str = Field(default="", max_length=1000)


class ConversationCreate(BaseModel):
    title: Optional[str] = Field(default=None, max_length=200)
    patient_language: str = Field(default="hi-IN", min_length=2, max_length=16)
    doctor_language: str = Field(default="en-IN", min_length=2, max_length=16)


class ConversationMessageCreate(BaseModel):
    speaker: SpeakerRole
    original_text: str = Field(..., min_length=1, max_length=2000)
    translated_text: str = Field(..., min_length=1, max_length=2000)
    source_language: str
    target_language: str
    audio_base64: Optional[str] = None


class EmergencyReportRequest(BaseModel):
    symptoms_text: str = Field(..., min_length=1, max_length=2000)
    source_language: str = Field(default="hi-IN")
    target_language: str = Field(default="en-IN")
    known_allergies: str = Field(default="", max_length=500)
    patient_name: str = Field(default="", max_length=120)


class GuidanceAskRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=1000)
    language_code: str = Field(default="en-IN")
    generate_audio: bool = False


class ApiResponse(BaseModel):
    data: Any
    mode: str
    is_demo: bool
