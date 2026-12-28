import { useCallback, useEffect, useRef, useState } from 'react'
import { Search, Terminal, Volume2, VolumeX } from 'lucide-react'
import { isTrackId, type LabId, type Lesson, type TrackId } from './types/curriculum'
import { ALL_LESSONS, getEntryLessonForTrack, getLessonById, getLessonsForTrack } from './data'
import {
  loadProgress,
  saveProgress,
  type ProgressState,
} from './lib/progress'
import {
  checkHealth,
  fetchLocalState,
  pushProgress,
  scaffoldLessonLocally,
  subscribeEvents,
  type LocalHealth,
  type RemoteProgress,
  type SubmissionRecord,
  type SyncEventPayload,
} from './lib/api'
import { isSfxMuted, playComplete, playError, playTick, setSfxMuted } from './lib/sfx'
import { BloodFilters } from './components/reactbits'
import { BloodMark } from './components/BloodMark'
import { HomeView } from './components/HomeView'
import { LessonView } from './components/LessonView'
import { ReferenceView, type ReferenceTab } from './components/ReferenceView'
import { CommandPalette } from './components/CommandPalette'
import { LocalHostModal } from './components/AccountModal'
import {
  LiveSyncToast,
  buildToastFromSyncEvent,
  type LiveToastItem,
} from './components/LiveSyncToast'

type RouteView = 'home' | 'lesson' | 'reference'

const VALID_REF_TABS = new Set<ReferenceTab>([
  'cheatsheet',
  'diagnostics',
  'rust',
  'packages',
  'labs',
  'playground',
])

function readInitialRoute(initialProgress: ProgressState): {
  view: RouteView
  lessonId: string
  refTab: ReferenceTab
  hasDeepLink: boolean
} {
  const fallbackLesson =
    initialProgress.lastLessonId ?? ALL_LESSONS[0]?.id ?? 'core-setup-workflow'
  if (typeof window === 'undefined') {
    return { view: 'home', lessonId: fallbackLesson, refTab: 'cheatsheet', hasDeepLink: false }
  }
  try {
    const url = new URL(window.location.href)
    const viewParam = url.searchParams.get('view')
    const lessonParam = url.searchParams.get('lesson')
    const trackParam = url.searchParams.get('track')
    const tabParam = url.searchParams.get('tab')

    if (lessonParam) {
      const lesson = getLessonById(lessonParam)
      if (lesson) {
        return { view: 'lesson', lessonId: lesson.id, refTab: 'cheatsheet', hasDeepLink: true }
      }
    }

    if (trackParam && isTrackId(trackParam)) {
      const lessons = getLessonsForTrack(trackParam)
      if (lessons.length > 0) {
        const firstIncomplete = lessons.find(
          (l) => !initialProgress.completedLessons.includes(l.id),
        )
        return {
          view: 'lesson',
          lessonId: (firstIncomplete ?? lessons[0]).id,
          refTab: 'cheatsheet',
          hasDeepLink: true,
        }
      }
    }

    if (viewParam === 'reference') {
      const nextTab =
        tabParam && VALID_REF_TABS.has(tabParam as ReferenceTab)
          ? (tabParam as ReferenceTab)
          : 'cheatsheet'
      return { view: 'reference', lessonId: fallbackLesson, refTab: nextTab, hasDeepLink: true }
    }
  } catch {
    // ignore malformed URLs
  }
  return { view: 'home', lessonId: fallbackLesson, refTab: 'cheatsheet', hasDeepLink: false }
}

function mergeRemoteIntoProgress(local: ProgressState, remote: RemoteProgress): ProgressState {
  const completedLessons = Array.from(new Set([...local.completedLessons, ...remote.completedLessons]))
  const passedQuizzes = Array.from(new Set([...local.passedQuizzes, ...remote.passedQuizzes]))
  const solvedChallenges = Array.from(new Set([...local.solvedChallenges, ...remote.solvedChallenges]))
  const bookmarks = Array.from(new Set([...local.bookmarks, ...remote.bookmarks]))
  return {
    completedLessons,
    passedQuizzes,
    solvedChallenges,
    bookmarks,
    lastLessonId: remote.lastLessonId ?? local.lastLessonId,
    enrolledTrack: remote.enrolledTrack ?? local.enrolledTrack,
    xp: Math.max(local.xp, remote.xp),
  }
}

export default function App() {
  const [progress, setProgress] = useState<ProgressState>(() => loadProgress())
  const initialRouteRef = useRef<ReturnType<typeof readInitialRoute> | null>(null)
  if (!initialRouteRef.current) {
    initialRouteRef.current = readInitialRoute(progress)
  }
  const [view, setView] = useState<RouteView>(() => initialRouteRef.current!.view)
  const [activeLessonId, setActiveLessonId] = useState<string>(
    () => initialRouteRef.current!.lessonId,
  )
  const [refTab, setRefTab] = useState<ReferenceTab>(() => initialRouteRef.current!.refTab)
  const [refDiagQuery, setRefDiagQuery] = useState('')
  const [refPlaygroundCode, setRefPlaygroundCode] = useState<string | null>(null)
  const [refLab, setRefLab] = useState<LabId | null>(null)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [hostModalOpen, setHostModalOpen] = useState(false)
  const [muted, setMuted] = useState<boolean>(() => isSfxMuted())
  const [scrolled, setScrolled] = useState(false)

  // Local-first CLI host & live SSE sync state
  const [hostHealth, setHostHealth] = useState<LocalHealth>({ ok: false })
  const [hostPaired, setHostPaired] = useState(false)
  const [sseConnected, setSseConnected] = useState(false)
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([])
  const [toasts, setToasts] = useState<LiveToastItem[]>([])
  const [challengeCompleteSignal, setChallengeCompleteSignal] = useState<{
    lessonId: string
    seq: number
  } | null>(null)
  const hostPairedRef = useRef(false)
  hostPairedRef.current = hostPaired
  const activeLessonIdRef = useRef(activeLessonId)
  activeLessonIdRef.current = activeLessonId
  const viewRef = useRef(view)
  viewRef.current = view
  const solvedChallengesRef = useRef(progress.solvedChallenges)
  solvedChallengesRef.current = progress.solvedChallenges

  // Scrub one-shot deep-link query params after hydrating initial view
  useEffect(() => {
    if (!initialRouteRef.current?.hasDeepLink) return
    try {
      const url = new URL(window.location.href)
      let changed = false
      for (const key of ['track', 'lesson', 'view', 'tab']) {
        if (url.searchParams.has(key)) {
          url.searchParams.delete(key)
          changed = true
        }
      }
      if (changed) {
        const nextSearch = url.searchParams.toString()
        const nextUrl = `${url.pathname}${nextSearch ? `?${nextSearch}` : ''}${url.hash}`
        window.history.replaceState(window.history.state, '', nextUrl)
      }
    } catch {
      // ignore history errors
    }
  }, [])

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const pushToast = useCallback((toast: LiveToastItem | null) => {
    if (!toast) return
    setToasts((prev) => [toast, ...prev].slice(0, 4))
  }, [])

  const syncWithHost = useCallback(async () => {
    const health = await checkHealth()
    setHostHealth(health)
    if (!health.ok) {
      setHostPaired(false)
      return
    }
    const remote = await fetchLocalState()
    if (remote) {
      setHostPaired(true)
      setSubmissions(remote.submissions)
      setProgress((prev) => mergeRemoteIntoProgress(prev, remote))
    } else {
      setHostPaired(false)
    }
  }, [])

  useEffect(() => {
    void syncWithHost()
  }, [syncWithHost])

  useEffect(() => {
    if (!hostHealth.ok || !hostPaired) {
      setSseConnected(false)
      return
    }
    const handleEvent = (ev: SyncEventPayload) => {
      if (ev.type === 'submission' || ev.type === 'progress') {
        const nextState = ev.progress
        if (nextState) {
          setSubmissions(nextState.submissions)
          setProgress((prev) => mergeRemoteIntoProgress(prev, nextState))
        }
        if (ev.type === 'submission' && ev.submission) {
          if (ev.submission.passed) {
            playComplete()
            const subLessonId = ev.submission.lessonId
            if (
              viewRef.current === 'lesson' &&
              subLessonId === activeLessonIdRef.current &&
              !solvedChallengesRef.current.includes(subLessonId)
            ) {
              setChallengeCompleteSignal((prev) => ({
                lessonId: subLessonId,
                seq: (prev?.seq ?? 0) + 1,
              }))
            }
          } else {
            playError()
          }
          pushToast(buildToastFromSyncEvent(ev))
        }
      }
    }
    return subscribeEvents(handleEvent, setSseConnected)
  }, [hostHealth.ok, hostPaired, pushToast])

  useEffect(() => {
    saveProgress(progress)
  }, [progress])

  const syncProgressUp = useCallback((next: ProgressState) => {
    if (!hostPairedRef.current) return
    void pushProgress(next).catch(() => {
      // ignore transient offline errors
    })
  }, [])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const openLesson = useCallback((lessonId: string) => {
    setActiveLessonId(lessonId)
    setView('lesson')
    setProgress((prev) => ({ ...prev, lastLessonId: lessonId }))
  }, [])

  const advanceLesson = useCallback(
    (lessonId: string) => {
      openLesson(lessonId)
      if (!hostPairedRef.current) return
      void scaffoldLessonLocally(lessonId).then((res) => {
        if (!res?.ok) return
        if (res.progress) {
          setSubmissions(res.progress.submissions)
          setProgress((prev) => mergeRemoteIntoProgress(prev, res.progress!))
        }
        if (res.created) {
          pushToast({
            id: `scaffold-${Date.now()}`,
            kind: 'info',
            title: 'Next challenge ready',
            detail: res.file || res.folder,
            lessonId: res.lessonId,
            createdAt: Date.now(),
          })
        }
      })
    },
    [openLesson, pushToast],
  )

  const startTrack = useCallback(
    (trackId: TrackId) => {
      const entry = getEntryLessonForTrack(trackId, progress.completedLessons)
      if (!entry) return
      openLesson(entry.id)
    },
    [progress.completedLessons, openLesson],
  )

  const handleEnroll = useCallback(
    (trackId: TrackId, lessonId?: string) => {
      const explicitLesson = lessonId ? getLessonById(lessonId) : undefined
      const target = explicitLesson ?? getEntryLessonForTrack(trackId, progress.completedLessons)
      const nextLessonId = target?.id ?? progress.lastLessonId

      setProgress((prev) => {
        const next: ProgressState = {
          ...prev,
          enrolledTrack: trackId,
          lastLessonId: nextLessonId,
        }
        syncProgressUp(next)
        return next
      })

      if (target) {
        setActiveLessonId(target.id)
        setView('lesson')
        if (hostPairedRef.current) {
          void scaffoldLessonLocally(target.id).then((res) => {
            if (!res?.ok) return
            if (res.progress) {
              setSubmissions(res.progress.submissions)
              setProgress((prev) => mergeRemoteIntoProgress(prev, res.progress!))
            }
            if (res.created) {
              pushToast({
                id: `scaffold-${Date.now()}`,
                kind: 'info',
                title: 'Next challenge ready',
                detail: res.file || res.folder,
                lessonId: res.lessonId,
                createdAt: Date.now(),
              })
            }
          })
        }
      }
    },
    [progress.completedLessons, progress.lastLessonId, pushToast, syncProgressUp],
  )

  const handleCompleteLesson = useCallback((lesson: Lesson) => {
    setProgress((prev) => {
      if (prev.completedLessons.includes(lesson.id)) return prev
      const next = {
        ...prev,
        completedLessons: [...prev.completedLessons, lesson.id],
        xp: prev.xp + lesson.xp,
      }
      syncProgressUp(next)
      return next
    })
  }, [syncProgressUp])

  const handleToggleComplete = useCallback((lesson: Lesson) => {
    setProgress((prev) => {
      const exists = prev.completedLessons.includes(lesson.id)
      const completedLessons = exists
        ? prev.completedLessons.filter((id) => id !== lesson.id)
        : [...prev.completedLessons, lesson.id]
      const xp = exists ? Math.max(0, prev.xp - lesson.xp) : prev.xp + lesson.xp
      const next = { ...prev, completedLessons, xp }
      syncProgressUp(next)
      return next
    })
  }, [syncProgressUp])

  const handlePassQuiz = useCallback((quizId: string) => {
    setProgress((prev) => {
      if (prev.passedQuizzes.includes(quizId)) return prev
      const next = {
        ...prev,
        passedQuizzes: [...prev.passedQuizzes, quizId],
        xp: prev.xp + 25,
      }
      syncProgressUp(next)
      return next
    })
  }, [syncProgressUp])

  const handleSolveChallenge = useCallback(
    (lesson: Lesson, remoteProgress?: RemoteProgress, submission?: SubmissionRecord) => {
      if (submission) {
        setSubmissions((prev) => {
          const withoutDup = prev.filter((item) => item.id !== submission.id)
          return [submission, ...withoutDup].slice(0, 50)
        })
      }
      if (remoteProgress) {
        setSubmissions(remoteProgress.submissions)
        setProgress((prev) => mergeRemoteIntoProgress(prev, remoteProgress))
        return
      }
      setProgress((prev) => {
        if (prev.solvedChallenges.includes(lesson.id)) return prev
        const next = {
          ...prev,
          solvedChallenges: [...prev.solvedChallenges, lesson.id],
          xp: prev.xp + 75,
        }
        syncProgressUp(next)
        return next
      })
    },
    [syncProgressUp],
  )

  const handleToggleBookmark = useCallback((lessonId: string) => {
    setProgress((prev) => {
      const exists = prev.bookmarks.includes(lessonId)
      const next = {
        ...prev,
        bookmarks: exists
          ? prev.bookmarks.filter((id) => id !== lessonId)
          : [...prev.bookmarks, lessonId],
      }
      syncProgressUp(next)
      return next
    })
  }, [syncProgressUp])

  const openReference = useCallback((tab: ReferenceTab = 'cheatsheet') => {
    setRefTab(tab)
    setView('reference')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  const openLab = useCallback((labId: LabId) => {
    setRefLab(labId)
    setRefTab('labs')
    setView('reference')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  const openPlayground = useCallback((code: string) => {
    setRefPlaygroundCode(code)
    setRefTab('playground')
    setView('reference')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  const openDiagnostic = useCallback((code: string) => {
    setRefDiagQuery(code)
    setRefTab('diagnostics')
    setView('reference')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  const toggleMute = () => {
    const next = !muted
    setMuted(next)
    setSfxMuted(next)
  }

  const activeLesson = getLessonById(activeLessonId) ?? ALL_LESSONS[0]
  const pctTotal = ALL_LESSONS.length
    ? Math.round((progress.completedLessons.length / ALL_LESSONS.length) * 100)
    : 0

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#e3e1dd]">
      <BloodFilters />

      {/* Single-line header: borderless over hero, clean surface separation on scroll / inner pages */}
      <header
        className={`sticky top-0 z-40 h-14 transition-[background-color,border-color] duration-200 ${
          view === 'home' && !scrolled
            ? 'border-b border-transparent bg-transparent'
            : 'border-b border-[#262626] bg-[#0a0a0a]/95 backdrop-blur-sm'
        }`}
      >
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-4 px-5 md:px-8">
          <button
            type="button"
            onClick={() => {
              playTick()
              setView('home')
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
            className="flex shrink-0 items-center gap-2 transition-opacity hover:opacity-90"
          >
            <BloodMark size={20} />
            <span className="font-wordmark text-[1.45rem] tracking-[0.03em] text-[#f2f2f2]">
              RITE
            </span>
          </button>

          <nav className="flex items-center gap-3.5 text-[13px] md:gap-6" aria-label="Main navigation">
            <button
              type="button"
              onClick={() => {
                playTick()
                startTrack('core')
              }}
              className={`hidden whitespace-nowrap transition-colors sm:inline ${
                view === 'lesson' && activeLesson.track === 'core'
                  ? 'text-[#dc1f3a]'
                  : 'text-[#a2a2a2] hover:text-[#f2f2f2]'
              }`}
            >
              Core
            </button>
            <button
              type="button"
              onClick={() => {
                playTick()
                startTrack('advanced')
              }}
              className={`hidden whitespace-nowrap transition-colors sm:inline ${
                view === 'lesson' && activeLesson.track === 'advanced'
                  ? 'text-[#dc1f3a]'
                  : 'text-[#a2a2a2] hover:text-[#f2f2f2]'
              }`}
            >
              Advanced
            </button>
            <button
              type="button"
              onClick={() => {
                playTick()
                startTrack('wasm')
              }}
              className={`hidden whitespace-nowrap transition-colors sm:inline ${
                view === 'lesson' && activeLesson.track === 'wasm'
                  ? 'text-[#dc1f3a]'
                  : 'text-[#a2a2a2] hover:text-[#f2f2f2]'
              }`}
            >
              WASM
            </button>
            <button
              type="button"
              onClick={() => {
                playTick()
                startTrack('game')
              }}
              className={`hidden whitespace-nowrap transition-colors sm:inline ${
                view === 'lesson' && activeLesson.track === 'game'
                  ? 'text-[#dc1f3a]'
                  : 'text-[#a2a2a2] hover:text-[#f2f2f2]'
              }`}
            >
              Game
            </button>
            <button
              type="button"
              onClick={() => {
                playTick()
                startTrack('native')
              }}
              className={`hidden whitespace-nowrap transition-colors sm:inline ${
                view === 'lesson' && activeLesson.track === 'native'
                  ? 'text-[#dc1f3a]'
                  : 'text-[#a2a2a2] hover:text-[#f2f2f2]'
              }`}
            >
              Native
            </button>
            <button
              type="button"
              onClick={() => {
                playTick()
                startTrack('web')
              }}
              className={`hidden whitespace-nowrap transition-colors sm:inline ${
                view === 'lesson' && activeLesson.track === 'web'
                  ? 'text-[#dc1f3a]'
                  : 'text-[#a2a2a2] hover:text-[#f2f2f2]'
              }`}
            >
              Web
            </button>
            <button
              type="button"
              onClick={() => {
                playTick()
                openReference('cheatsheet')
              }}
              className={`whitespace-nowrap transition-colors ${
                view === 'reference'
                  ? 'text-[#dc1f3a]'
                  : 'text-[#a2a2a2] hover:text-[#f2f2f2]'
              }`}
            >
              Reference
            </button>
            <button
              type="button"
              onClick={() => {
                playTick()
                openLab('blood-game')
              }}
              className="hidden whitespace-nowrap text-[#d1bc8c] transition-colors hover:text-[#f2f2f2] md:inline"
            >
              Play
            </button>
          </nav>

          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden tabular-nums text-[12px] text-[#8a8a8a] lg:inline">
              {pctTotal}% done
            </span>
            <button
              type="button"
              onClick={() => {
                playTick()
                setHostModalOpen(true)
              }}
              className={`flex items-center gap-1.5 border bg-[#111110]/80 px-2.5 py-1 text-[12px] transition-colors hover:border-[#444440] hover:text-[#f2f2f2] ${
                hostHealth.ok && !hostPaired
                  ? 'border-[#d1bc8c]/50 text-[#d1bc8c]'
                  : 'border-[#262626] text-[#a2a2a2]'
              }`}
              aria-label="Open local Rite CLI status"
              title={
                hostPaired
                  ? sseConnected
                    ? 'Paired with local Rite CLI host (live SSE sync)'
                    : 'Paired with local Rite CLI host (reconnecting SSE)'
                  : hostHealth.ok
                    ? 'Local Rite CLI reachable — pairing required (run: rite open)'
                    : 'Standalone mode — click for Rite CLI setup'
              }
            >
              <span
                className={`h-1.5 w-1.5 ${
                  hostPaired && sseConnected
                    ? 'bg-[#d1bc8c]'
                    : hostPaired
                      ? 'bg-[#dc1f3a]'
                      : hostHealth.ok
                        ? 'border border-[#d1bc8c] bg-transparent'
                        : 'bg-[#5c5c5c]'
                }`}
              />
              <Terminal className="h-3.5 w-3.5 hidden sm:inline" />
              <span className="hidden md:inline">
                {hostPaired ? 'Rite live' : hostHealth.ok ? 'Pair CLI' : 'Rite CLI'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTick()
                setPaletteOpen(true)
              }}
              className="flex items-center gap-2 border border-[#262626] bg-[#111110]/80 px-2.5 py-1 text-[12px] text-[#a2a2a2] transition-colors hover:border-[#444440] hover:text-[#f2f2f2]"
              aria-label="Open quick jump search"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Search</span>
            </button>
            <button
              type="button"
              onClick={toggleMute}
              className="p-1.5 text-[#8a8a8a] transition-colors hover:text-[#f2f2f2]"
              aria-label={muted ? 'Enable sound effects' : 'Mute sound effects'}
              title={muted ? 'Enable sound effects' : 'Mute sound effects'}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4 text-[#dc1f3a]" />}
            </button>
          </div>
        </div>
      </header>

      {view === 'home' && (
        <HomeView
          progress={progress}
          onStartTrack={startTrack}
          onEnroll={handleEnroll}
          onResumeLesson={openLesson}
          onOpenLab={openLab}
          onOpenReference={openReference}
        />
      )}

      {view === 'lesson' && activeLesson && (
        <LessonView
          lesson={activeLesson}
          progress={progress}
          hostConnected={hostHealth.ok}
          hostPaired={hostPaired}
          onOpenHostModal={() => setHostModalOpen(true)}
          onSelectLesson={openLesson}
          onAdvanceLesson={advanceLesson}
          onEnroll={handleEnroll}
          onCompleteLesson={handleCompleteLesson}
          onToggleComplete={handleToggleComplete}
          onPassQuiz={handlePassQuiz}
          onSolveChallenge={handleSolveChallenge}
          challengeCompleteSignal={challengeCompleteSignal}
          onToggleBookmark={handleToggleBookmark}
          onOpenPlayground={openPlayground}
        />
      )}

      {view === 'reference' && (
        <ReferenceView
          initialTab={refTab}
          initialDiagQuery={refDiagQuery}
          initialPlaygroundCode={refPlaygroundCode}
          initialLab={refLab}
        />
      )}

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onSelectLesson={openLesson}
        onSelectLab={openLab}
        onSelectDiagnostic={openDiagnostic}
      />

      <LocalHostModal
        open={hostModalOpen}
        onClose={() => setHostModalOpen(false)}
        health={hostHealth}
        hostPaired={hostPaired}
        sseConnected={sseConnected}
        progress={{
          ...progress,
          submissions,
          updatedAt: new Date().toISOString(),
        }}
        submissions={submissions}
        activeLessonId={activeLesson?.id}
        onRefreshHealth={async () => {
          await syncWithHost()
        }}
        onSyncNow={async () => {
          if (hostHealth.ok && hostPaired) await pushProgress(progress)
        }}
        onSelectLesson={(id) => {
          setHostModalOpen(false)
          openLesson(id)
        }}
      />

      <LiveSyncToast
        toasts={toasts}
        onDismiss={dismissToast}
        onSelectLesson={openLesson}
      />
    </div>
  )
}
