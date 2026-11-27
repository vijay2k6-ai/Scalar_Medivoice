import { Volume2, Square } from 'lucide-react'
import { useRef, useState } from 'react'

interface AudioPlayerButtonProps {
  audioBase64?: string | null
  text: string
  languageCode: string
  label?: string
  compact?: boolean
}

export function AudioPlayerButton({
  audioBase64,
  text,
  languageCode,
  label = 'Play Audio',
  compact = false,
}: AudioPlayerButtonProps) {
  const [playing, setPlaying] = useState(false)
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

  const play = () => {
    if (playing) {
      stop()
      return
    }
    if (audioBase64) {
      const audio = new Audio(`data:audio/wav;base64,${audioBase64}`)
      audioRef.current = audio
      setPlaying(true)
      audio.onended = () => setPlaying(false)
      audio.onerror = () => setPlaying(false)
      audio.play().catch(() => setPlaying(false))
      return
    }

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

  return (
    <button
      type="button"
      onClick={play}
      aria-label={playing ? 'Stop audio playback' : label}
      className={`inline-flex items-center gap-1.5 rounded-lg border font-medium transition ${
        compact ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm'
      } ${
        playing
          ? 'border-teal-600 bg-teal-600 text-white'
          : 'border-slate-200 bg-white text-slate-700 hover:border-teal-500 hover:text-teal-700'
      }`}
    >
      {playing ? <Square className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
      <span>{playing ? 'Stop' : label}</span>
    </button>
  )
}
