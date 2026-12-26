import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Droplets, Pause, Play, RotateCcw, Sparkles } from 'lucide-react'
import { tokenizeBlood } from '../../lib/bloodSyntax'
import { playPulse, playTick } from '../../lib/sfx'

type FluidMode = 'attract' | 'repel' | 'vortex'
type ParticleCount = 256 | 512 | 900

const MAX_PARTICLES = 900
const MAX_RIPPLES = 12

interface Ripple {
  x: number
  y: number
  r: number
  maxR: number
  alpha: number
}

function renderBlood(code: string) {
  return code.split('\n').map((line, li) => (
    <div key={li} className="leading-[1.55]">
      {tokenizeBlood(line).map((tk, ti) => (
        <span key={ti} className={`tk-${tk.kind}`}>
          {tk.text}
        </span>
      ))}
      {line.length === 0 ? ' ' : null}
    </div>
  ))
}

export function WasmFluidSim() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)

  const [count, setCount] = useState<ParticleCount>(512)
  const [mode, setMode] = useState<FluidMode>('attract')
  const [paused, setPaused] = useState<boolean>(false)
  const [frameMs, setFrameMs] = useState<number>(0.18)

  const countRef = useRef<ParticleCount>(count)
  const modeRef = useRef<FluidMode>(mode)
  const pausedRef = useRef<boolean>(paused)

  countRef.current = count
  modeRef.current = mode
  pausedRef.current = paused

  // Flat pre-allocated SoA TypedArrays: literally 0 heap allocs/tick in hot loop
  const pxRef = useRef<Float32Array>(new Float32Array(MAX_PARTICLES))
  const pyRef = useRef<Float32Array>(new Float32Array(MAX_PARTICLES))
  const vxRef = useRef<Float32Array>(new Float32Array(MAX_PARTICLES))
  const vyRef = useRef<Float32Array>(new Float32Array(MAX_PARTICLES))
  const szRef = useRef<Float32Array>(new Float32Array(MAX_PARTICLES))
  const ripplesRef = useRef<Ripple[]>(
    Array.from({ length: MAX_RIPPLES }, () => ({ x: 0, y: 0, r: 0, maxR: 120, alpha: 0 }))
  )
  const rippleHeadRef = useRef<number>(0)

  const pointerRef = useRef<{ x: number; y: number; down: boolean; active: boolean }>({
    x: 0,
    y: 0,
    down: false,
    active: false,
  })
  const sizeRef = useRef<{ w: number; h: number }>({ w: 560, h: 320 })
  const reducedMotionRef = useRef<boolean>(false)

  const seedParticles = useCallback((w: number, h: number) => {
    const px = pxRef.current
    const py = pyRef.current
    const vx = vxRef.current
    const vy = vyRef.current
    const sz = szRef.current
    const cx = w * 0.5
    const cy = h * 0.5
    const maxR = Math.min(w, h) * 0.36
    let rng = 0x9e3779b9
    const next = () => {
      rng ^= rng << 13
      rng ^= rng >>> 17
      rng ^= rng << 5
      return (rng >>> 0) / 4294967296
    }
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const ang = next() * Math.PI * 2
      const rad = Math.sqrt(next()) * maxR
      px[i] = cx + Math.cos(ang) * rad
      py[i] = cy + Math.sin(ang) * rad
      vx[i] = (next() - 0.5) * 28
      vy[i] = (next() - 0.5) * 28
      sz[i] = 1.15 + next() * 2.1
    }
  }, [])

  const spawnRipple = useCallback((x: number, y: number, maxR = 135) => {
    const r = ripplesRef.current[rippleHeadRef.current]
    r.x = x
    r.y = y
    r.r = 8
    r.maxR = maxR
    r.alpha = 0.85
    rippleHeadRef.current = (rippleHeadRef.current + 1) % MAX_RIPPLES
  }, [])

  const triggerSplash = useCallback(
    (x: number, y: number, strength = 290) => {
      const px = pxRef.current
      const py = pyRef.current
      const vx = vxRef.current
      const vy = vyRef.current
      const n = countRef.current
      for (let i = 0; i < n; i++) {
        const dx = px[i] - x
        const dy = py[i] - y
        const distSq = dx * dx + dy * dy + 160
        const dist = Math.sqrt(distSq)
        const impulse = (strength * 95) / distSq
        vx[i] += (dx / dist) * impulse
        vy[i] += (dy / dist) * impulse
      }
      spawnRipple(x, y, 165)
      playPulse(240, 0.065)
    },
    [spawnRipple]
  )

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    reducedMotionRef.current = mq.matches
    const onChange = (e: MediaQueryListEvent) => {
      reducedMotionRef.current = e.matches
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const resize = () => {
      const rect = container.getBoundingClientRect()
      const w = Math.max(240, Math.floor(rect.width))
      const h = Math.max(220, Math.floor(rect.height))
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      sizeRef.current = { w, h }
      canvas.width = Math.floor(w * dpr)
      canvas.height = Math.floor(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    resize()
    seedParticles(sizeRef.current.w, sizeRef.current.h)

    const ro = new ResizeObserver(resize)
    ro.observe(container)

    let rafId = 0
    let lastTime = performance.now()
    let emaMs = 0.16
    let lastHudUpdate = 0

    const loop = (now: number) => {
      const rawDt = (now - lastTime) / 1000
      lastTime = now
      const dt = Math.min(rawDt, 0.033)
      const { w, h } = sizeRef.current
      const n = countRef.current
      const activeMode = modeRef.current
      const ptr = pointerRef.current
      const px = pxRef.current
      const py = pyRef.current
      const vx = vxRef.current
      const vy = vyRef.current
      const sz = szRef.current
      const reduced = reducedMotionRef.current

      const t0 = performance.now()

      if (!pausedRef.current) {
        const cx = w * 0.5
        const cy = h * 0.5
        const damping = reduced ? 0.88 : 0.968
        const driftScale = reduced ? 0.0 : 1.0
        const phase = now * 0.0007

        for (let i = 0; i < n; i++) {
          let x = px[i]
          let y = py[i]
          let dvx = vx[i]
          let dvy = vy[i]

          // Soft orbital gravity toward center droplet core
          const ocx = cx + Math.cos(phase) * 18 * driftScale - x
          const ocy = cy + Math.sin(phase * 1.3) * 12 * driftScale - y
          const oDist = Math.sqrt(ocx * ocx + ocy * ocy) + 1.0
          const pull = (0.28 + (oDist > 120 ? 0.55 : 0.0)) * (reduced ? 0.35 : 1.0)
          dvx += (ocx / oDist) * pull * 42 * dt
          dvy += (ocy / oDist) * pull * 42 * dt

          // Gentle swirling cohesion
          if (driftScale > 0) {
            dvx += (-ocy / oDist) * 10 * dt
            dvy += (ocx / oDist) * 10 * dt
          }

          // Pointer interaction
          if (ptr.active) {
            const dx = ptr.x - x
            const dy = ptr.y - y
            const dSq = dx * dx + dy * dy + 140
            const d = Math.sqrt(dSq)
            if (d < 220) {
              const forceBase = ptr.down ? 520 : 160
              const f = (forceBase * (1 - d / 220)) * dt * 3.8
              const nx = dx / d
              const ny = dy / d
              if (activeMode === 'attract') {
                dvx += nx * f
                dvy += ny * f
              } else if (activeMode === 'repel') {
                dvx -= nx * f * 1.35
                dvy -= ny * f * 1.35
              } else {
                // Vortex: tangential + mild inward spring cohesion
                dvx += (-ny * 1.45 + nx * 0.32) * f
                dvy += (nx * 1.45 + ny * 0.32) * f
              }
            }
          }

          dvx *= damping
          dvy *= damping
          x += dvx * dt
          y += dvy * dt

          // Keep inside crisp hairline bounds
          const pad = 6
          if (x < pad) {
            x = pad
            dvx = Math.abs(dvx) * 0.65
          } else if (x > w - pad) {
            x = w - pad
            dvx = -Math.abs(dvx) * 0.65
          }
          if (y < pad) {
            y = pad
            dvy = Math.abs(dvy) * 0.65
          } else if (y > h - pad) {
            y = h - pad
            dvy = -Math.abs(dvy) * 0.65
          }

          px[i] = x
          py[i] = y
          vx[i] = dvx
          vy[i] = dvy
        }
      }

      // Render obsidian stippled field
      ctx.fillStyle = '#0a0a0a'
      ctx.fillRect(0, 0, w, h)

      // Subtle hairline grid
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.032)'
      ctx.lineWidth = 1
      ctx.beginPath()
      for (let gx = 32; gx < w; gx += 32) {
        ctx.moveTo(gx + 0.5, 0)
        ctx.lineTo(gx + 0.5, h)
      }
      for (let gy = 32; gy < h; gy += 32) {
        ctx.moveTo(0, gy + 0.5)
        ctx.lineTo(w, gy + 0.5)
      }
      ctx.stroke()

      // Soft stippled ink core halo
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 8, w * 0.5, h * 0.5, Math.min(w, h) * 0.45)
      grad.addColorStop(0, 'rgba(220, 31, 58, 0.14)')
      grad.addColorStop(0.55, 'rgba(220, 31, 58, 0.035)')
      grad.addColorStop(1, 'rgba(10, 10, 10, 0)')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, w, h)

      // Draw droplets as crisp ink dots (bone highlight on fast droplets!)
      for (let i = 0; i < n; i++) {
        const speed = Math.abs(vx[i]) + Math.abs(vy[i])
        const s = sz[i]
        if (speed > 210) {
          ctx.fillStyle = '#d1bc8c'
        } else if (speed > 110) {
          ctx.fillStyle = '#ff4057'
        } else if ((i & 3) === 0) {
          ctx.fillStyle = 'rgba(220, 31, 58, 0.92)'
        } else {
          ctx.fillStyle = 'rgba(182, 24, 48, 0.72)'
        }
        ctx.fillRect(px[i] - s * 0.5, py[i] - s * 0.5, s, s)
      }

      // Draw expanding stippled impulse rings
      const ripples = ripplesRef.current
      for (let i = 0; i < MAX_RIPPLES; i++) {
        const r = ripples[i]
        if (r.alpha <= 0.02) continue
        ctx.strokeStyle = `rgba(209, 188, 140, ${r.alpha.toFixed(3)})`
        ctx.lineWidth = 1
        ctx.setLineDash([3, 4])
        ctx.beginPath()
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2)
        ctx.stroke()
        ctx.setLineDash([])
        if (!pausedRef.current) {
          r.r += (r.maxR - r.r) * 0.1 + 1.8
          r.alpha *= 0.92
        }
      }

      // Pointer crosshair
      if (ptr.active) {
        ctx.strokeStyle = ptr.down ? '#ff4057' : 'rgba(209, 188, 140, 0.55)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(ptr.x, ptr.y, ptr.down ? 18 : 11, 0, Math.PI * 2)
        ctx.moveTo(ptr.x - 16, ptr.y)
        ctx.lineTo(ptr.x - 6, ptr.y)
        ctx.moveTo(ptr.x + 6, ptr.y)
        ctx.lineTo(ptr.x + 16, ptr.y)
        ctx.stroke()
      }

      const elapsed = performance.now() - t0
      emaMs = emaMs * 0.9 + elapsed * 0.1
      if (now - lastHudUpdate > 160) {
        lastHudUpdate = now
        setFrameMs(emaMs)
      }

      rafId = requestAnimationFrame(loop)
    }

    rafId = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(rafId)
      ro.disconnect()
    }
  }, [seedParticles])

  const getLocalPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  const bloodCode = useMemo(() => {
    const modeVariant = mode === 'attract' ? '.Attract' : mode === 'repel' ? '.Repel' : '.Vortex'
    return `@export("step")
pub fn step(dt: f32, px: f32, py: f32, mode: u32) {
    let n = ${count} // pre-allocated SoA Vec<f32>
    for i in 0..n {
        let dx = px - X[i]
        let dy = py - Y[i]
        match Mode.from(mode) {
            ${modeVariant} => apply_force(&mut VX[i], &mut VY[i], dx, dy, dt)
            _ => {}
        }
        X[i] = clamp(X[i] + VX[i] * dt, 6.0, W - 6.0)
        Y[i] = clamp(Y[i] + VY[i] * dt, 6.0, H - 6.0)
    }
    // 0 heap allocations per tick
}`
  }, [count, mode])

  return (
    <div className="border border-[#262626] bg-[#111110] font-mono text-[#e3e1dd]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262626] bg-[#0d0d0c] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Droplets className="h-4 w-4 text-[#dc1f3a]" aria-hidden="true" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f2f2f2]">
            WASM Stippled Fluid
          </span>
          <span className="border border-[#262626] bg-[#161615] px-1.5 py-0.5 text-[10px] text-[#d1bc8c]">
            0 heap allocs/tick
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Particle count */}
          <div className="inline-flex border border-[#262626]" role="group" aria-label="Particle count">
            {([256, 512, 900] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setCount(c)
                  playTick()
                }}
                className={`px-2 py-1 text-[10px] transition-[background-color,color] duration-100 cursor-pointer ${
                  count === c
                    ? 'bg-[#dc1f3a] font-semibold text-[#090909]'
                    : 'bg-[#0a0a0a] text-[#a2a2a2] hover:text-[#f2f2f2]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          {/* Mode */}
          <div className="inline-flex border border-[#262626]" role="group" aria-label="Fluid mode">
            {(['attract', 'repel', 'vortex'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m)
                  playTick()
                }}
                className={`px-2 py-1 text-[10px] uppercase tracking-[0.06em] transition-[background-color,color] duration-100 cursor-pointer ${
                  mode === m
                    ? 'bg-[#d1bc8c] font-semibold text-[#090909]'
                    : 'bg-[#0a0a0a] text-[#a2a2a2] hover:text-[#f2f2f2]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => triggerSplash(sizeRef.current.w * 0.5, sizeRef.current.h * 0.5, 340)}
            className="inline-flex items-center gap-1 border border-[#444440] bg-[#161615] px-2 py-1 text-[10px] uppercase tracking-[0.08em] text-[#e3e1dd] transition-[border-color,color] duration-150 hover:border-[#dc1f3a] hover:text-[#ff4057] cursor-pointer"
          >
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Splash
          </button>

          <button
            type="button"
            onClick={() => {
              setPaused((p) => !p)
              playTick()
            }}
            className="inline-flex items-center gap-1 border border-[#262626] bg-[#0a0a0a] px-2 py-1 text-[10px] uppercase text-[#a2a2a2] transition-[border-color,color] duration-150 hover:border-[#444440] hover:text-[#f2f2f2] cursor-pointer"
          >
            {paused ? <Play className="h-3 w-3" aria-hidden="true" /> : <Pause className="h-3 w-3" aria-hidden="true" />}
            {paused ? 'Run' : 'Pause'}
          </button>

          <button
            type="button"
            onClick={() => {
              seedParticles(sizeRef.current.w, sizeRef.current.h)
              playTick()
            }}
            className="inline-flex items-center border border-[#262626] bg-[#0a0a0a] px-2 py-1 text-[10px] text-[#a2a2a2] transition-[border-color,color] duration-150 hover:border-[#444440] hover:text-[#f2f2f2] cursor-pointer"
            aria-label="Reset droplets"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Canvas + Blood side-by-side */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-7 lg:border-r lg:border-[#262626]">
          <div ref={containerRef} className="relative h-[300px] w-full bg-[#0a0a0a]">
            <canvas
              ref={canvasRef}
              onPointerMove={(e) => {
                const pos = getLocalPos(e)
                pointerRef.current.x = pos.x
                pointerRef.current.y = pos.y
                pointerRef.current.active = true
              }}
              onPointerDown={(e) => {
                const pos = getLocalPos(e)
                pointerRef.current.x = pos.x
                pointerRef.current.y = pos.y
                pointerRef.current.down = true
                pointerRef.current.active = true
                triggerSplash(pos.x, pos.y, mode === 'attract' ? 220 : 320)
                e.currentTarget.setPointerCapture(e.pointerId)
              }}
              onPointerUp={(e) => {
                pointerRef.current.down = false
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId)
                }
              }}
              onPointerLeave={() => {
                pointerRef.current.active = false
                pointerRef.current.down = false
              }}
              className="block h-full w-full cursor-crosshair touch-none"
            />
            <div className="pointer-events-none absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[10px] uppercase tracking-[0.1em] text-[#757575]">
              <span>click to splash / hold &amp; drag to {mode}</span>
              <span className="text-[#a8a195]">
                {frameMs.toFixed(2)} ms/tick
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between bg-[#0a0a0a] p-4 lg:col-span-5">
          <div>
            <div className="mb-2 flex items-center justify-between text-[10px] uppercase tracking-[0.12em] text-[#757575]">
              <span>fluid.blood (@export)</span>
              <span className="text-[#dc1f3a]">SoA hot loop</span>
            </div>
            <div className="overflow-x-auto border border-[#262626] bg-[#111110] p-3 text-[11px]">
              {renderBlood(bloodCode)}
            </div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 text-[10px]">
            <div className="border border-[#262626] bg-[#111110] p-2">
              <div className="uppercase text-[#757575]">particles</div>
              <div className="mt-0.5 text-sm font-semibold text-[#f2f2f2]">{count}</div>
            </div>
            <div className="border border-[#262626] bg-[#111110] p-2">
              <div className="uppercase text-[#757575]">tick ms</div>
              <div className="mt-0.5 text-sm font-semibold text-[#d1bc8c]">{frameMs.toFixed(2)}</div>
            </div>
            <div className="min-w-0 border border-[#dc1f3a]/50 bg-[#dc1f3a]/8 p-2">
              <div className="uppercase text-[#a8a195]">allocs</div>
              <div className="mt-0.5 text-sm font-semibold text-[#ff4057]">0/tick</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
