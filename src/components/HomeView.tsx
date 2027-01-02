import { useState } from 'react'
import { ArrowRight, BookOpen, Bookmark, Check, Code2, Compass, Copy, FlaskConical } from 'lucide-react'
import type { LabId, TrackId } from '../types/curriculum'
import {
  ALL_LESSONS,
  TRACKS,
  getEntryLessonForTrack,
  getLessonById,
  getModulesForTrack,
  getTotalXpAvailable,
  getTrackMeta,
  getTrackStats,
} from '../data'
import type { ProgressState } from '../lib/progress'
import {
  AnimatedContent,
  ClickSpark,
  CountUp,
  Magnet,
  SpotlightCard,
} from './reactbits'
import { BloodMark } from './BloodMark'
import { PathEnrollModal } from './PathEnrollPicker'
import { playTick } from '../lib/sfx'
import type { ReferenceTab } from './ReferenceView'

interface HomeViewProps {
  progress: ProgressState
  onStartTrack: (trackId: TrackId) => void
  onEnroll: (trackId: TrackId, lessonId?: string) => void
  onResumeLesson: (lessonId: string) => void
  onOpenLab: (labId: LabId) => void
  onOpenReference: (tab?: ReferenceTab) => void
}

export function HomeView({
  progress,
  onStartTrack,
  onEnroll,
  onResumeLesson,
  onOpenLab,
  onOpenReference,
}: HomeViewProps) {
  const [copiedCmd, setCopiedCmd] = useState(false)
  const [enrollModalOpen, setEnrollModalOpen] = useState(false)
  const [enrollInitialTrack, setEnrollInitialTrack] = useState<TrackId | null>(null)

  const totalLessons = ALL_LESSONS.length
  const totalCompleted = progress.completedLessons.length
  const totalXpAvailable = getTotalXpAvailable()
  const overallPct = totalLessons ? Math.round((totalCompleted / totalLessons) * 100) : 0
  const coreStats = getTrackStats('core', progress.completedLessons)
  const coreComplete = coreStats.total > 0 && coreStats.completed === coreStats.total
  const enrolledMeta = progress.enrolledTrack ? getTrackMeta(progress.enrolledTrack) : null

  const resumeLessonId =
    progress.lastLessonId && ALL_LESSONS.some((l) => l.id === progress.lastLessonId)
      ? progress.lastLessonId
      : progress.enrolledTrack
        ? getEntryLessonForTrack(progress.enrolledTrack, progress.completedLessons)?.id
        : ALL_LESSONS.find((l) => !progress.completedLessons.includes(l.id))?.id ?? ALL_LESSONS[0]?.id
  const resumeLesson = resumeLessonId ? getLessonById(resumeLessonId) : undefined

  const bookmarkedLessons = progress.bookmarks
    .map((id) => getLessonById(id))
    .filter((l): l is NonNullable<typeof l> => Boolean(l))
    .slice(0, 6)

  const quickCli = totalCompleted > 0 ? 'rite next' : 'rite init my-rite'

  const handleCopyCli = () => {
    void navigator.clipboard?.writeText(quickCli)
    playTick()
    setCopiedCmd(true)
    setTimeout(() => setCopiedCmd(false), 1600)
  }

  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] flex-col">
      {/* Focused Workspace Header */}
      <section className="border-b border-[#262626] bg-[#0c0c0b]">
        <div className="mx-auto max-w-6xl px-5 py-8 md:px-8 md:py-10">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="min-w-0">
              <h1 className="font-wordmark text-[clamp(2.2rem,4.6vw,3.4rem)] leading-[0.96] text-[#f2f2f2]">
                Rite workspace
              </h1>
              <p className="mt-2 max-w-[60ch] text-[14px] leading-[1.6] text-[#a2a2a2]">
                {totalCompleted > 0 && resumeLesson
                  ? `Continue with ${resumeLesson.title} (${getTrackMeta(resumeLesson.track).shortTitle}).`
                  : 'Start with Core, or enroll directly in any track or module below.'}
              </p>
              {enrolledMeta && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[12px]">
                  <span className="blood-stamp-flat text-[10px] tracking-[0.06em]">ENROLLED</span>
                  <span className="text-[#d1bc8c]">{enrolledMeta.title}</span>
                  <button
                    type="button"
                    onClick={() => {
                      playTick()
                      setEnrollInitialTrack(progress.enrolledTrack)
                      setEnrollModalOpen(true)
                    }}
                    className="text-[#8a8a8a] underline decoration-[#3a3a36] underline-offset-2 transition-colors hover:text-[#f2f2f2] cursor-pointer"
                  >
                    Change path
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-5 border border-[#262626] bg-[#111110] px-4 py-2.5 text-[13px] tabular-nums">
                <div>
                  <span className="text-[#757575]">Lessons </span>
                  <span className="font-semibold text-[#f2f2f2]">
                    <CountUp to={totalCompleted} />/{totalLessons}
                  </span>
                </div>
                <span className="h-4 w-px bg-[#262626]" />
                <div>
                  <span className="text-[#757575]">Solved </span>
                  <span className="font-semibold text-[#d1bc8c]">
                    <CountUp to={progress.solvedChallenges.length} />
                  </span>
                </div>
                <span className="h-4 w-px bg-[#262626]" />
                <div>
                  <span className="text-[#8f8d87]">XP </span>
                  <span className="font-semibold text-[#dc1f3a]">
                    <CountUp to={progress.xp} />
                  </span>
                  <span className="text-[#8f8d87]"> / {totalXpAvailable.toLocaleString()}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  playTick()
                  setEnrollInitialTrack(null)
                  setEnrollModalOpen(true)
                }}
                className="inline-flex items-center gap-2 border border-[#262626] bg-[#111110] px-4 py-2.5 text-[13px] font-medium text-[#d1bc8c] transition-colors hover:border-[#d1bc8c]/60 hover:text-[#f2f2f2] cursor-pointer"
              >
                <Compass className="h-4 w-4" />
                <span>Pick path</span>
              </button>

              <ClickSpark>
                <Magnet maxOffset={4}>
                  <button
                    type="button"
                    onClick={() => {
                      playTick()
                      if (resumeLessonId) onResumeLesson(resumeLessonId)
                      else onStartTrack('core')
                    }}
                    className="inline-flex items-center gap-2 bg-[#dc1f3a] px-5 py-2.5 text-[14px] font-semibold text-[#090909] transition-colors hover:bg-[#ff4057]"
                  >
                    <span>{totalCompleted > 0 ? 'Resume lesson' : 'Start core track'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </Magnet>
              </ClickSpark>
            </div>
          </div>

          <div className="mt-6 flex flex-col justify-between gap-4 border-t border-[#1e1e1c] pt-4 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="h-[3px] w-full max-w-md bg-[#1c1c1a]">
                <div
                  className="h-full bg-[#dc1f3a] transition-[width] duration-300"
                  style={{ width: `${overallPct}%` }}
                />
              </div>
              <span className="shrink-0 tabular-nums text-[12px] text-[#8a8a8a]">
                {overallPct}% complete
              </span>
            </div>

            <div className="flex min-w-0 items-center gap-2.5 bg-[#111110] px-3 py-1.5 text-[12px]">
              <code className="truncate text-[#d1bc8c]">{quickCli}</code>
              <button
                type="button"
                onClick={handleCopyCli}
                className="shrink-0 text-[#8a8a8a] transition-colors hover:text-[#f2f2f2]"
                aria-label="Copy Rite CLI command"
              >
                {copiedCmd ? <Check className="h-3.5 w-3.5 text-[#d1bc8c]" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 6 Curriculum Tracks (3x2 grid) */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-12 md:px-8">
        {coreComplete && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-[#dc1f3a]/40 bg-[#141011] px-4 py-3 text-[13px]">
            <div className="text-[#e3e1dd]">
              <span className="font-semibold text-[#d1bc8c]">Core complete.</span>{' '}
              Enroll directly in any specialization path or open a track’s modules to start at a specific section.
            </div>
            <button
              type="button"
              onClick={() => {
                playTick()
                setEnrollInitialTrack(null)
                setEnrollModalOpen(true)
              }}
              className="inline-flex items-center gap-1.5 border border-[#dc1f3a] bg-[#dc1f3a] px-3 py-1.5 text-[12px] font-semibold text-[#090909] transition-colors hover:bg-[#ff4057] cursor-pointer"
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Choose path</span>
            </button>
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {TRACKS.map((track, idx) => {
            const stats = getTrackStats(track.id, progress.completedLessons)
            const moduleCount = getModulesForTrack(track.id, progress.completedLessons).length
            const isEnrolled = progress.enrolledTrack === track.id
            return (
              <AnimatedContent key={track.id} delay={idx * 0.035} className="h-full">
                <SpotlightCard
                  active={isEnrolled}
                  onClick={() => {
                    playTick()
                    onEnroll(track.id)
                  }}
                  className="group flex h-full cursor-pointer flex-col"
                >
                  <div className="aspect-[16/9] w-full overflow-hidden border-b border-[#262626] bg-[#0a0a0a]">
                    <img
                      src={track.image}
                      alt={track.title}
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="blood-stamp-flat text-[11px] tracking-[0.04em]">
                        {isEnrolled ? 'ENROLLED' : track.accentStamp}
                      </span>
                      <span className="tabular-nums text-[12px] text-[#8a8a8a]">
                        {stats.completed}/{stats.total} lessons
                      </span>
                    </div>
                    <h2 className="mt-3.5 font-wordmark text-[1.7rem] leading-[1.02] text-[#f2f2f2]">
                      {track.title}
                    </h2>
                    {track.parentTrack && (
                      <p className="mt-1 text-[12px] text-[#d1bc8c]">
                        Builds on Browser &amp; WASM
                      </p>
                    )}
                    <p className="mt-2.5 flex-1 text-[13.5px] leading-[1.6] text-[#a2a2a2]">
                      {track.tagline}
                    </p>
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#1c1c1a] pt-3.5 text-[13px]">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#f2f2f2] transition-colors group-hover:text-[#dc1f3a]">
                        <span>{stats.completed > 0 ? 'Continue' : isEnrolled ? 'Open track' : 'Enroll'}</span>
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            playTick()
                            setEnrollInitialTrack(track.id)
                            setEnrollModalOpen(true)
                          }}
                          className="border border-[#262626] bg-[#161615] px-2 py-0.5 text-[11px] text-[#d1bc8c] transition-colors hover:border-[#d1bc8c]/60 hover:text-[#f2f2f2] cursor-pointer"
                        >
                          {moduleCount} modules
                        </button>
                        <span className="tabular-nums text-[12px] text-[#757575]">~{stats.totalMinutes}m</span>
                      </div>
                    </div>
                  </div>
                  <div className="h-[2px] w-full bg-[#1c1c1a]">
                    <div
                      className="h-full bg-[#dc1f3a] transition-[width] duration-300"
                      style={{ width: `${stats.pct}%` }}
                    />
                  </div>
                </SpotlightCard>
              </AnimatedContent>
            )
          })}
        </div>

        {/* Bookmarks (shown only once learner saves lessons) */}
        {bookmarkedLessons.length > 0 && (
          <section className="mt-12 border-t border-[#262626] pt-8">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#f2f2f2]">
              <Bookmark className="h-4 w-4 text-[#dc1f3a]" />
              Bookmarked lessons
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {bookmarkedLessons.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    playTick()
                    onResumeLesson(item.id)
                  }}
                  className="flex items-center justify-between gap-3 border border-[#262626] bg-[#111110] px-4 py-3 text-left transition-colors hover:border-[#dc1f3a]"
                >
                  <div className="min-w-0">
                    <div className="truncate text-[13.5px] font-medium text-[#f2f2f2]">{item.title}</div>
                    <div className="text-[12px] text-[#8f8d87]">
                      {getTrackMeta(item.track).shortTitle} · {item.durationMin}m
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#757575]" />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Compact Teaching Tools strip */}
        <section className="mt-12 grid gap-px border border-[#262626] bg-[#262626] sm:grid-cols-3">
          <button
            type="button"
            onClick={() => {
              playTick()
              onOpenReference('cheatsheet')
            }}
            className="group flex items-start gap-3.5 bg-[#0e0e0d] p-5 text-left transition-colors hover:bg-[#141413]"
          >
            <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-[#dc1f3a]" />
            <div className="min-w-0">
              <div className="text-[14px] font-semibold text-[#f2f2f2] group-hover:text-[#dc1f3a]">
                Field reference
              </div>
              <p className="mt-1 text-[13px] text-[#8a8a8a]">
                Cheatsheet, error decoder, and package index.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              playTick()
              onOpenLab('ownership-sim')
            }}
            className="group flex items-start gap-3.5 bg-[#0e0e0d] p-5 text-left transition-colors hover:bg-[#141413]"
          >
            <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-[#d1bc8c]" />
            <div className="min-w-0">
              <div className="text-[14px] font-semibold text-[#f2f2f2] group-hover:text-[#d1bc8c]">
                Lab sandbox
              </div>
              <p className="mt-1 text-[13px] text-[#8a8a8a]">
                Open all 12 simulators and the game arena on demand.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              playTick()
              onOpenReference('playground')
            }}
            className="group flex items-start gap-3.5 bg-[#0e0e0d] p-5 text-left transition-colors hover:bg-[#141413]"
          >
            <Code2 className="mt-0.5 h-4 w-4 shrink-0 text-[#a8a195]" />
            <div className="min-w-0">
              <div className="text-[14px] font-semibold text-[#f2f2f2] group-hover:text-[#f2f2f2]">
                Lint playground
              </div>
              <p className="mt-1 text-[13px] text-[#8a8a8a]">
                Draft Blood snippets with live 0.0.30 pitfall checks.
              </p>
            </div>
          </button>
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-[#262626] bg-[#0a0a0a] py-8">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-5 text-[13px] text-[#757575] sm:flex-row sm:items-center md:px-8">
          <div className="flex items-center gap-2.5">
            <BloodMark size={18} />
            <span className="font-wordmark text-[1.1rem] text-[#dc1f3a]">RITE</span>
            <span>· Local learning workbench</span>
          </div>
          <a href="https://blood-lang.org/" target="_blank" rel="noreferrer" className="transition-colors hover:text-[#f2f2f2]">
            blood-lang.org ↗
          </a>
        </div>
      </footer>
      <PathEnrollModal
        open={enrollModalOpen}
        completedLessons={progress.completedLessons}
        enrolledTrack={progress.enrolledTrack}
        preferSpecializations={coreComplete && !enrollInitialTrack}
        initialExpandedTrack={enrollInitialTrack}
        onClose={() => setEnrollModalOpen(false)}
        onEnroll={onEnroll}
      />
    </div>
  )
}
