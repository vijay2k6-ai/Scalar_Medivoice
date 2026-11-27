import {
  ArrowLeftRight,
  Loader2,
  Mic,
  PlusCircle,
  Send,
  Square,
  User,
  Stethoscope,
  AlertCircle,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { AudioPlayerButton } from '../components/AudioPlayerButton'
import { useAudioRecorder } from '../hooks/useAudioRecorder'
import { api } from '../services/api'
import type { ConversationMessage, LanguageOption, SystemStatus } from '../types'

interface VoiceWorkspacePageProps {
  languages: LanguageOption[]
  status: SystemStatus | null
  activeConversationId: number | null
  onConversationChange: (id: number | null) => void
}

export function VoiceWorkspacePage({
  languages,
  status,
  activeConversationId,
  onConversationChange,
}: VoiceWorkspacePageProps) {
  const [patientLang, setPatientLang] = useState('hi-IN')
  const [doctorLang, setDoctorLang] = useState('en-IN')
  const [activeSpeaker, setActiveSpeaker] = useState<'patient' | 'doctor'>('patient')
  const [messages, setMessages] = useState<ConversationMessage[]>([])
  const [textInput, setTextInput] = useState('')
  const [processingState, setProcessingState] = useState<'idle' | 'processing' | 'speaking'>('idle')
  const [error, setError] = useState<string | null>(null)

  const recorder = useAudioRecorder()

  useEffect(() => {
    if (!activeConversationId) return
    let cancelled = false
    api
      .getConversation(activeConversationId)
      .then((res) => {
        if (cancelled) return
        setMessages(res.messages)
        setPatientLang(res.conversation.patient_language)
        setDoctorLang(res.conversation.doctor_language)
      })
      .catch(() => {
        // ignore if deleted
      })
    return () => {
      cancelled = true
    }
  }, [activeConversationId])

  const sourceLang = activeSpeaker === 'patient' ? patientLang : doctorLang
  const targetLang = activeSpeaker === 'patient' ? doctorLang : patientLang

  const playAutoResponse = (msg: ConversationMessage, useBrowserTts: boolean) => {
    if (msg.audio_base64) {
      setProcessingState('speaking')
      const audio = new Audio(`data:audio/wav;base64,${msg.audio_base64}`)
      audio.onended = () => setProcessingState('idle')
      audio.onerror = () => setProcessingState('idle')
      audio.play().catch(() => setProcessingState('idle'))
    } else if (useBrowserTts && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      setProcessingState('speaking')
      const utter = new SpeechSynthesisUtterance(msg.translated_text)
      utter.lang = msg.target_language
      utter.onend = () => setProcessingState('idle')
      utter.onerror = () => setProcessingState('idle')
      window.speechSynthesis.speak(utter)
    } else {
      setProcessingState('idle')
    }
  }

  const handleMicToggle = async () => {
    setError(null)
    if (recorder.isRecording) {
      const blob = await recorder.stopRecording()
      if (!blob) {
        setError('No audio recorded. Please try again or use text input.')
        return
      }
      setProcessingState('processing')
      try {
        const res = await api.voiceTurnAudio({
          audio: blob,
          speaker: activeSpeaker,
          source_language: sourceLang,
          target_language: targetLang,
          conversation_id: activeConversationId,
          generate_audio: true,
        })
        onConversationChange(res.message.conversation_id)
        setMessages((prev) => [...prev, res.message])
        playAutoResponse(res.message, res.use_browser_tts)
      } catch (err) {
        setProcessingState('idle')
        setError(err instanceof Error ? err.message : 'Voice processing failed.')
      }
    } else {
      await recorder.startRecording()
    }
  }

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!textInput.trim()) return
    setError(null)
    setProcessingState('processing')
    try {
      const res = await api.voiceTurnText({
        conversation_id: activeConversationId,
        speaker: activeSpeaker,
        text: textInput.trim(),
        source_language: sourceLang,
        target_language: targetLang,
        generate_audio: true,
      })
      onConversationChange(res.message.conversation_id)
      setMessages((prev) => [...prev, res.message])
      setTextInput('')
      playAutoResponse(res.message, res.use_browser_tts)
    } catch (err) {
      setProcessingState('idle')
      setError(err instanceof Error ? err.message : 'Translation failed.')
    }
  }

  const startNewSession = () => {
    onConversationChange(null)
    setMessages([])
    setError(null)
  }

  const getLangName = (code: string) =>
    languages.find((l) => l.code === code)?.name || code

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Two-Way Multilingual Voice Consultation
          </h2>
          <p className="text-sm text-slate-600">
            Select patient and doctor languages, choose who is speaking, and speak or type.
          </p>
        </div>
        <button
          type="button"
          onClick={startNewSession}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-teal-500 hover:text-teal-700 self-start"
        >
          <PlusCircle className="h-4 w-4" />
          <span>New Conversation</span>
        </button>
      </div>

      {/* Language & Speaker Control Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="grid gap-4 md:grid-cols-[1fr_auto_1fr] items-end">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
              Patient Preferred Language
            </label>
            <select
              value={patientLang}
              onChange={(e) => setPatientLang(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900"
            >
              {languages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name} ({l.native})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              setPatientLang(doctorLang)
              setDoctorLang(patientLang)
            }}
            aria-label="Swap patient and doctor languages"
            className="hidden md:inline-flex items-center justify-center rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-100"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
              Doctor Preferred Language
            </label>
            <select
              value={doctorLang}
              onChange={(e) => setDoctorLang(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900"
            >
              {languages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name} ({l.native})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Active Speaker Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Current Speaker:</span>
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setActiveSpeaker('patient')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                  activeSpeaker === 'patient'
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <User className="h-4 w-4" />
                <span>Patient ({getLangName(patientLang)})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSpeaker('doctor')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                  activeSpeaker === 'doctor'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <Stethoscope className="h-4 w-4" />
                <span>Doctor ({getLangName(doctorLang)})</span>
              </button>
            </div>
          </div>

          <span className="text-xs font-medium text-slate-500">
            {status?.active_mode === 'live'
              ? 'Live Sarvam AI (STT + Translate + TTS)'
              : 'Demo Mode (Simulated STT/Translation + Browser Speech)'}
          </span>
        </div>
      </div>

      {/* Prominent Voice Capture Panel */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col items-center text-center space-y-4">
        <div className="relative">
          {recorder.isRecording && (
            <span className="absolute inset-0 rounded-full bg-red-400 animate-pulse-ring" />
          )}
          <button
            type="button"
            onClick={handleMicToggle}
            disabled={processingState === 'processing'}
            className={`relative z-10 flex h-20 w-20 items-center justify-center rounded-full text-white shadow-md transition ${
              recorder.isRecording
                ? 'bg-red-600 hover:bg-red-700'
                : processingState === 'processing'
                  ? 'bg-slate-400 cursor-wait'
                  : 'bg-teal-600 hover:bg-teal-700'
            }`}
            aria-label={recorder.isRecording ? 'Stop recording' : 'Start speaking'}
          >
            {processingState === 'processing' ? (
              <Loader2 className="h-8 w-8 animate-spin" />
            ) : recorder.isRecording ? (
              <Square className="h-7 w-7" />
            ) : (
              <Mic className="h-8 w-8" />
            )}
          </button>
        </div>

        <div className="space-y-1">
          <p className="text-sm font-semibold text-slate-900">
            {recorder.isRecording
              ? `Listening (${recorder.durationSec}s)... Tap to stop & translate`
              : processingState === 'processing'
                ? 'Processing speech & translation...'
                : processingState === 'speaking'
                  ? 'Speaking translated audio...'
                  : `Tap microphone to speak as ${activeSpeaker === 'patient' ? 'Patient' : 'Doctor'}`}
          </p>
          <p className="text-xs text-slate-500">
            Translating {getLangName(sourceLang)} → {getLangName(targetLang)}
          </p>
        </div>

        {/* Text Input Fallback */}
        <form onSubmit={handleSendText} className="w-full max-w-2xl flex gap-2 pt-2">
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder={`Or type ${activeSpeaker} message in ${getLangName(sourceLang)}...`}
            className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
          />
          <button
            type="submit"
            disabled={!textInput.trim() || processingState === 'processing'}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            <span>Send</span>
          </button>
        </form>

        {/* Quick Sample Phrases for Instant Exploration */}
        <div className="w-full max-w-2xl flex flex-wrap items-center justify-center gap-2 pt-1">
          <span className="text-[11px] font-medium text-slate-400">Quick sample:</span>
          {(activeSpeaker === 'patient'
            ? [
                'मुझे कल से बुखार और सिरदर्द है।',
                'मुझे पेनिसिलिन से एलर्जी है।',
              ]
            : [
                'Please take a deep breath and tell me where it hurts.',
                'Are you currently taking any medications?',
              ]
          ).map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => setTextInput(sample)}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-600 hover:border-teal-400 hover:text-teal-700 transition"
            >
              {sample}
            </button>
          ))}
        </div>

        {(error || recorder.micError) && (
          <div className="w-full max-w-2xl flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-left text-sm text-red-800">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error || recorder.micError}</span>
          </div>
        )}
      </div>

      {/* Conversation Thread */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">
            Conversation Transcript & Translation
          </h3>
          {activeConversationId && (
            <span className="text-xs text-slate-500">Session #{activeConversationId}</span>
          )}
        </div>

        {messages.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">
            No messages yet. Tap the microphone or type a message above to start a bilingual
            consultation.
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((m) => {
              const isPatient = m.speaker === 'patient'
              return (
                <div
                  key={m.id}
                  className={`rounded-2xl border p-4 ${
                    isPatient
                      ? 'border-teal-200 bg-teal-50/40'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          isPatient
                            ? 'bg-teal-100 text-teal-800'
                            : 'bg-slate-900 text-white'
                        }`}
                      >
                        {isPatient ? (
                          <User className="h-3 w-3" />
                        ) : (
                          <Stethoscope className="h-3 w-3" />
                        )}
                        {isPatient ? 'Patient' : 'Doctor'}
                      </span>
                      <span className="text-xs text-slate-500">
                        {getLangName(m.source_language)} → {getLangName(m.target_language)}
                      </span>
                      {Boolean(m.is_demo) && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                          Demo
                        </span>
                      )}
                    </div>
                    <AudioPlayerButton
                      audioBase64={m.audio_base64}
                      text={m.translated_text}
                      languageCode={m.target_language}
                      label="Play Translation"
                      compact
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-white p-3 border border-slate-100">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1">
                        Original ({m.source_language})
                      </p>
                      <p className="text-sm text-slate-900">{m.original_text}</p>
                    </div>
                    <div className="rounded-xl bg-white p-3 border border-teal-100">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-600 mb-1">
                        Translated ({m.target_language})
                      </p>
                      <p className="text-sm font-medium text-slate-900">{m.translated_text}</p>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
