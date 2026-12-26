import { useEffect, useMemo, useRef, useState } from 'react'
import { Grid3X3, Play, RotateCcw, StepForward } from 'lucide-react'
import { tokenizeBlood } from '../../lib/bloodSyntax'
import { playComplete, playTick } from '../../lib/sfx'

type KernelId = 'x_vx' | 'xy_vxy' | 'x_only'

interface FieldDef {
  key: string
  label: string
  bytes: number
}

const FIELDS: ReadonlyArray<FieldDef> = [
  { key: 'x', label: 'x', bytes: 4 },
  { key: 'y', label: 'y', bytes: 4 },
  { key: 'vx', label: 'vx', bytes: 4 },
  { key: 'vy', label: 'vy', bytes: 4 },
  { key: 'color', label: 'clr', bytes: 4 },
  { key: 'owner', label: 'own', bytes: 4 },
  { key: 'life', label: 'lif', bytes: 4 },
  { key: 'hp', label: 'hp', bytes: 4 },
]

const KERNELS: ReadonlyArray<{ id: KernelId; label: string; expr: string; used: ReadonlyArray<string> }> = [
  { id: 'x_vx', label: 'x += vx * dt', expr: 'b.x += b.vx * dt', used: ['x', 'vx'] },
  { id: 'xy_vxy', label: 'pos += vel * dt', expr: 'b.x += b.vx * dt; b.y += b.vy * dt', used: ['x', 'y', 'vx', 'vy'] },
  { id: 'x_only', label: 'x += 1.0', expr: 'b.x += 1.0', used: ['x'] },
]

const BULLET_COUNT = 16
const AOS_CACHE_LINES = 8 // 16 bullets * 32B = 512B = 8 x 64B cache lines

function renderBlood(code: string) {
  return code.split('\n').map((line, li) => (
    <div key={li} className="leading-[1.52]">
      {tokenizeBlood(line).map((tk, ti) => (
        <span key={ti} className={`tk-${tk.kind}`}>
          {tk.text}
        </span>
      ))}
      {line.length === 0 ? ' ' : null}
    </div>
  ))
}

export function SoaSim() {
  const [kernelId, setKernelId] = useState<KernelId>('x_vx')
  const [aosCursor, setAosCursor] = useState<number>(0) // 0..8 cache lines read
  const [soaCursor, setSoaCursor] = useState<number>(0) // 0..used.length cache lines read
  const [stepping, setStepping] = useState<boolean>(false)
  const [stepCount, setStepCount] = useState<number>(0)
  const timerRef = useRef<number | null>(null)

  const kernel = useMemo(() => KERNELS.find((k) => k.id === kernelId) ?? KERNELS[0], [kernelId])
  const soaTotalLines = kernel.used.length // Each f32 column of 16 bullets = 64B = 1 cache line!

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  useEffect(() => {
    return () => clearTimer()
  }, [])

  const startSweep = () => {
    clearTimer()
    setAosCursor(0)
    setSoaCursor(0)
    setStepping(true)
    setStepCount((s) => s + 1)
    playTick()

    const reduced =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (reduced) {
      setAosCursor(AOS_CACHE_LINES)
      setSoaCursor(soaTotalLines)
      setStepping(false)
      playComplete()
      return
    }

    let tick = 0
    timerRef.current = window.setInterval(() => {
      tick += 1
      setAosCursor(Math.min(tick, AOS_CACHE_LINES))
      setSoaCursor(Math.min(tick, soaTotalLines))
      if (tick >= AOS_CACHE_LINES) {
        clearTimer()
        setStepping(false)
        playComplete()
      }
    }, 150)
  }

  const handleReset = () => {
    clearTimer()
    setAosCursor(0)
    setSoaCursor(0)
    setStepping(false)
    playTick()
  }

  const usefulBytesPerBullet = kernel.used.length * 4
  const usefulTotalBytes = usefulBytesPerBullet * BULLET_COUNT
  const aosFetchedBytes = aosCursor * 64
  const soaFetchedBytes = soaCursor * 64
  const aosEfficiency = aosCursor > 0 ? (usefulBytesPerBullet / 32) * 100 : 0
  const soaEfficiency = soaCursor > 0 ? 100 : 0
  const speedup = (AOS_CACHE_LINES / soaTotalLines).toFixed(1)

  const usedSet = useMemo(() => new Set(kernel.used), [kernel.used])

  const aosCode = `struct Bullet {
    x: f32, y: f32,
    vx: f32, vy: f32,
    color: u32, owner: u32,
    life: f32, hp: f32,
}
// 32B/bullet -> 8 cache lines`

  const soaCode = `@derive(std.SoA)
struct Bullet {
    x: f32, y: f32,
    vx: f32, vy: f32,
    color: u32, owner: u32,
    life: f32, hp: f32,
}
// ${soaTotalLines} cache line${soaTotalLines === 1 ? '' : 's'} touched`

  return (
    <div className="border border-[#262626] bg-[#111110] font-mono text-[#e3e1dd]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262626] bg-[#0d0d0c] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Grid3X3 className="h-4 w-4 text-[#dc1f3a]" aria-hidden="true" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f2f2f2]">
            AoS vs @derive(std.SoA) Cache Visualizer
          </span>
          <span className="border border-[#262626] bg-[#161615] px-1.5 py-0.5 text-[10px] text-[#a8a195]">
            16 bullets / 64B L1 lines
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex border border-[#262626]" role="group" aria-label="Physics kernel">
            {KERNELS.map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => {
                  clearTimer()
                  setKernelId(k.id)
                  setAosCursor(0)
                  setSoaCursor(0)
                  setStepping(false)
                  playTick()
                }}
                className={`px-2 py-1 text-[10px] transition-[background-color,color] duration-100 cursor-pointer ${
                  kernelId === k.id
                    ? 'bg-[#d1bc8c] font-semibold text-[#090909]'
                    : 'bg-[#0a0a0a] text-[#a2a2a2] hover:text-[#f2f2f2]'
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={startSweep}
            className="inline-flex items-center gap-1.5 border border-[#dc1f3a] bg-[#dc1f3a] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#090909] transition-[background-color] duration-150 hover:bg-[#ff4057] cursor-pointer"
          >
            {stepping ? <StepForward className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
            Step Bullet Physics
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 border border-[#262626] bg-[#0a0a0a] px-2 py-1.5 text-[10px] uppercase text-[#a2a2a2] transition-[border-color,color] duration-150 hover:border-[#444440] hover:text-[#f2f2f2] cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Reset
          </button>
        </div>
      </div>

      {/* KPI metrics row */}
      <div className="grid grid-cols-2 border-b border-[#262626] bg-[#0a0a0a] sm:grid-cols-4">
        <div className="border-b border-r border-[#262626] p-3 sm:border-b-0">
          <div className="text-[9px] uppercase tracking-[0.12em] text-[#757575]">AoS Efficiency</div>
          <div className="mt-1 text-lg font-semibold text-[#ff4057]">
            {aosCursor > 0 ? `${aosEfficiency.toFixed(1)}%` : `${((usefulBytesPerBullet / 32) * 100).toFixed(1)}%`}
          </div>
          <div className="text-[10px] text-[#757575]">
            {aosFetchedBytes}B fetched ({aosCursor}/{AOS_CACHE_LINES} lines)
          </div>
        </div>

        <div className="border-b border-[#262626] p-3 sm:border-b-0 sm:border-r">
          <div className="text-[9px] uppercase tracking-[0.12em] text-[#757575]">SoA Efficiency</div>
          <div className="mt-1 text-lg font-semibold text-[#d1bc8c]">
            {soaCursor > 0 ? `${soaEfficiency.toFixed(1)}%` : '100.0%'}
          </div>
          <div className="text-[10px] text-[#757575]">
            {soaFetchedBytes}B fetched ({soaCursor}/{soaTotalLines} lines)
          </div>
        </div>

        <div className="border-r border-[#262626] p-3">
          <div className="text-[9px] uppercase tracking-[0.12em] text-[#757575]">Useful Data</div>
          <div className="mt-1 text-lg font-semibold text-[#f2f2f2]">{usefulTotalBytes} B</div>
          <div className="text-[10px] text-[#757575]">
            {kernel.used.join(', ')} x 16
          </div>
        </div>

        <div className="p-3">
          <div className="text-[9px] uppercase tracking-[0.12em] text-[#757575]">Simulated Speedup</div>
          <div className="mt-1 text-lg font-semibold text-[#dc1f3a]">{speedup}x</div>
          <div className="text-[10px] text-[#757575]">
            steps run: {stepCount}
          </div>
        </div>
      </div>

      {/* Comparison panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2">
        {/* AoS */}
        <div className="border-b border-[#262626] p-4 lg:border-b-0 lg:border-r">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a8a195]">
              Array-of-Structs (Vec&lt;Bullet&gt;)
            </span>
            <span className="text-[10px] text-[#ff4057]">
              {AOS_CACHE_LINES} lines / {AOS_CACHE_LINES * 64}B read
            </span>
          </div>

          <div className="space-y-1.5 border border-[#262626] bg-[#0a0a0a] p-2.5">
            {Array.from({ length: AOS_CACHE_LINES }).map((_, lineIdx) => {
              const fetched = lineIdx < aosCursor
              const active = lineIdx === aosCursor - 1 && stepping
              return (
                <div
                  key={lineIdx}
                  className={`grid grid-cols-[36px_1fr] items-center gap-1.5 transition-opacity duration-150 ${
                    fetched || aosCursor === 0 ? 'opacity-100' : 'opacity-45'
                  }`}
                >
                  <span
                    className={`text-[9px] ${
                      active ? 'font-semibold text-[#ff4057]' : fetched ? 'text-[#e3e1dd]' : 'text-[#555550]'
                    }`}
                  >
                    L{lineIdx}
                  </span>
                  <div
                    className={`grid grid-cols-[repeat(16,minmax(0,1fr))] gap-[2px] border p-[2px] ${
                      active ? 'border-[#ff4057]' : fetched ? 'border-[#444440]' : 'border-[#1c1c1a]'
                    }`}
                  >
                    {[0, 1].map((slot) =>
                      FIELDS.map((f) => {
                        const isUsed = usedSet.has(f.key)
                        return (
                          <div
                            key={`${slot}-${f.key}`}
                            className={`flex h-5 items-center justify-center text-[7px] uppercase ${
                              fetched
                                ? isUsed
                                  ? 'bg-[#dc1f3a] font-semibold text-[#090909]'
                                  : 'hatch-track bg-[#1c1c1a] text-[#555550]'
                                : isUsed
                                  ? 'bg-[#dc1f3a]/25 text-[#a8a195]'
                                  : 'bg-[#141413] text-[#444440]'
                            }`}
                            title={`Bullet ${lineIdx * 2 + slot}.${f.key} (4B) ${isUsed ? 'USED' : 'WASTED'}`}
                          >
                            {f.label[0]}
                          </div>
                        )
                      })
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          <div className="mt-3 overflow-x-auto border border-[#262626] bg-[#0a0a0a] p-2.5 text-[10px]">
            {renderBlood(aosCode)}
          </div>
        </div>

        {/* SoA */}
        <div className="p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#d1bc8c]">
              Blood @derive(std.SoA) (Columnar)
            </span>
            <span className="text-[10px] text-[#d1bc8c]">
              {soaTotalLines} line{soaTotalLines === 1 ? '' : 's'} / {soaTotalLines * 64}B read
            </span>
          </div>

          <div className="space-y-1.5 border border-[#262626] bg-[#0a0a0a] p-2.5">
            {FIELDS.map((f) => {
              const isUsed = usedSet.has(f.key)
              const usedIdx = kernel.used.indexOf(f.key)
              const fetched = isUsed && usedIdx < soaCursor
              const active = isUsed && usedIdx === soaCursor - 1 && stepping
              return (
                <div
                  key={f.key}
                  className={`grid grid-cols-[44px_1fr] items-center gap-1.5 transition-opacity duration-150 ${
                    isUsed ? 'opacity-100' : 'opacity-30'
                  }`}
                >
                  <span
                    className={`text-[9px] uppercase ${
                      active ? 'font-semibold text-[#d1bc8c]' : isUsed ? 'text-[#e3e1dd]' : 'text-[#555550]'
                    }`}
                  >
                    {f.key}[]
                  </span>
                  <div
                    className={`grid grid-cols-[repeat(16,minmax(0,1fr))] gap-[2px] border p-[2px] ${
                      active ? 'border-[#d1bc8c]' : fetched ? 'border-[#dc1f3a]/70' : 'border-[#1c1c1a]'
                    }`}
                  >
                    {Array.from({ length: BULLET_COUNT }).map((_, i) => (
                      <div
                        key={i}
                        className={`flex h-5 items-center justify-center text-[7px] ${
                          fetched
                            ? 'bg-[#d1bc8c] font-semibold text-[#090909]'
                            : isUsed
                              ? 'bg-[#d1bc8c]/22 text-[#d1bc8c]'
                              : 'bg-[#121211] text-[#3a3a36]'
                        }`}
                        title={`${f.key}[${i}] (4B) ${isUsed ? '100% dense read' : 'skipped completely'}`}
                      >
                        {i}
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>

          <div className="mt-3 overflow-x-auto border border-[#262626] bg-[#0a0a0a] p-2.5 text-[10px]">
            {renderBlood(soaCode)}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 border-t border-[#262626] bg-[#0d0d0c] px-4 py-2 text-[10px] text-[#a2a2a2]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 bg-[#dc1f3a]" aria-hidden="true" />
          AoS useful byte read
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="hatch-track h-2.5 w-2.5 border border-[#444440] bg-[#1c1c1a]" aria-hidden="true" />
          AoS wasted byte pulled into L1
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 bg-[#d1bc8c]" aria-hidden="true" />
          SoA dense cache-line read (100%)
        </span>
        <span className="ml-auto text-[#757575]">
          Skipped columns never touch memory bandwidth.
        </span>
      </div>
    </div>
  )
}
