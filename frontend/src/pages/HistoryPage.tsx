import { History, MessageSquareHeart, PlusCircle, Stethoscope, User } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AudioPlayerButton } from '../components/AudioPlayerButton'
import { api } from '../services/api'
import type { Conversation, ConversationMessage } from '../types'

interface HistoryPageProps {
  onOpenInVoice: (conversationId: number | null) => void
}

export function HistoryPage({ onOpenInVoice }: HistoryPageProps) {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [messages, setMessages] = useState<ConversationMessage[]>([])

  useEffect(() => {
    api.listConversations().then((res) => {
      setConversations(res.conversations)
      if (res.conversations.length > 0) {
        setSelectedId(res.conversations[0].id)
      }
    })
  }, [])

  useEffect(() => {
    if (selectedId !== null) {
      api.getConversation(selectedId).then((res) => setMessages(res.messages))
    }
  }, [selectedId])

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Conversation History</h2>
          <p className="text-sm text-slate-600">
            Review stored bilingual sessions, translations, timestamps, and replay audio.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenInVoice(null)}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 self-start"
        >
          <PlusCircle className="h-4 w-4" />
          <span>Start New Conversation</span>
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2 h-fit">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 px-2 pb-1">
            Saved Sessions ({conversations.length})
          </h3>
          {conversations.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedId(c.id)}
              className={`w-full text-left rounded-xl p-3 border transition ${
                selectedId === c.id
                  ? 'border-teal-600 bg-teal-50/70'
                  : 'border-slate-100 bg-slate-50 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-teal-600 shrink-0" />
                <span className="text-sm font-semibold text-slate-900 line-clamp-1">
                  {c.title}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {c.patient_language} ↔ {c.doctor_language} • {c.message_count ?? 0} messages
              </p>
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          {selectedId !== null ? (
            <>
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-base font-semibold text-slate-900">
                  Session #{selectedId} Messages
                </h3>
                <button
                  type="button"
                  onClick={() => onOpenInVoice(selectedId)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <MessageSquareHeart className="h-3.5 w-3.5" />
                  <span>Continue in Voice Workspace</span>
                </button>
              </div>

              {messages.length === 0 ? (
                <p className="text-sm text-slate-500">No messages in this conversation.</p>
              ) : (
                <div className="space-y-3">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                            {m.speaker === 'patient' ? (
                              <User className="h-3.5 w-3.5 text-teal-600" />
                            ) : (
                              <Stethoscope className="h-3.5 w-3.5 text-slate-700" />
                            )}
                            {m.speaker === 'patient' ? 'Patient' : 'Doctor'}
                          </span>
                          <span className="text-slate-500">
                            {m.source_language} → {m.target_language}
                          </span>
                          <span className="text-slate-400">
                            {new Date(m.created_at).toLocaleString()}
                          </span>
                        </div>
                        <AudioPlayerButton
                          audioBase64={m.audio_base64}
                          text={m.translated_text}
                          languageCode={m.target_language}
                          label="Replay"
                          compact
                        />
                      </div>
                      <p className="text-sm text-slate-800">
                        <span className="font-medium text-slate-500">Original: </span>
                        {m.original_text}
                      </p>
                      <p className="text-sm text-slate-900 font-medium">
                        <span className="font-medium text-teal-700">Translated: </span>
                        {m.translated_text}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-slate-500">Select a conversation to view messages.</p>
          )}
        </div>
      </div>
    </div>
  )
}
