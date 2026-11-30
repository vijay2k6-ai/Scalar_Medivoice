import type {
  AppSettings,
  Appointment,
  Conversation,
  ConversationMessage,
  DepartmentSlotInfo,
  EmergencyReportResponse,
  GuidanceTopic,
  LanguageOption,
  Patient,
  PatientSummary,
  SystemStatus,
} from '../types'

const BASE_URL = import.meta.env.VITE_BACKEND_URL || ''

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, options)
  if (!res.ok) {
    let message = `Request failed (${res.status})`
    try {
      const err = await res.json()
      if (typeof err.detail === 'string') message = err.detail
      else if (typeof err.error === 'string') message = err.error
    } catch {
      // ignore json parse error
    }
    throw new Error(message)
  }
  return res.json() as Promise<T>
}

export const api = {
  getStatus: () => request<SystemStatus>('/api/status'),
  getLanguages: () => request<{ languages: LanguageOption[] }>('/api/languages'),
  getSettings: () =>
    request<{ settings: AppSettings; sarvam_configured: boolean; active_mode: string }>(
      '/api/settings',
    ),
  updateSettings: (payload: Partial<AppSettings>) =>
    request<{ settings: AppSettings; sarvam_configured: boolean; active_mode: string }>(
      '/api/settings',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
    ),

  // Voice & Translation
  stt: (audioBlob: Blob, languageCode?: string) => {
    const form = new FormData()
    const ext = audioBlob.type.includes('wav') ? 'wav' : 'webm'
    form.append('audio', audioBlob, `recording.${ext}`)
    if (languageCode) form.append('language_code', languageCode)
    return request<{
      transcript: string
      language_code: string
      mode: string
      is_demo: boolean
      note?: string
    }>('/api/voice/stt', { method: 'POST', body: form })
  },

  translate: (text: string, source_language_code: string, target_language_code: string) =>
    request<{ translated_text: string; mode: string; is_demo: boolean; demo_note?: string }>(
      '/api/voice/translate',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, source_language_code, target_language_code }),
      },
    ),

  tts: (text: string, language_code: string) =>
    request<{
      audio_base64: string | null
      use_browser_tts: boolean
      mode: string
      is_demo: boolean
    }>('/api/voice/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, language_code }),
    }),

  voiceTurnText: (payload: {
    conversation_id?: number | null
    speaker: 'patient' | 'doctor'
    text: string
    source_language: string
    target_language: string
    generate_audio?: boolean
  }) =>
    request<{
      message: ConversationMessage
      use_browser_tts: boolean
      mode: string
      is_demo: boolean
      demo_note?: string
      translation_error?: string | null
    }>('/api/voice/turn-text', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  voiceTurnAudio: (payload: {
    audio: Blob
    speaker: 'patient' | 'doctor'
    source_language: string
    target_language: string
    conversation_id?: number | null
    generate_audio?: boolean
    duration_seconds?: number
  }) => {
    const form = new FormData()
    const ext = payload.audio.type.includes('wav') ? 'wav' : 'webm'
    form.append('audio', payload.audio, `recording.${ext}`)
    form.append('speaker', payload.speaker)
    form.append('source_language', payload.source_language)
    form.append('target_language', payload.target_language)
    if (payload.conversation_id) {
      form.append('conversation_id', String(payload.conversation_id))
    }
    form.append('generate_audio', String(payload.generate_audio ?? false))
    if (payload.duration_seconds !== undefined) {
      form.append('duration_seconds', String(payload.duration_seconds))
    }
    return request<{
      message: ConversationMessage
      use_browser_tts: boolean
      mode: string
      is_demo: boolean
      demo_note?: string
      stt_note?: string
      translation_error?: string | null
    }>('/api/voice/turn-audio', { method: 'POST', body: form })
  },

  // Patients
  listPatients: () => request<{ patients: Patient[] }>('/api/patients'),
  createPatient: (payload: Partial<Patient> & { name: string }) =>
    request<{ patient: Patient }>('/api/patients', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  updatePatient: (id: number, payload: Partial<Patient>) =>
    request<{ patient: Patient }>(`/api/patients/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  extractRegistrationStep: (step_field: string, user_input: string, source_language: string) =>
    request<{
      value: string | number | null
      needs_followup: boolean
      followup_prompt: string | null
      original_input: string
      translated_english: string
    }>('/api/patients/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ step_field, user_input, source_language }),
    }),
  getPatientSummary: (id: number) =>
    request<{ summary: PatientSummary; patient: Patient }>(`/api/patients/${id}/summary`),

  // Appointments
  getAppointmentSlots: () =>
    request<{
      simulated_availability: boolean
      disclaimer: string
      departments: DepartmentSlotInfo[]
      booked_slots: { department: string; date: string; time: string }[]
    }>('/api/appointments/slots'),
  listAppointments: () => request<{ appointments: Appointment[] }>('/api/appointments'),
  createAppointment: (payload: {
    patient_name: string
    department: string
    doctor_name: string
    appointment_date: string
    appointment_time: string
    notes?: string
  }) =>
    request<{ appointment: Appointment; simulated_booking: boolean }>('/api/appointments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  cancelAppointment: (id: number) =>
    request<{ appointment: Appointment }>(`/api/appointments/${id}/cancel`, {
      method: 'PATCH',
    }),

  // Conversations
  listConversations: () => request<{ conversations: Conversation[] }>('/api/conversations'),
  createConversation: (payload: {
    title?: string
    patient_language: string
    doctor_language: string
  }) =>
    request<{ conversation: Conversation }>('/api/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  getConversation: (id: number) =>
    request<{ conversation: Conversation; messages: ConversationMessage[] }>(
      `/api/conversations/${id}`,
    ),

  // Emergency
  reportEmergency: (payload: {
    symptoms_text: string
    source_language: string
    target_language: string
    known_allergies: string
    patient_name: string
  }) =>
    request<EmergencyReportResponse>('/api/emergency/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  // Guidance
  getGuidanceTopics: (language_code: string) =>
    request<{
      topics: GuidanceTopic[]
      disclaimer: string
      mode: string
      is_demo: boolean
    }>(`/api/guidance/topics?language_code=${encodeURIComponent(language_code)}`),
  askGuidance: (question: string, language_code: string, generate_audio = false) =>
    request<{
      question: string
      answer: string
      answer_english: string
      language_code: string
      audio_base64: string | null
      use_browser_tts: boolean
      disclaimer: string
      mode: string
      is_demo: boolean
    }>('/api/guidance/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, language_code, generate_audio }),
    }),
}
