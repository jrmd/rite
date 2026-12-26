import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, CheckCircle2, RefreshCw, X, XCircle } from 'lucide-react'
import type { SyncEventPayload } from '../lib/api'
import { getLessonById } from '../data'
import { playTick } from '../lib/sfx'

export type LiveToastKind = 'submission_passed' | 'submission_failed' | 'progress' | 'info'

export interface LiveToastItem {
  id: string
  kind: LiveToastKind
  title: string
  detail?: string
  lessonId?: string
  durationMs?: number
  sourceHash?: string
  createdAt: number
}

export interface LiveSyncToastProps {
  toasts: LiveToastItem[]
  onDismiss: (id: string) => void
  onSelectLesson?: (lessonId: string) => void
  autoDismissMs?: number
}

let toastSeq = 0

export function buildToastFromSyncEvent(
  event: SyncEventPayload,
  lessonTitle?: string,
): LiveToastItem | null {
  const createdAt = Date.now()
  toastSeq += 1
  const id = `sync-${createdAt}-${toastSeq}`

  if (event.type === 'submission') {
    const sub = event.submission
    const label = lessonTitle ?? getLessonById(sub.lessonId)?.title ?? sub.lessonId
    const shortHash = sub.sourceHash ? ` · #${sub.sourceHash.slice(0, 8)}` : ''
    if (sub.passed) {
      return {
        id,
        kind: 'submission_passed',
        title: 'Challenge verified',
        detail: `${label} · ${sub.durationMs}ms${shortHash}`,
        lessonId: sub.lessonId,
        durationMs: sub.durationMs,
        sourceHash: sub.sourceHash,
        createdAt,
      }
    }
    return {
      id,
      kind: 'submission_failed',
      title: 'Verification failed',
      detail: `${label} · ${sub.durationMs}ms${shortHash}`,
      lessonId: sub.lessonId,
      durationMs: sub.durationMs,
      sourceHash: sub.sourceHash,
      createdAt,
    }
  }

  if (event.type === 'progress') {
    const p = event.progress
    return {
      id,
      kind: 'progress',
      title: 'Local state synced',
      detail: `${p.solvedChallenges.length} solved · ${p.completedLessons.length} lessons · ${p.xp} XP`,
      createdAt,
    }
  }

  return null
}

function ToastCard({
  toast,
  onDismiss,
  onSelectLesson,
  autoDismissMs,
}: {
  toast: LiveToastItem
  onDismiss: (id: string) => void
  onSelectLesson?: (lessonId: string) => void
  autoDismissMs: number
}) {
  const reducedMotion = useReducedMotion()
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (autoDismissMs <= 0 || paused) return
    const timer = window.setTimeout(() => onDismiss(toast.id), autoDismissMs)
    return () => window.clearTimeout(timer)
  }, [autoDismissMs, paused, toast.id, onDismiss])

  const isFailed = toast.kind === 'submission_failed'
  const canJump = Boolean(toast.lessonId && onSelectLesson)

  const Icon =
    toast.kind === 'submission_passed'
      ? CheckCircle2
      : toast.kind === 'submission_failed'
        ? XCircle
        : RefreshCw

  const borderClass = isFailed ? 'border-[#5c252f]' : 'border-[#dc1f3a]'
  const iconClass = isFailed ? 'text-[#ff4057]' : 'text-[#dc1f3a]'

  const handleCardClick = () => {
    playTick()
    if (canJump && toast.lessonId && onSelectLesson) {
      onSelectLesson(toast.lessonId)
    }
    onDismiss(toast.id)
  }

  return (
    <motion.div
      layout={!reducedMotion}
      initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 12, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 16, scale: 0.98 }}
      transition={{ duration: reducedMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`pointer-events-auto border ${borderClass} bg-[#111110]/96 shadow-2xl backdrop-blur-[2px]`}
    >
      <div className="flex items-start gap-2.5 p-3">
        <button
          type="button"
          onClick={handleCardClick}
          className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
        >
          <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconClass}`} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="truncate text-[12px] font-semibold tracking-wide text-[#f2f2f2] uppercase">
                {toast.title}
              </span>
              {canJump && (
                <ArrowRight className="h-3 w-3 shrink-0 text-[#dc1f3a]" />
              )}
            </div>
            {toast.detail && (
              <div className="mt-0.5 truncate text-[11px] text-[#a8a195]">
                {toast.detail}
              </div>
            )}
            {canJump && (
              <div className="mt-1 text-[10px] tracking-wider text-[#d1bc8c] uppercase">
                Open lesson
              </div>
            )}
          </div>
        </button>
        <button
          type="button"
          onClick={() => {
            playTick()
            onDismiss(toast.id)
          }}
          aria-label="Dismiss notification"
          className="flex h-5 w-5 shrink-0 items-center justify-center text-[#6f6f6a] transition-colors hover:text-[#f2f2f2]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </motion.div>
  )
}

export function LiveSyncToast({
  toasts,
  onDismiss,
  onSelectLesson,
  autoDismissMs = 5600,
}: LiveSyncToastProps) {
  return (
    <div
      aria-live="polite"
      aria-relevant="additions text"
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2"
    >
      <AnimatePresence initial={false}>
        {toasts.slice(-4).map((toast) => (
          <ToastCard
            key={toast.id}
            toast={toast}
            onDismiss={onDismiss}
            onSelectLesson={onSelectLesson}
            autoDismissMs={autoDismissMs}
          />
        ))}
      </AnimatePresence>
    </div>
  )
}
