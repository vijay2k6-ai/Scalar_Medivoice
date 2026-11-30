/**
 * Converts a recorded browser audio Blob (e.g. audio/webm;codecs=opus) into a
 * 16 kHz mono 16-bit PCM WAV Blob supported by Sarvam STT REST & WebSocket APIs.
 * Falls back to normalized audio/webm if Web Audio API is unavailable.
 */
export async function convertAudioBlobToWav(blob: Blob): Promise<Blob> {
  if (blob.type === 'audio/wav' || blob.type === 'audio/wave') {
    return blob
  }
  if (typeof window === 'undefined') {
    return normalizeWebmBlob(blob)
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioCtx || typeof OfflineAudioContext === 'undefined') {
    return normalizeWebmBlob(blob)
  }

  const ctx = new AudioCtx()
  try {
    const arrayBuffer = await blob.arrayBuffer()
    const decoded = await ctx.decodeAudioData(arrayBuffer)
    const targetSampleRate = 16000
    const frameCount = Math.max(1, Math.ceil(decoded.duration * targetSampleRate))
    const offline = new OfflineAudioContext(1, frameCount, targetSampleRate)
    const source = offline.createBufferSource()
    source.buffer = decoded
    source.connect(offline.destination)
    source.start(0)
    const rendered = await offline.startRendering()
    const samples = rendered.getChannelData(0)
    return encodePcm16Wav(samples, targetSampleRate)
  } catch {
    return normalizeWebmBlob(blob)
  } finally {
    await ctx.close().catch(() => {})
  }
}

function normalizeWebmBlob(blob: Blob): Blob {
  const baseMime = (blob.type || 'audio/webm').split(';')[0].trim() || 'audio/webm'
  return blob.type === baseMime ? blob : new Blob([blob], { type: baseMime })
}

function encodePcm16Wav(samples: Float32Array, sampleRate: number): Blob {
  const dataSize = samples.length * 2
  const buffer = new ArrayBuffer(44 + dataSize)
  const view = new DataView(buffer)

  writeAscii(view, 0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeAscii(view, 8, 'WAVE')
  writeAscii(view, 12, 'fmt ')
  view.setUint32(16, 16, true) // PCM chunk size
  view.setUint16(20, 1, true) // PCM format
  view.setUint16(22, 1, true) // Mono
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true) // Byte rate (sampleRate * channels * bytesPerSample)
  view.setUint16(32, 2, true) // Block align
  view.setUint16(34, 16, true) // Bits per sample
  writeAscii(view, 36, 'data')
  view.setUint32(40, dataSize, true)

  let offset = 44
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true)
    offset += 2
  }

  return new Blob([buffer], { type: 'audio/wav' })
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i += 1) {
    view.setUint8(offset + i, text.charCodeAt(i))
  }
}
