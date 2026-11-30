import { useCallback, useEffect, useRef, useState } from 'react'
import { convertAudioBlobToWav } from '../utils/audioWav'

export const MAX_RECORDING_SECONDS = 15

export function useAudioRecorder() {
  const [isRecording, setIsRecording] = useState(false)
  const [durationSec, setDurationSec] = useState(0)
  const [micError, setMicError] = useState<string | null>(null)
  const [micSupported] = useState<boolean>(
    () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia,
  )

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<number | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const cleanup = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
  }, [])

  useEffect(() => cleanup, [cleanup])

  const startRecording = useCallback(async (): Promise<boolean> => {
    setMicError(null)
    if (!micSupported) {
      setMicError('Microphone capture is not supported in this browser. Please use text input.')
      return false
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : ''
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
      chunksRef.current = []
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }
      mediaRecorderRef.current = recorder
      recorder.start()
      setIsRecording(true)
      setDurationSec(0)
      timerRef.current = window.setInterval(() => {
        setDurationSec((s) => (s >= MAX_RECORDING_SECONDS ? MAX_RECORDING_SECONDS : s + 1))
      }, 1000)
      return true
    } catch {
      setMicError(
        'Microphone permission denied or unavailable. You can use the text fallback below.',
      )
      cleanup()
      return false
    }
  }, [cleanup, micSupported])

  const stopRecording = useCallback((): Promise<Blob | null> => {
    return new Promise((resolve) => {
      const recorder = mediaRecorderRef.current
      if (!recorder || recorder.state === 'inactive') {
        setIsRecording(false)
        cleanup()
        resolve(null)
        return
      }
      recorder.onstop = async () => {
        const baseMime = (recorder.mimeType || 'audio/webm').split(';')[0].trim() || 'audio/webm'
        const rawBlob = new Blob(chunksRef.current, {
          type: baseMime,
        })
        setIsRecording(false)
        cleanup()
        if (rawBlob.size === 0) {
          resolve(null)
          return
        }
        const wavOrNormalized = await convertAudioBlobToWav(rawBlob)
        resolve(wavOrNormalized.size > 0 ? wavOrNormalized : null)
      }
      recorder.stop()
    })
  }, [cleanup])

  return {
    isRecording,
    durationSec,
    micError,
    micSupported,
    startRecording,
    stopRecording,
    clearMicError: () => setMicError(null),
  }
}
