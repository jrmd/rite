import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  Play,
  XCircle,
} from 'lucide-react'
import type { QuizItem } from '../types/curriculum'
import { BloodEditor } from './BloodEditor'
import { CodeBlock } from './CodeBlock'
import { playComplete, playError, playTick } from '../lib/sfx'

interface QuizCardProps {
  item: QuizItem
  index?: number
  alreadyPassed?: boolean
  onPass: (quizId: string) => void
}

function collapseWs(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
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

export function QuizCard({
  item,
  index,
  alreadyPassed = false,
  onPass,
}: QuizCardProps) {
  const initialBroken = item.kind === 'fix' ? item.brokenCode : ''
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [codeValue, setCodeValue] = useState(initialBroken)
  const [fixResult, setFixResult] = useState<{
    passed: boolean
    missing: string[]
    forbidden: string[]
  } | null>(null)
  const [showHint, setShowHint] = useState(false)
  const [showSolution, setShowSolution] = useState(false)
  const [passedNow, setPassedNow] = useState(false)

  useEffect(() => {
    setSelectedIndex(null)
    setCodeValue(initialBroken)
    setFixResult(null)
    setShowHint(false)
    setShowSolution(false)
    setPassedNow(false)
  }, [item.id, initialBroken])

  const isPassed = alreadyPassed || passedNow

  const handleChoice = (idx: number) => {
    if (item.kind !== 'choice') return
    setSelectedIndex(idx)
    if (idx === item.answerIndex) {
      playComplete()
      if (!isPassed) {
        setPassedNow(true)
        onPass(item.id)
      }
    } else {
      playError()
    }
  }

  const handleCheckFix = () => {
    if (item.kind !== 'fix') return
    const raw = codeValue
    const norm = collapseWs(raw)

    const missing = item.mustInclude.filter((needle) => {
      const nNorm = collapseWs(needle)
      return !raw.includes(needle) && !norm.includes(nNorm)
    })

    const forbidden = item.mustExclude.filter((needle) => {
      const nNorm = collapseWs(needle)
      return raw.includes(needle) || norm.includes(nNorm)
    })

    const passed = missing.length === 0 && forbidden.length === 0
    setFixResult({ passed, missing, forbidden })

    if (passed) {
      playComplete()
      if (!isPassed) {
        setPassedNow(true)
        onPass(item.id)
      }
    } else {
      playError()
    }
  }

  return (
    <article className="border-t border-[#262626] pt-6 pb-2">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2.5">
          <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#a8a195]">
            {index !== undefined
              ? `Check ${String(index + 1).padStart(2, '0')}`
              : 'Check'}
          </span>
          <span className="text-[11px] text-[#757575]">
            {item.kind === 'choice' ? 'multiple choice' : 'fix the code'}
          </span>
          {item.errorCode && (
            <span className="text-[11px] font-mono px-1.5 py-0.5 bg-[#dc1f3a]/15 text-[#ff4057]">
              {item.errorCode}
            </span>
          )}
        </div>

        {isPassed && (
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[#d1bc8c]">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Passed</span>
          </span>
        )}
      </div>

      {/* Prompt */}
      <p className="text-[14px] leading-[1.6] text-[#f2f2f2] mb-4 max-w-[74ch]">
        {renderInlineCode(item.prompt)}
      </p>

      {/* Choice quiz */}
      {item.kind === 'choice' && (
        <div className="space-y-4">
          {item.code && <CodeBlock code={item.code} showLineNumbers={false} />}

          <div className="border border-[#262626] divide-y divide-[#262626] bg-[#111110]">
            {item.options.map((option, idx) => {
              const isSelected = selectedIndex === idx
              const isCorrectOption = idx === item.answerIndex
              const showWrong = isSelected && !isCorrectOption
              const showRight = isSelected && isCorrectOption

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleChoice(idx)}
                  className={`w-full flex items-start gap-3 px-4 py-3 text-left text-[13px] leading-[1.55] transition-colors cursor-pointer ${
                    showRight
                      ? 'bg-[#d1bc8c]/[0.1] text-[#f2f2f2] border-l-2 border-l-[#d1bc8c]'
                      : showWrong
                        ? 'bg-[#dc1f3a]/[0.1] text-[#f2f2f2] border-l-2 border-l-[#dc1f3a]'
                        : 'text-[#e3e1dd] hover:bg-[#161615]'
                  }`}
                >
                  <span
                    className={`mt-0.5 w-5 shrink-0 font-mono text-[11px] tabular-nums ${
                      showRight
                        ? 'text-[#d1bc8c]'
                        : showWrong
                          ? 'text-[#dc1f3a]'
                          : 'text-[#757575]'
                    }`}
                  >
                    {String.fromCharCode(65 + idx)}.
                  </span>
                  <span className="flex-1">{renderInlineCode(option)}</span>
                  {showRight && (
                    <CheckCircle2 className="w-4 h-4 text-[#d1bc8c] shrink-0 mt-0.5" />
                  )}
                  {showWrong && (
                    <XCircle className="w-4 h-4 text-[#dc1f3a] shrink-0 mt-0.5" />
                  )}
                </button>
              )
            })}
          </div>

          <AnimatePresence initial={false}>
            {selectedIndex !== null && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className={`pl-4 pr-3 py-3 border-l-2 bg-[#111110] text-[13px] leading-[1.6] ${
                  selectedIndex === item.answerIndex
                    ? 'border-[#d1bc8c]'
                    : 'border-[#dc1f3a]'
                }`}
              >
                <p
                  className={`text-[11px] font-mono uppercase tracking-[0.1em] mb-1 ${
                    selectedIndex === item.answerIndex
                      ? 'text-[#d1bc8c]'
                      : 'text-[#dc1f3a]'
                  }`}
                >
                  {selectedIndex === item.answerIndex
                    ? 'Correct'
                    : 'Not quite, try again'}
                </p>
                <p className="text-[#e3e1dd]">
                  {renderInlineCode(item.explanation)}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Fix quiz */}
      {item.kind === 'fix' && (
        <div className="space-y-3">
          <BloodEditor
            value={codeValue}
            onChange={(next) => {
              setCodeValue(next)
              if (fixResult) setFixResult(null)
            }}
            label="fix-me.blood"
            minHeight={132}
            onReset={() => {
              setCodeValue(item.brokenCode)
              setFixResult(null)
            }}
            resetLabel="Reset broken code"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCheckFix}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[12px] font-medium bg-[#dc1f3a] hover:bg-[#ff4057] text-[#090909] transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Check fix</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTick()
                setShowHint((prev) => !prev)
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-[12px] text-[#a8a195] hover:text-[#f2f2f2] border border-[#262626] bg-[#111110] hover:bg-[#161615] transition-colors cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>{showHint ? 'Hide hint' : 'Show hint'}</span>
            </button>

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
          </div>

          <AnimatePresence initial={false}>
            {showHint && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.16 }}
                className="overflow-hidden"
              >
                <div className="pl-4 py-2.5 border-l-2 border-[#a8a195] bg-[#111110] text-[13px] text-[#e3e1dd] leading-[1.55]">
                  <span className="text-[#a8a195] text-[11px] uppercase tracking-[0.1em] block mb-0.5">
                    Hint
                  </span>
                  {renderInlineCode(item.hint)}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence initial={false}>
            {fixResult && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className={`pl-4 pr-3 py-3 border-l-2 bg-[#111110] text-[13px] leading-[1.6] ${
                  fixResult.passed ? 'border-[#d1bc8c]' : 'border-[#dc1f3a]'
                }`}
              >
                <p
                  className={`text-[11px] font-mono uppercase tracking-[0.1em] mb-1 ${
                    fixResult.passed ? 'text-[#d1bc8c]' : 'text-[#dc1f3a]'
                  }`}
                >
                  {fixResult.passed ? 'Fix accepted' : 'Fix incomplete'}
                </p>
                {fixResult.passed ? (
                  <p className="text-[#e3e1dd]">
                    {renderInlineCode(item.explanation)}
                  </p>
                ) : (
                  <div className="space-y-1.5 text-[#e3e1dd]">
                    {fixResult.forbidden.length > 0 && (
                      <p>
                        Remove legacy pattern:{' '}
                        {fixResult.forbidden.map((f, idx) => (
                          <code
                            key={idx}
                            className="mr-1.5 px-1.5 py-0.5 bg-[#dc1f3a]/15 text-[#ff4057] text-[12px]"
                          >
                            {f}
                          </code>
                        ))}
                      </p>
                    )}
                    {fixResult.missing.length > 0 && (
                      <p>
                        Expected to see:{' '}
                        {fixResult.missing.map((m, idx) => (
                          <code
                            key={idx}
                            className="mr-1.5 px-1.5 py-0.5 bg-[#1c1c1a] text-[#d1bc8c] text-[12px]"
                          >
                            {m}
                          </code>
                        ))}
                      </p>
                    )}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence initial={false}>
            {showSolution && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.18 }}
                className="overflow-hidden space-y-2"
              >
                <CodeBlock
                  code={item.solutionCode}
                  filename="solution.blood"
                  showLineNumbers
                />
                <div className="flex items-center justify-between gap-2 text-[12px] text-[#a2a2a2]">
                  <span>{renderInlineCode(item.explanation)}</span>
                  <button
                    type="button"
                    onClick={() => {
                      playTick()
                      setCodeValue(item.solutionCode)
                      setFixResult(null)
                    }}
                    className="shrink-0 text-[11px] text-[#d1bc8c] hover:text-[#f2f2f2] underline underline-offset-4 cursor-pointer"
                  >
                    Load into editor
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </article>
  )
}
