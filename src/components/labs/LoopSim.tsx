import { useEffect, useState } from 'react'
import { Minus, Play, Plus, RotateCcw, StepForward } from 'lucide-react'
import { playComplete, playTick } from '../../lib/sfx'
import { tokenizeBlood } from '../../lib/bloodSyntax'

interface LoopSnapshot {
  step: number
  i: number
  acc: number
  done: boolean
  action: string
}

function buildTrace(n: number): LoopSnapshot[] {
  const frames: LoopSnapshot[] = []
  let i = 0
  let acc = 0
  let step = 0
  while (true) {
    if (i === n) {
      frames.push({
        step,
        i,
        acc,
        done: true,
        action: `break ${acc}`,
      })
      break
    }
    frames.push({
      step,
      i,
      acc,
      done: false,
      action: `continue(${i + 1}, ${acc + i})`,
    })
    acc += i
    i += 1
    step += 1
  }
  return frames
}

function BloodCode({ code }: { code: string }) {
  return (
    <>
      {tokenizeBlood(code).map((tok, idx) => (
        <span key={idx} className={`tk-${tok.kind}`}>
          {tok.text}
        </span>
      ))}
    </>
  )
}

export function LoopSim() {
  const [n, setN] = useState<number>(5)
  const [stepIdx, setStepIdx] = useState<number>(0)
  const [running, setRunning] = useState<boolean>(false)

  const trace = buildTrace(n)
  const safeIdx = Math.min(stepIdx, trace.length - 1)
  const current = trace[safeIdx]
  const finished = current.done

  useEffect(() => {
    if (!running) return
    if (safeIdx >= trace.length - 1) {
      setRunning(false)
      playComplete()
      return
    }
    const timer = window.setTimeout(() => {
      setStepIdx((prev) => prev + 1)
      playTick()
    }, 420)
    return () => window.clearTimeout(timer)
  }, [running, safeIdx, trace.length])

  function changeN(next: number) {
    const clamped = Math.max(1, Math.min(10, next))
    playTick()
    setN(clamped)
    setStepIdx(0)
    setRunning(false)
  }

  function handleStep() {
    setRunning(false)
    if (safeIdx >= trace.length - 1) {
      setStepIdx(0)
      playTick()
      return
    }
    const next = safeIdx + 1
    setStepIdx(next)
    if (next === trace.length - 1) playComplete()
    else playTick()
  }

  function handleRun() {
    if (finished) {
      setStepIdx(0)
      setRunning(true)
      playTick()
      return
    }
    setRunning(true)
    playTick()
  }

  function handleReset() {
    playTick()
    setStepIdx(0)
    setRunning(false)
  }

  const stackDepthRecursive = safeIdx + 1
  const expectedSum = (n * (n - 1)) / 2

  const codeLines = [
    'pub fn sum_below(n: u64) -> u64 {',
    '    loop (i: u64 = 0, acc: u64 = 0) {',
    '        if i == n {',
    '            break acc',
    '        }',
    '        continue(i + 1, acc + i)',
    '    }',
    '}',
  ]

  const activeLineIdx = finished ? 3 : safeIdx === 0 ? 1 : 5

  return (
    <div className="border border-[#262626] bg-[#111110] text-[#e3e1dd]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262626] bg-[#161615] px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="inline-block h-2 w-2 bg-[#dc1f3a]" aria-hidden="true" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f2f2f2]">
            Stateful Loop Stepper
          </span>
          <span className="border border-[#262626] bg-[#0a0a0a] px-1.5 py-0.5 text-[10px] text-[#d1bc8c]">
            O(1) stack
          </span>
        </div>

        <div className="flex items-center gap-2">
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
            {running ? 'Running' : 'Run'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 border border-[#262626] bg-[#0a0a0a] px-2 py-1 text-[10px] uppercase tracking-[0.1em] text-[#a8a195] transition-colors hover:border-[#444440] hover:text-[#f2f2f2]"
            aria-label="Reset loop"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Parameter control bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#262626] bg-[#0e0e0d] px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="text-[10px] uppercase tracking-[0.14em] text-[#757575]">
            Input `n` (1..10):
          </span>
          <div className="flex items-center border border-[#262626] bg-[#0a0a0a]">
            <button
              type="button"
              onClick={() => changeN(n - 1)}
              disabled={n <= 1}
              className="px-2 py-1 text-[#a8a195] transition-colors hover:text-[#f2f2f2] disabled:opacity-30"
              aria-label="Decrease n"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="w-8 text-center font-mono text-[13px] font-semibold text-[#d1bc8c]">
              {n}
            </span>
            <button
              type="button"
              onClick={() => changeN(n + 1)}
              disabled={n >= 10}
              className="px-2 py-1 text-[#a8a195] transition-colors hover:text-[#f2f2f2] disabled:opacity-30"
              aria-label="Increase n"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>
          <input
            type="range"
            min={1}
            max={10}
            value={n}
            onChange={(e) => changeN(Number(e.target.value))}
            aria-label="Adjust n"
            className="w-28 accent-[#dc1f3a] sm:w-40"
          />
        </div>

        <div className="flex items-center gap-3 text-[11px] font-mono">
          <span className="text-[#757575]">
            iter <span className="text-[#e3e1dd]">{safeIdx}</span>/{trace.length - 1}
          </span>
          <span className="text-[#757575]">
            target sum: <span className="text-[#d1bc8c]">{expectedSum}</span>
          </span>
        </div>
      </div>

      {/* Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Code + current register state */}
        <div className="border-b border-[#262626] bg-[#0a0a0a] p-4 lg:col-span-6 lg:border-b-0 lg:border-r">
          <div className="mb-2 text-[10px] uppercase tracking-[0.14em] text-[#757575]">
            Source (Blood 0.0.24)
          </div>
          <div className="font-mono text-[12px] leading-[1.7]">
            {codeLines.map((line, i) => {
              const highlighted = i === activeLineIdx
              const condHighlighted = i === 2
              return (
                <div
                  key={i}
                  className={`flex items-center gap-3 border-l-2 px-2 transition-colors ${
                    highlighted
                      ? finished
                        ? 'border-[#dc1f3a] bg-[#1a1012]'
                        : 'border-[#d1bc8c] bg-[#181611]'
                      : condHighlighted
                        ? 'border-transparent bg-[#10100f]'
                        : 'border-transparent'
                  }`}
                >
                  <span className="w-4 select-none text-right text-[10px] text-[#555552]">
                    {i + 1}
                  </span>
                  <span className="whitespace-pre">
                    <BloodCode code={line} />
                  </span>
                </div>
              )
            })}
          </div>

          {/* Live register cells */}
          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="border border-[#262626] bg-[#111110] p-2.5">
              <div className="text-[10px] uppercase tracking-[0.12em] text-[#757575]">i: u64</div>
              <div className="mt-1 font-mono text-[22px] font-semibold text-[#f2f2f2]">
                {current.i}
              </div>
              <div className="text-[10px] text-[#a8a195]">
                i == {n}? {current.i === n ? 'true' : 'false'}
              </div>
            </div>
            <div className="border border-[#262626] bg-[#111110] p-2.5">
              <div className="text-[10px] uppercase tracking-[0.12em] text-[#757575]">acc: u64</div>
              <div className="mt-1 font-mono text-[22px] font-semibold text-[#d1bc8c]">
                {current.acc}
              </div>
              <div className="text-[10px] text-[#a8a195]">
                {finished ? 'returned' : `+ ${current.i} next`}
              </div>
            </div>
            <div
              className={`border p-2.5 ${
                finished
                  ? 'border-[#dc1f3a] bg-[#1a1012]'
                  : 'border-[#262626] bg-[#111110]'
              }`}
            >
              <div className="text-[10px] uppercase tracking-[0.12em] text-[#757575]">Next</div>
              <div
                className={`mt-1.5 font-mono text-[12px] font-semibold leading-snug ${
                  finished ? 'text-[#dc1f3a]' : 'text-[#e3e1dd]'
                }`}
              >
                {current.action}
              </div>
              <div className="mt-1 text-[10px] text-[#a8a195]">
                {finished ? 'loop exited' : 'reuses frame'}
              </div>
            </div>
          </div>
        </div>

        {/* Stack comparison visualizer */}
        <div className="bg-[#111110] p-4 lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-[0.14em] text-[#757575]">
              Stack Frame Comparison
            </span>
            <span className="text-[10px] text-[#a8a195]">
              growth saved: <span className="text-[#d1bc8c]">{stackDepthRecursive - 1}</span> frames
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Blood loop: always 1 frame */}
            <div className="flex flex-col border border-[#262626] bg-[#0a0a0a] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#f2f2f2]">
                  Blood loop
                </span>
                <span className="text-[10px] text-[#d1bc8c]">1 frame</span>
              </div>
              <div className="flex min-h-[210px] flex-1 flex-col justify-end gap-1">
                <div className="hatch-track flex-1 border border-dashed border-[#262626]/70 flex items-center justify-center p-2">
                  <span className="text-center text-[10px] uppercase tracking-[0.1em] text-[#555552]">
                    0 extra frames allocated
                  </span>
                </div>
                <div className="border-2 border-[#dc1f3a] bg-[#1a1012] p-2.5 font-mono text-[11px]">
                  <div className="text-[10px] uppercase tracking-[0.1em] text-[#dc1f3a]">
                    frame #0 (reused)
                  </div>
                  <div className="mt-1 text-[#f2f2f2]">
                    i = <span className="text-[#d1bc8c]">{current.i}</span>, acc ={' '}
                    <span className="text-[#d1bc8c]">{current.acc}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Recursive call stack: grows every step */}
            <div className="flex flex-col border border-[#262626] bg-[#0a0a0a] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#a8a195]">
                  Naive recursion
                </span>
                <span
                  className={`text-[10px] ${
                    stackDepthRecursive > 6 ? 'text-[#ff4057]' : 'text-[#a8a195]'
                  }`}
                >
                  {stackDepthRecursive} {stackDepthRecursive === 1 ? 'frame' : 'frames'}
                </span>
              </div>
              <div className="flex min-h-[210px] flex-1 flex-col justify-end gap-1 overflow-hidden">
                {Array.from({ length: stackDepthRecursive }).map((_, idx) => {
                  const snap = trace[idx]
                  const isTop = idx === stackDepthRecursive - 1
                  return (
                    <div
                      key={idx}
                      className={`border px-2 py-1 font-mono text-[10px] transition-colors ${
                        isTop
                          ? 'border-[#d1bc8c] bg-[#181611] text-[#f2f2f2]'
                          : 'border-[#262626] bg-[#141413] text-[#757575]'
                      }`}
                    >
                      sum_rec({snap.i}, {snap.acc})
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Step timeline chips */}
          <div className="mt-3 border-t border-[#262626] pt-3">
            <div className="mb-1.5 text-[10px] uppercase tracking-[0.12em] text-[#757575]">
              Jump to step
            </div>
            <div className="flex flex-wrap gap-1">
              {trace.map((snap, idx) => (
                <button
                  key={snap.step}
                  type="button"
                  onClick={() => {
                    setRunning(false)
                    setStepIdx(idx)
                    if (snap.done) playComplete()
                    else playTick()
                  }}
                  className={`border px-2 py-0.5 font-mono text-[10px] transition-colors ${
                    idx === safeIdx
                      ? 'border-[#dc1f3a] bg-[#dc1f3a] text-[#090909] font-semibold'
                      : snap.done
                        ? 'border-[#444440] bg-[#161615] text-[#d1bc8c] hover:border-[#dc1f3a]'
                        : 'border-[#262626] bg-[#0a0a0a] text-[#a8a195] hover:border-[#444440]'
                  }`}
                >
                  {snap.done ? `break ${snap.acc}` : `(${snap.i},${snap.acc})`}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Footer note */}
      <div className="border-t border-[#262626] bg-[#161615] px-4 py-2.5 text-[11px] leading-relaxed text-[#a8a195]">
        <span className="font-semibold text-[#dc1f3a]">Note:</span> Blood replaced legacy `recur(..)`
        with `continue(..)`. Every branch must `continue` with matching arity (`loop_arity_mismatch`)
        or `break` (`loop_fallthrough`).
      </div>
    </div>
  )
}
