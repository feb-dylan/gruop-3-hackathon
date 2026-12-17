export type AnswerLanguage = 'my' | 'en'

export interface KnowledgeHit {
  source_file: string
  heading: string
  category: string
  language: string
  excerpt: string
  score: number
}

export interface AssessmentCategory {
  type: string
  indicators: string[]
  explanation: string
}

export interface Assessment {
  categories: AssessmentCategory[]
  other_possible_categories: string[]
}

export interface ChatResult {
  reply: string
  indicators: string[]
  suggestions: string[]
  urgent: boolean
  knowledge: KnowledgeHit[]
  assessment?: Assessment
  demo: boolean
}

export interface QuizData {
  language: AnswerLanguage
  categories: string[]
  questions: Record<string, string[]>
  safety_questions: string[]
}

export interface SafetyResult {
  safe_to_continue: boolean
  urgent: boolean
  messages: string[]
  notes: string[]
}

export interface ScenarioCard {
  id: string
  category: string
  text: string
}

export interface TriageResult {
  indicators: string[]
  next_steps: string[]
  followup: { category: string; question: string } | null
  assessment?: Assessment
}

export interface AssessResult {
  indicators: string[]
  next_steps: string[]
  assessment?: Assessment
}

export interface LegalDocSummary {
  id: string
  kind: 'document' | 'knowledge'
  title_en: string
  title_my: string
  jurisdiction: string
  category: string
  year: number | null
  source_name: string
  source_url: string
  summary_en: string
  summary_my: string
  verified: boolean
  demo: boolean
  score?: number
}

export interface LegalDocDetail extends LegalDocSummary {
  body_en: string
  body_my: string
}

export interface Scenario {
  id: string
  title_en: string
  title_my: string
  category: string
  summary_en: string
  summary_my: string
  next_steps_en: string
  next_steps_my: string
  source_name: string
  illustrative: number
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
  languages?: string
  availability?: string
  confidentiality?: string
  last_verified?: string
}

export interface HelpData {
  demo: boolean
  note?: string
  organisations: Organisation[]
}

export interface AppUser {
  id: number
  username: string
  display_name: string
  role: string
}

export interface SupportCase {
  id: number
  user_id: number | null
  username: string | null
  category: string
  summary: string
  preferred_contact: string
  urgency: string
  status: string
  admin_note: string
  ref_code: string
  consent_police: boolean
  consent_medical: boolean
  created_at: string
  updated_at: string
}

export interface CaseMessage {
  id: number
  sender: string
  body: string
  created_at: string
}

export interface CaseDetail extends SupportCase {
  details: Record<string, string | boolean>
  packet: string
  messages: CaseMessage[]
}

export interface Profile {
  language: AnswerLanguage
  region: string
  situation_category: string
  trusted_contact_name: string
  trusted_contact_phone: string
  discreet_default: boolean
  completed: boolean
}

export interface AuthResult {
  user: AppUser
  profile: Profile
}

export class ApiError extends Error {
  code: string
  constructor(code: string) {
    super(code)
    this.code = code
  }
}

async function parseError(response: Response): Promise<never> {
  let code = 'generic'
  try {
    const body = (await response.json()) as { detail?: { code?: string } }
    if (body?.detail?.code) code = body.detail.code
  } catch {
    // non-JSON error body
  }
  throw new ApiError(code)
}

async function getJson<T>(path: string, headers?: Record<string, string>): Promise<T> {
  const response = await fetch(path, { credentials: 'include', headers })
  if (!response.ok) return parseError(response)
  return (await response.json()) as T
}

async function request<T>(method: string, path: string, options: { body?: unknown } = {}): Promise<T> {
  const response = await fetch(path, {
    method,
    credentials: 'include',
    headers: options.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  })
  if (!response.ok) return parseError(response)
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

async function sendJson<T>(method: string, path: string, body: unknown, accessCode?: string): Promise<T> {  const response = await fetch(path, {
    method,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(accessCode ? { 'X-Case-Access': accessCode } : {}),
    },
    body: JSON.stringify(body),
  })
  if (!response.ok) return parseError(response)
  return (await response.json()) as T
}

export async function sendSupportChat(text: string, language: AnswerLanguage): Promise<ChatResult> {
  return sendJson<ChatResult>('POST', '/api/support/chat', { text, language })
}

export function fetchQuiz(language: AnswerLanguage): Promise<QuizData> {
  return getJson<QuizData>(`/api/support/quiz?language=${language}`)
}

export function assessQuiz(category: string, answers: string[], language: AnswerLanguage): Promise<AssessResult> {
  return sendJson<AssessResult>('POST', '/api/support/assess', { category, answers, language })
}

export function safetyCheck(answers: string[]): Promise<SafetyResult> {
  return sendJson<SafetyResult>('POST', '/api/support/safety-check', { answers })
}

export function fetchScenarioCards(language: AnswerLanguage): Promise<{ language: string; cards: ScenarioCard[] }> {
  return getJson(`/api/support/scenario-cards?language=${language}`)
}

export function submitTriage(body: {
  text?: string
  scenario_ids?: string[]
  known_categories?: string[]
  checker?: { password_shared?: boolean; location_forced?: boolean; safe_device?: boolean }
  language: AnswerLanguage
}): Promise<TriageResult> {
  return sendJson<TriageResult>('POST', '/api/support/triage', body)
}

export interface SafeStep {
  id: string
  title: string
  detail: string
  link: string | null
  action?: string
}

export function buildSafePlan(body: {
  indicators: string[]
  safety_messages?: string[]
  checker?: { password_shared?: boolean; location_forced?: boolean; safe_device?: boolean }
  language: AnswerLanguage
}): Promise<{ steps: SafeStep[] }> {
  return sendJson('POST', '/api/support/plan', body)
}

export function searchLegal(
  q: string,
  jurisdiction = '',
  category = '',
): Promise<LegalDocSummary[]> {
  const params = new URLSearchParams({ q })
  if (jurisdiction) params.set('jurisdiction', jurisdiction)
  if (category) params.set('category', category)
  return getJson<LegalDocSummary[]>(`/api/legal/search?${params.toString()}`)
}

export function fetchLegalDocument(id: string): Promise<LegalDocDetail> {
  return getJson<LegalDocDetail>(`/api/legal/documents/${encodeURIComponent(id)}`)
}

export function fetchLegalCategories(): Promise<{ category: string; jurisdiction: string; n: number }[]> {
  return getJson('/api/legal/categories')
}

export function fetchScenarios(): Promise<Scenario[]> {
  return getJson<Scenario[]>('/api/scenarios')
}

export function fetchHelp(): Promise<HelpData> {
  return getJson<HelpData>('/api/help')
}

export function register(username: string, password: string, displayName: string): Promise<AuthResult> {
  return sendJson<AuthResult>('POST', '/api/auth/register', {
    username,
    password,
    display_name: displayName,
  })
}

export function login(username: string, password: string): Promise<AuthResult> {
  return sendJson<AuthResult>('POST', '/api/auth/login', { username, password })
}

export async function logout(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
}

export function fetchMe(): Promise<AuthResult> {
  return getJson<AuthResult>('/api/auth/me')
}

export function updateProfile(profile: Partial<Profile> & { display_name?: string }): Promise<AuthResult> {
  return sendJson<AuthResult>('PUT', '/api/profiles/me', profile)
}

export function submitCase(body: {
  category: string
  summary: string
  preferred_contact?: string
  urgency: string
  consent: boolean
  consent_police?: boolean
  consent_medical?: boolean
  details?: Record<string, string | boolean>
}): Promise<{ id: number; ref_code: string; access_code: string; status: string }> {
  return sendJson('POST', '/api/cases', body)
}

export function fetchAdminCases(status = ''): Promise<SupportCase[]> {
  return getJson(`/api/admin/cases${status ? `?status=${status}` : ''}`)
}

export function fetchAdminCase(id: number): Promise<CaseDetail> {
  return getJson(`/api/admin/cases/${id}`)
}

export function updateAdminCase(
  id: number,
  body: { status: string; admin_note?: string },
): Promise<CaseDetail> {
  return sendJson('PATCH', `/api/admin/cases/${id}`, body)
}

export function fetchMyCases(): Promise<CaseDetail[]> {
  return getJson('/api/cases/mine')
}

export function fetchCaseByAccess(id: number, accessCode: string): Promise<CaseDetail> {
  return getJson(`/api/cases/${id}`, { 'X-Case-Access': accessCode })
}

export function replyToCase(id: number, body: string, accessCode?: string): Promise<CaseDetail> {
  return sendJson('POST', `/api/cases/${id}/messages`, { body }, accessCode)
}

export function helperReply(id: number, body: string): Promise<CaseDetail> {
  return sendJson('POST', `/api/admin/cases/${id}/messages`, { body })
}

export function preparePacket(id: number): Promise<{ packet: string; case: CaseDetail }> {
  return sendJson('POST', `/api/admin/cases/${id}/packet`, {})
}

export function sendFeedback(rating: 'up' | 'down', category = '', comment = ''): Promise<{ status: string }> {
  return sendJson('POST', '/api/feedback', { rating, category, comment })
}

export function deleteMyData(): Promise<{ status: string }> {
  return request('DELETE', '/api/profiles/me/data')
}

export function deleteMyAccount(password: string): Promise<{ status: string }> {
  return request('DELETE', '/api/profiles/me', { body: { password } })
}

export interface Helper {
  user_id: number
  display_name: string
  bio: string
  region: string
  languages: string
  status: string
  verified_at: string | null
  letter_name: string
}

export interface AdminHelper extends Helper {
  username: string
}

export function fetchHelpers(): Promise<Helper[]> {
  return getJson('/api/helpers')
}

export function applyHelper(body: {
  display_name: string
  bio: string
  region: string
  languages: string
}): Promise<{ status: string; note?: string }> {
  return sendJson('POST', '/api/helpers/apply', body)
}

export function fetchAdminHelpers(): Promise<AdminHelper[]> {
  return getJson('/api/admin/helpers')
}

export function setHelperStatus(userId: number, status: string): Promise<Helper> {
  return sendJson('PATCH', `/api/admin/helpers/${userId}`, { status })
}

export async function uploadHelperLetter(file: File): Promise<{ status: string; letter_name: string }> {
  const response = await fetch('/api/helpers/letter', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-File-Name': file.name },
    body: file,
  })
  if (!response.ok) return parseError(response)
  return (await response.json()) as { status: string; letter_name: string }
}

/** Current answer language from i18n (shared with the UI language in this prototype). */
export function answerLanguage(i18nLanguage: string): AnswerLanguage {
  return i18nLanguage === 'en' ? 'en' : 'my'
}
