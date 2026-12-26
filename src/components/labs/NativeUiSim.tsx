import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Monitor, Pause, Play, RotateCcw, Terminal, Volume2, VolumeX } from 'lucide-react'
import { tokenizeBlood } from '../../lib/bloodSyntax'
import { isSfxMuted, playTick, setSfxMuted } from '../../lib/sfx'

type PlatformId = 'web' | 'mac' | 'linux' | 'tui'

const PLATFORMS: ReadonlyArray<{ id: PlatformId; label: string; osArm: string; subtitle: string }> = [
  { id: 'web', label: 'BROWSER', osArm: '.Web', subtitle: 'blood://pulse_kit.wasm' },
  { id: 'mac', label: 'MACOS', osArm: '.Mac', subtitle: 'pulse_kit.app' },
  { id: 'linux', label: 'LINUX', osArm: '.Linux', subtitle: 'pulse_kit (wayland)' },
  { id: 'tui', label: 'TERMINAL', osArm: '.Tui', subtitle: 'pkg/tui (stdout)' },
]

const TRACK_NAMES = ['KICK', 'SNAP', 'HAT ', 'BASS'] as const
const STEPS = 8
const BPMS = [96, 124, 148] as const

const DEFAULT_GRID: boolean[][] = [
  [true, false, false, false, true, false, false, true],
  [false, false, true, false, false, false, true, false],
  [true, true, true, true, true, true, true, true],
  [true, false, false, true, false, true, false, false],
]

function cloneGrid(g: boolean[][]): boolean[][] {
  return g.map((row) => row.slice())
}

// Lightweight WebAudio drum synthesizer (only plays when unmuted)
let synthCtx: AudioContext | null = null
function getSynthCtx(): AudioContext | null {
  if (typeof window === 'undefined' || isSfxMuted()) return null
  if (!synthCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    synthCtx = new Ctor()
  }
  if (synthCtx.state === 'suspended') void synthCtx.resume()
  return synthCtx
}

function triggerTrackSound(trackIdx: number, drive: boolean): void {
  const ctx = getSynthCtx()
  if (!ctx) return
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  if (trackIdx === 0) {
    // KICK
    osc.type = drive ? 'triangle' : 'sine'
    osc.frequency.setValueAtTime(145, now)
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11)
    gain.gain.setValueAtTime(drive ? 0.14 : 0.095, now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.15)
  } else if (trackIdx === 1) {
    // SNAP
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(drive ? 360 : 280, now)
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.065)
    gain.gain.setValueAtTime(drive ? 0.06 : 0.04, now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.09)
  } else if (trackIdx === 2) {
    // HAT
    osc.type = 'square'
    osc.frequency.setValueAtTime(drive ? 1280 : 1040, now)
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.025)
    gain.gain.setValueAtTime(0.022, now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.036)
  } else {
    // BASS
    osc.type = drive ? 'sawtooth' : 'triangle'
    osc.frequency.setValueAtTime(110, now)
    osc.frequency.exponentialRampToValueAtTime(82.4, now + 0.14)
    gain.gain.setValueAtTime(drive ? 0.055 : 0.04, now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.17)
  }
}

function RollingNumber({ value }: { value: number }) {
  const digits = value.toString().padStart(3, '0').split('')
  return (
    <span
      className="inline-flex h-6 overflow-hidden border border-[#262626] bg-[#0a0a0a] px-1.5 font-mono text-sm font-semibold text-[#d1bc8c]"
      aria-label={`Hits ${value}`}
    >
      {digits.map((d, idx) => {
        const n = Number(d)
        return (
          <span key={idx} className="relative inline-block h-6 w-[1ch] overflow-hidden">
            <span
              className="flex flex-col transition-transform duration-200 ease-out"
              style={{ transform: `translateY(-${n * 24}px)` }}
            >
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => (
                <span key={k} className="flex h-6 items-center justify-center leading-none">
                  {k}
                </span>
              ))}
            </span>
          </span>
        )
      })}
    </span>
  )
}

function renderBlood(code: string, activeArm: string) {
  return code.split('\n').map((line, li) => {
    const isActiveArm = line.includes(`${activeArm} =>`)
    return (
      <div
        key={li}
        className={`leading-[1.52] px-1 -mx-1 transition-[background-color,border-color] duration-150 ${
          isActiveArm ? 'border-l-2 border-[#dc1f3a] bg-[#dc1f3a]/12' : 'border-l-2 border-transparent'
        }`}
      >
        {tokenizeBlood(line).map((tk, ti) => (
          <span key={ti} className={`tk-${tk.kind}`}>
            {tk.text}
          </span>
        ))}
        {line.length === 0 ? ' ' : null}
      </div>
    )
  })
}

export function NativeUiSim() {
  const [platform, setPlatform] = useState<PlatformId>('web')
  const [grid, setGrid] = useState<boolean[][]>(() => cloneGrid(DEFAULT_GRID))
  const [playing, setPlaying] = useState<boolean>(false)
  const [step, setStep] = useState<number>(0)
  const [bpm, setBpm] = useState<number>(124)
  const [swing, setSwing] = useState<boolean>(true)
  const [drive, setDrive] = useState<boolean>(false)
  const [hits, setHits] = useState<number>(0)
  const [muted, setMuted] = useState<boolean>(() => isSfxMuted())

  const gridRef = useRef<boolean[][]>(grid)
  const driveRef = useRef<boolean>(drive)
  const swingRef = useRef<boolean>(swing)
  const stepRef = useRef<number>(step)

  gridRef.current = grid
  driveRef.current = drive
  swingRef.current = swing
  stepRef.current = step

  useEffect(() => {
    if (!playing) return
    let timerId: number | null = null
    let cancelled = false

    const scheduleNext = () => {
      if (cancelled) return
      const curStep = stepRef.current
      const baseMs = 60000 / bpm / 2 // eighth-note pulse
      const delayMs = swingRef.current
        ? curStep % 2 === 0
          ? baseMs * 1.18
          : baseMs * 0.82
        : baseMs

      timerId = window.setTimeout(() => {
        if (cancelled) return
        const nextStep = (stepRef.current + 1) % STEPS
        stepRef.current = nextStep
        setStep(nextStep)
        const g = gridRef.current
        let stepHits = 0
        for (let r = 0; r < g.length; r++) {
          if (g[r][nextStep]) {
            stepHits += 1
            triggerTrackSound(r, driveRef.current)
          }
        }
        if (stepHits > 0) setHits((h) => h + stepHits)
        scheduleNext()
      }, delayMs)
    }

    scheduleNext()
    return () => {
      cancelled = true
      if (timerId !== null) window.clearTimeout(timerId)
    }
  }, [playing, bpm])

  const togglePad = useCallback((row: number, col: number) => {
    setGrid((prev) => {
      const next = cloneGrid(prev)
      next[row][col] = !next[row][col]
      if (next[row][col]) triggerTrackSound(row, driveRef.current)
      else playTick()
      return next
    })
  }, [])

  const toggleMute = () => {
    const next = !muted
    setMuted(next)
    setSfxMuted(next)
  }

  const activePads = useMemo(() => {
    let count = 0
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[r].length; c++) {
        if (grid[r][c]) count += 1
      }
    }
    return count
  }, [grid])

  const activeMeta = useMemo(
    () => PLATFORMS.find((p) => p.id === platform) ?? PLATFORMS[0],
    [platform]
  )

  const bloodCode = useMemo(() => {
    return `pub fn view(s: &State) -> Node {
    let frame = match s.os {
        .Web   => ui.web.canvas("pulse_kit.wasm"),
        .Mac   => ui.mac.window("pulse_kit.app"),
        .Linux => ui.linux.wayland("pulse_kit"),
        .Tui   => tui.box("pkg/tui", .Ascii),
    }
    ui.kit.panel(frame, [
        ui.kit.segments(&s.bpm, [96, 124, 148]), // ${bpm}
        ui.kit.switch("swing", &s.swing),        // ${swing}
        ui.kit.switch("drive", &s.drive),        // ${drive}
        ui.kit.rolling_number(${hits}),          // step ${step + 1}/${STEPS}
    ]) // ${activePads} active pads
}`
  }, [activePads, bpm, drive, hits, step, swing])

  return (
    <div className="border border-[#262626] bg-[#111110] font-mono text-[#e3e1dd]">
      {/* Platform tab bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262626] bg-[#0d0d0c] px-4 pt-2.5">
        <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Target platform">
          {PLATFORMS.map((p) => {
            const active = platform === p.id
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setPlatform(p.id)
                  playTick()
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-[11px] uppercase tracking-[0.1em] transition-[color] duration-150 cursor-pointer ${
                  active ? 'tab-underline font-semibold text-[#f2f2f2]' : 'text-[#757575] hover:text-[#e3e1dd]'
                }`}
              >
                {p.id === 'tui' ? (
                  <Terminal className="h-3.5 w-3.5 text-[#d1bc8c]" aria-hidden="true" />
                ) : (
                  <Monitor className="h-3.5 w-3.5 text-[#dc1f3a]" aria-hidden="true" />
                )}
                {p.label}
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-2 pb-2">
          <button
            type="button"
            onClick={toggleMute}
            className={`inline-flex items-center gap-1.5 border px-2 py-1 text-[10px] uppercase tracking-[0.08em] transition-[border-color,color,background-color] duration-150 cursor-pointer ${
              muted
                ? 'border-[#262626] bg-[#0a0a0a] text-[#a2a2a2] hover:border-[#444440]'
                : 'border-[#d1bc8c] bg-[#d1bc8c]/15 text-[#d1bc8c]'
            }`}
          >
            {muted ? <VolumeX className="h-3 w-3" aria-hidden="true" /> : <Volume2 className="h-3 w-3" aria-hidden="true" />}
            {muted ? 'Audio Off' : 'Audio On'}
          </button>

          <button
            type="button"
            onClick={() => {
              const nextPlay = !playing
              setPlaying(nextPlay)
              if (nextPlay) {
                const g = gridRef.current
                let h = 0
                for (let r = 0; r < g.length; r++) {
                  if (g[r][stepRef.current]) {
                    h += 1
                    triggerTrackSound(r, driveRef.current)
                  }
                }
                if (h > 0) setHits((prev) => prev + h)
              } else {
                playTick()
              }
            }}
            className="inline-flex items-center gap-1.5 border border-[#dc1f3a] bg-[#dc1f3a] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#090909] transition-[background-color] duration-150 hover:bg-[#ff4057] cursor-pointer"
          >
            {playing ? <Pause className="h-3 w-3" aria-hidden="true" /> : <Play className="h-3 w-3" aria-hidden="true" />}
            {playing ? 'Stop' : 'Play Beat'}
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left: simulated native window / terminal */}
        <div className="p-4 lg:col-span-7 lg:border-r lg:border-[#262626]">
          <div
            className={`border bg-[#0a0a0a] ${
              platform === 'tui' ? 'border-[#d1bc8c]/60' : 'border-[#444440]'
            }`}
          >
            {/* Platform-specific chrome bar */}
            {platform === 'web' && (
              <div className="flex items-center justify-between border-b border-[#262626] bg-[#161615] px-3 py-1.5 text-[10px] text-[#a8a195]">
                <div className="flex items-center gap-2">
                  <span className="border border-[#262626] bg-[#0a0a0a] px-1.5 py-0.5 text-[#757575]">&lt; &gt;</span>
                  <span className="text-[#d1bc8c]">{activeMeta.subtitle}</span>
                </div>
                <span className="text-[#757575]">wasm32-unknown</span>
              </div>
            )}
            {platform === 'mac' && (
              <div className="flex items-center justify-between border-b border-[#262626] bg-[#161615] px-3 py-1.5 text-[10px]">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#dc1f3a]" aria-hidden="true" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#d1bc8c]/80" aria-hidden="true" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#a8a195]/60" aria-hidden="true" />
                </div>
                <span className="text-[#e3e1dd]">{activeMeta.subtitle}</span>
                <span className="text-[#757575]">metal</span>
              </div>
            )}
            {platform === 'linux' && (
              <div className="flex items-center justify-between border-b border-[#262626] bg-[#161615] px-3 py-1.5 text-[10px]">
                <span className="text-[#e3e1dd]">{activeMeta.subtitle}</span>
                <div className="flex items-center gap-1 text-[#a8a195]">
                  <span className="border border-[#262626] px-1.5">_</span>
                  <span className="border border-[#262626] px-1.5">[]</span>
                  <span className="border border-[#dc1f3a]/70 px-1.5 text-[#ff4057]">x</span>
                </div>
              </div>
            )}
            {platform === 'tui' && (
              <div className="flex items-center justify-between border-b border-dashed border-[#d1bc8c]/40 bg-[#0d0d0c] px-3 py-1 text-[10px] text-[#d1bc8c]">
                <span>+---[ pkg/tui / pulse_kit ]---+</span>
                <span>80x24</span>
              </div>
            )}

            {/* Inner shared ui.kit app */}
            <div className="p-3.5">
              {/* Top control strip */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5 border-b border-[#262626] pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  {/* ui.kit.segments */}
                  <div className="inline-flex border border-[#262626]" role="group" aria-label="Tempo BPM">
                    {BPMS.map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => {
                          setBpm(b)
                          playTick()
                        }}
                        className={`px-2 py-1 text-[10px] transition-[background-color,color] duration-100 cursor-pointer ${
                          bpm === b
                            ? platform === 'tui'
                              ? 'bg-[#d1bc8c] font-semibold text-[#090909]'
                              : 'bg-[#dc1f3a] font-semibold text-[#090909]'
                            : 'bg-[#111110] text-[#a2a2a2] hover:text-[#f2f2f2]'
                        }`}
                      >
                        {b}
                      </button>
                    ))}
                  </div>

                  {/* ui.kit.switch controls */}
                  <button
                    type="button"
                    onClick={() => {
                      setSwing((s) => !s)
                      playTick()
                    }}
                    className={`border px-2 py-1 text-[10px] uppercase transition-[border-color,background-color,color] duration-150 cursor-pointer ${
                      swing
                        ? 'border-[#d1bc8c] bg-[#d1bc8c]/15 text-[#d1bc8c]'
                        : 'border-[#262626] bg-[#111110] text-[#757575]'
                    }`}
                  >
                    {platform === 'tui' ? (swing ? '[x] swing' : '[ ] swing') : `swing: ${swing ? 'ON' : 'OFF'}`}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDrive((d) => !d)
                      playTick()
                    }}
                    className={`border px-2 py-1 text-[10px] uppercase transition-[border-color,background-color,color] duration-150 cursor-pointer ${
                      drive
                        ? 'border-[#dc1f3a] bg-[#dc1f3a]/15 text-[#ff4057]'
                        : 'border-[#262626] bg-[#111110] text-[#757575]'
                    }`}
                  >
                    {platform === 'tui' ? (drive ? '[x] drive' : '[ ] drive') : `drive: ${drive ? 'ON' : 'OFF'}`}
                  </button>
                </div>

                {/* ui.kit.rolling_number */}
                <div className="flex items-center gap-2">
                  <span className="text-[9px] uppercase tracking-[0.12em] text-[#757575]">hits</span>
                  <RollingNumber value={hits} />
                </div>
              </div>

              {/* 4x8 Beat Sequencer */}
              <div className="space-y-1.5">
                {TRACK_NAMES.map((track, r) => (
                  <div key={track} className="grid grid-cols-[44px_repeat(8,minmax(0,1fr))] items-center gap-1">
                    <span className="text-[10px] font-medium tracking-[0.06em] text-[#a8a195]">{track}</span>
                    {grid[r].map((on, c) => {
                      const isPlayhead = c === step && playing
                      if (platform === 'tui') {
                        return (
                          <button
                            key={c}
                            type="button"
                            onClick={() => togglePad(r, c)}
                            className={`h-8 border text-[11px] font-semibold transition-[border-color,background-color,color] duration-100 cursor-pointer ${
                              isPlayhead
                                ? 'border-[#ff4057] bg-[#dc1f3a]/25 text-[#f2f2f2]'
                                : on
                                  ? 'border-[#d1bc8c]/70 bg-[#d1bc8c]/15 text-[#d1bc8c]'
                                  : 'border-[#262626] bg-[#0d0d0c] text-[#444440] hover:border-[#757575]'
                            }`}
                            aria-label={`${track.trim()} step ${c + 1} ${on ? 'on' : 'off'}`}
                          >
                            {on ? (isPlayhead ? '@' : '#') : '.'}
                          </button>
                        )
                      }

                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => togglePad(r, c)}
                          className={`relative h-8 border transition-[border-color,background-color] duration-100 cursor-pointer ${
                            on
                              ? r === 0 || r === 3
                                ? 'border-[#dc1f3a] bg-[#dc1f3a]'
                                : 'border-[#d1bc8c] bg-[#d1bc8c]'
                              : isPlayhead
                                ? 'border-[#ff4057] bg-[#1c1c1a]'
                                : 'border-[#262626] bg-[#111110] hover:border-[#444440]'
                          } ${isPlayhead ? 'ring-1 ring-[#f2f2f2]/80' : ''}`}
                          aria-label={`${track.trim()} step ${c + 1} ${on ? 'on' : 'off'}`}
                        >
                          {on && (
                            <span
                              className="mx-auto block h-1.5 w-1.5 bg-[#090909]"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      )
                    })}
                  </div>
                ))}
              </div>

              {/* Footer controls */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#757575]">
                <span>
                  step {step + 1}/{STEPS} · {bpm} bpm · {activePads} pads lit
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setGrid(cloneGrid(DEFAULT_GRID))
                      playTick()
                    }}
                    className="border border-[#262626] bg-[#111110] px-2 py-0.5 uppercase text-[#a8a195] transition-[border-color,color] duration-150 hover:border-[#444440] hover:text-[#f2f2f2] cursor-pointer"
                  >
                    Preset
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGrid(Array.from({ length: 4 }, () => new Array<boolean>(STEPS).fill(false)))
                      setHits(0)
                      playTick()
                    }}
                    className="inline-flex items-center gap-1 border border-[#262626] bg-[#111110] px-2 py-0.5 uppercase text-[#a8a195] transition-[border-color,color] duration-150 hover:border-[#444440] hover:text-[#f2f2f2] cursor-pointer"
                  >
                    <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
                    Clear
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: live Blood match s.os snippet */}
        <div className="flex flex-col justify-between bg-[#0a0a0a] p-4 lg:col-span-5">
          <div>
            <div className="mb-2 flex items-center justify-between text-[10px] uppercase tracking-[0.12em] text-[#757575]">
              <span>app.blood (shared state)</span>
              <span className="text-[#dc1f3a]">match s.os =&gt; {activeMeta.osArm}</span>
            </div>
            <div className="overflow-x-auto border border-[#262626] bg-[#111110] p-3 text-[11px]">
              {renderBlood(bloodCode, activeMeta.osArm)}
            </div>
          </div>

          <p className="mt-3 text-[10px] leading-relaxed text-[#757575]">
            One Blood state machine drives browser WASM, native desktop windows, and{' '}
            <code className="text-[#a8a195]">pkg/tui</code> terminals. Switch tabs above: your beat pattern and state stay intact.
          </p>
        </div>
      </div>
    </div>
  )
}
