import { Calendar, CheckCircle2, Clock, Mic, Square, XCircle, AlertCircle } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useAudioRecorder } from '../hooks/useAudioRecorder'
import { api } from '../services/api'
import type { Appointment, DepartmentSlotInfo } from '../types'

export function AppointmentsPage() {
  const [departments, setDepartments] = useState<DepartmentSlotInfo[]>([])
  const [bookedSlots, setBookedSlots] = useState<{ department: string; date: string; time: string }[]>([])
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [disclaimer, setDisclaimer] = useState('')

  const [patientName, setPatientName] = useState('')
  const [department, setDepartment] = useState('General Medicine')
  const [doctorName, setDoctorName] = useState('Dr. Meera Nair (Demo)')
  const [date, setDate] = useState('2026-11-29')
  const [time, setTime] = useState('')
  const [notes, setNotes] = useState('')
  const [voiceRequest, setVoiceRequest] = useState('')

  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const recorder = useAudioRecorder()

  const loadData = useCallback(async () => {
    try {
      const [slotsRes, apptsRes] = await Promise.all([
        api.getAppointmentSlots(),
        api.listAppointments(),
      ])
      setDepartments(slotsRes.departments)
      setBookedSlots(slotsRes.booked_slots)
      setDisclaimer(slotsRes.disclaimer)
      setAppointments(apptsRes.appointments)
      if (slotsRes.departments.length > 0) {
        setTime((prev) => prev || slotsRes.departments[0].slots[0] || '')
      }
    } catch {
      setError('Failed to load appointment slots.')
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    Promise.all([api.getAppointmentSlots(), api.listAppointments()])
      .then(([slotsRes, apptsRes]) => {
        if (cancelled) return
        setDepartments(slotsRes.departments)
        setBookedSlots(slotsRes.booked_slots)
        setDisclaimer(slotsRes.disclaimer)
        setAppointments(apptsRes.appointments)
        if (slotsRes.departments.length > 0) {
          setTime((prev) => prev || slotsRes.departments[0].slots[0] || '')
        }
      })
      .catch(() => {
        if (!cancelled) setError('Failed to load appointment slots.')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const selectedDeptObj = departments.find((d) => d.name === department)

  const handleDepartmentChange = (deptName: string) => {
    setDepartment(deptName)
    const dept = departments.find((d) => d.name === deptName)
    if (dept) {
      setDoctorName(dept.doctors[0] || 'Any Available Doctor')
      setTime(dept.slots[0] || '')
    }
  }

  const handleVoiceAssist = async () => {
    setError(null)
    if (recorder.isRecording) {
      const blob = await recorder.stopRecording()
      if (!blob) return
      setBusy(true)
      try {
        const res = await api.stt(blob, 'en-IN')
        setVoiceRequest(res.transcript)
        setNotes((prev) => (prev ? `${prev} | ${res.transcript}` : res.transcript))
        const lower = res.transcript.toLowerCase()
        for (const d of departments) {
          if (lower.includes(d.name.toLowerCase().split(' ')[0])) {
            handleDepartmentChange(d.name)
            break
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Voice capture failed.')
      } finally {
        setBusy(false)
      }
    } else {
      await recorder.startRecording()
    }
  }

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    if (!patientName.trim() || !department || !date || !time) {
      setError('Please enter patient name, department, date, and time slot.')
      return
    }
    setBusy(true)
    try {
      const res = await api.createAppointment({
        patient_name: patientName.trim(),
        department,
        doctor_name: doctorName,
        appointment_date: date,
        appointment_time: time,
        notes: notes.trim(),
      })
      setSuccess(
        `Demo appointment confirmed for ${res.appointment.patient_name} (${res.appointment.department} on ${res.appointment.appointment_date} at ${res.appointment.appointment_time}).`,
      )
      setPatientName('')
      setNotes('')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed.')
    } finally {
      setBusy(false)
    }
  }

  const handleCancel = async (id: number) => {
    setError(null)
    try {
      await api.cancelAppointment(id)
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not cancel booking.')
    }
  }

  const isSlotBooked = (slotTime: string) =>
    bookedSlots.some(
      (b) => b.department === department && b.date === date && b.time === slotTime,
    )

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Appointment Booking</h2>
        <p className="text-sm text-slate-600">
          Speak or type your appointment request, select a simulated slot, and manage demo bookings.
        </p>
      </div>

      {disclaimer && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-medium text-blue-900">
          {disclaimer}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Booking Form */}
        <form
          onSubmit={handleBook}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">Book Simulated Slot</h3>
            <button
              type="button"
              onClick={handleVoiceAssist}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-white transition ${
                recorder.isRecording ? 'bg-red-600' : 'bg-teal-600 hover:bg-teal-700'
              }`}
            >
              {recorder.isRecording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
              <span>{recorder.isRecording ? 'Stop Voice' : 'Voice Request'}</span>
            </button>
          </div>

          {voiceRequest && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700">
              Captured request: “{voiceRequest}”
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Patient Name *
            </label>
            <input
              type="text"
              required
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              placeholder="Enter patient name"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Department / Specialty
              </label>
              <select
                value={department}
                onChange={(e) => handleDepartmentChange(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
              >
                {departments.map((d) => (
                  <option key={d.name} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Preferred Doctor
              </label>
              <select
                value={doctorName}
                onChange={(e) => setDoctorName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
              >
                {(selectedDeptObj?.doctors || ['Any Available Doctor']).map((doc) => (
                  <option key={doc} value={doc}>
                    {doc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Preferred Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Simulated Available Slots
            </label>
            <div className="flex flex-wrap gap-2">
              {(selectedDeptObj?.slots || []).map((slot) => {
                const taken = isSlotBooked(slot)
                const selected = time === slot
                return (
                  <button
                    key={slot}
                    type="button"
                    disabled={taken}
                    onClick={() => setTime(slot)}
                    className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                      taken
                        ? 'border-slate-200 bg-slate-100 text-slate-400 line-through cursor-not-allowed'
                        : selected
                          ? 'border-teal-600 bg-teal-600 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:border-teal-500'
                    }`}
                  >
                    <Clock className="h-3 w-3" />
                    <span>{slot}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Reason / Notes (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Follow-up consultation"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
          >
            {busy ? 'Booking...' : 'Confirm Demo Appointment'}
          </button>
        </form>

        {/* Existing Bookings */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <h3 className="text-base font-semibold text-slate-900">
            Saved Demo Appointments ({appointments.length})
          </h3>
          <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
            {appointments.map((a) => (
              <div
                key={a.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-teal-600" />
                    <span className="text-sm font-semibold text-slate-900">{a.patient_name}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        a.status === 'confirmed'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {a.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 font-medium">
                    {a.department} • {a.doctor_name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {a.appointment_date} at {a.appointment_time}
                  </p>
                  {a.notes && <p className="text-xs text-slate-600 italic">{a.notes}</p>}
                </div>

                {a.status === 'confirmed' && (
                  <button
                    type="button"
                    onClick={() => handleCancel(a.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <span>Cancel</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
