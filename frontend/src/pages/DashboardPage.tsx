import {
  AlertTriangle,
  Calendar,
  History,
  MessageSquareHeart,
  Stethoscope,
  UserPlus,
  Users,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../services/api'
import type { Appointment, Conversation, PageId, Patient, SystemStatus } from '../types'

interface DashboardPageProps {
  onNavigate: (page: PageId) => void
  status: SystemStatus | null
}

export function DashboardPage({ onNavigate, status }: DashboardPageProps) {
  const [patients, setPatients] = useState<Patient[]>([])
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([api.listPatients(), api.listAppointments(), api.listConversations()])
      .then(([p, a, c]) => {
        setPatients(p.patients)
        setAppointments(a.appointments)
        setConversations(c.conversations)
      })
      .finally(() => setLoading(false))
  }, [])

  const confirmedAppts = appointments.filter((a) => a.status === 'confirmed')

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Care Operations Dashboard</h2>
          <p className="text-sm text-slate-600">
            Overview of registered demo patients, simulated appointments, and voice sessions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('voice')}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 transition self-start"
        >
          <MessageSquareHeart className="h-4 w-4" />
          <span>New Voice Consultation</span>
        </button>
      </div>

      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Registered Patients</span>
            <Users className="h-4 w-4 text-teal-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {loading ? '—' : patients.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Stored in SQLite</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Confirmed Appointments</span>
            <Calendar className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {loading ? '—' : confirmedAppts.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Simulated clinic slots</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Voice Conversations</span>
            <History className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {loading ? '—' : conversations.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Saved multilingual logs</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>AI Processing Mode</span>
            <Stethoscope className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-xl font-bold text-slate-900">
            {status?.active_mode === 'live' ? 'Live Sarvam AI' : 'Demo Mode'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {status?.sarvam_configured ? 'API key detected' : 'No API key required'}
          </p>
        </div>
      </div>

      {/* Quick Action Bar */}
      <div className="grid gap-4 md:grid-cols-3">
        <button
          type="button"
          onClick={() => onNavigate('register')}
          className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left hover:border-teal-400 transition"
        >
          <span className="rounded-xl bg-teal-50 p-2.5 text-teal-700">
            <UserPlus className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900">Register a Patient</p>
            <p className="text-xs text-slate-500">Guided voice or text intake</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('doctor')}
          className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left hover:border-teal-400 transition"
        >
          <span className="rounded-xl bg-blue-50 p-2.5 text-blue-700">
            <Stethoscope className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900">Doctor Review</p>
            <p className="text-xs text-slate-500">View AI-assisted patient summaries</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('emergency')}
          className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50/70 p-4 text-left hover:border-red-400 transition"
        >
          <span className="rounded-xl bg-red-100 p-2.5 text-red-700">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-red-900">Emergency Assistance</p>
            <p className="text-xs text-red-700">Rapid translation & safety info</p>
          </div>
        </button>
      </div>

      {/* Recent Patients & Appointments */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-slate-900">Recent Patients</h3>
            <button
              type="button"
              onClick={() => onNavigate('doctor')}
              className="text-xs font-medium text-teal-700 hover:underline"
            >
              Open Doctor Dashboard
            </button>
          </div>
          <div className="space-y-3">
            {patients.slice(0, 4).map((p) => (
              <div
                key={p.id}
                className="flex items-start justify-between rounded-xl border border-slate-100 bg-slate-50 p-3"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">{p.name}</p>
                  <p className="text-xs text-slate-600 line-clamp-1">
                    {p.symptoms || 'No symptoms recorded'}
                  </p>
                </div>
                <span className="rounded-full bg-white border border-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                  {p.preferred_language}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-slate-900">Upcoming Demo Appointments</h3>
            <button
              type="button"
              onClick={() => onNavigate('appointments')}
              className="text-xs font-medium text-teal-700 hover:underline"
            >
              Manage Appointments
            </button>
          </div>
          <div className="space-y-3">
            {appointments.slice(0, 4).map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {a.patient_name} — {a.department}
                  </p>
                  <p className="text-xs text-slate-600">
                    {a.appointment_date} at {a.appointment_time} • {a.doctor_name}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    a.status === 'confirmed'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {a.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
