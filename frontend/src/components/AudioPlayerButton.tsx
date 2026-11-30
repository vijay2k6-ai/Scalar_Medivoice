import { Loader2, Square, Volume2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../services/api'

interface AudioPlayerButtonProps {
  audioBase64?: string | null
  text: string
  languageCode: string
  label?: string
  compact?: boolean
  isLiveMode?: boolean
  onRequireLiveConfirm?: () => Promise<boolean>
}

function base64ToWavObjectUrl(base64: string): string {
  const binary = window.atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  const blob = new Blob([bytes], { type: 'audio/wav' })
  return URL.createObjectURL(blob)
}

function selectSpeechVoice(languageCode: string): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null
  const voices = window.speechSynthesis.getVoices()
  if (!voices.length) return null
  const target = languageCode.toLowerCase()
  const prefix = target.split('-')[0]
  return (
    voices.find((v) => v.lang.toLowerCase() === target) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(`${prefix}-`)) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ||
    null
  )
}

export function AudioPlayerButton({
  audioBase64,
  text,
  languageCode,
  label = 'Play Audio',
  compact = false,
  isLiveMode = false,
  onRequireLiveConfirm,
}: AudioPlayerButtonProps) {
  const [playing, setPlaying] = useState(false)
  const [loading, setLoading] = useState(false)
  const [cachedAudio, setCachedAudio] = useState<{ key: string; b64: string } | null>(null)
  const [ttsError, setTtsError] = useState<string | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const objectUrlRef = useRef<string | null>(null)
  const cacheKey = `${languageCode}::${text}`

  const revokeObjectUrl = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = null
    }
  }

  const stop = () => {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
      audioRef.current = null
    }
    revokeObjectUrl()
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    setPlaying(false)
  }

  useEffect(() => () => stop(), [])

  const playBase64 = (b64: string) => {
    stop()
    try {
      const url = base64ToWavObjectUrl(b64)
      objectUrlRef.current = url
      const audio = new Audio(url)
      audioRef.current = audio
      setPlaying(true)
      audio.onended = () => {
        revokeObjectUrl()
        setPlaying(false)
      }
      audio.onerror = () => {
        revokeObjectUrl()
        setPlaying(false)
        setTtsError('Unable to decode generated WAV audio.')
      }
      audio.play().catch(() => {
        revokeObjectUrl()
        setPlaying(false)
        setTtsError('Browser blocked audio playback. Please try again.')
      })
    } catch {
      setPlaying(false)
      setTtsError('Invalid audio data received.')
    }
  }

  const playBrowserTts = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setTtsError('Browser speech synthesis is not supported in this browser.')
      return
    }
    stop()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = languageCode
    const matchedVoice = selectSpeechVoice(languageCode)
    if (matchedVoice) {
      utterance.voice = matchedVoice
    }
    utterance.onend = () => setPlaying(false)
    utterance.onerror = () => {
      setPlaying(false)
      setTtsError(`Browser voice for ${languageCode} is unavailable on this device.`)
    }
    setPlaying(true)
    window.speechSynthesis.speak(utterance)
  }

  const play = async () => {
    if (loading) return
    if (playing) {
      stop()
      return
    }
    setTtsError(null)
    const availableAudio = audioBase64 || (cachedAudio?.key === cacheKey ? cachedAudio.b64 : null)
    if (availableAudio) {
      playBase64(availableAudio)
      return
    }

    if (isLiveMode) {
      if (text.length > 300) {
        setTtsError('TTS limited to 300 characters in Live Mode.')
        return
      }
      if (onRequireLiveConfirm) {
        const confirmed = await onRequireLiveConfirm()
        if (!confirmed) return
      }
      setLoading(true)
      try {
        const res = await api.tts(text, languageCode)
        if (res.audio_base64) {
          setCachedAudio({ key: cacheKey, b64: res.audio_base64 })
          playBase64(res.audio_base64)
        } else if (res.use_browser_tts) {
          playBrowserTts()
        } else {
          setTtsError('Sarvam TTS returned no audio.')
        }
      } catch (err) {
        setTtsError(err instanceof Error ? err.message : 'Audio generation failed.')
      } finally {
        setLoading(false)
      }
      return
    }

    playBrowserTts()
  }

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={play}
        disabled={loading}
        aria-label={playing ? 'Stop audio playback' : label}
        className={`inline-flex items-center gap-1.5 rounded-lg border font-medium transition disabled:opacity-60 ${
          compact ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm'
        } ${
          playing
            ? 'border-teal-600 bg-teal-600 text-white'
            : 'border-slate-200 bg-white text-slate-700 hover:border-teal-500 hover:text-teal-700'
        }`}
      >
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : playing ? (
          <Square className="h-3.5 w-3.5" />
        ) : (
          <Volume2 className="h-3.5 w-3.5" />
        )}
        <span>{loading ? 'Generating...' : playing ? 'Stop' : label}</span>
      </button>
      {ttsError && <span className="text-[11px] text-red-600">{ttsError}</span>}
    </div>
  )
}
