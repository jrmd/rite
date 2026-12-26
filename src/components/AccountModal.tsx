import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  HardDrive,
  RefreshCw,
  ServerOff,
  Terminal,
  X,
  XCircle,
} from 'lucide-react'
import {
  checkHealth,
  type LocalHealth,
  type RemoteProgress,
  type SubmissionRecord,
} from '../lib/api'
import { getLessonById } from '../data'
import { playTick } from '../lib/sfx'

export interface LocalHostModalProps {
  open: boolean
  onClose: () => void
  health?: LocalHealth | null
  hostPaired?: boolean
  progress?: RemoteProgress | null
  submissions?: SubmissionRecord[]
  sseConnected: boolean
  activeLessonId?: string | null
  onSelectLesson?: (lessonId: string) => void
  onRefreshHealth?: () => Promise<LocalHealth | void> | void
  onSyncNow?: () => Promise<void> | void
}

function formatShortTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000)
  if (diffSec < 60) return 'just now'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function LocalHostModal({
  open,
  onClose,
  health,
  hostPaired,
  progress,
  submissions,
  sseConnected,
  activeLessonId: _activeLessonId,
  onSelectLesson,
  onRefreshHealth,
  onSyncNow,
}: LocalHostModalProps) {
  const reducedMotion = useReducedMotion()
  const [localHealth, setLocalHealth] = useState<LocalHealth | null>(health ?? null)
  const [checkingHealth, setCheckingHealth] = useState(false)
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null)
  const [expandedSubId, setExpandedSubId] = useState<string | null>(null)
  const [syncing, setSyncing] = useState(false)
  const copyTimerRef = useRef<number | null>(null)

  const effectiveHealth = localHealth ?? health ?? null
  const isConnected = effectiveHealth?.ok === true
  const isPaired = hostPaired === undefined ? isConnected : hostPaired
  const needsPairing = isConnected && !isPaired

  useEffect(() => {
    if (health !== undefined) {
      setLocalHealth(health)
    }
  }, [health])

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setCheckingHealth(true)
    void checkHealth().then((res) => {
      if (cancelled) return
      setLocalHealth(res)
      setCheckingHealth(false)
    })
    return () => {
      cancelled = true
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  const cliCommands = useMemo(() => {
    return [
      { label: 'Launch local host', cmd: 'rite open' },
      { label: 'Create workspace', cmd: 'rite init my-rite' },
      { label: 'Next challenge', cmd: 'rite next' },
      { label: 'Check locally', cmd: 'rite check' },
      { label: 'Watch & live sync', cmd: 'rite watch' },
    ]
  }, [])

  const recentSubmissions = useMemo<SubmissionRecord[]>(() => {
    const list = submissions ?? progress?.submissions ?? []
    return list.slice(0, 12)
  }, [submissions, progress?.submissions])

  const handleRetryHealth = async () => {
    playTick()
    setCheckingHealth(true)
    if (onRefreshHealth) {
      const result = await onRefreshHealth()
      if (result && typeof result === 'object' && 'ok' in result) {
        setLocalHealth(result)
        setCheckingHealth(false)
        return
      }
    }
    const res = await checkHealth()
    setLocalHealth(res)
    setCheckingHealth(false)
  }

  const handleCopy = async (cmd: string) => {
    playTick()
    try {
      await navigator.clipboard.writeText(cmd)
      setCopiedCmd(cmd)
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
      copyTimerRef.current = window.setTimeout(() => setCopiedCmd(null), 1600)
    } catch {
      // clipboard unavailable
    }
  }

  const handleSyncClick = async () => {
    if (!onSyncNow) return
    playTick()
    setSyncing(true)
    try {
      await onSyncNow()
    } finally {
      setSyncing(false)
    }
  }

  const motionDuration = reducedMotion ? 0 : 0.16

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: motionDuration, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#0a0a0a]/82 px-4 pt-[7vh] pb-10 backdrop-blur-[2px]"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Local Rite CLI host and recent test runs"
        >
          <motion.div
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.985 }}
            transition={{ duration: reducedMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl border border-[#3a3a36] bg-[#111110] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-4 border-b border-[#262626] px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <Terminal className="h-4 w-4 shrink-0 text-[#dc1f3a]" />
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-semibold tracking-wider text-[#f2f2f2] uppercase">
                    Local CLI Host
                  </div>
                  <div className="text-[11px] text-[#757575]">
                    Zero accounts, zero cloud servers. Local blood compiler &amp; state.json sync.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close local host modal"
                className="flex h-7 w-7 items-center justify-center border border-[#262626] text-[#8a8a8a] transition-colors hover:border-[#444440] hover:text-[#f2f2f2]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="divide-y divide-[#262626]">
              {/* Connection Status */}
              {isConnected && isPaired ? (
                <div className="flex flex-wrap items-center justify-between gap-4 bg-[#141111] px-5 py-4">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={`h-2 w-2 shrink-0 bg-[#dc1f3a] ${
                          sseConnected && !reducedMotion ? 'animate-pulse' : ''
                        }`}
                      />
                      <span className="text-[13px] font-semibold text-[#f2f2f2]">
                        Connected to local CLI
                      </span>
                      {effectiveHealth?.bloodVersion && (
                        <span className="border border-[#3a3a36] bg-[#0a0a0a] px-2 py-0.5 text-[10px] text-[#d1bc8c]">
                          {effectiveHealth.bloodVersion}
                        </span>
                      )}
                      <span
                        className={`border px-2 py-0.5 text-[10px] tracking-wider uppercase ${
                          sseConnected
                            ? 'border-[#dc1f3a]/70 bg-[#190f11] text-[#f2f2f2]'
                            : 'border-[#262626] bg-[#161615] text-[#757575]'
                        }`}
                      >
                        {sseConnected ? 'SSE live' : 'SSE reconnecting'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-[#a8a195]">
                      <HardDrive className="h-3 w-3 shrink-0 text-[#757575]" />
                      <span className="truncate">
                        Persisted locally at{' '}
                        <code className="text-[#d1bc8c]">
                          ~/.local/share/rite/state.json
                        </code>
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {onSyncNow && (
                      <button
                        type="button"
                        disabled={syncing}
                        onClick={handleSyncClick}
                        className="flex items-center gap-1.5 border border-[#dc1f3a]/70 bg-[#0a0a0a] px-2.5 py-1.5 text-[11px] text-[#f2f2f2] transition-colors hover:bg-[#190f11] disabled:opacity-50"
                      >
                        <RefreshCw className={`h-3 w-3 text-[#dc1f3a] ${syncing ? 'animate-spin' : ''}`} />
                        <span>Sync now</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={checkingHealth}
                      onClick={handleRetryHealth}
                      className="flex items-center gap-1.5 border border-[#262626] bg-[#161615] px-2.5 py-1.5 text-[11px] text-[#a8a195] transition-colors hover:border-[#444440] hover:text-[#f2f2f2] disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3 w-3 ${checkingHealth ? 'animate-spin' : ''}`} />
                      <span>Check</span>
                    </button>
                  </div>
                </div>
              ) : needsPairing ? (
                <div className="space-y-3 bg-[#171410] px-5 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <Terminal className="mt-0.5 h-4 w-4 shrink-0 text-[#d1bc8c]" />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[13px] font-semibold text-[#f2f2f2]">
                            Pairing required
                          </span>
                          {effectiveHealth?.bloodVersion && (
                            <span className="border border-[#3a3a36] bg-[#0a0a0a] px-2 py-0.5 text-[10px] text-[#d1bc8c]">
                              {effectiveHealth.bloodVersion}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[12px] text-[#a8a195]">
                          Your local Rite server is running, but this browser session is not paired
                          yet. Run <code className="text-[#d1bc8c]">rite open</code> or paste the
                          URL printed by <code className="text-[#d1bc8c]">rite token</code> to
                          enable live sync and compiler checks.
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={checkingHealth}
                      onClick={handleRetryHealth}
                      className="flex shrink-0 items-center gap-1.5 border border-[#3a3a36] bg-[#0a0a0a] px-2.5 py-1.5 text-[11px] text-[#d1bc8c] transition-colors hover:border-[#d1bc8c] hover:text-[#f2f2f2] disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3 w-3 ${checkingHealth ? 'animate-spin' : ''}`} />
                      <span>Retry</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3 border border-[#d1bc8c]/50 bg-[#0a0a0a] px-3 py-2">
                    <code className="truncate text-[12px] text-[#d1bc8c]">
                      rite open
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopy('rite open')}
                      className="flex shrink-0 items-center gap-1 border border-[#dc1f3a] bg-[#dc1f3a] px-2.5 py-1 text-[11px] font-semibold text-[#090909] transition-colors hover:bg-[#ff4057]"
                    >
                      {copiedCmd === 'rite open' ? (
                        <>
                          <Check className="h-3 w-3" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 bg-[#161615] px-5 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <ServerOff className="mt-0.5 h-4 w-4 shrink-0 text-[#dc1f3a]" />
                      <div>
                        <div className="text-[13px] font-semibold text-[#f2f2f2]">
                          Standalone browser mode
                        </div>
                        <div className="mt-0.5 text-[12px] text-[#a8a195]">
                          Progress saves in this browser. Launch the local CLI host to unlock{' '}
                          <span className="text-[#d1bc8c]">state.json</span> sync, live SSE updates,
                          and real <code className="text-[#d1bc8c]">blood test</code> runs from the
                          editor.
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={checkingHealth}
                      onClick={handleRetryHealth}
                      className="flex shrink-0 items-center gap-1.5 border border-[#262626] bg-[#0a0a0a] px-2.5 py-1.5 text-[11px] text-[#a8a195] transition-colors hover:border-[#444440] hover:text-[#f2f2f2] disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3 w-3 ${checkingHealth ? 'animate-spin' : ''}`} />
                      <span>Retry</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3 border border-[#dc1f3a]/60 bg-[#0a0a0a] px-3 py-2">
                    <code className="truncate text-[12px] text-[#d1bc8c]">
                      rite open
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopy('rite open')}
                      className="flex shrink-0 items-center gap-1 border border-[#dc1f3a] bg-[#dc1f3a] px-2.5 py-1 text-[11px] font-semibold text-[#090909] transition-colors hover:bg-[#ff4057]"
                    >
                      {copiedCmd === 'rite open' ? (
                        <>
                          <Check className="h-3 w-3" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Compact Progress Summary */}
              {progress && (
                <div className="grid grid-cols-2 divide-x divide-y divide-[#262626] sm:grid-cols-4 sm:divide-y-0">
                  <div className="px-4 py-3">
                    <div className="text-[10px] tracking-wider text-[#757575] uppercase">XP</div>
                    <div className="mt-0.5 text-[16px] font-semibold text-[#d1bc8c]">
                      {progress.xp}
                    </div>
                  </div>
                  <div className="px-4 py-3">
                    <div className="text-[10px] tracking-wider text-[#757575] uppercase">
                      Lessons
                    </div>
                    <div className="mt-0.5 text-[16px] font-semibold text-[#f2f2f2]">
                      {progress.completedLessons.length}
                    </div>
                  </div>
                  <div className="px-4 py-3">
                    <div className="text-[10px] tracking-wider text-[#757575] uppercase">
                      Solved
                    </div>
                    <div className="mt-0.5 text-[16px] font-semibold text-[#f2f2f2]">
                      {progress.solvedChallenges.length}
                    </div>
                  </div>
                  <div className="px-4 py-3">
                    <div className="text-[10px] tracking-wider text-[#757575] uppercase">
                      Test runs
                    </div>
                    <div className="mt-0.5 text-[16px] font-semibold text-[#f2f2f2]">
                      {submissions?.length ?? progress.submissions.length}
                    </div>
                  </div>
                </div>
              )}

              {/* CLI Workflow Quick Card */}
              <div className="px-5 py-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-wider text-[#a8a195] uppercase">
                    CLI Workflow
                  </span>
                  {effectiveHealth?.challengeCount !== undefined && (
                    <span className="text-[11px] text-[#757575]">
                      {effectiveHealth.challengeCount} challenges indexed
                    </span>
                  )}
                </div>
                <div className="space-y-1.5">
                  {cliCommands.map((item) => {
                    const isCopied = copiedCmd === item.cmd
                    return (
                      <div
                        key={item.cmd}
                        className="flex items-center justify-between gap-3 border border-[#262626] bg-[#0a0a0a] px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="text-[10px] tracking-wider text-[#757575] uppercase">
                            {item.label}
                          </div>
                          <code className="block truncate text-[12px] text-[#d1bc8c]">
                            {item.cmd}
                          </code>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(item.cmd)}
                          aria-label={`Copy ${item.cmd}`}
                          className="flex shrink-0 items-center gap-1 border border-[#262626] bg-[#161615] px-2 py-1 text-[11px] text-[#a8a195] transition-colors hover:border-[#444440] hover:text-[#f2f2f2]"
                        >
                          {isCopied ? (
                            <>
                              <Check className="h-3 w-3 text-[#dc1f3a]" />
                              <span className="text-[#f2f2f2]">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Recent CLI & Browser Test Runs */}
              <div className="px-5 py-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-wider text-[#a8a195] uppercase">
                    Recent CLI &amp; Browser Test Runs
                  </span>
                  <span className="text-[11px] text-[#757575]">
                    {recentSubmissions.length > 0
                      ? `Last ${recentSubmissions.length}`
                      : 'No runs yet'}
                  </span>
                </div>

                {recentSubmissions.length === 0 ? (
                  <div className="border border-dashed border-[#262626] bg-[#0a0a0a] px-4 py-6 text-center text-[12px] text-[#757575]">
                    Run <code className="text-[#d1bc8c]">rite check</code> or test a
                    snippet in the browser editor to see verified compiler output here.
                  </div>
                ) : (
                  <div className="max-h-72 divide-y divide-[#262626] overflow-y-auto border border-[#262626] bg-[#0a0a0a]">
                    {recentSubmissions.map((sub) => {
                      const lesson = getLessonById(sub.lessonId)
                      const shortHash = sub.sourceHash ? sub.sourceHash.slice(0, 8) : 'n/a'
                      const isExpanded = expandedSubId === sub.id
                      const hasDetails = Boolean(sub.output || sub.steps.length > 0)
                      const canOpenLesson = Boolean(onSelectLesson && lesson)

                      return (
                        <div key={sub.id} className="bg-[#0a0a0a]">
                          <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                            <button
                              type="button"
                              onClick={() => {
                                playTick()
                                if (hasDetails) {
                                  setExpandedSubId((prev) => (prev === sub.id ? null : sub.id))
                                } else if (canOpenLesson && onSelectLesson) {
                                  onSelectLesson(sub.lessonId)
                                  onClose()
                                }
                              }}
                              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                            >
                              {hasDetails ? (
                                isExpanded ? (
                                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#757575]" />
                                ) : (
                                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#757575]" />
                                )
                              ) : (
                                <span className="h-3.5 w-3.5 shrink-0" />
                              )}
                              {sub.passed ? (
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#dc1f3a]" />
                              ) : (
                                <XCircle className="h-3.5 w-3.5 shrink-0 text-[#ff4057]" />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-[12px] text-[#f2f2f2]">
                                  {lesson?.title ?? sub.lessonId}
                                </div>
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-[#757575]">
                                  <span className={sub.passed ? 'text-[#d1bc8c]' : 'text-[#ff4057]'}>
                                    {sub.passed ? 'PASS' : 'FAIL'}
                                  </span>
                                  <span className="truncate">{sub.lessonId}</span>
                                  {sub.source && (
                                    <span className="border border-[#262626] px-1 text-[9px] uppercase text-[#a8a195]">
                                      {sub.source}
                                    </span>
                                  )}
                                  <span>{sub.durationMs}ms</span>
                                  <span>#{shortHash}</span>
                                </div>
                              </div>
                            </button>

                            <div className="flex shrink-0 items-center gap-2">
                              <span className="text-[10px] text-[#6f6f6a]">
                                {formatShortTime(sub.createdAt)}
                              </span>
                              {canOpenLesson && onSelectLesson && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    playTick()
                                    onSelectLesson(sub.lessonId)
                                    onClose()
                                  }}
                                  aria-label={`Open ${lesson?.title ?? sub.lessonId}`}
                                  className="flex h-6 w-6 items-center justify-center border border-[#262626] text-[#8a8a8a] transition-colors hover:border-[#dc1f3a] hover:text-[#f2f2f2]"
                                >
                                  <ArrowRight className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          </div>

                          {isExpanded && hasDetails && (
                            <div className="border-t border-[#262626] bg-[#111110] px-3 py-2.5">
                              {sub.steps.length > 0 && (
                                <div className="mb-2 space-y-1">
                                  {sub.steps.map((step, idx) => (
                                    <div
                                      key={`${sub.id}-step-${idx}`}
                                      className="flex items-center justify-between gap-2 text-[11px]"
                                    >
                                      <span className={step.ok ? 'text-[#c8c4bc]' : 'text-[#ff4057]'}>
                                        {step.ok ? 'OK' : 'FAIL'} · {step.label}
                                      </span>
                                      {step.durationMs !== null && (
                                        <span className="shrink-0 text-[10px] text-[#757575]">
                                          {step.durationMs}ms
                                        </span>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                              {sub.output && (
                                <pre className="max-h-36 overflow-auto border border-[#262626] bg-[#0a0a0a] p-2 text-[11px] leading-relaxed whitespace-pre-wrap text-[#c8c4bc]">
                                  {sub.output.slice(0, 1600)}
                                </pre>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export type AccountModalProps = LocalHostModalProps
export const AccountModal = LocalHostModal
