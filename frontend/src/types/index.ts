export type PageId =
  | 'welcome'
  | 'dashboard'
  | 'voice'
  | 'register'
  | 'appointments'
  | 'emergency'
  | 'guidance'
  | 'doctor'
  | 'history'
  | 'settings'

export interface LanguageOption {
  code: string
  name: string
  native: string
  tts_speaker: string
}

export interface SystemStatus {
  app_name: string
  tagline: string
  active_mode: 'demo' | 'live'
  mode_preference: 'auto' | 'demo' | 'live'
  sarvam_configured: boolean
  is_demo: boolean
  wispr_flow: {
    integrated: boolean
    reason: string
  }
}

export interface AppSettings {
  mode_preference: 'auto' | 'demo' | 'live'
  default_patient_lang: string
  default_doctor_lang: string
  emergency_contact_number: string
  emergency_hospital_name: string
}

export interface ConversationMessage {
  id: number
  conversation_id: number
  speaker: 'patient' | 'doctor'
  original_text: string
  translated_text: string
  source_language: string
  target_language: string
  audio_base64?: string | null
  is_demo: boolean | number
  demo_note?: string | null
  created_at: string
}

export interface Conversation {
  id: number
  title: string
  patient_language: string
  doctor_language: string
  mode: string
  is_demo: boolean | number
  created_at: string
  updated_at: string
  message_count?: number
}

export interface Patient {
  id: number
  name: string
  age: number | null
  preferred_language: string
  contact: string
  symptoms: string
  symptom_duration: string
  allergies: string
  medical_history: string
  original_statement: string
  translated_statement: string
  is_demo: number
  created_at: string
  updated_at: string
}

export interface PatientSummary {
  patient_id: number
  patient_name: string
  ai_assisted_label: string
  based_only_on_patient_input: boolean
  structured_points: string[]
  missing_or_uncertain_fields: string[]
  is_demo: boolean
}

export interface DepartmentSlotInfo {
  name: string
  doctors: string[]
  slots: string[]
}

export interface Appointment {
  id: number
  patient_id: number | null
  patient_name: string
  department: string
  doctor_name: string
  appointment_date: string
  appointment_time: string
  notes: string
  status: 'confirmed' | 'cancelled'
  is_demo: number
  created_at: string
}

export interface EmergencyReportResponse {
  patient_name: string
  original_text: string
  translated_text: string
  source_language: string
  target_language: string
  known_allergies: string
  translated_allergies: string
  emergency_contact_number: string
  emergency_hospital_name: string
  translation_error: string | null
  urgent_indicators_detected: boolean
  matched_indicators: string[]
  has_allergies_noted: boolean
  safety_disclaimer: string
  mode: string
  is_demo: boolean
}

export interface GuidanceTopic {
  id: string
  title: string
  summary: string
  answer: string
  language_code: string
}
