import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Globe2,
  MessageSquareHeart,
  Mic,
  ShieldCheck,
  Stethoscope,
  UserPlus,
} from 'lucide-react'
import type { PageId, SystemStatus } from '../types'

interface WelcomePageProps {
  onNavigate: (page: PageId) => void
  status: SystemStatus | null
}

export function WelcomePage({ onNavigate, status }: WelcomePageProps) {
  const isDemo = status?.active_mode !== 'live'

  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl bg-slate-900 px-6 py-10 sm:px-10 sm:py-12 text-white shadow-lg">
        <div className="max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-teal-500/15 border border-teal-400/30 px-3.5 py-1 text-xs font-medium text-teal-200">
            <Globe2 className="h-3.5 w-3.5" />
            <span>Multilingual Healthcare Communication Platform</span>
            <span className="mx-1 text-slate-500">•</span>
            <span>{isDemo ? 'Demo Mode Active' : 'Live Sarvam AI Active'}</span>
          </div>

          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white">
            Every Language Deserves Healthcare.
          </h2>
          <p className="text-base sm:text-lg text-slate-300 leading-relaxed">
            MediVoice AI bridges language barriers between patients and clinicians with two-way
            voice translation, guided registration, appointment booking, emergency assistance, and
            structured doctor summaries.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('voice')}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-teal-400 transition"
            >
              <Mic className="h-4 w-4" />
              <span>Start Two-Way Voice Consultation</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 border border-white/20 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20 transition"
            >
              <UserPlus className="h-4 w-4" />
              <span>Guided Patient Registration</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('emergency')}
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-500 transition"
            >
              <AlertTriangle className="h-4 w-4" />
              <span>Emergency Help</span>
            </button>
          </div>
        </div>
      </section>

      {/* Core Workflows Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-slate-900">Complete Care Workflows</h3>
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="text-sm font-medium text-teal-700 hover:text-teal-800"
          >
            Open Overview Dashboard →
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              id: 'voice' as PageId,
              title: 'Two-Way Voice Translation',
              desc: 'Patient and doctor speak in their own languages with STT, translation, and audio playback.',
              icon: MessageSquareHeart,
              accent: 'bg-teal-50 text-teal-700',
            },
            {
              id: 'register' as PageId,
              title: 'Voice Patient Registration',
              desc: 'Step-by-step intake for demographics, symptoms, duration, allergies, and medical history.',
              icon: UserPlus,
              accent: 'bg-blue-50 text-blue-700',
            },
            {
              id: 'appointments' as PageId,
              title: 'Appointment Booking',
              desc: 'Voice or text scheduling across departments with simulated slot availability.',
              icon: Calendar,
              accent: 'bg-emerald-50 text-emerald-700',
            },
            {
              id: 'emergency' as PageId,
              title: 'Emergency Communication',
              desc: 'Rapid symptom & allergy translation with urgent indicator highlights and safety guidance.',
              icon: AlertTriangle,
              accent: 'bg-red-50 text-red-700',
            },
            {
              id: 'guidance' as PageId,
              title: 'Hospital Guidance',
              desc: 'Multilingual answers on registration, check-in, departments, and clinic workflows.',
              icon: BookOpen,
              accent: 'bg-amber-50 text-amber-700',
            },
            {
              id: 'doctor' as PageId,
              title: 'Doctor Dashboard',
              desc: 'Review structured patient summaries, missing info flags, and edit intake records.',
              icon: Stethoscope,
              accent: 'bg-slate-100 text-slate-800',
            },
          ].map((card) => {
            const Icon = card.icon
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onNavigate(card.id)}
                className="group text-left rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-teal-400 hover:shadow-md transition"
              >
                <div className="flex items-start justify-between">
                  <span className={`inline-flex rounded-xl p-2.5 ${card.accent}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-teal-600 group-hover:translate-x-0.5 transition" />
                </div>
                <h4 className="mt-4 text-base font-semibold text-slate-900">{card.title}</h4>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{card.desc}</p>
              </button>
            )
          })}
        </div>
      </section>

      {/* Transparency & Safety Footer Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="flex items-start gap-3">
          <ShieldCheck className="h-6 w-6 text-teal-600 shrink-0 mt-0.5" />
          <div className="text-sm text-slate-600 space-y-1">
            <p className="font-semibold text-slate-900">
              Transparent Demo & Live AI Architecture
            </p>
            <p>
              Works out-of-the-box in Demo Mode without API keys, and switches to Sarvam AI
              (STT, Translation, TTS) when <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">SARVAM_API_KEY</code> is configured on the backend.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full shrink-0">
          <CheckCircle2 className="h-4 w-4" />
          <span>SQLite Persistence Ready</span>
        </div>
      </section>
    </div>
  )
}
