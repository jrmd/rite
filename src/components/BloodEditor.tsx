import { useMemo, useRef, type KeyboardEvent } from 'react'
import { AlertCircle, AlertTriangle, CheckCircle2, RotateCcw, Wand2 } from 'lucide-react'
import { splitTokenLines } from '../lib/bloodSyntax'
import { lintBloodCode, type LintIssue } from '../lib/bloodLint'
import { playTick } from '../lib/sfx'

interface BloodEditorProps {
  value: string
  onChange: (next: string) => void
  label?: string
  minHeight?: number
  placeholder?: string
  readOnly?: boolean
  onReset?: () => void
  resetLabel?: string
  showLint?: boolean
  autoFocus?: boolean
  className?: string
}

function renderInlineBackticks(text: string) {
  const parts = text.split(/(`[^`]+`)/g)
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 bg-[#1c1c1a] text-[#d1bc8c] text-[0.92em] rounded-[2px]"
        >
          {part.slice(1, -1)}
        </code>
      )
    }
    return <span key={idx}>{part}</span>
  })
}

export function BloodEditor({
  value,
  onChange,
  label = 'Blood 0.0.19',
  minHeight = 152,
  placeholder = '// Write Blood code here',
  readOnly = false,
  onReset,
  resetLabel = 'Reset',
  showLint = true,
  autoFocus = false,
  className = '',
}: BloodEditorProps) {
  const preRef = useRef<HTMLPreElement | null>(null)
  const gutterRef = useRef<HTMLDivElement | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  const tokenLines = useMemo(() => splitTokenLines(value), [value])
  const issues = useMemo(
    () => (showLint ? lintBloodCode(value) : []),
    [value, showLint]
  )

  const lineSeverity = useMemo(() => {
    const map = new Map<number, 'error' | 'warn'>()
    for (const issue of issues) {
      const current = map.get(issue.line)
      if (!current || (current === 'warn' && issue.severity === 'error')) {
        map.set(issue.line, issue.severity)
      }
    }
    return map
  }, [issues])

  const errorCount = issues.filter((i) => i.severity === 'error').length
  const warnCount = issues.filter((i) => i.severity === 'warn').length

  const syncScroll = () => {
    const ta = textareaRef.current
    if (!ta) return
    if (preRef.current) {
      preRef.current.scrollTop = ta.scrollTop
      preRef.current.scrollLeft = ta.scrollLeft
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop
    }
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (readOnly) return
    if (e.key === 'Tab') {
      e.preventDefault()
      const ta = e.currentTarget
      const start = ta.selectionStart
      const end = ta.selectionEnd
      const indent = '    '
      const next = value.slice(0, start) + indent + value.slice(end)
      onChange(next)
      requestAnimationFrame(() => {
        ta.selectionStart = ta.selectionEnd = start + indent.length
      })
    }
  }

  const handleApplyFix = (issue: LintIssue) => {
    if (!issue.applyFix || readOnly) return
    const next = issue.applyFix(value)
    if (next !== value) {
      playTick()
      onChange(next)
    }
  }

  const sharedMetrics =
    'font-mono text-[13px] leading-[22px] whitespace-pre px-4 py-3.5 m-0'

  return (
    <div
      className={`border border-[#262626] bg-[#111110] rounded-none overflow-hidden ${className}`}
    >
      {/* Top bar */}
      <div className="flex items-center justify-between gap-3 px-3.5 py-2 bg-[#161615] border-b border-[#262626] text-[11px]">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="font-mono text-[#e3e1dd] truncate">{label}</span>
          {showLint && (
            <span className="inline-flex items-center gap-2 shrink-0 text-[#757575]">
              {errorCount > 0 && (
                <span className="text-[#dc1f3a] tabular-nums">
                  {errorCount} {errorCount === 1 ? 'error' : 'errors'}
                </span>
              )}
              {warnCount > 0 && (
                <span className="text-[#d1bc8c] tabular-nums">
                  {warnCount} {warnCount === 1 ? 'warning' : 'warnings'}
                </span>
              )}
              {errorCount === 0 && warnCount === 0 && (
                <span className="text-[#a8a195]">lint clean</span>
              )}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline text-[#757575] tabular-nums">
            {tokenLines.length} {tokenLines.length === 1 ? 'line' : 'lines'}
          </span>
          {onReset && !readOnly && (
            <button
              type="button"
              onClick={() => {
                playTick()
                onReset()
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] text-[#a2a2a2] hover:text-[#f2f2f2] hover:bg-[#1c1c1a] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{resetLabel}</span>
            </button>
          )}
        </div>
      </div>

      {/* Editor surface with synchronized backdrop + gutter */}
      <div className="relative flex bg-[#0d0d0c]" style={{ minHeight }}>
        {/* Line number gutter */}
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="w-11 shrink-0 py-3.5 pr-2.5 text-right select-none overflow-hidden border-r border-[#262626] bg-[#111110]"
        >
          {tokenLines.map((_, idx) => {
            const lineNum = idx + 1
            const sev = lineSeverity.get(lineNum)
            return (
              <div
                key={lineNum}
                className={`text-[11px] leading-[22px] h-[22px] tabular-nums flex items-center justify-end gap-1 ${
                  sev === 'error'
                    ? 'text-[#dc1f3a] font-medium'
                    : sev === 'warn'
                      ? 'text-[#d1bc8c]'
                      : 'text-[#5a5a56]'
                }`}
              >
                {sev && (
                  <span
                    className={`w-1 h-1 rounded-full ${
                      sev === 'error' ? 'bg-[#dc1f3a]' : 'bg-[#d1bc8c]'
                    }`}
                  />
                )}
                <span>{lineNum}</span>
              </div>
            )
          })}
        </div>

        {/* Highlighted backdrop + transparent textarea */}
        <div className="relative flex-1 min-w-0" style={{ minHeight }}>
          <pre
            ref={preRef}
            aria-hidden="true"
            className={`${sharedMetrics} pointer-events-none absolute inset-0 overflow-hidden text-[#e3e1dd]`}
          >
            {tokenLines.map((tokens, idx) => {
              const lineNum = idx + 1
              const sev = lineSeverity.get(lineNum)
              return (
                <div
                  key={lineNum}
                  className={`h-[22px] ${
                    sev === 'error'
                      ? 'bg-[#dc1f3a]/[0.08] -mx-4 px-4'
                      : sev === 'warn'
                        ? 'bg-[#d1bc8c]/[0.05] -mx-4 px-4'
                        : ''
                  }`}
                >
                  {tokens.length === 0 ? (
                    '\u200b'
                  ) : (
                    tokens.map((tok, tIdx) => (
                      <span key={tIdx} className={`tk-${tok.kind}`}>
                        {tok.text}
                      </span>
                    ))
                  )}
                </div>
              )
            })}
            {/* Preserve scroll height when trailing newline exists */}
            {value.endsWith('\n') ? '\n' : null}
          </pre>

          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onScroll={syncScroll}
            onKeyDown={handleKeyDown}
            readOnly={readOnly}
            autoFocus={autoFocus}
            placeholder={placeholder}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            aria-label={label}
            style={{ minHeight }}
            className={`code-input ${sharedMetrics} relative block w-full h-full resize-y bg-transparent text-transparent caret-[#dc1f3a] selection:bg-[#dc1f3a]/30 selection:text-transparent placeholder:text-[#5a5a56] focus:outline-none overflow-auto`}
          />
        </div>
      </div>

      {/* Diagnostic strip */}
      {showLint && (
        <div className="border-t border-[#262626] bg-[#111110]">
          {issues.length === 0 ? (
            <div className="flex items-center gap-2 px-3.5 py-2 text-[11px] text-[#a8a195]">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#d1bc8c] shrink-0" />
              <span>No 0.0.19 pitfall diagnostics detected.</span>
            </div>
          ) : (
            <ul className="divide-y divide-[#262626]">
              {issues.map((issue, idx) => {
                const isErr = issue.severity === 'error'
                return (
                  <li
                    key={`${issue.code}-${issue.line}-${idx}`}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 text-[12px] border-l-2 ${
                      isErr ? 'border-l-[#dc1f3a]' : 'border-l-[#d1bc8c]'
                    }`}
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      {isErr ? (
                        <AlertCircle className="w-3.5 h-3.5 text-[#dc1f3a] shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-[#d1bc8c] shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span
                            className={`font-mono px-1.5 py-0.5 ${
                              isErr
                                ? 'bg-[#dc1f3a]/15 text-[#ff4057]'
                                : 'bg-[#d1bc8c]/15 text-[#d1bc8c]'
                            }`}
                          >
                            {issue.code}
                          </span>
                          <span className="text-[#757575] tabular-nums">
                            line {issue.line}
                          </span>
                        </div>
                        <p className="text-[#e3e1dd] leading-[1.5]">
                          {renderInlineBackticks(issue.message)}
                        </p>
                      </div>
                    </div>

                    {issue.applyFix && !readOnly && (
                      <button
                        type="button"
                        onClick={() => handleApplyFix(issue)}
                        className="self-start sm:self-center shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] bg-[#1c1c1a] hover:bg-[#dc1f3a] text-[#e3e1dd] hover:text-[#090909] font-medium transition-colors cursor-pointer"
                        title={issue.fixLabel}
                      >
                        <Wand2 className="w-3 h-3" />
                        <span>Apply fix</span>
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
