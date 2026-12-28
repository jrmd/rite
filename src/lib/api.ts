import { isTrackId } from '../types/curriculum'
import type { ProgressState } from './progress'

export interface LocalHealth {
  ok: boolean
  mode?: 'local'
  bloodVersion?: string
  challengeCount?: number
}

export interface VerifyStepResult {
  label: string
  ok: boolean
  durationMs: number | null
  detail?: string
}

export interface SubmissionRecord {
  id: string
  lessonId: string
  passed: boolean
  durationMs: number
  sourceHash: string
  output: string
  source?: 'cli' | 'browser'
  command?: string
  cliVersion?: string
  steps: VerifyStepResult[]
  createdAt: string
}

export interface RemoteProgress extends ProgressState {
  submissions: SubmissionRecord[]
  updatedAt: string | null
}

export interface VerifySnippetResult {
  ok: boolean
  passed: boolean
  lessonId?: string
  durationMs: number
  sourceHash?: string
  bloodVersion?: string
  output: string
  steps: VerifyStepResult[]
  submission?: SubmissionRecord
  progress?: RemoteProgress
  error?: string
}

export interface ScaffoldResult {
  ok: boolean
  created: boolean
  lessonId: string
  folder: string
  dir: string
  file: string
  progress?: RemoteProgress
}

export type SyncEventPayload =
  | { type: 'connected'; mode?: 'local'; bloodVersion?: string; timestamp: string }
  | { type: 'progress'; progress: RemoteProgress; timestamp: string }
  | {
      type: 'submission'
      submission: SubmissionRecord
      progress?: RemoteProgress
      newlySolved?: boolean
      timestamp: string
    }

export class ApiError extends Error {
  status: number
  code?: string

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export const LOCAL_TOKEN_KEY = 'blood-academy-local-token'

const EMPTY_REMOTE_PROGRESS: RemoteProgress = {
  completedLessons: [],
  passedQuizzes: [],
  solvedChallenges: [],
  bookmarks: [],
  lastLessonId: null,
  enrolledTrack: null,
  xp: 0,
  submissions: [],
  updatedAt: null,
}

export function getLocalToken(): string | null {
  if (typeof window === 'undefined') return null
  try {
    const token = localStorage.getItem(LOCAL_TOKEN_KEY)
    return token && token.trim().length > 0 ? token.trim() : null
  } catch {
    return null
  }
}

function setLocalToken(token: string | null | undefined): void {
  if (typeof window === 'undefined') return
  try {
    if (token && token.trim().length > 0) {
      localStorage.setItem(LOCAL_TOKEN_KEY, token.trim())
    } else {
      localStorage.removeItem(LOCAL_TOKEN_KEY)
    }
  } catch {
    // ignore storage quota errors
  }
}

export function clearLocalToken(): void {
  setLocalToken(null)
}

/**
 * Captures ?token=... when opened via `blood-academy open`, saves it as a
 * localStorage fallback alongside the HttpOnly ba_local_token cookie, and
 * scrubs the query param from the address bar.
 */
export function captureTokenFromUrl(): string | null {
  if (typeof window === 'undefined') return null
  try {
    const url = new URL(window.location.href)
    const token = url.searchParams.get('token')
    if (!token || !token.trim()) return getLocalToken()
    const clean = token.trim()
    setLocalToken(clean)
    url.searchParams.delete('token')
    const nextSearch = url.searchParams.toString()
    const nextUrl = `${url.pathname}${nextSearch ? `?${nextSearch}` : ''}${url.hash}`
    window.history.replaceState(window.history.state, '', nextUrl)
    return clean
  } catch {
    return getLocalToken()
  }
}

// Run immediately so any ?token= is captured and scrubbed on initial load.
captureTokenFromUrl()

function buildHeaders(hasJsonBody: boolean): HeadersInit {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  }
  if (hasJsonBody) {
    headers['Content-Type'] = 'application/json'
  }
  const token = getLocalToken()
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }
  return headers
}

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string')
}

function normalizeSteps(raw: unknown): VerifyStepResult[] {
  if (!Array.isArray(raw)) return []
  const steps: VerifyStepResult[] = []
  for (const item of raw) {
    if (typeof item === 'string') {
      steps.push({ label: item, ok: true, durationMs: null })
      continue
    }
    if (!item || typeof item !== 'object') continue
    const s = item as Record<string, unknown>
    const label =
      typeof s.label === 'string'
        ? s.label
        : typeof s.name === 'string'
          ? s.name
          : ''
    if (!label) continue
    const ok =
      typeof s.ok === 'boolean'
        ? s.ok
        : typeof s.status === 'string'
          ? s.status.toLowerCase() === 'passed' || s.status.toLowerCase() === 'ok'
          : false
    const durationMs =
      typeof s.durationMs === 'number' && Number.isFinite(s.durationMs)
        ? s.durationMs
        : null
    const detail =
      typeof s.detail === 'string'
        ? s.detail
        : typeof s.stderr === 'string' && s.stderr
          ? s.stderr
          : typeof s.stdout === 'string' && s.stdout
            ? s.stdout
            : undefined
    steps.push({ label, ok, durationMs, detail })
  }
  return steps
}

export function normalizeSubmission(raw: unknown): SubmissionRecord | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const lessonId =
    typeof r.lessonId === 'string'
      ? r.lessonId
      : typeof r.lesson_id === 'string'
        ? r.lesson_id
        : ''
  if (!lessonId) return null

  const rawStatus = typeof r.status === 'string' ? r.status.toLowerCase() : undefined
  const passed =
    typeof r.passed === 'boolean'
      ? r.passed
      : rawStatus === 'passed' || rawStatus === 'pass' || rawStatus === 'ok'

  const durationMs =
    typeof r.durationMs === 'number' && Number.isFinite(r.durationMs)
      ? r.durationMs
      : typeof r.duration_ms === 'number' && Number.isFinite(r.duration_ms)
        ? r.duration_ms
        : 0

  const sourceHash =
    typeof r.sourceHash === 'string'
      ? r.sourceHash
      : typeof r.source_hash === 'string'
        ? r.source_hash
        : ''

  const createdAt =
    typeof r.createdAt === 'string'
      ? r.createdAt
      : typeof r.created_at === 'string'
        ? r.created_at
        : typeof r.timestamp === 'string'
          ? r.timestamp
          : typeof r.timestamp === 'number' && Number.isFinite(r.timestamp)
            ? new Date(r.timestamp).toISOString()
            : new Date().toISOString()

  const outputParts: string[] = []
  if (typeof r.output === 'string' && r.output) {
    outputParts.push(r.output)
  } else {
    if (typeof r.stdout === 'string' && r.stdout) outputParts.push(r.stdout)
    if (typeof r.stderr === 'string' && r.stderr) outputParts.push(r.stderr)
  }

  const rawSource = typeof r.source === 'string' ? r.source.toLowerCase() : undefined
  const source: SubmissionRecord['source'] =
    rawSource === 'browser' ? 'browser' : rawSource === 'cli' ? 'cli' : undefined

  const id =
    typeof r.id === 'string'
      ? r.id
      : typeof r.id === 'number'
        ? String(r.id)
        : `${lessonId}-${createdAt}`

  return {
    id,
    lessonId,
    passed,
    durationMs,
    sourceHash,
    output: outputParts.join('\n'),
    source,
    command: typeof r.command === 'string' ? r.command : undefined,
    cliVersion:
      typeof r.cliVersion === 'string'
        ? r.cliVersion
        : typeof r.cli_version === 'string'
          ? r.cli_version
          : undefined,
    steps: normalizeSteps(r.steps),
    createdAt,
  }
}

export function normalizeRemoteProgress(raw: unknown): RemoteProgress {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_REMOTE_PROGRESS }
  const r = raw as Record<string, unknown>
  const nested =
    r.progress && typeof r.progress === 'object'
      ? (r.progress as Record<string, unknown>)
      : r.state && typeof r.state === 'object'
        ? (r.state as Record<string, unknown>)
        : r

  const rawSubs = Array.isArray(nested.submissions)
    ? nested.submissions
    : Array.isArray(r.submissions)
      ? r.submissions
      : []

  const submissions = rawSubs
    .map((entry) => normalizeSubmission(entry))
    .filter((entry): entry is SubmissionRecord => entry !== null)

  return {
    completedLessons: normalizeStringArray(nested.completedLessons ?? nested.completed_lessons),
    passedQuizzes: normalizeStringArray(nested.passedQuizzes ?? nested.passed_quizzes),
    solvedChallenges: normalizeStringArray(nested.solvedChallenges ?? nested.solved_challenges),
    bookmarks: normalizeStringArray(nested.bookmarks),
    lastLessonId:
      typeof nested.lastLessonId === 'string'
        ? nested.lastLessonId
        : typeof nested.last_lesson_id === 'string'
          ? nested.last_lesson_id
          : null,
    enrolledTrack: isTrackId(nested.enrolledTrack)
      ? nested.enrolledTrack
      : isTrackId(nested.enrolled_track)
        ? nested.enrolled_track
        : null,
    xp: typeof nested.xp === 'number' && Number.isFinite(nested.xp) ? nested.xp : 0,
    submissions,
    updatedAt:
      typeof nested.updatedAt === 'string'
        ? nested.updatedAt
        : typeof nested.updated_at === 'string'
          ? nested.updated_at
          : null,
  }
}

async function readErrorPayload(res: Response): Promise<{ message: string; code?: string }> {
  try {
    const data = (await res.json()) as Record<string, unknown>
    const message =
      typeof data.message === 'string'
        ? data.message
        : typeof data.error === 'string'
          ? data.error
          : `Request failed (${res.status})`
    const code = typeof data.code === 'string' ? data.code : undefined
    return { message, code }
  } catch {
    return { message: `Request failed (${res.status})` }
  }
}

async function apiFetch<T>(
  path: string,
  options: { method?: string; body?: unknown; timeoutMs?: number } = {},
): Promise<T> {
  const hasBody = options.body !== undefined
  const controller = new AbortController()
  const timeoutMs = options.timeoutMs ?? 15000
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)

  try {
    const res = await fetch(path, {
      method: options.method ?? 'GET',
      credentials: 'include',
      headers: buildHeaders(hasBody),
      body: hasBody ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    })

    if (!res.ok) {
      const err = await readErrorPayload(res)
      throw new ApiError(err.message, res.status, err.code)
    }

    if (res.status === 204) {
      return undefined as T
    }
    return (await res.json()) as T
  } catch (err) {
    if (err instanceof ApiError) throw err
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError('Local CLI host request timed out.', 0, 'TIMEOUT')
    }
    throw new ApiError(
      'Standalone mode. Run: rite open',
      0,
      'OFFLINE',
    )
  } finally {
    window.clearTimeout(timer)
  }
}

export async function checkHealth(): Promise<LocalHealth> {
  try {
    const data = await apiFetch<Record<string, unknown>>('/api/health', { timeoutMs: 2500 })
    const challengeCount =
      typeof data.challengeCount === 'number'
        ? data.challengeCount
        : typeof data.challenges === 'number'
          ? data.challenges
          : undefined
    const bloodVersion =
      typeof data.bloodVersion === 'string'
        ? data.bloodVersion
        : typeof data.blood_version === 'string'
          ? data.blood_version
          : undefined
    const mode = data.mode === 'local' ? 'local' : undefined
    return {
      ok: data.ok !== false,
      mode,
      bloodVersion,
      challengeCount,
    }
  } catch {
    return { ok: false }
  }
}

export async function fetchLocalState(): Promise<RemoteProgress | null> {
  try {
    const data = await apiFetch<Record<string, unknown>>('/api/state', { timeoutMs: 5000 })
    return normalizeRemoteProgress(data)
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
      clearLocalToken()
    }
    return null
  }
}

export async function pushProgress(state: ProgressState): Promise<RemoteProgress> {
  const data = await apiFetch<Record<string, unknown>>('/api/progress', {
    method: 'PUT',
    body: {
      completedLessons: state.completedLessons,
      passedQuizzes: state.passedQuizzes,
      solvedChallenges: state.solvedChallenges,
      bookmarks: state.bookmarks,
      lastLessonId: state.lastLessonId,
      enrolledTrack: state.enrolledTrack,
      xp: state.xp,
    },
  })
  return normalizeRemoteProgress(data)
}

export async function scaffoldLessonLocally(lessonId: string): Promise<ScaffoldResult | null> {
  try {
    const data = await apiFetch<Record<string, unknown>>('/api/scaffold', {
      method: 'POST',
      body: { lessonId },
      timeoutMs: 5000,
    })
    return {
      ok: data.ok !== false,
      created: Boolean(data.created),
      lessonId: typeof data.lessonId === 'string' ? data.lessonId : lessonId,
      folder: typeof data.folder === 'string' ? data.folder : '',
      dir: typeof data.dir === 'string' ? data.dir : '',
      file: typeof data.file === 'string' ? data.file : '',
      progress:
        data.state && typeof data.state === 'object'
          ? normalizeRemoteProgress(data.state)
          : undefined,
    }
  } catch {
    return null
  }
}

export async function verifySnippetLocally(
  code: string,
  lessonId?: string,
): Promise<VerifySnippetResult> {
  try {
    const data = await apiFetch<Record<string, unknown>>('/api/verify-snippet', {
      method: 'POST',
      body: lessonId ? { code, lessonId } : { code },
      timeoutMs: 30000,
    })

    const outputParts: string[] = []
    if (typeof data.output === 'string' && data.output) {
      outputParts.push(data.output)
    } else {
      if (typeof data.stdout === 'string' && data.stdout) outputParts.push(data.stdout)
      if (typeof data.stderr === 'string' && data.stderr) outputParts.push(data.stderr)
    }

    const passed = Boolean(data.passed)
    const durationMs =
      typeof data.durationMs === 'number' && Number.isFinite(data.durationMs)
        ? data.durationMs
        : 0

    return {
      ok: data.ok !== false,
      passed,
      lessonId: typeof data.lessonId === 'string' ? data.lessonId : lessonId,
      durationMs,
      sourceHash: typeof data.sourceHash === 'string' ? data.sourceHash : undefined,
      bloodVersion: typeof data.bloodVersion === 'string' ? data.bloodVersion : undefined,
      output: outputParts.join('\n'),
      steps: normalizeSteps(data.steps),
      submission: normalizeSubmission(data.submission) ?? undefined,
      progress:
        data.progress && typeof data.progress === 'object'
          ? normalizeRemoteProgress(data.progress)
          : undefined,
      error: typeof data.error === 'string' ? data.error : undefined,
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to reach local Blood runner.'
    return {
      ok: false,
      passed: false,
      lessonId,
      durationMs: 0,
      output: message,
      steps: [],
      error: message,
    }
  }
}

function parseEventData(raw: string): Record<string, unknown> | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as unknown
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null
  } catch {
    return null
  }
}

function toSyncEvent(eventName: string, data: Record<string, unknown>): SyncEventPayload | null {
  const timestamp =
    typeof data.timestamp === 'string'
      ? data.timestamp
      : typeof data.time === 'string'
        ? data.time
        : new Date().toISOString()

  if (eventName === 'connected') {
    return {
      type: 'connected',
      mode: data.mode === 'local' ? 'local' : undefined,
      bloodVersion: typeof data.bloodVersion === 'string' ? data.bloodVersion : undefined,
      timestamp,
    }
  }

  if (eventName === 'progress') {
    return {
      type: 'progress',
      progress: normalizeRemoteProgress(data.progress ?? data.state ?? data),
      timestamp,
    }
  }

  if (eventName === 'submission') {
    const submission = normalizeSubmission(data.submission ?? data)
    if (!submission) return null
    const rawProgress = data.progress ?? data.state
    const progress =
      rawProgress && typeof rawProgress === 'object'
        ? normalizeRemoteProgress(rawProgress)
        : undefined
    return {
      type: 'submission',
      submission,
      progress,
      newlySolved: typeof data.newlySolved === 'boolean' ? data.newlySolved : undefined,
      timestamp,
    }
  }

  return null
}

export function subscribeEvents(
  onEvent: (ev: SyncEventPayload) => void,
  onStatus: (connected: boolean) => void,
): () => void {
  if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
    onStatus(false)
    return () => {}
  }

  let disposed = false
  let source: EventSource | null = null
  let reconnectTimer: number | null = null
  let attempt = 0

  const clearReconnect = () => {
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
  }

  const closeSource = () => {
    if (source) {
      source.close()
      source = null
    }
  }

  const scheduleReconnect = () => {
    if (disposed || reconnectTimer !== null) return
    const delayMs = Math.min(15000, 1000 * Math.pow(2, attempt))
    attempt += 1
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null
      connect()
    }, delayMs)
  }

  const dispatchNamed = (name: string) => (ev: MessageEvent<string>) => {
    const parsed = parseEventData(ev.data)
    if (!parsed) return
    if (name === 'connected') {
      attempt = 0
      onStatus(true)
    }
    const payload = toSyncEvent(name, parsed)
    if (payload) onEvent(payload)
  }

  const connect = () => {
    if (disposed) return
    closeSource()
    clearReconnect()

    const token = getLocalToken()
    const query = token ? `?token=${encodeURIComponent(token)}` : ''
    const es = new EventSource(`/api/events${query}`, { withCredentials: true })
    source = es

    es.onopen = () => {
      if (disposed) return
      attempt = 0
      onStatus(true)
    }

    es.addEventListener('connected', dispatchNamed('connected'))
    es.addEventListener('progress', dispatchNamed('progress'))
    es.addEventListener('submission', dispatchNamed('submission'))

    es.onmessage = (ev: MessageEvent<string>) => {
      const parsed = parseEventData(ev.data)
      if (!parsed) return
      const eventName = typeof parsed.type === 'string' ? parsed.type : ''
      if (!eventName) return
      if (eventName === 'connected') {
        attempt = 0
        onStatus(true)
      }
      const payload = toSyncEvent(eventName, parsed)
      if (payload) onEvent(payload)
    }

    es.onerror = () => {
      if (disposed) return
      onStatus(false)
      if (es.readyState === EventSource.CLOSED) {
        closeSource()
        scheduleReconnect()
      }
    }
  }

  const handleOnline = () => {
    if (disposed) return
    if (!source || source.readyState === EventSource.CLOSED) {
      attempt = 0
      connect()
    }
  }

  window.addEventListener('online', handleOnline)
  connect()

  return () => {
    disposed = true
    window.removeEventListener('online', handleOnline)
    clearReconnect()
    closeSource()
    onStatus(false)
  }
}
