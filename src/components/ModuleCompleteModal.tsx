import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, Compass, X } from 'lucide-react'
import type { Lesson, TrackId } from '../types/curriculum'
import { getTrackMeta } from '../data'
import { PathEnrollPicker } from './PathEnrollPicker'
import { playTick } from '../lib/sfx'

interface ModuleCompleteModalProps {
  open: boolean
  lesson: Lesson
  /** Next lesson in the same track, or null when this is the final lesson of the track. */
  nextLesson: Lesson | null
  completedLessons: string[]
  enrolledTrack: TrackId | null
  trackCompleted: number
  trackTotal: number
  onClose: () => void
  onGoNext: () => void
  onEnroll: (trackId: TrackId, lessonId?: string) => void
}

export function ModuleCompleteModal({
  open,
  lesson,
  nextLesson,
  completedLessons,
  enrolledTrack,
  trackCompleted,
  trackTotal,
  onClose,
  onGoNext,
  onEnroll,
}: ModuleCompleteModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const primaryBtnRef = useRef<HTMLButtonElement>(null)
  const reducedMotion = useReducedMotion()
  const [mode, setMode] = useState<'summary' | 'paths'>(() => (nextLesson ? 'summary' : 'paths'))

  useEffect(() => {
    if (open) {
      setMode(nextLesson ? 'summary' : 'paths')
    }
  }, [open, lesson.id, nextLesson])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open) {
      if (!dialog.open) {
        dialog.showModal()
        if (nextLesson) primaryBtnRef.current?.focus()
      }
    } else if (dialog.open) {
      dialog.close()
    }
  }, [open, nextLesson])

  // Light-dismiss fallback for browsers without <dialog closedby="any"> (e.g. Safari)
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
      if (pressedOutside && isOutside(e)) {
        dialog.close()
      }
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
    const dialog = dialogRef.current
    if (dialog) {
      dialog.returnValue = ''
    }
    onClose()
  }

  const currentTrack = getTrackMeta(lesson.track)
  const pct = trackTotal > 0 ? Math.round((trackCompleted / trackTotal) * 100) : 0
  const isTrackEnd = !nextLesson
  const isCoreEnd = isTrackEnd && lesson.track === 'core'
  const showPaths = mode === 'paths' || isTrackEnd

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="module-complete-title"
      onClose={handleClose}
      className={`rite-modal m-auto max-h-[88vh] overflow-hidden border border-[#3a3a36] bg-[#111110] p-0 text-[#e3e1dd] shadow-2xl transition-[width] duration-200 ${
        showPaths ? 'w-[min(700px,calc(100vw-2rem))]' : 'w-[min(480px,calc(100vw-2rem))]'
      }`}
    >
      {open && (
        <motion.div
          initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: reducedMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="flex max-h-[88vh] flex-col"
        >
          {/* Top crimson accent strip */}
          <div className="h-[2px] w-full shrink-0 bg-[#dc1f3a]" />

          {/* Header */}
          <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#262626] px-5 py-4">
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-[#d1bc8c]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#dc1f3a]" />
                <span>
                  {isTrackEnd ? `${currentTrack.shortTitle} track finished` : 'Challenge passed'}
                </span>
              </div>
              <h1
                id="module-complete-title"
                className="font-wordmark text-[2rem] leading-[0.98] text-[#f2f2f2]"
              >
                {showPaths
                  ? isCoreEnd
                    ? 'Choose your next path'
                    : 'Enroll in another path'
                  : 'Module complete'}
              </h1>
            </div>
            <button
              type="button"
              onClick={() => {
                playTick()
                dialogRef.current?.close()
              }}
              aria-label="Close module complete dialog"
              className="flex h-7 w-7 shrink-0 items-center justify-center border border-[#262626] text-[#8a8a8a] transition-colors hover:border-[#444440] hover:text-[#f2f2f2] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Body */}
          {showPaths ? (
            <div className="space-y-4 overflow-y-auto px-5 py-4">
              <p className="text-[13px] leading-[1.55] text-[#c8c4bc]">
                {isCoreEnd ? (
                  <>
                    You finished <span className="text-[#f2f2f2]">{lesson.title}</span>. Pick any
                    specialization path below, or expand a track to enroll in a specific module —
                    no required order.
                  </>
                ) : isTrackEnd ? (
                  <>
                    You finished <span className="text-[#f2f2f2]">{lesson.title}</span>, the final
                    lesson in <span className="text-[#f2f2f2]">{currentTrack.shortTitle}</span>.
                    Choose which path or module to enroll in next.
                  </>
                ) : (
                  <>
                    You finished <span className="text-[#f2f2f2]">{lesson.title}</span>. Switch to
                    another track or jump directly into a specific module.
                  </>
                )}
              </p>

              <PathEnrollPicker
                completedLessons={completedLessons}
                enrolledTrack={enrolledTrack}
                currentTrack={lesson.track}
                preferSpecializations={isCoreEnd}
                onEnroll={(trackId, lessonId) => {
                  onEnroll(trackId, lessonId)
                }}
              />
            </div>
          ) : (
            <div className="space-y-4 px-5 py-5">
              <p className="text-[13.5px] leading-[1.6] text-[#c8c4bc]">
                You finished <span className="text-[#f2f2f2]">{lesson.title}</span>. Move on to the
                next lesson in {currentTrack.shortTitle}, or enroll in a different path.
              </p>

              {/* Track progress line */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[#8f8d87]">
                  <span>{currentTrack.shortTitle} track</span>
                  <span className="tabular-nums text-[#a8a195]">
                    {trackCompleted}/{trackTotal} ({pct}%)
                  </span>
                </div>
                <div className="h-[2px] w-full bg-[#1c1c1a]">
                  <div
                    className="h-full bg-[#dc1f3a] transition-[width] duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              {/* Next lesson preview */}
              {nextLesson && (
                <div className="border border-[#262626] bg-[#0a0a0a] px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.12em] text-[#8f8d87]">
                    <span>Up next in {currentTrack.shortTitle}</span>
                    <span className="inline-flex items-center gap-1 tabular-nums text-[#d1bc8c]">
                      <Clock className="h-3 w-3 text-[#757575]" />
                      {nextLesson.durationMin} min · {nextLesson.xp} XP
                    </span>
                  </div>
                  <div className="mt-1 text-[14px] font-semibold text-[#f2f2f2]">
                    {nextLesson.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#757575]">{nextLesson.moduleTitle}</div>
                </div>
              )}
            </div>
          )}

          {/* Footer actions */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-t border-[#262626] bg-[#0c0c0b] px-5 py-3.5">
            {showPaths && nextLesson ? (
              <button
                type="button"
                onClick={() => {
                  playTick()
                  setMode('summary')
                }}
                className="inline-flex items-center gap-1.5 border border-[#262626] bg-[#161615] px-3 py-2 text-[12px] font-medium text-[#a8a195] transition-colors hover:border-[#444440] hover:text-[#f2f2f2] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>
            ) : !showPaths ? (
              <button
                type="button"
                onClick={() => {
                  playTick()
                  setMode('paths')
                }}
                className="inline-flex items-center gap-1.5 border border-[#262626] bg-[#161615] px-3 py-2 text-[12px] font-medium text-[#d1bc8c] transition-colors hover:border-[#d1bc8c]/60 hover:text-[#f2f2f2] cursor-pointer"
              >
                <Compass className="h-3.5 w-3.5" />
                <span>Enroll in another path</span>
              </button>
            ) : (
              <span className="text-[11px] text-[#757575]">
                No prerequisites locked — jump to any module.
              </span>
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  playTick()
                  dialogRef.current?.close()
                }}
                className="border border-[#262626] bg-[#161615] px-3.5 py-2 text-[12px] font-medium text-[#a8a195] transition-colors hover:border-[#444440] hover:text-[#f2f2f2] cursor-pointer"
              >
                Stay here
              </button>
              {!showPaths && nextLesson && (
                <button
                  ref={primaryBtnRef}
                  type="button"
                  autoFocus
                  onClick={() => {
                    playTick()
                    onGoNext()
                  }}
                  className="inline-flex items-center gap-2 border border-[#dc1f3a] bg-[#dc1f3a] px-4 py-2 text-[12px] font-semibold text-[#090909] transition-colors hover:bg-[#ff4057] cursor-pointer"
                >
                  <span>Go to next one</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </dialog>
  )
}
