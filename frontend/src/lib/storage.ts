/** Device-local persistence ONLY. Journal, contacts and the safety plan never
 *  leave this browser unless the user explicitly exports them. */

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export function save(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage full/blocked: the item still works for this visit only.
  }
}

export const STORAGE_KEYS = {
  safetyPlan: 'hershield.safetyPlan.v1',
  journal: 'hershield.journal.v1',
  digital: 'hershield.digital.v1',
} as const

/** Erase every HerShield key on this device (journal, safety plan, checker,
 *  saved steps/receipts…) plus journal media in IndexedDB. Exported files are
 *  not affected. Used by "Delete all my data". */
export function clearDeviceData(): void {
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith('hershield.')) window.localStorage.removeItem(key)
    }
    window.sessionStorage.removeItem('hershield.supportState.v1')
    window.sessionStorage.removeItem('hershield.pinUnlocked')
  } catch {
    // storage blocked: nothing to clear here
  }
  try {
    window.indexedDB.deleteDatabase('hershield-journal')
  } catch {
    // ignore
  }
}
