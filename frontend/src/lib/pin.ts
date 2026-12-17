/** Optional PIN lock for the Journal and Safety Plan (device-only).
 *
 * Honest limits: this is a deterrent lock-screen, not encryption. The PIN
 * hash (salted SHA-256) never leaves the device, and journal/safety data
 * already never leaves the device either — the PIN stops someone who picks
 * up the unlocked phone from casually opening those pages. Forgetting the
 * PIN means clearing site data resets it (and erases the local journal).
 */

const PIN_KEY = 'hershield.pin.v1'
const SESSION_KEY = 'hershield.pinUnlocked'

interface StoredPin {
  salt: string
  hash: string
}

async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function randomSalt(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export function hasPin(): boolean {
  try {
    return window.localStorage.getItem(PIN_KEY) !== null
  } catch {
    return false
  }
}

export async function setPin(pin: string): Promise<void> {
  const salt = randomSalt()
  const hash = await sha256Hex(`${salt}:${pin}`)
  const stored: StoredPin = { salt, hash }
  window.localStorage.setItem(PIN_KEY, JSON.stringify(stored))
}

export async function verifyPin(pin: string): Promise<boolean> {
  try {
    const raw = window.localStorage.getItem(PIN_KEY)
    if (!raw) return false
    const stored = JSON.parse(raw) as StoredPin
    const candidate = await sha256Hex(`${stored.salt}:${pin}`)
    return candidate === stored.hash
  } catch {
    return false
  }
}

export function clearPin(): void {
  try {
    window.localStorage.removeItem(PIN_KEY)
  } catch {
    // ignore
  }
  lockPin()
}

export function isUnlocked(): boolean {
  try {
    return window.sessionStorage.getItem(SESSION_KEY) === '1'
  } catch {
    return false
  }
}

export function unlockPin(): void {
  try {
    window.sessionStorage.setItem(SESSION_KEY, '1')
  } catch {
    // ignore
  }
}

export function lockPin(): void {
  try {
    window.sessionStorage.removeItem(SESSION_KEY)
  } catch {
    // ignore
  }
}

export function validPinFormat(pin: string): boolean {
  return /^\d{4,6}$/.test(pin)
}
