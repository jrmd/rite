import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Search, ArrowRight, Terminal, BookOpen, AlertTriangle, FlaskConical } from 'lucide-react'
import { ALL_LESSONS, DIAGNOSTICS } from '../data'
import { LAB_CATALOG } from './LabStage'
import type { LabId } from '../types/curriculum'
import { playTick } from '../lib/sfx'

interface SearchResult {
  key: string
  group: 'Lessons' | 'Labs' | 'Diagnostics'
  title: string
  detail: string
  action: () => void
}

interface CommandPaletteProps {
  open: boolean
  onClose: () => void
  onSelectLesson: (lessonId: string) => void
  onSelectLab: (labId: LabId) => void
  onSelectDiagnostic: (code: string) => void
}

export function CommandPalette({
  open,
  onClose,
  onSelectLesson,
  onSelectLab,
  onSelectDiagnostic,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setQuery('')
      setActiveIndex(0)
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [open])

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase()
    const items: SearchResult[] = []

    for (const lesson of ALL_LESSONS) {
      const hay = `${lesson.title} ${lesson.summary} ${lesson.track} ${lesson.moduleTitle} ${lesson.concepts.join(' ')}`.toLowerCase()
      if (!q || hay.includes(q)) {
        items.push({
          key: `lesson-${lesson.id}`,
          group: 'Lessons',
          title: lesson.title,
          detail: `${lesson.track} · ${lesson.durationMin}m`,
          action: () => onSelectLesson(lesson.id),
        })
      }
    }

    for (const lab of LAB_CATALOG) {
      const hay = `${lab.title} ${lab.summary} ${lab.category}`.toLowerCase()
      if (!q || hay.includes(q)) {
        items.push({
          key: `lab-${lab.id}`,
          group: 'Labs',
          title: lab.title,
          detail: lab.category,
          action: () => onSelectLab(lab.id),
        })
      }
    }

    for (const diag of DIAGNOSTICS) {
      const hay = `${diag.code} ${diag.meaning} ${diag.fix} ${diag.category}`.toLowerCase()
      if (!q || hay.includes(q)) {
        items.push({
          key: `diag-${diag.code}`,
          group: 'Diagnostics',
          title: diag.code,
          detail: diag.meaning,
          action: () => onSelectDiagnostic(diag.code),
        })
      }
    }

    return items.slice(0, 18)
  }, [query, onSelectLesson, onSelectLab, onSelectDiagnostic])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActiveIndex((prev) => (results.length ? (prev + 1) % results.length : 0))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveIndex((prev) => (results.length ? (prev - 1 + results.length) % results.length : 0))
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault()
        playTick()
        results[activeIndex].action()
        onClose()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, results, activeIndex, onClose])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-[#0a0a0a]/82 px-4 pt-[12vh] backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.985 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl border border-[#3a3a36] bg-[#111110] shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-[#262626] px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-[#dc1f3a]" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to a lesson, interactive lab, or error code..."
                className="w-full bg-transparent text-[14px] text-[#f2f2f2] placeholder:text-[#6f6f6a] focus:outline-none"
              />
              <button
                type="button"
                onClick={onClose}
                className="border border-[#262626] px-1.5 py-0.5 text-[12px] text-[#8a8a8a] transition-colors hover:border-[#444440] hover:text-[#f2f2f2]"
              >
                esc
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto py-2">
              {results.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-6 py-10 text-center text-[13px] text-[#8a8a8a]">
                  <Terminal className="h-5 w-5 text-[#5c5c5c]" />
                  <span>No matches for "{query}". Try "ownership", "wasm", "SoA", or "live_view".</span>
                </div>
              ) : (
                results.map((item, idx) => {
                  const isActive = idx === activeIndex
                  const Icon =
                    item.group === 'Lessons'
                      ? BookOpen
                      : item.group === 'Labs'
                        ? FlaskConical
                        : AlertTriangle
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        playTick()
                        item.action()
                        onClose()
                      }}
                      className={`flex w-full items-center justify-between gap-4 border-l-2 px-4 py-2.5 text-left transition-colors ${
                        isActive
                          ? 'border-[#dc1f3a] bg-[#1a1a18] text-[#f2f2f2]'
                          : 'border-transparent text-[#c8c4bc] hover:bg-[#161615]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#dc1f3a]' : 'text-[#6f6f6a]'}`} />
                        <div className="min-w-0">
                          <div className="truncate text-[14px] font-medium">{item.title}</div>
                          <div className="truncate text-[12px] text-[#8a8a8a]">{item.detail}</div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 text-[12px] text-[#757575]">
                        <span>{item.group}</span>
                        <ArrowRight className={`h-3.5 w-3.5 transition-opacity ${isActive ? 'opacity-100 text-[#dc1f3a]' : 'opacity-0'}`} />
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
