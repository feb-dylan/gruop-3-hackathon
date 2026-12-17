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
