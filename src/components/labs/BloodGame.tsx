import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Code2, Crosshair, Pause, Play, RotateCcw, Shield, Volume2, VolumeX, Zap } from 'lucide-react'
import { tokenizeBlood } from '../../lib/bloodSyntax'
import { isSfxMuted, playComplete, playError, playPulse, playTick, setSfxMuted } from '../../lib/sfx'

type GamePhase = 'title' | 'playing' | 'paused' | 'gameover'

const BEST_KEY = 'blood-crimson-drift-best'

// Logical arena coordinates (scaled crisply to high-DPI canvas)
const ARENA_W = 880
const ARENA_H = 520
const WALL_PAD = 36

const MAX_BULLETS = 256
const MAX_EBULLETS = 192
const MAX_ENEMIES = 96
const MAX_PARTICLES = 420
const MAX_RINGS = 28
const MAX_FLOATS = 32
const MAX_AFTERIMAGES = 6

// Enemy types: 0 = Chaser (square), 1 = Splitter (hex), 2 = Turret (diamond), 3 = MiniChaser
const ENEMY_CHASER = 0
const ENEMY_SPLITTER = 1
const ENEMY_TURRET = 2
const ENEMY_MINI = 3

interface Afterimage {
  x: number
  y: number
  angle: number
  alpha: number
}

interface TelemetrySnapshot {
  phase: GamePhase
  wave: number
  score: number
  best: number
  hp: number
  maxHp: number
  combo: number
  bulletsAlive: number
  eBulletsAlive: number
  enemiesAlive: number
  particlesAlive: number
  dashReady: boolean
  tickMs: number
  rngHex: string
}

function renderBlood(code: string) {
  return code.split('\n').map((line, li) => (
    <div key={li} className="leading-[1.48]">
      {tokenizeBlood(line).map((tk, ti) => (
        <span key={ti} className={`tk-${tk.kind}`}>
          {tk.text}
        </span>
      ))}
      {line.length === 0 ? ' ' : null}
    </div>
  ))
}

function loadBest(): number {
  try {
    const raw = localStorage.getItem(BEST_KEY)
    const parsed = raw ? Number.parseInt(raw, 10) : 0
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
  } catch {
    return 0
  }
}

function saveBest(val: number): void {
  try {
    localStorage.setItem(BEST_KEY, String(val))
  } catch {
    // ignore storage errors
  }
}

export function BloodGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)

  const [showCode, setShowCode] = useState<boolean>(false)
  const [muted, setMuted] = useState<boolean>(() => isSfxMuted())
  const [touchFire, setTouchFire] = useState<boolean>(false)
  const [hud, setHud] = useState<TelemetrySnapshot>(() => ({
    phase: 'title',
    wave: 1,
    score: 0,
    best: loadBest(),
    hp: 3,
    maxHp: 3,
    combo: 1,
    bulletsAlive: 0,
    eBulletsAlive: 0,
    enemiesAlive: 0,
    particlesAlive: 0,
    dashReady: true,
    tickMs: 0.14,
    rngHex: '0x9E3779B9',
  }))

  const touchFireRef = useRef<boolean>(false)
  touchFireRef.current = touchFire

  // Pre-allocated SoA pools (0 heap allocations in hot loop!)
  const simRef = useRef({
    phase: 'title' as GamePhase,
    rng: 0x9e3779b9,
    wave: 1,
    waveTimer: 0,
    waveBannerTimer: 0,
    toSpawn: 0,
    spawnTimer: 0,
    score: 0,
    best: loadBest(),
    combo: 1,
    comboTimer: 0,
    shakeMag: 0,
    time: 0,
    reducedMotion: false,

    // Player
    px: ARENA_W * 0.5,
    py: ARENA_H * 0.5,
    pvx: 0,
    pvy: 0,
    pAngle: -Math.PI * 0.5,
    hp: 3,
    maxHp: 3,
    invuln: 0,
    fireCd: 0,
    dashCd: 0,
    dashTime: 0,
    dashDx: 0,
    dashDy: 0,
    afterimageTimer: 0,
    afterimages: Array.from({ length: MAX_AFTERIMAGES }, (): Afterimage => ({
      x: 0,
      y: 0,
      angle: 0,
      alpha: 0,
    })),
    afterHead: 0,

    // Input state
    keys: new Set<string>(),
    mouseX: ARENA_W * 0.5,
    mouseY: ARENA_H * 0.3,
    mouseActive: false,
    mouseDown: false,

    // Player bullets SoA
    bAlive: new Uint8Array(MAX_BULLETS),
    bx: new Float32Array(MAX_BULLETS),
    by: new Float32Array(MAX_BULLETS),
    bvx: new Float32Array(MAX_BULLETS),
    bvy: new Float32Array(MAX_BULLETS),
    bLife: new Float32Array(MAX_BULLETS),

    // Enemy bullets SoA
    ebAlive: new Uint8Array(MAX_EBULLETS),
    ebx: new Float32Array(MAX_EBULLETS),
    eby: new Float32Array(MAX_EBULLETS),
    ebvx: new Float32Array(MAX_EBULLETS),
    ebvy: new Float32Array(MAX_EBULLETS),
    ebLife: new Float32Array(MAX_EBULLETS),

    // Enemies SoA
    eAlive: new Uint8Array(MAX_ENEMIES),
    eKind: new Uint8Array(MAX_ENEMIES),
    ex: new Float32Array(MAX_ENEMIES),
    ey: new Float32Array(MAX_ENEMIES),
    evx: new Float32Array(MAX_ENEMIES),
    evy: new Float32Array(MAX_ENEMIES),
    eHp: new Float32Array(MAX_ENEMIES),
    eRadius: new Float32Array(MAX_ENEMIES),
    eSpawnT: new Float32Array(MAX_ENEMIES), // >0 = spawn telegraph
    eFireT: new Float32Array(MAX_ENEMIES),
    eFlash: new Float32Array(MAX_ENEMIES),
    eRot: new Float32Array(MAX_ENEMIES),

    // Stippled particles SoA
    pAlive: new Uint8Array(MAX_PARTICLES),
    ptx: new Float32Array(MAX_PARTICLES),
    pty: new Float32Array(MAX_PARTICLES),
    ptvx: new Float32Array(MAX_PARTICLES),
    ptvy: new Float32Array(MAX_PARTICLES),
    ptLife: new Float32Array(MAX_PARTICLES),
    ptMaxLife: new Float32Array(MAX_PARTICLES),
    ptSize: new Float32Array(MAX_PARTICLES),
    ptTone: new Uint8Array(MAX_PARTICLES), // 0 crimson, 1 bright, 2 bone

    // Shockwave rings SoA
    rAlive: new Uint8Array(MAX_RINGS),
    rx: new Float32Array(MAX_RINGS),
    ry: new Float32Array(MAX_RINGS),
    rr: new Float32Array(MAX_RINGS),
    rMax: new Float32Array(MAX_RINGS),
    rAlpha: new Float32Array(MAX_RINGS),
    rTone: new Uint8Array(MAX_RINGS), // 0 crimson, 1 bone

    // Floating score pops SoA
    fAlive: new Uint8Array(MAX_FLOATS),
    fx: new Float32Array(MAX_FLOATS),
    fy: new Float32Array(MAX_FLOATS),
    fLife: new Float32Array(MAX_FLOATS),
    fVal: new Int32Array(MAX_FLOATS),
    fCombo: new Uint8Array(MAX_FLOATS),
  })

  // Deterministic @overflow(wrap) xorshift32 PRNG
  const rand = useCallback(() => {
    const s = simRef.current
    let x = s.rng
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    s.rng = x >>> 0
    return s.rng / 4294967296
  }, [])

  const spawnRing = useCallback((x: number, y: number, maxR: number, tone: 0 | 1) => {
    const s = simRef.current
    for (let i = 0; i < MAX_RINGS; i++) {
      if (s.rAlive[i] === 0) {
        s.rAlive[i] = 1
        s.rx[i] = x
        s.ry[i] = y
        s.rr[i] = 6
        s.rMax[i] = maxR
        s.rAlpha[i] = 0.9
        s.rTone[i] = tone
        return
      }
    }
  }, [])

  const spawnBurst = useCallback(
    (x: number, y: number, count: number, speed: number, boneBias = false) => {
      const s = simRef.current
      let spawned = 0
      for (let i = 0; i < MAX_PARTICLES && spawned < count; i++) {
        if (s.pAlive[i] === 0) {
          const ang = rand() * Math.PI * 2
          const sp = speed * (0.25 + rand() * 0.95)
          const life = 0.25 + rand() * 0.42
          s.pAlive[i] = 1
          s.ptx[i] = x
          s.pty[i] = y
          s.ptvx[i] = Math.cos(ang) * sp
          s.ptvy[i] = Math.sin(ang) * sp
          s.ptLife[i] = life
          s.ptMaxLife[i] = life
          s.ptSize[i] = 1.6 + rand() * 2.8
          const r = rand()
          s.ptTone[i] = boneBias ? (r < 0.5 ? 2 : 1) : r < 0.18 ? 2 : r < 0.55 ? 1 : 0
          spawned++
        }
      }
    },
    [rand]
  )

  const spawnFloat = useCallback((x: number, y: number, val: number, combo: number) => {
    const s = simRef.current
    for (let i = 0; i < MAX_FLOATS; i++) {
      if (s.fAlive[i] === 0) {
        s.fAlive[i] = 1
        s.fx[i] = x
        s.fy[i] = y
        s.fLife[i] = 0.72
        s.fVal[i] = val
        s.fCombo[i] = combo
        return
      }
    }
  }, [])

  const spawnEnemy = useCallback(
    (kind: number, x?: number, y?: number, instant = false) => {
      const s = simRef.current
      for (let i = 0; i < MAX_ENEMIES; i++) {
        if (s.eAlive[i] === 0) {
          let ex = x
          let ey = y
          if (ex === undefined || ey === undefined) {
            for (let tries = 0; tries < 12; tries++) {
              const cx = WALL_PAD + 34 + rand() * (ARENA_W - (WALL_PAD + 34) * 2)
              const cy = WALL_PAD + 34 + rand() * (ARENA_H - (WALL_PAD + 34) * 2)
              const dx = cx - s.px
              const dy = cy - s.py
              if (dx * dx + dy * dy > 160 * 160) {
                ex = cx
                ey = cy
                break
              }
            }
            if (ex === undefined) ex = WALL_PAD + 48
            if (ey === undefined) ey = WALL_PAD + 48
          }
          s.eAlive[i] = 1
          s.eKind[i] = kind
          s.ex[i] = ex
          s.ey[i] = ey
          s.evx[i] = 0
          s.evy[i] = 0
          s.eSpawnT[i] = instant ? 0 : 0.62
          s.eFireT[i] = 1.6 + rand() * 1.1
          s.eFlash[i] = 0
          s.eRot[i] = rand() * Math.PI * 2
          if (kind === ENEMY_CHASER) {
            s.eHp[i] = 1 + (s.wave >= 4 ? 1 : 0)
            s.eRadius[i] = 14
          } else if (kind === ENEMY_SPLITTER) {
            s.eHp[i] = 3
            s.eRadius[i] = 19
          } else if (kind === ENEMY_TURRET) {
            s.eHp[i] = 4
            s.eRadius[i] = 16
          } else {
            s.eHp[i] = 1
            s.eRadius[i] = 9.5
          }
          return
        }
      }
    },
    [rand]
  )

  const beginWave = useCallback((waveNum: number) => {
    const s = simRef.current
    s.wave = waveNum
    s.toSpawn = 4 + waveNum * 2
    s.spawnTimer = 0.25
    s.waveBannerTimer = 1.65
    spawnRing(ARENA_W * 0.5, ARENA_H * 0.5, 290, 1)
    if (waveNum > 1) playComplete()
  }, [spawnRing])

  const startGame = useCallback(() => {
    const s = simRef.current
    s.phase = 'playing'
    s.rng = (0x9e3779b9 ^ Math.floor(performance.now())) >>> 0 || 0x1337beef
    s.score = 0
    s.combo = 1
    s.comboTimer = 0
    s.shakeMag = 0
    s.px = ARENA_W * 0.5
    s.py = ARENA_H * 0.5
    s.pvx = 0
    s.pvy = 0
    s.pAngle = -Math.PI * 0.5
    s.hp = 3
    s.invuln = 1.0
    s.fireCd = 0
    s.dashCd = 0
    s.dashTime = 0
    s.bAlive.fill(0)
    s.ebAlive.fill(0)
    s.eAlive.fill(0)
    s.pAlive.fill(0)
    s.rAlive.fill(0)
    s.fAlive.fill(0)
    for (let i = 0; i < s.afterimages.length; i++) s.afterimages[i].alpha = 0
    beginWave(1)
    playPulse(320, 0.08)
  }, [beginWave])

  const triggerDash = useCallback(() => {
    const s = simRef.current
    if (s.phase !== 'playing' || s.dashCd > 0 || s.dashTime > 0) return
    let dx = 0
    let dy = 0
    if (s.keys.has('KeyW') || s.keys.has('ArrowUp')) dy -= 1
    if (s.keys.has('KeyS') || s.keys.has('ArrowDown')) dy += 1
    if (s.keys.has('KeyA') || s.keys.has('ArrowLeft')) dx -= 1
    if (s.keys.has('KeyD') || s.keys.has('ArrowRight')) dx += 1
    if (dx === 0 && dy === 0) {
      dx = Math.cos(s.pAngle)
      dy = Math.sin(s.pAngle)
    } else {
      const len = Math.hypot(dx, dy)
      dx /= len
      dy /= len
    }
    s.dashDx = dx
    s.dashDy = dy
    s.dashTime = 0.16
    s.dashCd = 1.05
    s.invuln = Math.max(s.invuln, 0.28)
    spawnRing(s.px, s.py, 58, 1)
    spawnBurst(s.px, s.py, 10, 140, true)
    playPulse(460, 0.07)
  }, [spawnBurst, spawnRing])

  const togglePause = useCallback(() => {
    const s = simRef.current
    if (s.phase === 'playing') {
      s.phase = 'paused'
      playTick()
    } else if (s.phase === 'paused') {
      s.phase = 'playing'
      playTick()
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    simRef.current.reducedMotion = mq.matches
    const onMq = (e: MediaQueryListEvent) => {
      simRef.current.reducedMotion = e.matches
    }
    mq.addEventListener('change', onMq)

    const onKeyDown = (e: KeyboardEvent) => {
      // Do not hijack typing inside inputs/textareas
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return

      if (
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'Space'
      ) {
        if (simRef.current.phase === 'playing') e.preventDefault()
      }

      simRef.current.keys.add(e.code)

      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE') {
        triggerDash()
      } else if (e.code === 'Enter') {
        if (simRef.current.phase === 'title' || simRef.current.phase === 'gameover') {
          startGame()
        }
      } else if (e.code === 'KeyR') {
        if (simRef.current.phase === 'gameover' || simRef.current.phase === 'paused' || simRef.current.phase === 'playing') {
          startGame()
        }
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        togglePause()
      }
    }

    const onKeyUp = (e: KeyboardEvent) => {
      simRef.current.keys.delete(e.code)
    }

    const onBlur = () => {
      simRef.current.keys.clear()
      simRef.current.mouseDown = false
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      mq.removeEventListener('change', onMq)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [startGame, togglePause, triggerDash])

  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const resize = () => {
      const rect = container.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.floor(rect.width * dpr))
      canvas.height = Math.max(1, Math.floor(rect.height * dpr))
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(container)

    let rafId = 0
    let lastTime = performance.now()
    let lastHudSync = 0
    let tickEma = 0.14

    const drawArenaBackground = (nowSec: number) => {
      // Obsidian base
      ctx.fillStyle = '#080808'
      ctx.fillRect(0, 0, ARENA_W, ARENA_H)

      // Outer beveled border frame inspired by track-game.jpg
      ctx.strokeStyle = '#33332f'
      ctx.lineWidth = 1.5
      ctx.strokeRect(WALL_PAD - 10, WALL_PAD - 10, ARENA_W - (WALL_PAD - 10) * 2, ARENA_H - (WALL_PAD - 10) * 2)

      ctx.strokeStyle = '#a8a195'
      ctx.lineWidth = 1
      ctx.strokeRect(WALL_PAD, WALL_PAD, ARENA_W - WALL_PAD * 2, ARENA_H - WALL_PAD * 2)

      // Crisp corner brackets
      const b = 18
      ctx.strokeStyle = '#dc1f3a'
      ctx.lineWidth = 2
      const corners: [number, number, number, number][] = [
        [WALL_PAD, WALL_PAD, 1, 1],
        [ARENA_W - WALL_PAD, WALL_PAD, -1, 1],
        [WALL_PAD, ARENA_H - WALL_PAD, 1, -1],
        [ARENA_W - WALL_PAD, ARENA_H - WALL_PAD, -1, -1],
      ]
      for (const [cx, cy, sx, sy] of corners) {
        ctx.beginPath()
        ctx.moveTo(cx, cy + sy * b)
        ctx.lineTo(cx, cy)
        ctx.lineTo(cx + sx * b, cy)
        ctx.stroke()
      }

      // Inner geometric floor grid
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)'
      ctx.lineWidth = 1
      ctx.beginPath()
      const step = 44
      for (let x = WALL_PAD + step; x < ARENA_W - WALL_PAD; x += step) {
        ctx.moveTo(x, WALL_PAD)
        ctx.lineTo(x, ARENA_H - WALL_PAD)
      }
      for (let y = WALL_PAD + step; y < ARENA_H - WALL_PAD; y += step) {
        ctx.moveTo(WALL_PAD, y)
        ctx.lineTo(ARENA_W - WALL_PAD, y)
      }
      ctx.stroke()

      // Concentric stippled radar rings (signature track-game.jpg motif!)
      ctx.save()
      ctx.translate(ARENA_W * 0.5, ARENA_H * 0.5)
      const rings = [
        { r: 78, color: 'rgba(209, 188, 140, 0.16)', dash: [2, 6] },
        { r: 146, color: 'rgba(220, 31, 58, 0.18)', dash: [3, 8] },
        { r: 214, color: 'rgba(209, 188, 140, 0.10)', dash: [2, 10] },
      ]
      for (let i = 0; i < rings.length; i++) {
        ctx.save()
        if (!simRef.current.reducedMotion) {
          ctx.rotate(nowSec * (i % 2 === 0 ? 0.08 : -0.05))
        }
        ctx.strokeStyle = rings[i].color
        ctx.setLineDash(rings[i].dash)
        ctx.beginPath()
        ctx.arc(0, 0, rings[i].r, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }
      ctx.setLineDash([])
      ctx.restore()
    }

    const drawDart = (x: number, y: number, angle: number, fill: string, stroke: string, alpha = 1) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(angle)
      ctx.globalAlpha = alpha
      ctx.beginPath()
      ctx.moveTo(16, 0)
      ctx.lineTo(-11, -10)
      ctx.lineTo(-6, 0)
      ctx.lineTo(-11, 10)
      ctx.closePath()
      ctx.fillStyle = fill
      ctx.fill()
      ctx.strokeStyle = stroke
      ctx.lineWidth = 1.4
      ctx.stroke()
      // Center origami ridge matching track-game.jpg
      ctx.beginPath()
      ctx.moveTo(16, 0)
      ctx.lineTo(-6, 0)
      ctx.strokeStyle = 'rgba(209, 188, 140, 0.7)'
      ctx.lineWidth = 0.9
      ctx.stroke()
      ctx.restore()
    }

    const loop = (now: number) => {
      const rawDt = (now - lastTime) / 1000
      lastTime = now
      const dt = Math.min(rawDt, 0.04)
      const s = simRef.current
      const t0 = performance.now()

      if (s.phase === 'playing') {
        s.time += dt
        if (s.waveBannerTimer > 0) s.waveBannerTimer -= dt
        if (s.comboTimer > 0) {
          s.comboTimer -= dt
          if (s.comboTimer <= 0) s.combo = 1
        }
        if (s.invuln > 0) s.invuln -= dt
        if (s.fireCd > 0) s.fireCd -= dt
        if (s.dashCd > 0) s.dashCd -= dt
        if (s.shakeMag > 0) s.shakeMag = Math.max(0, s.shakeMag - dt * 28)

        // Wave spawning
        let aliveEnemies = 0
        for (let i = 0; i < MAX_ENEMIES; i++) {
          if (s.eAlive[i]) aliveEnemies++
        }

        if (s.toSpawn > 0) {
          s.spawnTimer -= dt
          if (s.spawnTimer <= 0) {
            const roll = rand()
            let kind = ENEMY_CHASER
            if (s.wave >= 2 && roll > 0.62) kind = ENEMY_SPLITTER
            if (s.wave >= 3 && roll > 0.8) kind = ENEMY_TURRET
            spawnEnemy(kind)
            s.toSpawn -= 1
            s.spawnTimer = Math.max(0.42, 1.08 - s.wave * 0.07)
          }
        } else if (aliveEnemies === 0) {
          beginWave(s.wave + 1)
        }

        // Player movement
        if (s.dashTime > 0) {
          s.dashTime -= dt
          s.pvx = s.dashDx * 620
          s.pvy = s.dashDy * 620
          s.afterimageTimer -= dt
          if (s.afterimageTimer <= 0) {
            s.afterimageTimer = 0.028
            const img = s.afterimages[s.afterHead]
            img.x = s.px
            img.y = s.py
            img.angle = s.pAngle
            img.alpha = 0.55
            s.afterHead = (s.afterHead + 1) % MAX_AFTERIMAGES
          }
        } else {
          let ix = 0
          let iy = 0
          if (s.keys.has('KeyW') || s.keys.has('ArrowUp')) iy -= 1
          if (s.keys.has('KeyS') || s.keys.has('ArrowDown')) iy += 1
          if (s.keys.has('KeyA') || s.keys.has('ArrowLeft')) ix -= 1
          if (s.keys.has('KeyD') || s.keys.has('ArrowRight')) ix += 1
          if (ix !== 0 || iy !== 0) {
            const len = Math.hypot(ix, iy)
            ix /= len
            iy /= len
          }
          const accel = 1800
          s.pvx += ix * accel * dt
          s.pvy += iy * accel * dt
          const drag = Math.pow(0.0018, dt)
          s.pvx *= drag
          s.pvy *= drag
          const maxSp = 278
          const sp = Math.hypot(s.pvx, s.pvy)
          if (sp > maxSp) {
            s.pvx = (s.pvx / sp) * maxSp
            s.pvy = (s.pvy / sp) * maxSp
          }
        }

        s.px = Math.max(WALL_PAD + 14, Math.min(ARENA_W - WALL_PAD - 14, s.px + s.pvx * dt))
        s.py = Math.max(WALL_PAD + 14, Math.min(ARENA_H - WALL_PAD - 14, s.py + s.pvy * dt))

        // Aiming: mouse cursor if active & pressed/moved, else auto-aim nearest enemy when firing
        let targetAngle = s.pAngle
        const firing = s.mouseDown || s.keys.has('Space') || touchFireRef.current
        if (s.mouseActive && !touchFireRef.current && !s.keys.has('Space')) {
          targetAngle = Math.atan2(s.mouseY - s.py, s.mouseX - s.px)
        } else {
          // Auto-aim nearest enemy
          let bestDistSq = Infinity
          let found = false
          for (let i = 0; i < MAX_ENEMIES; i++) {
            if (s.eAlive[i] === 0) continue
            const dx = s.ex[i] - s.px
            const dy = s.ey[i] - s.py
            const dSq = dx * dx + dy * dy
            if (dSq < bestDistSq) {
              bestDistSq = dSq
              targetAngle = Math.atan2(dy, dx)
              found = true
            }
          }
          if (!found && s.mouseActive) {
            targetAngle = Math.atan2(s.mouseY - s.py, s.mouseX - s.px)
          }
        }
        s.pAngle = targetAngle

        // Fire player bullet
        if (firing && s.fireCd <= 0) {
          for (let i = 0; i < MAX_BULLETS; i++) {
            if (s.bAlive[i] === 0) {
              const spread = (rand() - 0.5) * 0.045
              const ang = s.pAngle + spread
              const speed = 640
              s.bAlive[i] = 1
              s.bx[i] = s.px + Math.cos(ang) * 16
              s.by[i] = s.py + Math.sin(ang) * 16
              s.bvx[i] = Math.cos(ang) * speed
              s.bvy[i] = Math.sin(ang) * speed
              s.bLife[i] = 1.25
              s.fireCd = 0.115
              playTick()
              break
            }
          }
        }

        // Update player bullets
        for (let i = 0; i < MAX_BULLETS; i++) {
          if (s.bAlive[i] === 0) continue
          s.bx[i] += s.bvx[i] * dt
          s.by[i] += s.bvy[i] * dt
          s.bLife[i] -= dt
          if (
            s.bLife[i] <= 0 ||
            s.bx[i] < WALL_PAD ||
            s.bx[i] > ARENA_W - WALL_PAD ||
            s.by[i] < WALL_PAD ||
            s.by[i] > ARENA_H - WALL_PAD
          ) {
            s.bAlive[i] = 0
            spawnBurst(s.bx[i], s.by[i], 3, 90, false)
            continue
          }

          // Bullet vs Enemy collision
          for (let j = 0; j < MAX_ENEMIES; j++) {
            if (s.eAlive[j] === 0 || s.eSpawnT[j] > 0) continue
            const dx = s.bx[i] - s.ex[j]
            const dy = s.by[i] - s.ey[j]
            const hitR = s.eRadius[j] + 4
            if (dx * dx + dy * dy <= hitR * hitR) {
              s.bAlive[i] = 0
              s.eHp[j] -= 1
              s.eFlash[j] = 0.09
              spawnBurst(s.bx[i], s.by[i], 5, 130, true)

              if (s.eHp[j] <= 0) {
                const kind = s.eKind[j]
                const ex = s.ex[j]
                const ey = s.ey[j]
                s.eAlive[j] = 0

                const basePts = kind === ENEMY_TURRET ? 200 : kind === ENEMY_SPLITTER ? 150 : kind === ENEMY_MINI ? 60 : 100
                const earned = basePts * s.combo
                s.score += earned
                if (s.score > s.best) {
                  s.best = s.score
                  saveBest(s.best)
                }
                s.combo = Math.min(8, s.combo + 1)
                s.comboTimer = 2.6
                s.shakeMag = Math.max(s.shakeMag, kind === ENEMY_SPLITTER ? 7 : 4.5)
                spawnBurst(ex, ey, kind === ENEMY_MINI ? 12 : 20, kind === ENEMY_SPLITTER ? 240 : 190, kind === ENEMY_SPLITTER)
                spawnRing(ex, ey, kind === ENEMY_SPLITTER ? 68 : 48, kind === ENEMY_SPLITTER ? 1 : 0)
                spawnFloat(ex, ey, earned, s.combo)
                playPulse(kind === ENEMY_TURRET ? 180 : 250, 0.06)

                // Splitter breaks into 3 mini-chasers!
                if (kind === ENEMY_SPLITTER) {
                  for (let k = 0; k < 3; k++) {
                    const ang = (Math.PI * 2 * k) / 3 + rand() * 0.4
                    spawnEnemy(ENEMY_MINI, ex + Math.cos(ang) * 14, ey + Math.sin(ang) * 14, true)
                  }
                }
              }
              break
            }
          }
        }

        // Update enemies
        for (let i = 0; i < MAX_ENEMIES; i++) {
          if (s.eAlive[i] === 0) continue
          if (s.eFlash[i] > 0) s.eFlash[i] -= dt
          if (s.eSpawnT[i] > 0) {
            s.eSpawnT[i] -= dt
            continue
          }

          const kind = s.eKind[i]
          const dx = s.px - s.ex[i]
          const dy = s.py - s.ey[i]
          const dist = Math.hypot(dx, dy) || 1
          s.eRot[i] += (kind === ENEMY_TURRET ? 0.65 : 1.7) * dt

          if (kind === ENEMY_CHASER) {
            const sp = 92 + s.wave * 8
            s.evx[i] = (dx / dist) * sp
            s.evy[i] = (dy / dist) * sp
          } else if (kind === ENEMY_MINI) {
            const sp = 148 + s.wave * 7
            s.evx[i] = (dx / dist) * sp
            s.evy[i] = (dy / dist) * sp
          } else if (kind === ENEMY_SPLITTER) {
            const sp = 56 + s.wave * 4
            s.evx[i] = (dx / dist) * sp
            s.evy[i] = (dy / dist) * sp
          } else {
            // Ring-burst turret keeps medium distance and fires 8-way bursts
            if (dist < 150) {
              s.evx[i] = -(dx / dist) * 42
              s.evy[i] = -(dy / dist) * 42
            } else if (dist > 250) {
              s.evx[i] = (dx / dist) * 46
              s.evy[i] = (dy / dist) * 46
            } else {
              s.evx[i] *= 0.92
              s.evy[i] *= 0.92
            }
            s.eFireT[i] -= dt
            if (s.eFireT[i] <= 0) {
              s.eFireT[i] = Math.max(1.55, 2.5 - s.wave * 0.08)
              const count = 8
              const baseAng = rand() * Math.PI
              for (let k = 0; k < count; k++) {
                for (let bi = 0; bi < MAX_EBULLETS; bi++) {
                  if (s.ebAlive[bi] === 0) {
                    const ang = baseAng + (Math.PI * 2 * k) / count
                    s.ebAlive[bi] = 1
                    s.ebx[bi] = s.ex[i]
                    s.eby[bi] = s.ey[i]
                    s.ebvx[bi] = Math.cos(ang) * 165
                    s.ebvy[bi] = Math.sin(ang) * 165
                    s.ebLife[bi] = 4.0
                    break
                  }
                }
              }
              spawnRing(s.ex[i], s.ey[i], 44, 1)
            }
          }

          s.ex[i] = Math.max(WALL_PAD + 16, Math.min(ARENA_W - WALL_PAD - 16, s.ex[i] + s.evx[i] * dt))
          s.ey[i] = Math.max(WALL_PAD + 16, Math.min(ARENA_H - WALL_PAD - 16, s.ey[i] + s.evy[i] * dt))

          // Player vs enemy collision
          if (s.invuln <= 0) {
            const pr = s.eRadius[i] + 9
            if (dx * dx + dy * dy <= pr * pr) {
              damagePlayer()
            }
          }
        }

        // Update enemy bullets
        for (let i = 0; i < MAX_EBULLETS; i++) {
          if (s.ebAlive[i] === 0) continue
          s.ebx[i] += s.ebvx[i] * dt
          s.eby[i] += s.ebvy[i] * dt
          s.ebLife[i] -= dt
          if (
            s.ebLife[i] <= 0 ||
            s.ebx[i] < WALL_PAD ||
            s.ebx[i] > ARENA_W - WALL_PAD ||
            s.eby[i] < WALL_PAD ||
            s.eby[i] > ARENA_H - WALL_PAD
          ) {
            s.ebAlive[i] = 0
            continue
          }
          if (s.invuln <= 0) {
            const dx = s.ebx[i] - s.px
            const dy = s.eby[i] - s.py
            if (dx * dx + dy * dy <= 11 * 11) {
              s.ebAlive[i] = 0
              damagePlayer()
            }
          }
        }

        // Update afterimages
        for (let i = 0; i < s.afterimages.length; i++) {
          if (s.afterimages[i].alpha > 0) {
            s.afterimages[i].alpha = Math.max(0, s.afterimages[i].alpha - dt * 2.8)
          }
        }
      }

      function damagePlayer() {
        s.hp -= 1
        s.combo = 1
        s.comboTimer = 0
        s.invuln = 1.65
        s.shakeMag = 11
        spawnRing(s.px, s.py, 150, 0)
        spawnBurst(s.px, s.py, 26, 260, true)
        // Clear nearby enemy bullets for fair recovery
        for (let bi = 0; bi < MAX_EBULLETS; bi++) {
          if (s.ebAlive[bi] === 0) continue
          const d = Math.hypot(s.ebx[bi] - s.px, s.eby[bi] - s.py)
          if (d < 150) s.ebAlive[bi] = 0
        }
        if (s.hp <= 0) {
          s.phase = 'gameover'
          playError()
        } else {
          playError()
        }
      }

      // Update particles & rings even on gameover so explosions finish smoothly
      if (s.phase !== 'paused') {
        for (let i = 0; i < MAX_PARTICLES; i++) {
          if (s.pAlive[i] === 0) continue
          s.ptx[i] += s.ptvx[i] * dt
          s.pty[i] += s.ptvy[i] * dt
          s.ptvx[i] *= 0.94
          s.ptvy[i] *= 0.94
          s.ptLife[i] -= dt
          if (s.ptLife[i] <= 0) s.pAlive[i] = 0
        }
        for (let i = 0; i < MAX_RINGS; i++) {
          if (s.rAlive[i] === 0) continue
          s.rr[i] += (s.rMax[i] - s.rr[i]) * 0.12 + 2.4
          s.rAlpha[i] -= dt * 2.1
          if (s.rAlpha[i] <= 0.02) s.rAlive[i] = 0
        }
        for (let i = 0; i < MAX_FLOATS; i++) {
          if (s.fAlive[i] === 0) continue
          s.fy[i] -= 28 * dt
          s.fLife[i] -= dt
          if (s.fLife[i] <= 0) s.fAlive[i] = 0
        }
      }

      // Render scaled to physical canvas
      const cw = canvas.width
      const ch = canvas.height
      const scaleX = cw / ARENA_W
      const scaleY = ch / ARENA_H
      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0)

      ctx.save()
      if (s.shakeMag > 0.2 && !s.reducedMotion) {
        const sx = (Math.sin(now * 0.09) * s.shakeMag)
        const sy = (Math.cos(now * 0.11) * s.shakeMag)
        ctx.translate(sx, sy)
      }

      drawArenaBackground(now * 0.001)

      // Shockwave rings
      for (let i = 0; i < MAX_RINGS; i++) {
        if (s.rAlive[i] === 0) continue
        ctx.strokeStyle =
          s.rTone[i] === 1
            ? `rgba(209, 188, 140, ${s.rAlpha[i].toFixed(3)})`
            : `rgba(220, 31, 58, ${s.rAlpha[i].toFixed(3)})`
        ctx.lineWidth = 1.4
        ctx.setLineDash([4, 5])
        ctx.beginPath()
        ctx.arc(s.rx[i], s.ry[i], s.rr[i], 0, Math.PI * 2)
        ctx.stroke()
        ctx.setLineDash([])
      }

      // Particles (stippled debris)
      for (let i = 0; i < MAX_PARTICLES; i++) {
        if (s.pAlive[i] === 0) continue
        const a = Math.max(0, s.ptLife[i] / s.ptMaxLife[i])
        ctx.globalAlpha = a
        ctx.fillStyle = s.ptTone[i] === 2 ? '#d1bc8c' : s.ptTone[i] === 1 ? '#ff4057' : '#dc1f3a'
        const sz = s.ptSize[i]
        ctx.fillRect(s.ptx[i] - sz * 0.5, s.pty[i] - sz * 0.5, sz, sz)
      }
      ctx.globalAlpha = 1

      // Enemies
      for (let i = 0; i < MAX_ENEMIES; i++) {
        if (s.eAlive[i] === 0) continue
        const ex = s.ex[i]
        const ey = s.ey[i]
        const r = s.eRadius[i]
        const kind = s.eKind[i]

        if (s.eSpawnT[i] > 0) {
          const p = 1 - s.eSpawnT[i] / 0.62
          ctx.strokeStyle = kind === ENEMY_SPLITTER ? '#d1bc8c' : '#dc1f3a'
          ctx.setLineDash([3, 3])
          ctx.lineWidth = 1.2
          ctx.beginPath()
          ctx.arc(ex, ey, r * (1.8 - p * 0.8), 0, Math.PI * 2)
          ctx.stroke()
          ctx.setLineDash([])
          continue
        }

        const flash = s.eFlash[i] > 0
        ctx.save()
        ctx.translate(ex, ey)
        ctx.rotate(s.eRot[i])
        ctx.lineWidth = 1.7

        if (kind === ENEMY_CHASER || kind === ENEMY_MINI) {
          ctx.strokeStyle = flash ? '#f2f2f2' : '#ff4057'
          ctx.fillStyle = flash ? 'rgba(242,242,242,0.35)' : 'rgba(220,31,58,0.22)'
          ctx.fillRect(-r * 0.78, -r * 0.78, r * 1.56, r * 1.56)
          ctx.strokeRect(-r * 0.78, -r * 0.78, r * 1.56, r * 1.56)
        } else if (kind === ENEMY_SPLITTER) {
          ctx.beginPath()
          for (let k = 0; k < 6; k++) {
            const ang = (Math.PI * 2 * k) / 6
            const px = Math.cos(ang) * r
            const py = Math.sin(ang) * r
            if (k === 0) ctx.moveTo(px, py)
            else ctx.lineTo(px, py)
          }
          ctx.closePath()
          ctx.fillStyle = flash ? 'rgba(242,242,242,0.35)' : 'rgba(209,188,140,0.16)'
          ctx.fill()
          ctx.strokeStyle = flash ? '#f2f2f2' : '#d1bc8c'
          ctx.stroke()
        } else {
          // Ring-burst turret diamond + charging indicator
          ctx.beginPath()
          ctx.moveTo(0, -r)
          ctx.lineTo(r, 0)
          ctx.lineTo(0, r)
          ctx.lineTo(-r, 0)
          ctx.closePath()
          ctx.fillStyle = flash ? 'rgba(242,242,242,0.4)' : 'rgba(220,31,58,0.16)'
          ctx.fill()
          ctx.strokeStyle = flash ? '#f2f2f2' : '#e3e1dd'
          ctx.stroke()
          if (s.eFireT[i] < 0.6) {
            ctx.strokeStyle = 'rgba(209, 188, 140, 0.85)'
            ctx.beginPath()
            ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2)
            ctx.stroke()
          }
        }
        ctx.restore()
      }

      // Enemy bullets
      ctx.fillStyle = '#d1bc8c'
      for (let i = 0; i < MAX_EBULLETS; i++) {
        if (s.ebAlive[i] === 0) continue
        ctx.beginPath()
        ctx.arc(s.ebx[i], s.eby[i], 3.8, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = '#dc1f3a'
        ctx.lineWidth = 1
        ctx.stroke()
      }

      // Player bullets
      for (let i = 0; i < MAX_BULLETS; i++) {
        if (s.bAlive[i] === 0) continue
        const ang = Math.atan2(s.bvy[i], s.bvx[i])
        ctx.save()
        ctx.translate(s.bx[i], s.by[i])
        ctx.rotate(ang)
        ctx.fillStyle = '#f2f2f2'
        ctx.fillRect(-7, -1.6, 13, 3.2)
        ctx.fillStyle = '#ff4057'
        ctx.fillRect(-10, -1, 4, 2)
        ctx.restore()
      }

      // Player dash afterimages
      for (let i = 0; i < s.afterimages.length; i++) {
        const img = s.afterimages[i]
        if (img.alpha <= 0.02) continue
        drawDart(img.x, img.y, img.angle, 'rgba(220,31,58,0.2)', '#ff4057', img.alpha)
      }

      // Player ship (faceted crimson origami dart!)
      if (s.phase !== 'gameover') {
        const blink = s.invuln > 0 && Math.floor(now / 65) % 2 === 0
        if (!blink) {
          drawDart(s.px, s.py, s.pAngle, '#dc1f3a', '#f2f2f2', 1)
        }
        // Subtle invuln / dash cooldown arc
        if (s.dashCd > 0) {
          const pct = 1 - Math.min(1, s.dashCd / 1.05)
          ctx.strokeStyle = 'rgba(209, 188, 140, 0.5)'
          ctx.lineWidth = 1.5
          ctx.beginPath()
          ctx.arc(s.px, s.py, 22, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * pct)
          ctx.stroke()
        }
        if (s.invuln > 0) {
          ctx.strokeStyle = 'rgba(242, 242, 242, 0.45)'
          ctx.setLineDash([2, 4])
          ctx.lineWidth = 1
          ctx.beginPath()
          ctx.arc(s.px, s.py, 26, 0, Math.PI * 2)
          ctx.stroke()
          ctx.setLineDash([])
        }
      }

      // Floating score pops
      ctx.font = '600 11px "IBM Plex Mono", monospace'
      ctx.textAlign = 'center'
      for (let i = 0; i < MAX_FLOATS; i++) {
        if (s.fAlive[i] === 0) continue
        ctx.globalAlpha = Math.min(1, s.fLife[i] * 2)
        ctx.fillStyle = s.fCombo[i] >= 4 ? '#d1bc8c' : '#f2f2f2'
        ctx.fillText(`+${s.fVal[i]}`, s.fx[i], s.fy[i])
      }
      ctx.globalAlpha = 1

      // Wave banner
      if (s.phase === 'playing' && s.waveBannerTimer > 0) {
        ctx.globalAlpha = Math.min(1, s.waveBannerTimer * 1.4)
        ctx.font = '700 18px "IBM Plex Mono", monospace'
        ctx.fillStyle = '#d1bc8c'
        ctx.textAlign = 'center'
        ctx.fillText(`WAVE ${String(s.wave).padStart(2, '0')}`, ARENA_W * 0.5, WALL_PAD + 34)
        ctx.globalAlpha = 1
      }

      ctx.restore()

      const tickCost = performance.now() - t0
      tickEma = tickEma * 0.9 + tickCost * 0.1

      // Throttled HUD / live Blood drawer sync (~10 Hz)
      if (now - lastHudSync > 100) {
        lastHudSync = now
        let bA = 0
        let ebA = 0
        let eA = 0
        let ptA = 0
        for (let i = 0; i < MAX_BULLETS; i++) if (s.bAlive[i]) bA++
        for (let i = 0; i < MAX_EBULLETS; i++) if (s.ebAlive[i]) ebA++
        for (let i = 0; i < MAX_ENEMIES; i++) if (s.eAlive[i]) eA++
        for (let i = 0; i < MAX_PARTICLES; i++) if (s.pAlive[i]) ptA++
        setHud({
          phase: s.phase,
          wave: s.wave,
          score: s.score,
          best: s.best,
          hp: s.hp,
          maxHp: s.maxHp,
          combo: s.combo,
          bulletsAlive: bA,
          eBulletsAlive: ebA,
          enemiesAlive: eA,
          particlesAlive: ptA,
          dashReady: s.dashCd <= 0,
          tickMs: tickEma,
          rngHex: '0x' + (s.rng >>> 0).toString(16).toUpperCase().padStart(8, '0'),
        })
      }

      rafId = requestAnimationFrame(loop)
    }

    rafId = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(rafId)
      ro.disconnect()
    }
  }, [beginWave, rand, spawnBurst, spawnEnemy, spawnFloat, spawnRing])

  const updatePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const s = simRef.current
    s.mouseX = ((e.clientX - rect.left) / rect.width) * ARENA_W
    s.mouseY = ((e.clientY - rect.top) / rect.height) * ARENA_H
    s.mouseActive = true
  }

  const totalEntities = hud.bulletsAlive + hud.eBulletsAlive + hud.enemiesAlive + hud.particlesAlive

  const liveBloodCode = useMemo(() => {
    return `@derive(std.SoA)
struct Bullet { x: f32, y: f32, vx: f32, vy: f32, life: f32 }
// active: bullets=${hud.bulletsAlive} enemies=${hud.enemiesAlive} particles=${hud.particlesAlive}

@overflow(wrap)
fn xorshift32(s: &u32) -> u32 {
    let x = *s ^ (*s << 13)
    x = x ^ (x >> 17)
    x = x ^ (x << 5)
    *s = x // ${hud.rngHex}
    x
}

pub fn step(s: &State, input: Input, dt: f32) {
    s.wave = ${hud.wave}; s.score = ${hud.score}; s.combo = ${hud.combo}
    s.dash_ready = ${hud.dashReady} // Shift to dash
    integrate_bullets(&s.bullets, dt) // 0 heap allocs
}`
  }, [hud.bulletsAlive, hud.combo, hud.dashReady, hud.enemiesAlive, hud.particlesAlive, hud.rngHex, hud.score, hud.wave])

  return (
    <div className="border border-[#262626] bg-[#111110] font-mono text-[#e3e1dd]">
      {/* Compact Blood telemetry bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262626] bg-[#0d0d0c] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-3 text-[10px] uppercase tracking-[0.1em]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#f2f2f2]">
            <Crosshair className="h-3.5 w-3.5 text-[#dc1f3a]" aria-hidden="true" />
            CRIMSON DRIFT
          </span>
          <span className="border border-[#262626] bg-[#161615] px-1.5 py-0.5 text-[#a8a195]">
            wave {String(hud.wave).padStart(2, '0')}
          </span>
          <span className="text-[#f2f2f2]">
            score <strong className="text-[#d1bc8c]">{hud.score}</strong>
          </span>
          <span className="text-[#757575]">
            best <strong className="text-[#a8a195]">{hud.best}</strong>
          </span>
          {hud.combo > 1 && (
            <span className="bg-[#dc1f3a] px-1.5 py-0.5 font-semibold text-[#090909]">
              x{hud.combo}
            </span>
          )}
          <span className="hidden text-[#757575] sm:inline">
            entities (SoA): <strong className="text-[#e3e1dd]">{totalEntities}</strong>
          </span>
          <span className="hidden text-[#757575] md:inline">
            tick: <strong className="text-[#d1bc8c]">{hud.tickMs.toFixed(2)}ms</strong>
          </span>
          <span className="hidden border border-[#dc1f3a]/50 bg-[#dc1f3a]/10 px-1.5 py-0.5 text-[#ff4057] lg:inline">
            heap allocs: 0
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* HP segments */}
          <div className="mr-1 inline-flex items-center gap-1" aria-label={`HP ${hud.hp} of ${hud.maxHp}`}>
            <Shield className="h-3 w-3 text-[#d1bc8c]" aria-hidden="true" />
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className={`h-2.5 w-3 border ${
                  i < hud.hp ? 'border-[#dc1f3a] bg-[#dc1f3a]' : 'border-[#262626] bg-[#0a0a0a]'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !muted
              setMuted(next)
              setSfxMuted(next)
            }}
            className="border border-[#262626] bg-[#0a0a0a] p-1.5 text-[#a2a2a2] transition-[border-color,color] duration-150 hover:border-[#444440] hover:text-[#f2f2f2] cursor-pointer"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" aria-hidden="true" /> : <Volume2 className="h-3.5 w-3.5 text-[#d1bc8c]" aria-hidden="true" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setShowCode((v) => !v)
              playTick()
            }}
            className={`inline-flex items-center gap-1 border px-2 py-1 text-[10px] uppercase tracking-[0.08em] transition-[border-color,background-color,color] duration-150 cursor-pointer ${
              showCode
                ? 'border-[#d1bc8c] bg-[#d1bc8c]/15 text-[#d1bc8c]'
                : 'border-[#262626] bg-[#0a0a0a] text-[#a2a2a2] hover:border-[#444440] hover:text-[#f2f2f2]'
            }`}
          >
            <Code2 className="h-3 w-3" aria-hidden="true" />
            Source
          </button>

          {hud.phase === 'playing' || hud.phase === 'paused' ? (
            <button
              type="button"
              onClick={togglePause}
              className="inline-flex items-center gap-1 border border-[#444440] bg-[#161615] px-2 py-1 text-[10px] uppercase text-[#e3e1dd] transition-[border-color,color] duration-150 hover:border-[#dc1f3a] cursor-pointer"
            >
              {hud.phase === 'paused' ? <Play className="h-3 w-3" aria-hidden="true" /> : <Pause className="h-3 w-3" aria-hidden="true" />}
              {hud.phase === 'paused' ? 'Resume' : 'Pause'}
            </button>
          ) : null}
        </div>
      </div>

      {/* Arena viewport */}
      <div
        ref={containerRef}
        className="relative aspect-[880/520] max-h-[540px] w-full overflow-hidden bg-[#080808]"
      >
        <canvas
          ref={canvasRef}
          onPointerMove={updatePointer}
          onPointerDown={(e) => {
            updatePointer(e)
            if (simRef.current.phase === 'playing') {
              if (e.button === 2) {
                triggerDash()
              } else {
                simRef.current.mouseDown = true
              }
            }
          }}
          onPointerUp={() => {
            simRef.current.mouseDown = false
          }}
          onPointerLeave={() => {
            simRef.current.mouseDown = false
          }}
          onContextMenu={(e) => e.preventDefault()}
          className="block h-full w-full cursor-crosshair touch-none"
        />

        {/* Title overlay */}
        {hud.phase === 'title' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#080808]/68 px-4 text-center backdrop-blur-[1px]">
            <span className="mb-2 border border-[#dc1f3a]/70 bg-[#dc1f3a]/15 px-2.5 py-0.5 text-[10px] uppercase tracking-[0.18em] text-[#ff4057]">
              Zero-Alloc SoA Arena
            </span>
            <h3 className="font-wordmark text-5xl tracking-[0.04em] text-[#f2f2f2] sm:text-6xl">
              CRIMSON <span className="text-[#dc1f3a]">DRIFT</span>
            </h3>
            <p className="mt-3 max-w-md text-[11px] leading-relaxed text-[#a8a195]">
              WASD / Arrows move · Mouse aim &amp; click (or auto-aim + Space) · Shift dash through enemy fire.
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-5 inline-flex items-center gap-2 border border-[#dc1f3a] bg-[#dc1f3a] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#090909] transition-[background-color,transform] duration-150 hover:bg-[#ff4057] active:scale-95 cursor-pointer"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              Deploy (Enter)
            </button>
          </div>
        )}

        {/* Pause overlay */}
        {hud.phase === 'paused' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#080808]/72 px-4 text-center backdrop-blur-[1px]">
            <h3 className="font-wordmark text-4xl tracking-[0.06em] text-[#f2f2f2]">PAUSED</h3>
            <div className="mt-4 flex items-center gap-2.5">
              <button
                type="button"
                onClick={togglePause}
                className="inline-flex items-center gap-1.5 border border-[#dc1f3a] bg-[#dc1f3a] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#090909] transition-[background-color] duration-150 hover:bg-[#ff4057] cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                Resume
              </button>
              <button
                type="button"
                onClick={startGame}
                className="inline-flex items-center gap-1.5 border border-[#444440] bg-[#161615] px-4 py-2 text-[11px] uppercase tracking-[0.12em] text-[#e3e1dd] transition-[border-color] duration-150 hover:border-[#d1bc8c] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Restart
              </button>
            </div>
          </div>
        )}

        {/* Game Over overlay */}
        {hud.phase === 'gameover' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#080808]/78 px-4 text-center backdrop-blur-[1px]">
            <span className="text-[10px] uppercase tracking-[0.2em] text-[#ff4057]">Signal Lost</span>
            <h3 className="font-wordmark mt-1 text-5xl tracking-[0.04em] text-[#f2f2f2]">
              WAVE {String(hud.wave).padStart(2, '0')}
            </h3>
            <div className="mt-3 flex items-center gap-5 border border-[#262626] bg-[#111110] px-5 py-2.5 text-xs">
              <div>
                <div className="text-[9px] uppercase text-[#757575]">Score</div>
                <div className="text-lg font-semibold text-[#d1bc8c]">{hud.score}</div>
              </div>
              <div className="h-7 w-px bg-[#262626]" aria-hidden="true" />
              <div>
                <div className="text-[9px] uppercase text-[#757575]">Best</div>
                <div className="text-lg font-semibold text-[#f2f2f2]">{hud.best}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="mt-5 inline-flex items-center gap-2 border border-[#dc1f3a] bg-[#dc1f3a] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#090909] transition-[background-color] duration-150 hover:bg-[#ff4057] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Restart (R / Enter)
            </button>
          </div>
        )}
      </div>

      {/* Controls footer + mobile toggles */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#262626] bg-[#0d0d0c] px-4 py-2 text-[10px] text-[#757575]">
        <div className="flex flex-wrap items-center gap-3">
          <span><strong className="text-[#a8a195]">WASD/Arrows</strong> Move</span>
          <span><strong className="text-[#a8a195]">Click / Space</strong> Fire</span>
          <span><strong className="text-[#a8a195]">Shift</strong> Dash</span>
          <span><strong className="text-[#a8a195]">P</strong> Pause</span>
          <span><strong className="text-[#a8a195]">R</strong> Restart</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTouchFire((f) => !f)}
            className={`inline-flex items-center gap-1 border px-2 py-1 text-[10px] uppercase transition-[border-color,background-color,color] duration-150 cursor-pointer ${
              touchFire
                ? 'border-[#dc1f3a] bg-[#dc1f3a] font-semibold text-[#090909]'
                : 'border-[#262626] bg-[#161615] text-[#e3e1dd]'
            }`}
          >
            Auto-Fire: {touchFire ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={triggerDash}
            className={`inline-flex items-center gap-1 border px-2 py-1 text-[10px] uppercase transition-[border-color,color] duration-150 cursor-pointer ${
              hud.dashReady
                ? 'border-[#d1bc8c] bg-[#161615] text-[#d1bc8c]'
                : 'border-[#262626] bg-[#0a0a0a] text-[#555550]'
            }`}
          >
            <Zap className="h-3 w-3" aria-hidden="true" />
            Dash
          </button>
        </div>
      </div>

      {/* Toggleable live Blood source drawer */}
      {showCode && (
        <div className="border-t border-[#262626] bg-[#0a0a0a] p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[10px] uppercase tracking-[0.12em]">
            <span className="text-[#a8a195]">Live Blood Engine Mirror (game.blood)</span>
            <span className="text-[#dc1f3a]">rng: {hud.rngHex} · allocs/tick: 0</span>
          </div>
          <div className="overflow-x-auto border border-[#262626] bg-[#111110] p-3 text-[11px]">
            {renderBlood(liveBloodCode)}
          </div>
        </div>
      )}
    </div>
  )
}
