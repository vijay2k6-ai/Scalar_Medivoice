import {
  AlertTriangle,
  Check,
  Edit3,
  History,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { api } from '../services/api'
import type { PageId, Patient, PatientSummary } from '../types'

interface DoctorDashboardPageProps {
  onNavigate: (page: PageId) => void
}

export function DoctorDashboardPage({ onNavigate }: DoctorDashboardPageProps) {
  const [patients, setPatients] = useState<Patient[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [summary, setSummary] = useState<PatientSummary | null>(null)
  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState({
    symptoms: '',
    symptom_duration: '',
    allergies: '',
    medical_history: '',
  })
  const [saving, setSaving] = useState(false)

  const refreshPatients = useCallback(async () => {
    const res = await api.listPatients()
    setPatients(res.patients)
    return res.patients
  }, [])

  useEffect(() => {
    let cancelled = false
    api.listPatients().then((res) => {
      if (cancelled) return
      setPatients(res.patients)
      if (res.patients.length > 0) {
        setSelectedId((prev) => prev ?? res.patients[0].id)
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (selectedId !== null) {
      api.getPatientSummary(selectedId).then((res) => {
        setSummary(res.summary)
        setEditForm({
          symptoms: res.patient.symptoms || '',
          symptom_duration: res.patient.symptom_duration || '',
          allergies: res.patient.allergies || '',
          medical_history: res.patient.medical_history || '',
        })
        setEditing(false)
      })
    }
  }, [selectedId])

  const selectedPatient = patients.find((p) => p.id === selectedId) || null

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedPatient) return
    setSaving(true)
    try {
      await api.updatePatient(selectedPatient.id, editForm)
      await refreshPatients()
      const refreshed = await api.getPatientSummary(selectedPatient.id)
      setSummary(refreshed.summary)
      setEditing(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Doctor Dashboard & Patient Summaries</h2>
          <p className="text-sm text-slate-600">
            Review patient-supplied intake records, original vs translated statements, and missing
            information.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('history')}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-teal-500 self-start"
        >
          <History className="h-4 w-4" />
          <span>View Conversation History</span>
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        {/* Patient List */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2 h-fit">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 px-2 pb-1">
            Registered Demo Patients ({patients.length})
          </h3>
          {patients.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedId(p.id)}
              className={`w-full text-left rounded-xl p-3 border transition ${
                selectedId === p.id
                  ? 'border-teal-600 bg-teal-50/70'
                  : 'border-slate-100 bg-slate-50 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900">{p.name}</span>
                <span className="text-[11px] font-medium text-slate-500">
                  {p.preferred_language}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600 line-clamp-1">
                {p.symptoms || 'No symptoms recorded'}
              </p>
            </button>
          ))}
        </div>

        {/* Selected Patient Summary */}
        {selectedPatient && summary ? (
          <div className="space-y-5">
            {/* AI-Assisted Verification Notice */}
            <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900">
              <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">{summary.ai_assisted_label}</p>
                <p>
                  Summary is generated strictly from patient-supplied fields. No automated
                  diagnoses or prescriptions are produced.
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="rounded-xl bg-slate-900 p-2.5 text-white">
                    <Stethoscope className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">{selectedPatient.name}</h3>
                    <p className="text-xs text-slate-500">
                      Age: {selectedPatient.age ?? 'Not provided'} • Language:{' '}
                      {selectedPatient.preferred_language} • Contact:{' '}
                      {selectedPatient.contact || 'Not provided'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditing((e) => !e)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-500"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>{editing ? 'Cancel Edit' : 'Edit Intake Record'}</span>
                </button>
              </div>

              {summary.missing_or_uncertain_fields.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold">Missing / Unconfirmed Information: </span>
                    <span>{summary.missing_or_uncertain_fields.join(', ')}</span>
                  </div>
                </div>
              )}

              {editing ? (
                <form onSubmit={handleSaveEdit} className="space-y-3 border-t border-slate-100 pt-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Symptoms
                    </label>
                    <textarea
                      rows={2}
                      value={editForm.symptoms}
                      onChange={(e) => setEditForm({ ...editForm, symptoms: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Duration
                      </label>
                      <input
                        type="text"
                        value={editForm.symptom_duration}
                        onChange={(e) =>
                          setEditForm({ ...editForm, symptom_duration: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Allergies
                      </label>
                      <input
                        type="text"
                        value={editForm.allergies}
                        onChange={(e) => setEditForm({ ...editForm, allergies: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Medical History
                    </label>
                    <textarea
                      rows={2}
                      value={editForm.medical_history}
                      onChange={(e) =>
                        setEditForm({ ...editForm, medical_history: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
                  >
                    <Check className="h-4 w-4" />
                    <span>{saving ? 'Saving...' : 'Save Corrections'}</span>
                  </button>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                      Structured Intake Summary
                    </h4>
                    <ul className="space-y-1.5 text-sm text-slate-800">
                      {summary.structured_points.map((pt, idx) => (
                        <li key={idx}>• {pt}</li>
                      ))}
                    </ul>
                  </div>

                  {(selectedPatient.original_statement || selectedPatient.translated_statement) && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-slate-200 p-3.5">
                        <p className="text-[11px] font-semibold uppercase text-slate-400 mb-1">
                          Original Patient Statement ({selectedPatient.preferred_language})
                        </p>
                        <p className="text-sm text-slate-900">
                          {selectedPatient.original_statement || '—'}
                        </p>
                      </div>
                      <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-3.5">
                        <p className="text-[11px] font-semibold uppercase text-teal-700 mb-1">
                          Translated Statement
                        </p>
                        <p className="text-sm text-slate-900">
                          {selectedPatient.translated_statement || '—'}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Select a patient to view their intake summary.
          </div>
        )}
      </div>
    </div>
  )
}
