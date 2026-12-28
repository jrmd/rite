import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Check, ChevronDown, Clock, Compass, X } from 'lucide-react'
import type { TrackId } from '../types/curriculum'
import { TRACKS, getModulesForTrack, getTrackMeta, getTrackStats } from '../data'
import { playTick } from '../lib/sfx'

interface PathEnrollPickerProps {
  completedLessons: string[]
  enrolledTrack: TrackId | null
  currentTrack?: TrackId
  preferSpecializations?: boolean
  initialExpandedTrack?: TrackId | null
  onEnroll: (trackId: TrackId, lessonId?: string) => void
}

export function PathEnrollPicker({
  completedLessons,
  enrolledTrack,
  currentTrack,
  preferSpecializations = false,
  initialExpandedTrack = null,
  onEnroll,
}: PathEnrollPickerProps) {
  const [expandedTrack, setExpandedTrack] = useState<TrackId | null>(initialExpandedTrack)
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    setExpandedTrack(initialExpandedTrack)
  }, [initialExpandedTrack])

  const orderedTracks = preferSpecializations
    ? [...TRACKS.filter((t) => t.id !== 'core'), ...TRACKS.filter((t) => t.id === 'core')]
    : TRACKS

  return (
    <div className="space-y-2.5">
      {orderedTracks.map((track) => {
        const stats = getTrackStats(track.id, completedLessons)
        const modules = getModulesForTrack(track.id, completedLessons)
        const isEnrolled = enrolledTrack === track.id
        const isCurrent = currentTrack === track.id
        const isExpanded = expandedTrack === track.id
        const isDone = stats.total > 0 && stats.completed === stats.total
        const parentMeta = track.parentTrack ? getTrackMeta(track.parentTrack) : null

        const primaryLabel = isEnrolled
          ? isDone
            ? 'Review'
            : 'Continue'
          : isDone
            ? 'Revisit'
            : stats.completed > 0
              ? 'Enroll & resume'
              : 'Enroll'

        return (
          <div
            key={track.id}
            className={`border transition-colors ${
              isEnrolled
                ? 'border-[#dc1f3a]/70 bg-[#141011]'
                : isExpanded
                  ? 'border-[#3a3a36] bg-[#131312]'
                  : 'border-[#262626] bg-[#0e0e0d] hover:border-[#3a3a36]'
            }`}
          >
            <div className="flex flex-col gap-3 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-wordmark text-[1.2rem] leading-none text-[#f2f2f2]">
                    {track.title}
                  </span>
                  {isEnrolled && (
                    <span className="blood-stamp-flat text-[10px] tracking-[0.06em]">
                      ENROLLED
                    </span>
                  )}
                  {!isEnrolled && isCurrent && (
                    <span className="border border-[#d1bc8c]/40 bg-[#1a1814] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[#d1bc8c]">
                      Current
                    </span>
                  )}
                  {!isEnrolled && !isCurrent && (
                    <span className="border border-[#262626] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[#8f8d87]">
                      {track.accentStamp}
                    </span>
                  )}
                </div>

                <p className="text-[12px] leading-[1.5] text-[#a2a2a2]">
                  {track.tagline}
                  {parentMeta && (
                    <span className="ml-2 text-[#d1bc8c]">· Builds on {parentMeta.shortTitle}</span>
                  )}
                </p>

                <div className="flex items-center gap-3 pt-0.5">
                  <div className="h-[2px] w-28 bg-[#1c1c1a]">
                    <div
                      className="h-full bg-[#dc1f3a] transition-[width] duration-300"
                      style={{ width: `${stats.pct}%` }}
                    />
                  </div>
                  <span className="tabular-nums text-[11px] text-[#8a8a8a]">
                    {stats.completed}/{stats.total} lessons · ~{stats.totalMinutes} min
                  </span>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => {
                    playTick()
                    setExpandedTrack((prev) => (prev === track.id ? null : track.id))
                  }}
                  className="inline-flex items-center gap-1 border border-[#262626] bg-[#161615] px-2.5 py-1.5 text-[11.5px] text-[#a8a195] transition-colors hover:border-[#444440] hover:text-[#f2f2f2] cursor-pointer"
                >
                  <span>Modules ({modules.length})</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTick()
                    onEnroll(track.id)
                  }}
                  className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[11.5px] font-semibold transition-colors cursor-pointer ${
                    isEnrolled
                      ? 'border-[#d1bc8c] bg-[#1c1a15] text-[#d1bc8c] hover:bg-[#25221c]'
                      : 'border-[#dc1f3a] bg-[#dc1f3a] text-[#090909] hover:bg-[#ff4057]'
                  }`}
                >
                  <span>{primaryLabel}</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            </div>

            <AnimatePresence initial={false}>
              {isExpanded && (
                <motion.div
                  initial={reducedMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={reducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  transition={{ duration: reducedMotion ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <div className="divide-y divide-[#1e1e1c] border-t border-[#262626] bg-[#0a0a0a]">
                    {modules.map((mod, idx) => {
                      const modDone = mod.total > 0 && mod.completed === mod.total
                      const targetLesson = mod.firstIncomplete ?? mod.firstLesson
                      return (
                        <button
                          key={mod.title}
                          type="button"
                          onClick={() => {
                            playTick()
                            onEnroll(track.id, targetLesson.id)
                          }}
                          className="group flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[#141413] cursor-pointer"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center border font-mono text-[10px] ${
                                modDone
                                  ? 'border-[#dc1f3a] bg-[#dc1f3a] text-[#090909]'
                                  : 'border-[#333330] text-[#757575]'
                              }`}
                            >
                              {modDone ? <Check className="h-3 w-3 stroke-[3]" /> : idx + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="truncate text-[13px] font-medium text-[#e3e1dd] group-hover:text-[#f2f2f2]">
                                {mod.title}
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#757575]">
                                <span className="tabular-nums">
                                  {mod.completed}/{mod.total} done
                                </span>
                                <span>·</span>
                                <span className="inline-flex items-center gap-1 tabular-nums">
                                  <Clock className="h-3 w-3" />
                                  {mod.totalMinutes} min
                                </span>
                                {!modDone && mod.firstIncomplete && (
                                  <>
                                    <span>·</span>
                                    <span className="truncate text-[#8f8d87]">
                                      Starts at {mod.firstIncomplete.title}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <span className="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-medium text-[#d1bc8c] transition-colors group-hover:text-[#ff4057]">
                            <span>{modDone ? 'Open' : 'Enroll here'}</span>
                            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )
      })}
    </div>
  )
}

interface PathEnrollModalProps {
  open: boolean
  title?: string
  subtitle?: string
  completedLessons: string[]
  enrolledTrack: TrackId | null
  currentTrack?: TrackId
  preferSpecializations?: boolean
  initialExpandedTrack?: TrackId | null
  onClose: () => void
  onEnroll: (trackId: TrackId, lessonId?: string) => void
}

export function PathEnrollModal({
  open,
  title = 'Choose a path or module',
  subtitle = 'Pick any specialization track freely, or expand a track to enroll in a specific module without prerequisites.',
  completedLessons,
  enrolledTrack,
  currentTrack,
  preferSpecializations = false,
  initialExpandedTrack = null,
  onClose,
  onEnroll,
}: PathEnrollModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open) {
      if (!dialog.open) dialog.showModal()
    } else if (dialog.open) {
      dialog.close()
    }
  }, [open])

  // Light-dismiss fallback for browsers without <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect()
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
    }

    let pressedOutside = false
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e)
    }
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close()
      pressedOutside = false
    }

    dialog.addEventListener('pointerdown', onPointerDown)
    dialog.addEventListener('pointerup', onPointerUp)
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown)
      dialog.removeEventListener('pointerup', onPointerUp)
    }
  }, [])

  const handleClose = () => {
    if (dialogRef.current) dialogRef.current.returnValue = ''
    onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="path-enroll-title"
      onClose={handleClose}
      className="rite-modal m-auto w-[min(700px,calc(100vw-2rem))] max-h-[88vh] overflow-hidden border border-[#3a3a36] bg-[#111110] p-0 text-[#e3e1dd] shadow-2xl"
    >
      {open && (
        <motion.div
          initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: reducedMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="flex max-h-[88vh] flex-col"
        >
          <div className="h-[2px] w-full shrink-0 bg-[#dc1f3a]" />

          <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#262626] px-5 py-4">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#d1bc8c]">
                <Compass className="h-3.5 w-3.5 shrink-0 text-[#dc1f3a]" />
                <span>Enroll in a path</span>
              </div>
              <h2
                id="path-enroll-title"
                className="font-wordmark text-[1.9rem] leading-[0.98] text-[#f2f2f2]"
              >
                {title}
              </h2>
              <p className="pt-0.5 text-[12.5px] leading-[1.5] text-[#a2a2a2]">{subtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                playTick()
                dialogRef.current?.close()
              }}
              aria-label="Close enrollment dialog"
              className="flex h-7 w-7 shrink-0 items-center justify-center border border-[#262626] text-[#8a8a8a] transition-colors hover:border-[#444440] hover:text-[#f2f2f2] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="overflow-y-auto px-5 py-4">
            <PathEnrollPicker
              completedLessons={completedLessons}
              enrolledTrack={enrolledTrack}
              currentTrack={currentTrack}
              preferSpecializations={preferSpecializations}
              initialExpandedTrack={initialExpandedTrack}
              onEnroll={(trackId, lessonId) => {
                onEnroll(trackId, lessonId)
                onClose()
              }}
            />
          </div>

          <div className="flex shrink-0 items-center justify-between border-t border-[#262626] bg-[#0c0c0b] px-5 py-3">
            <span className="text-[11px] text-[#757575]">
              CLI tip: <code className="text-[#d1bc8c]">rite enroll &lt;track&gt;</code> sets your active path for <code className="text-[#d1bc8c]">rite next</code>.
            </span>
            <button
              type="button"
              onClick={() => {
                playTick()
                dialogRef.current?.close()
              }}
              className="border border-[#262626] bg-[#161615] px-3.5 py-1.5 text-[12px] font-medium text-[#a8a195] transition-colors hover:border-[#444440] hover:text-[#f2f2f2] cursor-pointer"
            >
              Close
            </button>
          </div>
        </motion.div>
      )}
    </dialog>
  )
}
