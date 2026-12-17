/**
 * Turns guidance text into speech through one audio element.
 * Adapted from MyETSI's services/guideVoice.ts.
 *
 * Short phrases repeat constantly ("Tap to talk. Press Enter to use it."), so each
 * is synthesized once (server + browser caches) and replayed from memory. A new
 * phrase cancels the previous one, and her spoken answer is paused while guidance
 * speaks ('hershield:guide-speaking' event) so two voices never talk at once.
 * Browsers block sound until a key press/tap: if the first phrase cannot play,
 * it speaks on the first gesture instead.
 */
import { ApiError } from '../lib/api'
import { synthesizeSpeech } from '../lib/speech'

export type GuideLanguage = 'my' | 'en'

const CACHE_LIMIT = 100
const cache = new Map<string, Blob>()
let audio: HTMLAudioElement | null = null
let controller: AbortController | null = null
let objectUrl: string | null = null
let retry: { text: string; language: GuideLanguage } | null = null
let unlockArmed = false
/** After a synthesis failure, skip new phrases briefly instead of firing on every Tab stop. */
let cooldownUntil = 0

function getAudio(): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null
  if (!audio) {
    audio = new Audio()
    audio.preload = 'auto'
  }
  return audio
}

export function stopGuideVoice(): void {
  controller?.abort()
  controller = null
  retry = null
  audio?.pause()
}

function remember(text: string, language: GuideLanguage, blob: Blob): void {
  cache.set(`${language}:${text}`, blob)
  if (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next().value
    if (oldest !== undefined) cache.delete(oldest)
  }
}

/** Sound was blocked before any interaction: speak the pending phrase on the first gesture. */
function armUnlock(): void {
  if (unlockArmed) return
  unlockArmed = true
  const onGesture = () => {
    document.removeEventListener('keydown', onGesture, true)
    document.removeEventListener('pointerdown', onGesture, true)
    unlockArmed = false
    const pending = retry
    retry = null
    if (pending) void play(pending.text, pending.language)
  }
  document.addEventListener('keydown', onGesture, true)
  document.addEventListener('pointerdown', onGesture, true)
}

async function playBlob(text: string, language: GuideLanguage, blob: Blob): Promise<void> {
  const element = getAudio()
  if (!element) return
  if (objectUrl) URL.revokeObjectURL(objectUrl)
  objectUrl = URL.createObjectURL(blob)
  element.src = objectUrl
  // Do not talk over a spoken answer: the support page stops its answer audio on this.
  window.dispatchEvent(new Event('hershield:guide-speaking'))
  try {
    await element.play()
    retry = null
  } catch {
    retry = { text, language }
    armUnlock()
  }
}

async function play(text: string, language: GuideLanguage): Promise<boolean> {
  const element = getAudio()
  if (!element) return false
  // A new phrase always replaces the old one, whether still being made or playing.
  controller?.abort()
  controller = null
  element.pause()

  let blob = cache.get(`${language}:${text}`)
  if (!blob) {
    if (Date.now() < cooldownUntil) return false
    const current = new AbortController()
    controller = current
    try {
      blob = await synthesizeSpeech(text, language, current.signal)
    } catch (err) {
      if (err instanceof ApiError) {
        // Rate-limited or voice unavailable: back off instead of retrying every Tab.
        cooldownUntil = Date.now() + 30_000
      }
      return false
    }
    if (current.signal.aborted) return false
    if (controller === current) controller = null
    remember(text, language, blob)
  }

  await playBlob(text, language, blob)
  return true
}

/** Speak one guidance phrase (fire and forget). */
export function speakGuide(text: string, language: GuideLanguage): void {
  const clean = text.trim()
  if (!clean) return
  void play(clean, language)
}

/** Speak and report success, so callers can fall back to a live-region announcement. */
export async function speakGuideNow(text: string, language: GuideLanguage): Promise<boolean> {
  const clean = text.trim()
  if (!clean) return false
  return play(clean, language)
}
