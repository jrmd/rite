import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Copy, Play, ShieldCheck, MessageSquareText } from 'lucide-react'
import type { CodeHighlight } from '../types/curriculum'
import { splitTokenLines } from '../lib/bloodSyntax'
import { playTick } from '../lib/sfx'

interface CodeBlockProps {
  code: string
  filename?: string
  title?: string
  showLineNumbers?: boolean
  hideHeader?: boolean
  highlights?: CodeHighlight[]
  verify?: boolean
  onOpenPlayground?: (code: string) => void
  className?: string
}

function copyText(text: string): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text)
  }
  return new Promise((resolve, reject) => {
    try {
      const el = document.createElement('textarea')
      el.value = text
      el.style.position = 'fixed'
      el.style.opacity = '0'
      document.body.appendChild(el)
      el.select()
      document.execCommand('copy')
      document.body.removeChild(el)
      resolve()
    } catch (err) {
      reject(err)
    }
  })
}

function renderInlineNote(text: string) {
  const parts = text.split(/(`[^`]+`)/g)
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 bg-[#1c1c1a] text-[#d1bc8c] text-[0.9em] rounded-[2px]"
        >
          {part.slice(1, -1)}
        </code>
      )
    }
    return <span key={idx}>{part}</span>
  })
}

export function CodeBlock({
  code,
  filename,
  title,
  showLineNumbers = true,
  hideHeader = false,
  highlights,
  verify = false,
  onOpenPlayground,
  className = '',
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false)
  const [pinnedLine, setPinnedLine] = useState<number | null>(null)
  const [hoverLine, setHoverLine] = useState<number | null>(null)

  const lines = useMemo(() => splitTokenLines(code.replace(/\n$/, '')), [code])

  const highlightMap = useMemo(() => {
    const map = new Map<number, string>()
    if (highlights) {
      for (const h of highlights) {
        map.set(h.line, h.note)
      }
    }
    return map
  }, [highlights])

  const highlightCount = highlightMap.size

  const handleCopy = () => {
    void copyText(code).then(() => {
      playTick()
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    })
  }

  const handleToggleLine = (lineNum: number) => {
    if (!highlightMap.has(lineNum)) return
    playTick()
    setPinnedLine((prev) => (prev === lineNum ? null : lineNum))
  }

  return (
    <div
      className={`border border-[#262626] bg-[#111110] rounded-none overflow-hidden ${className}`}
    >
      {/* Header strip */}
      {!hideHeader && (
        <div className="flex items-center justify-between gap-3 px-3.5 py-2 bg-[#161615] border-b border-[#262626] text-[11px]">
          <div className="flex items-center gap-2.5 min-w-0">
            {filename ? (
              <span className="font-mono text-[#e3e1dd] truncate">{filename}</span>
            ) : title ? (
              <span className="font-mono text-[#a8a195] truncate">{title}</span>
            ) : (
              <span className="font-mono text-[#757575]">blood</span>
            )}
            {verify && (
              <span className="inline-flex items-center gap-1 text-[#d1bc8c] shrink-0">
                <ShieldCheck className="w-3 h-3" />
                <span>verified</span>
              </span>
            )}
            {highlightCount > 0 && (
              <span className="hidden sm:inline-flex items-center gap-1 text-[#a2a2a2] shrink-0">
                <MessageSquareText className="w-3 h-3 text-[#dc1f3a]" />
                <span>
                  {highlightCount} {highlightCount === 1 ? 'note' : 'notes'}
                </span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenPlayground && (
              <button
                type="button"
                onClick={() => {
                  playTick()
                  onOpenPlayground(code)
                }}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-[#a8a195] hover:text-[#f2f2f2] hover:bg-[#1c1c1a] transition-colors cursor-pointer"
                title="Open snippet in playground"
              >
                <Play className="w-3 h-3 text-[#dc1f3a]" />
                <span className="hidden sm:inline">Try it</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCopy}
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] transition-colors cursor-pointer ${
                copied
                  ? 'text-[#d1bc8c]'
                  : 'text-[#a2a2a2] hover:text-[#f2f2f2] hover:bg-[#1c1c1a]'
              }`}
              aria-label={copied ? 'Copied code' : 'Copy code'}
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Code body */}
      <div className="overflow-x-auto py-3">
        <pre className="text-[13px] leading-[1.68] font-mono text-[#e3e1dd] min-w-max w-full">
          {lines.map((tokens, idx) => {
            const lineNum = idx + 1
            const note = highlightMap.get(lineNum)
            const isHighlighted = note !== undefined
            const isPinned = pinnedLine === lineNum
            const isExpanded = isHighlighted && (isPinned || hoverLine === lineNum)

            return (
              <div
                key={lineNum}
                onMouseEnter={() => {
                  if (isHighlighted) setHoverLine(lineNum)
                }}
                onMouseLeave={() => {
                  if (isHighlighted) {
                    setHoverLine((prev) => (prev === lineNum ? null : prev))
                  }
                }}
                className="group"
              >
                <div
                  role={isHighlighted ? 'button' : undefined}
                  tabIndex={isHighlighted ? 0 : undefined}
                  aria-expanded={isHighlighted ? isExpanded : undefined}
                  onClick={isHighlighted ? () => handleToggleLine(lineNum) : undefined}
                  onKeyDown={
                    isHighlighted
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            handleToggleLine(lineNum)
                          }
                        }
                      : undefined
                  }
                  className={`flex items-baseline px-4 transition-colors ${
                    isHighlighted
                      ? `border-l-2 border-[#dc1f3a] pl-[14px] cursor-pointer ${
                          isExpanded
                            ? 'bg-[#dc1f3a]/[0.11]'
                            : 'bg-[#dc1f3a]/[0.05] hover:bg-[#dc1f3a]/[0.09]'
                        }`
                      : ''
                  }`}
                >
                  {showLineNumbers && (
                    <span
                      className={`w-8 shrink-0 pr-4 text-right select-none text-[11px] tabular-nums ${
                        isHighlighted ? 'text-[#dc1f3a]' : 'text-[#5a5a56]'
                      }`}
                    >
                      {lineNum}
                    </span>
                  )}
                  <span className="flex-1 whitespace-pre">
                    {tokens.length === 0 ? (
                      ' '
                    ) : (
                      tokens.map((tok, tIdx) => (
                        <span key={tIdx} className={`tk-${tok.kind}`}>
                          {tok.text}
                        </span>
                      ))
                    )}
                  </span>
                  {isHighlighted && (
                    <span
                      className={`ml-4 pl-2 shrink-0 text-[10px] tracking-[0.06em] uppercase select-none transition-colors ${
                        isExpanded
                          ? 'text-[#ff4057]'
                          : 'text-[#757575] group-hover:text-[#dc1f3a]'
                      }`}
                    >
                      {isPinned ? 'Pinned' : 'Note'}
                    </span>
                  )}
                </div>

                <AnimatePresence initial={false}>
                  {isExpanded && note && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="ml-4 mr-4 my-1.5 pl-3.5 pr-3 py-2 border-l-2 border-[#dc1f3a] bg-[#161615] text-[12px] leading-[1.55] text-[#e3e1dd] whitespace-normal max-w-[72ch]">
                        <span className="text-[#dc1f3a] font-medium mr-2 tabular-nums">
                          Line {lineNum}
                        </span>
                        {renderInlineNote(note)}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
        </pre>
      </div>
    </div>
  )
}
