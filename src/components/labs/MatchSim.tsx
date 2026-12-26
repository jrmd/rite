import { useEffect, useMemo, useState } from 'react'
import { Play, RotateCcw, Shield, StepForward } from 'lucide-react'
import { playComplete, playTick } from '../../lib/sfx'
import { tokenizeBlood } from '../../lib/bloodSyntax'

type EventKey = 'quit' | 'key-q' | 'resize-hd' | 'click'

interface EventChoice {
  key: EventKey
  label: string
  bloodLiteral: string
  shortNote: string
}

const EVENTS: EventChoice[] = [
  {
    key: 'quit',
    label: '.Quit',
    bloodLiteral: 'Event.Quit',
    shortNote: 'Unit variant (no payload)',
  },
  {
    key: 'key-q',
    label: ".Key { code: 'q' }",
    bloodLiteral: ".Key { code: 'q' }",
    shortNote: "Struct variant (code = 113 / 'q')",
  },
  {
    key: 'resize-hd',
    label: '.Resize(1280, 720)',
    bloodLiteral: '.Resize(1280, 720)',
    shortNote: 'Tuple variant (w = 1280, h = 720)',
  },
  {
    key: 'click',
    label: '.Click { x: 42, y: 18 }',
    bloodLiteral: '.Click { x: 42, y: 18 }',
    shortNote: 'Struct variant (x = 42, y = 18)',
  },
]

interface MatchArm {
  id: number
  pattern: string
  guardLabel?: string
  result: string
  binds: string[]
  check: (ev: EventKey, guardEnabled: boolean) => {
    shapeMatch: boolean
    guardPass: boolean | null
    detail: string
  }
}

const ARMS: MatchArm[] = [
  {
    id: 0,
    pattern: '.Quit',
    result: '"shutdown"',
    binds: [],
    check: (ev) => ({
      shapeMatch: ev === 'quit',
      guardPass: null,
      detail: ev === 'quit' ? 'Tag equals .Quit' : 'Variant tag mismatch',
    }),
  },
  {
    id: 1,
    pattern: ".Key { code } if guard_on && code == 'q'",
    guardLabel: "guard_on && code == 'q'",
    result: '"quit_hotkey"',
    binds: ["code: u8 = 'q' (113)"],
    check: (ev, guardEnabled) => {
      if (ev !== 'key-q') {
        return { shapeMatch: false, guardPass: null, detail: 'Variant tag mismatch' }
      }
      return {
        shapeMatch: true,
        guardPass: guardEnabled,
        detail: guardEnabled
          ? "Shape matched; guard (true && 'q' == 'q') passed"
          : 'Shape matched; guard returned false, falling through',
      }
    },
  },
  {
    id: 2,
    pattern: '.Key { code }',
    result: '"key_pressed"',
    binds: ["code: u8 = 'q' (113)"],
    check: (ev) => ({
      shapeMatch: ev === 'key-q',
      guardPass: null,
      detail: ev === 'key-q' ? 'Unconditional .Key catch arm matched' : 'Variant tag mismatch',
    }),
  },
  {
    id: 3,
    pattern: '.Resize(w, h) if guard_on && w >= 1280',
    guardLabel: 'guard_on && w >= 1280',
    result: '"resize_hd"',
    binds: ['w: u64 = 1280', 'h: u64 = 720'],
    check: (ev, guardEnabled) => {
      if (ev !== 'resize-hd') {
        return { shapeMatch: false, guardPass: null, detail: 'Variant tag mismatch' }
      }
      return {
        shapeMatch: true,
        guardPass: guardEnabled,
        detail: guardEnabled
          ? 'Shape matched; guard (true && 1280 >= 1280) passed'
          : 'Shape matched; guard returned false, falling through',
      }
    },
  },
  {
    id: 4,
    pattern: '.Resize(w, h)',
    result: '"resize_std"',
    binds: ['w: u64 = 1280', 'h: u64 = 720'],
    check: (ev) => ({
      shapeMatch: ev === 'resize-hd',
      guardPass: null,
      detail: ev === 'resize-hd' ? 'Unconditional .Resize catch arm matched' : 'Variant tag mismatch',
    }),
  },
  {
    id: 5,
    pattern: '.Click { x, y }',
    result: '"click_event"',
    binds: ['x: u64 = 42', 'y: u64 = 18'],
    check: (ev) => ({
      shapeMatch: ev === 'click',
      guardPass: null,
      detail: ev === 'click' ? 'Struct pattern .Click bound x and y' : 'Variant tag mismatch',
    }),
  },
]

function BloodLine({ code }: { code: string }) {
  const tokens = tokenizeBlood(code)
  return (
    <span>
      {tokens.map((tok, i) => (
        <span key={i} className={`tk-${tok.kind}`}>
          {tok.text}
        </span>
      ))}
    </span>
  )
}

export function MatchSim() {
  const [selectedEvent, setSelectedEvent] = useState<EventKey>('key-q')
  const [guardOn, setGuardOn] = useState<boolean>(true)
  // cursor: -1 = not started, 0..winningArmIndex = inspecting arm index
  const [cursor, setCursor] = useState<number>(-1)
  const [isRunning, setIsRunning] = useState<boolean>(false)

  const trace = useMemo(() => {
    const evaluations = ARMS.map((arm) => {
      const res = arm.check(selectedEvent, guardOn)
      const wins = res.shapeMatch && (res.guardPass === null || res.guardPass === true)
      return { arm, ...res, wins }
    })
    const winnerIdx = evaluations.findIndex((e) => e.wins)
    return { evaluations, winnerIdx }
  }, [selectedEvent, guardOn])

  const finished = cursor === trace.winnerIdx && cursor !== -1

  useEffect(() => {
    if (!isRunning) return
    if (cursor >= trace.winnerIdx) {
      setIsRunning(false)
      playComplete()
      return
    }
    const timer = window.setTimeout(() => {
      setCursor((prev) => prev + 1)
      playTick()
    }, 340)
    return () => window.clearTimeout(timer)
  }, [isRunning, cursor, trace.winnerIdx])

  function selectEvent(key: EventKey) {
    playTick()
    setSelectedEvent(key)
    setCursor(-1)
    setIsRunning(false)
  }

  function toggleGuard() {
    playTick()
    setGuardOn((prev) => !prev)
    setCursor(-1)
    setIsRunning(false)
  }

  function handleStep() {
    setIsRunning(false)
    if (cursor >= trace.winnerIdx) {
      setCursor(0)
      playTick()
      return
    }
    const next = cursor + 1
    setCursor(next)
    if (next === trace.winnerIdx) playComplete()
    else playTick()
  }

  function handleRun() {
    if (finished) {
      setCursor(0)
      setIsRunning(true)
      playTick()
      return
    }
    if (cursor === -1) {
      setCursor(0)
    }
    setIsRunning(true)
    playTick()
  }

  function handleReset() {
    playTick()
    setCursor(-1)
    setIsRunning(false)
  }

  const activeChoice = EVENTS.find((e) => e.key === selectedEvent)!
  const winningEval = trace.evaluations[trace.winnerIdx]
  const isKeyMatched = selectedEvent === 'key-q'

  return (
    <div className="border border-[#262626] bg-[#111110] text-[#e3e1dd]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262626] bg-[#161615] px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="inline-block h-2 w-2 bg-[#dc1f3a]" aria-hidden="true" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f2f2f2]">
            Pattern Matcher &amp; `is` Tester
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleGuard}
            className={`inline-flex items-center gap-1.5 border px-2.5 py-1 text-[10px] uppercase tracking-[0.1em] transition-colors ${
              guardOn
                ? 'border-[#d1bc8c] bg-[#1c1c1a] text-[#d1bc8c]'
                : 'border-[#262626] bg-[#0a0a0a] text-[#757575] hover:border-[#444440] hover:text-[#e3e1dd]'
            }`}
          >
            <Shield className="h-3 w-3" />
            guard_on: {guardOn ? 'true' : 'false'}
          </button>
          <button
            type="button"
            onClick={handleStep}
            className="inline-flex items-center gap-1 border border-[#444440] bg-[#0a0a0a] px-2.5 py-1 text-[10px] uppercase tracking-[0.1em] text-[#f2f2f2] transition-colors hover:border-[#dc1f3a]"
          >
            <StepForward className="h-3 w-3" />
            Step
          </button>
          <button
            type="button"
            onClick={handleRun}
            className="inline-flex items-center gap-1 border border-[#dc1f3a] bg-[#dc1f3a] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#090909] transition-opacity hover:opacity-90"
          >
            <Play className="h-3 w-3" />
            Run
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 border border-[#262626] bg-[#0a0a0a] px-2 py-1 text-[10px] uppercase tracking-[0.1em] text-[#a8a195] transition-colors hover:border-[#444440] hover:text-[#f2f2f2]"
            aria-label="Reset matcher"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Event selector */}
      <div className="border-b border-[#262626] bg-[#0e0e0d] px-4 py-3">
        <div className="mb-2 text-[10px] uppercase tracking-[0.14em] text-[#757575]">
          Choose incoming `ev: Event`
        </div>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
          {EVENTS.map((ev) => {
            const active = ev.key === selectedEvent
            return (
              <button
                key={ev.key}
                type="button"
                onClick={() => selectEvent(ev.key)}
                className={`border px-3 py-2 text-left transition-colors ${
                  active
                    ? 'border-[#dc1f3a] bg-[#161615] text-[#f2f2f2]'
                    : 'border-[#262626] bg-[#0a0a0a] text-[#a8a195] hover:border-[#444440] hover:text-[#e3e1dd]'
                }`}
              >
                <div className="font-mono text-[12px] font-medium">
                  {active && <span className="mr-1.5 text-[#dc1f3a]">&gt;</span>}
                  {ev.label}
                </div>
                <div className="mt-0.5 text-[10px] text-[#757575]">{ev.shortNote}</div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Two-column body: Match code stepper + live `is` & return inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left: arm-by-arm match stepper */}
        <div className="border-b border-[#262626] bg-[#0a0a0a] p-4 lg:col-span-7 lg:border-b-0 lg:border-r">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-[0.14em] text-[#757575]">
              match ev (exhaustive, pure guards)
            </span>
            <span className="text-[10px] text-[#a8a195]">
              {cursor === -1
                ? 'Press Step or Run'
                : finished
                  ? `Won on arm ${trace.winnerIdx + 1}`
                  : `Testing arm ${cursor + 1} of ${ARMS.length}`}
            </span>
          </div>

          <div className="font-mono text-[12px] leading-[1.65]">
            <div className="px-2 py-0.5 text-[#757575]">
              <BloodLine code="fn route(ev: Event, guard_on: bool) -> str {" />
            </div>
            <div className="px-2 py-0.5 pl-6">
              <BloodLine code="match ev {" />
            </div>

            {trace.evaluations.map((item, idx) => {
              const isCurrent = idx === cursor
              const isVisited = cursor !== -1 && idx < cursor
              const isWinner = isCurrent && item.wins
              const isGuardFail = isVisited && item.shapeMatch && item.guardPass === false
              const isCurrentGuardFail = isCurrent && item.shapeMatch && item.guardPass === false

              let rowClass = 'border-l-2 border-transparent text-[#a8a195]'
              let badge: { label: string; cls: string } | null = null

              if (isWinner) {
                rowClass = 'border-l-2 border-[#dc1f3a] bg-[#1a1012] text-[#f2f2f2]'
                badge = {
                  label: 'MATCH',
                  cls: 'bg-[#dc1f3a] text-[#090909] font-semibold',
                }
              } else if (isCurrentGuardFail) {
                rowClass = 'border-l-2 border-[#d1bc8c] bg-[#181611] text-[#e3e1dd]'
                badge = {
                  label: 'GUARD FALSE',
                  cls: 'border border-[#d1bc8c] text-[#d1bc8c]',
                }
              } else if (isCurrent) {
                rowClass = 'border-l-2 border-[#a8a195] bg-[#161615] text-[#f2f2f2]'
                badge = {
                  label: 'SKIP',
                  cls: 'border border-[#444440] text-[#a8a195]',
                }
              } else if (isGuardFail) {
                rowClass = 'border-l-2 border-[#5a4e36] text-[#757575]'
                badge = {
                  label: 'GUARD FALSE',
                  cls: 'text-[#d1bc8c] opacity-75',
                }
              } else if (isVisited) {
                rowClass = 'border-l-2 border-[#262626] text-[#6f6f6a]'
                badge = { label: 'skip', cls: 'text-[#555552]' }
              } else if (finished && idx > trace.winnerIdx) {
                rowClass = 'border-l-2 border-transparent opacity-45'
              }

              return (
                <div
                  key={item.arm.id}
                  className={`px-2 py-1 pl-10 transition-colors ${rowClass}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="break-words">
                      <BloodLine code={`${item.arm.pattern} => ${item.arm.result}`} />
                    </span>
                    {badge && (
                      <span
                        className={`shrink-0 px-1.5 py-0.5 text-[9px] uppercase tracking-[0.1em] ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    )}
                  </div>
                  {(isCurrent || isWinner) && (
                    <div className="mt-0.5 text-[10px] text-[#a8a195]">{item.detail}</div>
                  )}
                </div>
              )
            })}

            <div className="px-2 py-0.5 pl-6">
              <BloodLine code="}" />
            </div>
            <div className="px-2 py-0.5 text-[#757575]">
              <BloodLine code="}" />
            </div>
          </div>
        </div>

        {/* Right: `if ev is .Key { .. }` & result inspector */}
        <div className="flex flex-col justify-between bg-[#111110] p-4 lg:col-span-5">
          <div className="space-y-4">
            {/* Return readout */}
            <div className="border border-[#262626] bg-[#0a0a0a] p-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-[0.14em] text-[#757575]">
                  Return Value
                </span>
                <span className="text-[10px] text-[#a8a195]">{activeChoice.bloodLiteral}</span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                {finished ? (
                  <>
                    <span className="font-mono text-[18px] font-semibold text-[#d1bc8c]">
                      {winningEval.arm.result}
                    </span>
                    <span className="blood-stamp-flat text-[9px] uppercase tracking-[0.08em]">
                      Arm {trace.winnerIdx + 1} won
                    </span>
                  </>
                ) : (
                  <span className="font-mono text-[13px] text-[#757575]">
                    pending (will return {winningEval.arm.result})
                  </span>
                )}
              </div>
              <div className="mt-2 border-t border-[#262626] pt-2">
                <span className="text-[10px] uppercase tracking-[0.12em] text-[#757575]">
                  Extracted Bindings:
                </span>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {winningEval.arm.binds.length > 0 ? (
                    winningEval.arm.binds.map((b) => (
                      <span
                        key={b}
                        className="border border-[#262626] bg-[#161615] px-2 py-0.5 font-mono text-[11px] text-[#e3e1dd]"
                      >
                        {b}
                      </span>
                    ))
                  ) : (
                    <span className="font-mono text-[11px] text-[#6f6f6a]">none (unit variant)</span>
                  )}
                </div>
              </div>
            </div>

            {/* `if ev is .Key { code }` panel */}
            <div className="border border-[#262626] bg-[#0a0a0a] p-3">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-[0.14em] text-[#757575]">
                  Narrowing with `is`
                </span>
                <span
                  className={`px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] ${
                    isKeyMatched
                      ? 'bg-[#dc1f3a] text-[#090909]'
                      : 'border border-[#262626] text-[#757575]'
                  }`}
                >
                  {isKeyMatched ? 'enters then' : 'skips branch'}
                </span>
              </div>
              <pre className="overflow-x-auto font-mono text-[11.5px] leading-[1.55]">
                <BloodLine code="if ev is .Key { code } {" />
                {'\n'}
                <BloodLine code="    // code: u8 is bound here" />
                {'\n'}
                <BloodLine code="}" />
              </pre>
              <p className="mt-2 text-[11px] leading-relaxed text-[#a8a195]">
                {isKeyMatched
                  ? "True: `ev` matches `.Key`, so `code` is bound directly to `'q'` (113) inside the block without writing a 2-arm `match`."
                  : `False: \`${activeChoice.bloodLiteral}\` is not \`.Key\`, so the \`if\` body does not execute and no binding exists.`}
              </p>
            </div>
          </div>

          {/* Compiler rule footer */}
          <div className="mt-4 border-t border-[#262626] pt-3 text-[11px] leading-relaxed text-[#757575]">
            <span className="text-[#dc1f3a] font-semibold">Rule:</span> Blood rejects missing arms
            (`non_exhaustive_match`), dead arms (`unreachable_match_arm`), and effectful guards
            (`invalid_pattern_guard`).
          </div>
        </div>
      </div>
    </div>
  )
}
