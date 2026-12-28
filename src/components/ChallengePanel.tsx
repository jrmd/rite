import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  Lightbulb,
  Loader2,
  Play,
  Terminal,
  XCircle,
} from 'lucide-react'
import type { LessonChallenge } from '../types/curriculum'
import { BloodEditor } from './BloodEditor'
import { CodeBlock } from './CodeBlock'
import {
  verifySnippetLocally,
  type RemoteProgress,
  type SubmissionRecord,
  type VerifySnippetResult,
} from '../lib/api'
import { playComplete, playError, playTick } from '../lib/sfx'

interface ChallengePanelProps {
  lessonId?: string
  challenge: LessonChallenge
  solved: boolean
  hostConnected?: boolean
  hostPaired?: boolean
  onOpenHostModal?: () => void
  onSolve: (remoteProgress?: RemoteProgress, submission?: SubmissionRecord) => void
  onChallengeCompleted?: () => void
  onOpenPlayground?: (code: string) => void
}

function renderInlineCode(text: string) {
  const parts = text.split(/(`[^`]+`)/g)
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 bg-[#1c1c1a] text-[#d1bc8c] text-[0.92em] rounded-[2px]"
        >
          {part.slice(1, -1)}
        </code>
      )
    }
    return <span key={idx}>{part}</span>
  })
}

export function ChallengePanel({
  lessonId,
  challenge,
  solved,
  hostConnected = false,
  hostPaired,
  onOpenHostModal,
  onSolve,
  onChallengeCompleted,
  onOpenPlayground,
}: ChallengePanelProps) {
  const isPaired = hostConnected && (hostPaired ?? true)
  const [code, setCode] = useState(challenge.starterCode)
  const [cliCopied, setCliCopied] = useState(false)
  const [cliInitCopied, setCliInitCopied] = useState(false)
  const [revealedCount, setRevealedCount] = useState(0)
  const [openHints, setOpenHints] = useState<Set<number>>(() => new Set())
  const [showSolution, setShowSolution] = useState(false)
  const [runningVerify, setRunningVerify] = useState(false)
  const [verifyResult, setVerifyResult] = useState<VerifySnippetResult | null>(null)
  const [verifyError, setVerifyError] = useState<string | null>(null)

  useEffect(() => {
    setCode(challenge.starterCode)
    setRevealedCount(0)
    setOpenHints(new Set())
    setShowSolution(false)
    setVerifyResult(null)
    setVerifyError(null)
  }, [challenge.title, challenge.starterCode])

  const handleRunLocalVerify = async () => {
    if (!isPaired) {
      playTick()
      onOpenHostModal?.()
      return
    }
    setRunningVerify(true)
    setVerifyError(null)
    try {
      const res = await verifySnippetLocally(code, lessonId)
      if (!res.ok && res.error && /\b40[13]\b|unauthorized|pairing/i.test(res.error)) {
        playError()
        onOpenHostModal?.()
        setVerifyError('Pairing required. Run rite open to connect this browser.')
        return
      }
      setVerifyResult(res)
      if (res.passed) {
        const newlySolved = !solved
        playComplete()
        if (newlySolved || res.progress || res.submission) {
          onSolve(res.progress, res.submission)
        }
        if (newlySolved) {
          onChallengeCompleted?.()
        }
      } else {
        playError()
      }
    } catch (err) {
      playError()
      setVerifyError(err instanceof Error ? err.message : 'Local compiler check failed.')
    } finally {
      setRunningVerify(false)
    }
  }

  const cliCheckCmd = 'rite check'
  const showDirectCli = Boolean(
    challenge.cliCommand && challenge.cliCommand.trim() !== cliCheckCmd,
  )

  const handleCopyInit = () => {
    void navigator.clipboard?.writeText(cliCheckCmd)
    playTick()
    setCliInitCopied(true)
    window.setTimeout(() => setCliInitCopied(false), 1800)
  }

  const handleCopyCli = () => {
    const onDone = () => {
      playTick()
      setCliCopied(true)
      window.setTimeout(() => setCliCopied(false), 1800)
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(challenge.cliCommand).then(onDone)
      return
    }
    try {
      const el = document.createElement('textarea')
      el.value = challenge.cliCommand
      el.style.position = 'fixed'
      el.style.opacity = '0'
      document.body.appendChild(el)
      el.select()
      document.execCommand('copy')
      document.body.removeChild(el)
      onDone()
    } catch {
      // ignore copy failure
    }
  }

  const handleRevealNextHint = () => {
    if (revealedCount >= challenge.verifyHints.length) return
    playTick()
    const nextIdx = revealedCount
    setRevealedCount((c) => c + 1)
    setOpenHints((prev) => {
      const next = new Set(prev)
      next.add(nextIdx)
      return next
    })
  }

  const toggleHint = (idx: number) => {
    playTick()
    setOpenHints((prev) => {
      const next = new Set(prev)
      if (next.has(idx)) next.delete(idx)
      else next.add(idx)
      return next
    })
  }

  const handleMarkComplete = () => {
    const newlySolved = !solved
    if (newlySolved) {
      playComplete()
    } else {
      playTick()
    }
    onSolve()
    if (newlySolved) {
      onChallengeCompleted?.()
    }
  }

  return (
    <section className="border-t border-[#262626] pt-8 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#dc1f3a]">
            Hands-on challenge
          </p>
          <h3 className="text-[20px] font-semibold text-[#f2f2f2] tracking-[-0.01em]">
            {challenge.title}
          </h3>
        </div>

        {solved && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono bg-[#d1bc8c]/15 text-[#d1bc8c]">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Completed</span>
          </span>
        )}
      </div>

      {/* Goal */}
      <p className="text-[14px] leading-[1.65] text-[#e3e1dd] max-w-[74ch]">
        {renderInlineCode(challenge.goal)}
      </p>

      {/* Interactive starter editor */}
      <BloodEditor
        value={code}
        onChange={setCode}
        label="challenge.blood"
        minHeight={220}
        onReset={() => setCode(challenge.starterCode)}
        resetLabel="Reset starter"
      />

      {/* Local CLI check bar + in-browser real compiler verification */}
      <div className="space-y-3 border border-[#262626] bg-[#111110] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex min-w-0 items-center gap-2 text-[12px] text-[#a2a2a2]">
              <Terminal className="h-3.5 w-3.5 shrink-0 text-[#dc1f3a]" />
              <span className="text-[#dc1f3a] select-none">$</span>
              <code className="truncate text-[#d1bc8c]">{cliCheckCmd}</code>
              <button
                type="button"
                onClick={handleCopyInit}
                className="shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] text-[#8f8d87] transition-colors hover:text-[#f2f2f2]"
                aria-label="Copy Rite check command"
              >
                {cliInitCopied ? (
                  <>
                    <Check className="h-3 w-3 text-[#d1bc8c]" />
                    <span className="text-[#d1bc8c]">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
            {showDirectCli && (
              <div className="flex min-w-0 items-center gap-2 pl-5 text-[11px] text-[#8f8d87]">
                <span className="shrink-0">Direct:</span>
                <code className="truncate font-mono text-[#a8a195]">{challenge.cliCommand}</code>
                <button
                  type="button"
                  onClick={handleCopyCli}
                  className="shrink-0 text-[#8f8d87] transition-colors hover:text-[#f2f2f2]"
                  aria-label="Copy direct blood test command"
                >
                  {cliCopied ? 'Copied' : 'Copy'}
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            disabled={runningVerify}
            onClick={() => void handleRunLocalVerify()}
            className="inline-flex shrink-0 items-center gap-1.5 border border-[#dc1f3a] bg-[#dc1f3a] px-3.5 py-1.5 text-[12px] font-semibold text-[#090909] transition-colors hover:bg-[#ff4057] disabled:opacity-60"
          >
            {runningVerify ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            <span>
              {runningVerify
                ? 'Running blood...'
                : isPaired
                  ? 'Run local blood test'
                  : hostConnected
                    ? 'Pair local CLI'
                    : 'Connect local CLI'}
            </span>
          </button>
        </div>

        {verifyError && (
          <div className="border-l-2 border-[#dc1f3a] bg-[#1a0e10] px-3 py-2 text-[12px] text-[#ff4057]">
            {verifyError}
          </div>
        )}

        {verifyResult && (
          <div className="space-y-2 border-t border-[#262626] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <span className={`inline-flex items-center gap-1.5 font-medium ${verifyResult.passed ? 'text-[#d1bc8c]' : 'text-[#ff4057]'}`}>
                {verifyResult.passed ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                {verifyResult.passed ? 'Passed real local blood check' : 'Compiler or test failed'}
              </span>
              <span className="tabular-nums text-[#757575]">{verifyResult.durationMs}ms</span>
            </div>
            {verifyResult.steps.length > 0 && (
              <div className="flex flex-wrap gap-2 text-[11px]">
                {verifyResult.steps.map((s) => (
                  <span
                    key={s.label}
                    className={`border px-2 py-0.5 ${
                      s.ok
                        ? 'border-[#d1bc8c]/40 text-[#d1bc8c]'
                        : 'border-[#dc1f3a]/60 text-[#ff4057]'
                    }`}
                  >
                    {s.ok ? '✓' : '×'} {s.label}
                  </span>
                ))}
              </div>
            )}
            {verifyResult.output && (
              <pre className="max-h-48 overflow-auto border border-[#262626] bg-[#0a0a0a] p-2.5 text-[11.5px] leading-[1.5] text-[#c8c4bc]">
                {verifyResult.output}
              </pre>
            )}
          </div>
        )}
      </div>

      {/* Progressive hints accordion */}
      {challenge.verifyHints.length > 0 && (
        <div className="border-t border-b border-[#262626]">
          <div className="flex items-center justify-between gap-3 py-2.5">
            <div className="flex items-center gap-2 text-[12px] text-[#a8a195]">
              <Lightbulb className="w-3.5 h-3.5 text-[#d1bc8c]" />
              <span>
                Hints ({revealedCount}/{challenge.verifyHints.length} revealed)
              </span>
            </div>

            {revealedCount < challenge.verifyHints.length && (
              <button
                type="button"
                onClick={handleRevealNextHint}
                className="text-[12px] text-[#d1bc8c] hover:text-[#f2f2f2] transition-colors cursor-pointer"
              >
                Reveal hint {revealedCount + 1}
              </button>
            )}
          </div>

          {revealedCount > 0 && (
            <div className="divide-y divide-[#262626] border-t border-[#262626]">
              {challenge.verifyHints.slice(0, revealedCount).map((hint, idx) => {
                const isOpen = openHints.has(idx)
                return (
                  <div key={idx}>
                    <button
                      type="button"
                      onClick={() => toggleHint(idx)}
                      className="w-full flex items-center justify-between gap-3 py-2.5 text-left text-[12px] text-[#e3e1dd] hover:text-[#f2f2f2] transition-colors cursor-pointer"
                    >
                      <span className="font-mono text-[#a8a195]">
                        Hint {String(idx + 1).padStart(2, '0')}
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-[#757575] transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.16 }}
                          className="overflow-hidden"
                        >
                          <p className="pb-3 pl-3 border-l-2 border-[#d1bc8c] text-[13px] leading-[1.6] text-[#e3e1dd]">
                            {renderInlineCode(hint)}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playTick()
              setShowSolution((prev) => !prev)
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-[12px] text-[#a8a195] hover:text-[#f2f2f2] border border-[#262626] bg-[#111110] hover:bg-[#161615] transition-colors cursor-pointer"
          >
            {showSolution ? (
              <EyeOff className="w-3.5 h-3.5" />
            ) : (
              <Eye className="w-3.5 h-3.5" />
            )}
            <span>{showSolution ? 'Hide solution' : 'Show solution'}</span>
          </button>

          {onOpenPlayground && (
            <button
              type="button"
              onClick={() => {
                playTick()
                onOpenPlayground(code)
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-[12px] text-[#a8a195] hover:text-[#f2f2f2] border border-[#262626] bg-[#111110] hover:bg-[#161615] transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 text-[#dc1f3a]" />
              <span>Open in playground</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handleMarkComplete}
          className={`inline-flex items-center gap-2 border px-4 py-2 text-[12px] font-medium transition-colors cursor-pointer ${
            solved
              ? 'border-[#d1bc8c]/70 bg-[#161615] text-[#d1bc8c] hover:bg-[#1c1c1a]'
              : 'border-[#3a3a36] bg-[#161615] text-[#e3e1dd] hover:border-[#5c5c56] hover:text-[#f2f2f2]'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>
            {solved ? 'Challenge completed' : 'Mark challenge complete'}
          </span>
        </button>
      </div>

      {/* Solution block */}
      <AnimatePresence initial={false}>
        {showSolution && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            <CodeBlock
              code={challenge.solutionCode}
              filename="solution.blood"
              verify
              onOpenPlayground={onOpenPlayground}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
