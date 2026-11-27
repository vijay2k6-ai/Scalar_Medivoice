import { BookOpen, Info, Mic, Send, Square } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AudioPlayerButton } from '../components/AudioPlayerButton'
import { useAudioRecorder } from '../hooks/useAudioRecorder'
import { api } from '../services/api'
import type { GuidanceTopic, LanguageOption } from '../types'

interface GuidancePageProps {
  languages: LanguageOption[]
}

export function GuidancePage({ languages }: GuidancePageProps) {
  const [selectedLang, setSelectedLang] = useState('en-IN')
  const [topics, setTopics] = useState<GuidanceTopic[]>([])
  const [disclaimer, setDisclaimer] = useState('')
  const [question, setQuestion] = useState('')
  const [qaResult, setQaResult] = useState<{
    question: string
    answer: string
    audio_base64: string | null
    language_code: string
  } | null>(null)
  const [busy, setBusy] = useState(false)

  const recorder = useAudioRecorder()

  useEffect(() => {
    api
      .getGuidanceTopics(selectedLang)
      .then((res) => {
        setTopics(res.topics)
        setDisclaimer(res.disclaimer)
      })
      .catch(() => {})
  }, [selectedLang])

  const askQuestion = async (qText: string) => {
    if (!qText.trim()) return
    setBusy(true)
    try {
      const res = await api.askGuidance(qText.trim(), selectedLang, true)
      setQaResult({
        question: res.question,
        answer: res.answer,
        audio_base64: res.audio_base64,
        language_code: res.language_code,
      })
      setQuestion('')
    } finally {
      setBusy(false)
    }
  }

  const handleVoice = async () => {
    if (recorder.isRecording) {
      const blob = await recorder.stopRecording()
      if (!blob) return
      setBusy(true)
      try {
        const sttRes = await api.stt(blob, selectedLang)
        await askQuestion(sttRes.transcript)
      } finally {
        setBusy(false)
      }
    } else {
      await recorder.startRecording()
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Hospital Workflow Guidance</h2>
          <p className="text-sm text-slate-600">
            Simple explanations of registration, appointments, departments, and check-in.
          </p>
        </div>
        <select
          value={selectedLang}
          onChange={(e) => setSelectedLang(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium"
        >
          {languages.map((l) => (
            <option key={l.code} value={l.code}>
              {l.name} ({l.native})
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900">
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          {disclaimer ||
            'General hospital workflow guidance only — this is NOT medical advice or clinical diagnosis.'}
        </span>
      </div>

      {/* Ask a Question */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <h3 className="text-base font-semibold text-slate-900">
          Ask About Hospital Workflows (Voice or Text)
        </h3>
        <div className="flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            onClick={handleVoice}
            disabled={busy}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition ${
              recorder.isRecording ? 'bg-red-600' : 'bg-teal-600 hover:bg-teal-700'
            }`}
          >
            {recorder.isRecording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            <span>{recorder.isRecording ? 'Stop & Ask' : 'Ask by Voice'}</span>
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              askQuestion(question)
            }}
            className="flex-1 flex gap-2"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g., How do I check in or which department should I choose?"
              className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={!question.trim() || busy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span>Ask</span>
            </button>
          </form>
        </div>

        {qaResult && (
          <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-teal-800">Q: {qaResult.question}</p>
              <AudioPlayerButton
                audioBase64={qaResult.audio_base64}
                text={qaResult.answer}
                languageCode={qaResult.language_code}
                label="Listen"
                compact
              />
            </div>
            <p className="text-sm text-slate-900 leading-relaxed">{qaResult.answer}</p>
          </div>
        )}
      </div>

      {/* Common Workflow Topics */}
      <div className="grid gap-4 md:grid-cols-2">
        {topics.map((t) => (
          <div
            key={t.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-teal-50 p-2 text-teal-700">
                  <BookOpen className="h-4 w-4" />
                </span>
                <h4 className="text-base font-semibold text-slate-900">{t.title}</h4>
              </div>
              <AudioPlayerButton
                text={t.answer}
                languageCode={t.language_code}
                label="Listen"
                compact
              />
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">{t.answer}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
