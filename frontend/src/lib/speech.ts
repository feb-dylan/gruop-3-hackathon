/** Blind-mode speech client: MyETSI local ASR/TTS endpoints (copied stack).
 *  Audio is sent as a raw body for transcription (never stored server-side);
 *  synthesis returns WAV blobs played through one Audio element by the caller. */
import { ApiError, type AnswerLanguage } from './api'

async function errorCode(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: { code?: string } }
    return body?.detail?.code ?? 'generic'
  } catch {
    return 'generic'
  }
}

export async function transcribeAudio(blob: Blob, language: AnswerLanguage): Promise<string> {
  const response = await fetch(`/api/speech/transcribe?language=${language}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': blob.type || 'audio/webm' },
    body: blob,
  })
  if (!response.ok) throw new ApiError(await errorCode(response))
  const body = (await response.json()) as { text: string }
  return body.text
}

export async function synthesizeSpeech(
  text: string,
  language: AnswerLanguage,
  signal?: AbortSignal,
): Promise<Blob> {
  const response = await fetch('/api/speech/synthesize', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, language }),
    signal,
  })
  if (!response.ok) throw new ApiError(await errorCode(response))
  return response.blob()
}

/** Split text into short speakable pieces (sentence ends; Burmese ။ or . ? !),
 *  merging tiny pieces — pattern from MyETSI's useReadAloud. */
export function splitForSpeech(text: string, maxChars = 200): string[] {
  const sentences = text
    .split(/(?<=[။.?!])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
  const out: string[] = []
  for (const sentence of sentences) {
    const last = out.length - 1
    if (last >= 0 && out[last].length + sentence.length + 1 <= maxChars && out[last].length < 40) {
      out[last] = `${out[last]} ${sentence}`
    } else {
      out.push(sentence)
    }
  }
  return out
}

export interface SpeechCapabilities {
  asr_my: boolean
  asr_en: boolean
  tts_my: boolean
  tts_en: boolean
}

export async function fetchSpeechCapabilities(): Promise<SpeechCapabilities> {
  const response = await fetch('/api/speech/capabilities', { credentials: 'include' })
  if (!response.ok) throw new ApiError(await errorCode(response))
  return (await response.json()) as SpeechCapabilities
}

let silentUrl: string | null = null

/** Play a 0.1 s silent WAV inside a user gesture (tap/click). Browsers only
 *  allow later async audio playback after such an "unlock" — the pattern
 *  MyETSI uses for spoken answers (useAnswerAudio.unlock). */
export function unlockAudio(audio: HTMLAudioElement): void {
  try {
    if (!silentUrl) {
      const sampleRate = 8000
      const frames = 800
      const buffer = new ArrayBuffer(44 + frames * 2)
      const view = new DataView(buffer)
      const writeString = (offset: number, s: string) => {
        for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i))
      }
      writeString(0, 'RIFF')
      view.setUint32(4, 36 + frames * 2, true)
      writeString(8, 'WAVE')
      writeString(12, 'fmt ')
      view.setUint32(16, 16, true)
      view.setUint16(20, 1, true)
      view.setUint16(22, 1, true)
      view.setUint32(24, sampleRate, true)
      view.setUint32(28, sampleRate * 2, true)
      view.setUint16(32, 2, true)
      view.setUint16(34, 16, true)
      writeString(36, 'data')
      view.setUint32(40, frames * 2, true)
      silentUrl = URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }))
    }
    audio.src = silentUrl
    void audio.play().catch(() => {})
  } catch {
    // Unlock is best-effort; playback will surface any real error.
  }
}
