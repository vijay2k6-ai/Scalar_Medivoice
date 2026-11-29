import { Loader2, Square, Volume2 } from 'lucide-react'
import { useRef, useState } from 'react'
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
  const [cachedAudio, setCachedAudio] = useState<string | null>(null)
  const [ttsError, setTtsError] = useState<string | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const stop = () => {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
      audioRef.current = null
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    setPlaying(false)
  }

  const playBase64 = (b64: string) => {
    const audio = new Audio(`data:audio/wav;base64,${b64}`)
    audioRef.current = audio
    setPlaying(true)
    audio.onended = () => setPlaying(false)
    audio.onerror = () => setPlaying(false)
    audio.play().catch(() => setPlaying(false))
  }

  const playBrowserTts = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = languageCode
      utterance.onend = () => setPlaying(false)
      utterance.onerror = () => setPlaying(false)
      setPlaying(true)
      window.speechSynthesis.speak(utterance)
    }
  }

  const play = async () => {
    if (loading) return
    if (playing) {
      stop()
      return
    }
    setTtsError(null)
    const availableAudio = audioBase64 || cachedAudio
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
          setCachedAudio(res.audio_base64)
          playBase64(res.audio_base64)
        } else if (res.use_browser_tts) {
          playBrowserTts()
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
