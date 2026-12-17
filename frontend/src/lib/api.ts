export type AnswerLanguage = 'my' | 'en'

export interface ChatResult {
  reply: string
  indicators: string[]
  suggestions: string[]
  urgent: boolean
  demo: boolean
}

export interface LegalHit {
  source: string
  excerpt: string
  demo: boolean
}

export interface Organisation {
  id: string
  name: string
  name_my: string
  category: string
  region: string
  phone: string
  services: string
  verified: boolean
}

export interface HelpData {
  demo: boolean
  note?: string
  organisations: Organisation[]
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path)
  if (!response.ok) throw new Error(`Request failed: ${response.status}`)
  return (await response.json()) as T
}

export async function sendSupportChat(text: string, language: AnswerLanguage): Promise<ChatResult> {
  const response = await fetch('/api/support/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, language }),
  })
  if (!response.ok) throw new Error(`Request failed: ${response.status}`)
  return (await response.json()) as ChatResult
}

export function searchLegal(q: string): Promise<LegalHit[]> {
  return getJson<LegalHit[]>(`/api/legal/search?q=${encodeURIComponent(q)}`)
}

export function fetchHelp(): Promise<HelpData> {
  return getJson<HelpData>('/api/help')
}

/** Current answer language from i18n (shared with the UI language in this prototype). */
export function answerLanguage(i18nLanguage: string): AnswerLanguage {
  return i18nLanguage === 'en' ? 'en' : 'my'
}
