import { useEffect, useRef } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, CheckCircle2, Clock, X } from 'lucide-react'
import type { Lesson } from '../types/curriculum'
import { getTrackMeta } from '../data'
import { playTick } from '../lib/sfx'

interface ModuleCompleteModalProps {
  open: boolean
  lesson: Lesson
  nextLesson: Lesson | null
  trackCompleted: number
  trackTotal: number
  onClose: () => void
  onGoNext: () => void
}

export function ModuleCompleteModal({
  open,
  lesson,
  nextLesson,
  trackCompleted,
  trackTotal,
  onClose,
  onGoNext,
}: ModuleCompleteModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const primaryBtnRef = useRef<HTMLButtonElement>(null)
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open) {
      if (!dialog.open) {
        dialog.showModal()
        primaryBtnRef.current?.focus()
      }
    } else if (dialog.open) {
      dialog.close()
    }
  }, [open])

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
  const nextTrack = nextLesson ? getTrackMeta(nextLesson.track) : null
  const switchingTrack = Boolean(nextLesson && nextLesson.track !== lesson.track)
  const pct = trackTotal > 0 ? Math.round((trackCompleted / trackTotal) * 100) : 0

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="module-complete-title"
      onClose={handleClose}
      className="rite-modal m-auto w-[min(460px,calc(100vw-2rem))] border border-[#3a3a36] bg-[#111110] p-0 text-[#e3e1dd] shadow-2xl"
    >
      {open && (
        <motion.div
          initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: reducedMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* Top crimson accent strip */}
          <div className="h-[2px] w-full bg-[#dc1f3a]" />

          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-[#262626] px-5 py-4">
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-[#d1bc8c]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#dc1f3a]" />
                <span>Challenge passed</span>
              </div>
              <h1
                id="module-complete-title"
                className="font-wordmark text-[2rem] leading-[0.98] text-[#f2f2f2]"
              >
                Module complete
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
          <div className="space-y-4 px-5 py-5">
            <p className="text-[13.5px] leading-[1.6] text-[#c8c4bc]">
              {nextLesson ? (
                <>
                  You finished <span className="text-[#f2f2f2]">{lesson.title}</span>. Would you
                  like to go to the next one?
                </>
              ) : (
                <>
                  You finished <span className="text-[#f2f2f2]">{lesson.title}</span> — the final
                  lesson in the curriculum.
                </>
              )}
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
            {nextLesson && nextTrack && (
              <div className="border border-[#262626] bg-[#0a0a0a] px-3.5 py-3">
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.12em] text-[#8f8d87]">
                  <span>{switchingTrack ? `Next track · ${nextTrack.shortTitle}` : 'Up next'}</span>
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

          {/* Footer actions */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#262626] bg-[#0c0c0b] px-5 py-3.5">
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
              <span>{nextLesson ? 'Go to next one' : 'Done'}</span>
              {nextLesson && <ArrowRight className="h-3.5 w-3.5" />}
            </button>
          </div>
        </motion.div>
      )}
    </dialog>
  )
}
