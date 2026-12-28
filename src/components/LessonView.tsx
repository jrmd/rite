import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Clock,
  Compass,
  Menu,
  X,
} from 'lucide-react'
import type { LabId, Lesson, TrackId } from '../types/curriculum'
import {
  TRACKS,
  getLessonsForTrack,
  getTrackAdjacentLessons,
  getTrackMeta,
  getTrackStats,
} from '../data'
import type { ProgressState } from '../lib/progress'
import type { RemoteProgress, SubmissionRecord } from '../lib/api'
import { LessonSectionRenderer } from './LessonSectionRenderer'
import { QuizCard } from './QuizCard'
import { ChallengePanel } from './ChallengePanel'
import { LabStage } from './LabStage'
import { ModuleCompleteModal } from './ModuleCompleteModal'
import { PathEnrollModal } from './PathEnrollPicker'
import { ClickSpark, DecryptedText, Magnet } from './reactbits'
import { playComplete, playTick } from '../lib/sfx'

interface LessonViewProps {
  lesson: Lesson
  progress: ProgressState
  hostConnected?: boolean
  hostPaired?: boolean
  onOpenHostModal?: () => void
  onSelectLesson: (lessonId: string) => void
  onAdvanceLesson: (lessonId: string) => void
  onEnroll: (trackId: TrackId, lessonId?: string) => void
  onCompleteLesson: (lesson: Lesson) => void
  onToggleComplete: (lesson: Lesson) => void
  onPassQuiz: (quizId: string) => void
  onSolveChallenge: (
    lesson: Lesson,
    remoteProgress?: RemoteProgress,
    submission?: SubmissionRecord,
  ) => void
  challengeCompleteSignal?: { lessonId: string; seq: number } | null
  onToggleBookmark: (lessonId: string) => void
  onOpenPlayground: (code: string) => void
}

export function LessonView({
  lesson,
  progress,
  hostConnected = false,
  hostPaired,
  onOpenHostModal,
  onSelectLesson,
  onAdvanceLesson,
  onEnroll,
  onCompleteLesson,
  onToggleComplete,
  onPassQuiz,
  onSolveChallenge,
  challengeCompleteSignal,
  onToggleBookmark,
  onOpenPlayground,
}: LessonViewProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [completeModalOpen, setCompleteModalOpen] = useState(false)
  const [enrollModalOpen, setEnrollModalOpen] = useState(false)
  const [expandedTrack, setExpandedTrack] = useState<TrackId>(lesson.track)
  const lastSignalSeqRef = useRef<number | null>(null)
  const trackMeta = getTrackMeta(lesson.track)
  const { prev, next } = getTrackAdjacentLessons(lesson.id)

  const isCompleted = progress.completedLessons.includes(lesson.id)
  const isBookmarked = progress.bookmarks.includes(lesson.id)
  const isChallengeSolved = progress.solvedChallenges.includes(lesson.id)

  useEffect(() => {
    setExpandedTrack(lesson.track)
    setSidebarOpen(false)
    setCompleteModalOpen(false)
    setEnrollModalOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [lesson.id, lesson.track])

  useEffect(() => {
    if (
      challengeCompleteSignal &&
      challengeCompleteSignal.lessonId === lesson.id &&
      challengeCompleteSignal.seq !== lastSignalSeqRef.current
    ) {
      lastSignalSeqRef.current = challengeCompleteSignal.seq
      setCompleteModalOpen(true)
    }
  }, [challengeCompleteSignal, lesson.id])

  // Keyboard navigation between lessons ([ and ] or Alt+Arrow)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (completeModalOpen || enrollModalOpen) return
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return
      }
      if (e.key === '[' && prev) {
        playTick()
        onSelectLesson(prev.id)
      } else if (e.key === ']' && next) {
        playTick()
        onAdvanceLesson(next.id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [prev, next, onSelectLesson, onAdvanceLesson, completeModalOpen, enrollModalOpen])

  const quizPassedCount = useMemo(
    () => lesson.quiz.filter((q) => progress.passedQuizzes.includes(q.id)).length,
    [lesson.quiz, progress.passedQuizzes],
  )

  const trackStats = getTrackStats(lesson.track, progress.completedLessons)

  const jumpLinks = useMemo(() => {
    const items: { id: string; label: string; kind: 'section' | 'lab' | 'quiz' | 'challenge' }[] =
      []
    lesson.sections.forEach((sec, idx) => {
      if (sec.kind === 'prose') {
        items.push({ id: `sec-${idx}`, label: sec.heading, kind: 'section' })
      } else if (sec.kind === 'lab') {
        items.push({ id: `sec-${idx}`, label: 'Interactive lab', kind: 'lab' })
      }
    })
    if (lesson.quiz.length > 0) {
      items.push({
        id: 'lesson-quiz',
        label: `Check (${quizPassedCount}/${lesson.quiz.length})`,
        kind: 'quiz',
      })
    }
    items.push({
      id: 'lesson-challenge',
      label: isChallengeSolved ? 'Challenge ✓' : 'Challenge',
      kind: 'challenge',
    })
    return items
  }, [lesson.sections, lesson.quiz.length, quizPassedCount, isChallengeSolved])

  const scrollToAnchor = (anchorId: string) => {
    playTick()
    const el = document.getElementById(anchorId)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const renderSidebar = () => (
    <div className="flex h-full flex-col gap-5 overflow-y-auto px-4 py-6">
      {TRACKS.map((track) => {
        const lessons = getLessonsForTrack(track.id)
        const stats = getTrackStats(track.id, progress.completedLessons)
        const isOpen = expandedTrack === track.id

        // Group lessons by moduleTitle preserving order
        const modules: { title: string; items: Lesson[] }[] = []
        for (const item of lessons) {
          const last = modules[modules.length - 1]
          if (last && last.title === item.moduleTitle) last.items.push(item)
          else modules.push({ title: item.moduleTitle, items: [item] })
        }

        return (
          <div key={track.id} className="border-b border-[#1c1c1a] pb-4 last:border-b-0">
            <button
              type="button"
              onClick={() => {
                playTick()
                setExpandedTrack(track.id)
              }}
              className="flex w-full items-baseline justify-between gap-2 text-left"
            >
              <span
                className={`flex items-center gap-1.5 text-[14px] font-semibold transition-colors ${
                  isOpen ? 'text-[#f2f2f2]' : 'text-[#a2a2a2] hover:text-[#f2f2f2]'
                }`}
              >
                <span>{track.parentTrack ? `↳ ${track.shortTitle}` : track.shortTitle}</span>
                {progress.enrolledTrack === track.id && (
                  <span
                    className="h-1.5 w-1.5 shrink-0 bg-[#dc1f3a]"
                    title="Currently enrolled path"
                    aria-label="Enrolled"
                  />
                )}
              </span>
              <span className="tabular-nums text-[12px] text-[#757575]">
                {stats.completed}/{stats.total}
              </span>
            </button>
            <div className="mt-2 h-[2px] w-full bg-[#1c1c1a]">
              <div
                className="h-full bg-[#dc1f3a] transition-[width] duration-300"
                style={{ width: `${stats.pct}%` }}
              />
            </div>

            {isOpen && (
              <div className="mt-4 space-y-4">
                {progress.enrolledTrack !== track.id && (
                  <button
                    type="button"
                    onClick={() => {
                      playTick()
                      onEnroll(track.id)
                    }}
                    className="flex w-full items-center justify-between border border-[#262626] bg-[#111110] px-2.5 py-1.5 text-[11.5px] text-[#d1bc8c] transition-colors hover:border-[#dc1f3a] hover:text-[#f2f2f2] cursor-pointer"
                  >
                    <span>Enroll in {track.shortTitle}</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                )}
                {modules.map((mod) => (
                  <div key={mod.title}>
                    <div className="mb-1.5 text-[12px] text-[#757575]">{mod.title}</div>
                    <ul className="space-y-0.5">
                      {mod.items.map((item) => {
                        const active = item.id === lesson.id
                        const done = progress.completedLessons.includes(item.id)
                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              onClick={() => {
                                playTick()
                                onSelectLesson(item.id)
                              }}
                              className={`flex w-full items-center gap-2.5 border-l-2 py-1.5 pl-3 pr-2 text-left text-[13px] transition-colors ${
                                active
                                  ? 'border-[#dc1f3a] bg-[#161615] text-[#f2f2f2]'
                                  : 'border-transparent text-[#a2a2a2] hover:bg-[#111110] hover:text-[#f2f2f2]'
                              }`}
                            >
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center border text-[10px] ${
                                  done
                                    ? 'border-[#dc1f3a] bg-[#dc1f3a] text-[#090909]'
                                    : active
                                      ? 'border-[#dc1f3a] text-[#dc1f3a]'
                                      : 'border-[#333330] text-transparent'
                                }`}
                              >
                                <Check className="h-3 w-3 stroke-[3]" />
                              </span>
                              <span className="truncate">{item.title}</span>
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )

  return (
    <div className="mx-auto flex max-w-[1440px]">
      {/* Desktop curriculum rail */}
      <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-72 shrink-0 border-r border-[#262626] bg-[#0c0c0b] lg:block">
        {renderSidebar()}
      </aside>

      {/* Mobile curriculum drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-80 max-w-[85vw] border-r border-[#262626] bg-[#0c0c0b]">
            <div className="flex items-center justify-between border-b border-[#262626] px-4 py-3">
              <span className="text-[14px] font-semibold text-[#f2f2f2]">Curriculum</span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="p-1 text-[#8a8a8a] hover:text-[#f2f2f2]"
                aria-label="Close curriculum"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="h-[calc(100vh-3.25rem)]">{renderSidebar()}</div>
          </div>
          <button
            type="button"
            className="flex-1 bg-black/70"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close curriculum overlay"
          />
        </div>
      )}

      {/* Main lesson column */}
      <main className="min-w-0 flex-1 px-5 py-8 md:px-10 lg:px-14">
        <div className="mx-auto max-w-4xl">
          {/* Mobile rail trigger & track breadcrumbs */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#1c1c1a] pb-4">
            <div className="flex items-center gap-3 text-[13px] text-[#8a8a8a]">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="flex items-center gap-1.5 border border-[#262626] px-2.5 py-1 text-[#e3e1dd] transition-colors hover:border-[#dc1f3a] lg:hidden"
              >
                <Menu className="h-4 w-4" />
                <span>Lessons</span>
              </button>
              <span className="text-[#f2f2f2]">{trackMeta.shortTitle}</span>
              <span>/</span>
              <span>{lesson.moduleTitle}</span>
              <span className="hidden text-[#5c5c5c] sm:inline">·</span>
              <span className="hidden tabular-nums sm:inline">
                {trackStats.completed}/{trackStats.total} done
              </span>
            </div>

            <div className="flex items-center gap-4 text-[13px] text-[#8a8a8a]">
              <span className="flex items-center gap-1.5 tabular-nums">
                <Clock className="h-3.5 w-3.5 text-[#757575]" />
                {lesson.durationMin} min
              </span>
              <span className="tabular-nums text-[#d1bc8c]">{lesson.xp} XP</span>
              <button
                type="button"
                onClick={() => {
                  playTick()
                  onToggleBookmark(lesson.id)
                }}
                className={`p-1 transition-colors ${
                  isBookmarked ? 'text-[#dc1f3a]' : 'text-[#757575] hover:text-[#f2f2f2]'
                }`}
                aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark lesson'}
                title={isBookmarked ? 'Remove bookmark' : 'Bookmark lesson'}
              >
                <Bookmark className="h-4 w-4" fill={isBookmarked ? 'currentColor' : 'none'} />
              </button>
            </div>
          </div>

          <motion.article
            key={lesson.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            <header className="mb-8">
              <h1 className="font-wordmark text-[clamp(2.2rem,5vw,3.6rem)] leading-[0.98] text-[#f2f2f2]">
                <DecryptedText text={lesson.title} animateOn="mount" duration={360} />
              </h1>
              <p className="mt-4 max-w-[65ch] text-[15px] leading-[1.68] text-[#a2a2a2]">
                {lesson.summary}
              </p>

              {/* Quick in-lesson jump navigation */}
              <nav
                aria-label="On this lesson"
                className="mt-6 flex flex-wrap items-center gap-2 border-y border-[#1c1c1a] py-3"
              >
                <span className="mr-1 font-mono text-[11px] uppercase tracking-[0.1em] text-[#757575]">
                  Jump
                </span>
                {jumpLinks.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollToAnchor(item.id)}
                    className={`border px-2.5 py-1 text-[12px] transition-colors cursor-pointer ${
                      item.kind === 'challenge'
                        ? 'border-[#dc1f3a]/50 bg-[#161213] text-[#f2f2f2] hover:border-[#dc1f3a]'
                        : item.kind === 'lab'
                          ? 'border-[#d1bc8c]/40 bg-[#161512] text-[#d1bc8c] hover:border-[#d1bc8c]'
                          : 'border-[#262626] bg-[#111110] text-[#a2a2a2] hover:border-[#444440] hover:text-[#f2f2f2]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </nav>
            </header>

            <div className="space-y-10">
              {lesson.sections.map((section, idx) => (
                <div key={`${lesson.id}-sec-${idx}`} id={`sec-${idx}`} className="scroll-mt-20">
                  <LessonSectionRenderer
                    section={section}
                    onOpenPlayground={onOpenPlayground}
                    renderLab={(labId: LabId) => <LabStage labId={labId} />}
                  />
                </div>
              ))}
            </div>

            {/* Interactive Checks */}
            {lesson.quiz.length > 0 && (
              <section id="lesson-quiz" className="mt-14 scroll-mt-20 border-t border-[#262626] pt-10">
                <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-[20px] font-semibold text-[#f2f2f2]">Check your understanding</h2>
                  <span className="tabular-nums text-[13px] text-[#8a8a8a]">
                    {quizPassedCount} of {lesson.quiz.length} passed
                  </span>
                </div>
                <div className="space-y-6">
                  {lesson.quiz.map((item, idx) => (
                    <QuizCard
                      key={item.id}
                      item={item}
                      index={idx}
                      alreadyPassed={progress.passedQuizzes.includes(item.id)}
                      onPass={onPassQuiz}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Hands-on Challenge */}
            <section id="lesson-challenge" className="mt-14 scroll-mt-20 border-t border-[#262626] pt-10">
              <ChallengePanel
                lessonId={lesson.id}
                challenge={lesson.challenge}
                solved={isChallengeSolved}
                hostConnected={hostConnected}
                hostPaired={hostPaired}
                onOpenHostModal={onOpenHostModal}
                onSolve={(remoteProgress, submission) =>
                  onSolveChallenge(lesson, remoteProgress, submission)
                }
                onChallengeCompleted={() => setCompleteModalOpen(true)}
                onOpenPlayground={onOpenPlayground}
              />
            </section>

            {/* Lesson completion + Prev/Next */}
            <footer className="mt-14 border-t border-[#262626] pt-8">
              <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
                <ClickSpark>
                  <Magnet maxOffset={4}>
                    <button
                      type="button"
                      onClick={() => {
                        if (!isCompleted) playComplete()
                        else playTick()
                        onToggleComplete(lesson)
                      }}
                      className={`inline-flex items-center gap-2.5 border px-5 py-2.5 text-[14px] font-medium transition-colors ${
                        isCompleted
                          ? 'border-[#d1bc8c] bg-[#191816] text-[#d1bc8c] hover:bg-[#22201c]'
                          : 'border-[#dc1f3a] bg-[#dc1f3a] text-[#090909] hover:bg-[#ff4057]'
                      }`}
                    >
                      <Check className="h-4 w-4 stroke-[2.5]" />
                      <span>{isCompleted ? 'Completed' : 'Mark lesson complete'}</span>
                    </button>
                  </Magnet>
                </ClickSpark>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      playTick()
                      setEnrollModalOpen(true)
                    }}
                    className="inline-flex items-center gap-1.5 border border-[#262626] bg-[#111110] px-3 py-2 text-[12px] text-[#d1bc8c] transition-colors hover:border-[#d1bc8c]/60 hover:text-[#f2f2f2] cursor-pointer"
                  >
                    <Compass className="h-3.5 w-3.5" />
                    <span>Switch path</span>
                  </button>
                  <span className="hidden text-[12px] text-[#8f8d87] sm:inline">
                    Shortcuts:{' '}
                    <kbd className="border border-[#262626] bg-[#161615] px-1.5 py-0.5 font-mono text-[11px] text-[#d1bc8c]">
                      [
                    </kbd>{' '}
                    previous,{' '}
                    <kbd className="border border-[#262626] bg-[#161615] px-1.5 py-0.5 font-mono text-[11px] text-[#d1bc8c]">
                      ]
                    </kbd>{' '}
                    next,{' '}
                    <kbd className="border border-[#262626] bg-[#161615] px-1.5 py-0.5 font-mono text-[11px] text-[#d1bc8c]">
                      Cmd+K
                    </kbd>{' '}
                    jump
                  </span>
                </div>
              </div>

              <div className="mt-8 grid gap-4 border-t border-[#1c1c1a] pt-6 sm:grid-cols-2">
                {prev ? (
                  <button
                    type="button"
                    onClick={() => {
                      playTick()
                      onSelectLesson(prev.id)
                    }}
                    className="group flex flex-col items-start gap-1 border border-[#262626] bg-[#111110] p-4 text-left transition-colors hover:border-[#444440]"
                  >
                    <span className="flex items-center gap-1.5 text-[12px] text-[#8a8a8a]">
                      <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
                      Previous lesson
                    </span>
                    <span className="text-[14px] font-medium text-[#f2f2f2]">{prev.title}</span>
                  </button>
                ) : (
                  <div />
                )}

                {next ? (
                  <button
                    type="button"
                    onClick={() => {
                      playTick()
                      onAdvanceLesson(next.id)
                    }}
                    className="group flex flex-col items-end gap-1 border border-[#262626] bg-[#111110] p-4 text-right transition-colors hover:border-[#dc1f3a]"
                  >
                    <span className="flex items-center gap-1.5 text-[12px] text-[#8a8a8a]">
                      Next lesson
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                    <span className="text-[14px] font-medium text-[#f2f2f2]">{next.title}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      playTick()
                      setEnrollModalOpen(true)
                    }}
                    className="group flex flex-col items-end gap-1 border border-[#dc1f3a]/60 bg-[#141011] p-4 text-right transition-colors hover:border-[#dc1f3a] cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 text-[12px] text-[#d1bc8c]">
                      End of {trackMeta.shortTitle} track
                      <Compass className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-[14px] font-medium text-[#f2f2f2]">
                      Choose next path or module
                    </span>
                  </button>
                )}
              </div>
            </footer>
          </motion.article>
        </div>
      </main>

      <ModuleCompleteModal
        open={completeModalOpen}
        lesson={lesson}
        nextLesson={next}
        completedLessons={progress.completedLessons}
        enrolledTrack={progress.enrolledTrack}
        trackCompleted={trackStats.completed}
        trackTotal={trackStats.total}
        onClose={() => setCompleteModalOpen(false)}
        onGoNext={() => {
          onCompleteLesson(lesson)
          setCompleteModalOpen(false)
          if (next) {
            onAdvanceLesson(next.id)
          }
        }}
        onEnroll={(trackId, lessonId) => {
          onCompleteLesson(lesson)
          setCompleteModalOpen(false)
          onEnroll(trackId, lessonId)
        }}
      />

      <PathEnrollModal
        open={enrollModalOpen}
        completedLessons={progress.completedLessons}
        enrolledTrack={progress.enrolledTrack}
        currentTrack={lesson.track}
        preferSpecializations={lesson.track === 'core' && !next}
        onClose={() => setEnrollModalOpen(false)}
        onEnroll={onEnroll}
      />
    </div>
  )
}
