import { useCallback, useMemo, useState } from 'react'
import { AlertTriangle, Cpu, Layers, Plus, RefreshCw, RotateCcw } from 'lucide-react'
import { tokenizeBlood } from '../../lib/bloodSyntax'
import { playComplete, playError, playTick } from '../../lib/sfx'

interface Allocation {
  id: number
  label: string
  offset: number
  length: number // bytes (always 16 for Float32Array(4))
  color: string
  border: string
  bg: string
}

const SLICE_PALETTE: ReadonlyArray<Pick<Allocation, 'color' | 'border' | 'bg'>> = [
  { color: '#ff4057', border: '#dc1f3a', bg: 'rgba(220, 31, 58, 0.14)' },
  { color: '#d1bc8c', border: '#d1bc8c', bg: 'rgba(209, 188, 140, 0.12)' },
  { color: '#e3e1dd', border: '#a8a195', bg: 'rgba(168, 161, 149, 0.11)' },
  { color: '#f4475f', border: '#ff4057', bg: 'rgba(255, 64, 87, 0.12)' },
]

const PRESETS: ReadonlyArray<{ label: string; kind: 'f32' | 'u32'; value: string }> = [
  { label: '3.14159', kind: 'f32', value: '3.14159' },
  { label: '-1.0 (hi-bit)', kind: 'f32', value: '-1.0' },
  { label: '42.5', kind: 'f32', value: '42.5' },
  { label: '0xDEADBEEF', kind: 'u32', value: '0xDEADBEEF' },
]

const VIEW_SIZE = 64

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

function toHexByte(v: number): string {
  return v.toString(16).toUpperCase().padStart(2, '0')
}

function toHexU32(v: number): string {
  return '0x' + (v >>> 0).toString(16).toUpperCase().padStart(8, '0')
}

export function WasmMemorySim() {
  const [bytes, setBytes] = useState<number[]>(() => {
    const arr = new Array<number>(VIEW_SIZE).fill(0)
    // Pre-seed one allocation (slot 0) with PI and -1.0 so the grid feels alive immediately
    const buf = new ArrayBuffer(VIEW_SIZE)
    const dv = new DataView(buf)
    dv.setFloat32(0, 3.14159, true)
    dv.setFloat32(4, -1.0, true)
    dv.setFloat32(8, 0.0, true)
    dv.setUint32(12, 0xdeadbeef, true)
    const view = new Uint8Array(buf)
    for (let i = 0; i < VIEW_SIZE; i++) arr[i] = view[i]
    return arr
  })

  const [allocs, setAllocs] = useState<Allocation[]>(() => [
    {
      id: 0,
      label: 'buf_a',
      offset: 0,
      length: 16,
      ...SLICE_PALETTE[0],
    },
  ])
  const [pages, setPages] = useState<number>(1)
  const [detached, setDetached] = useState<boolean>(false)
  const [selectedByte, setSelectedByte] = useState<number>(12)
  const [writeSliceId, setWriteSliceId] = useState<number>(0)
  const [writeLane, setWriteLane] = useState<number>(3)
  const [inputMode, setInputMode] = useState<'f32' | 'u32'>('u32')
  const [inputValue, setInputValue] = useState<string>('0xDEADBEEF')
  const [statusMsg, setStatusMsg] = useState<string>(
    'Slice buf_a allocated at 0x0000 via blood_alloc(16, 16). High bit set on 0x000C.'
  )

  const heapPtr = allocs.length * 16
  const totalKiB = pages * 64

  const inspectedWordOffset = Math.floor(selectedByte / 4) * 4

  const inspected = useMemo(() => {
    const ab = new ArrayBuffer(4)
    const u8 = new Uint8Array(ab)
    for (let i = 0; i < 4; i++) {
      u8[i] = bytes[inspectedWordOffset + i] ?? 0
    }
    const dv = new DataView(ab)
    const u32Unsigned = dv.getUint32(0, true)
    const jsSignedTrap = u32Unsigned | 0
    const jsFixed = jsSignedTrap >>> 0
    const f32Val = dv.getFloat32(0, true)
    const highBitSet = (u32Unsigned & 0x80000000) !== 0
    return {
      offset: inspectedWordOffset,
      u32Unsigned,
      jsSignedTrap,
      jsFixed,
      f32Val,
      highBitSet,
    }
  }, [bytes, inspectedWordOffset])

  const findAllocAt = useCallback(
    (byteOffset: number): Allocation | undefined =>
      allocs.find((a) => byteOffset >= a.offset && byteOffset < a.offset + a.length),
    [allocs]
  )

  const handleAlloc = () => {
    if (detached) {
      playError()
      setStatusMsg('Cannot write through detached view. Click "Rebuild views" first.')
      return
    }
    if (allocs.length >= 4) {
      playError()
      setStatusMsg('64-byte demo slice is full (4 x 16 bytes). Reset or call memory.grow(1).')
      return
    }
    const idx = allocs.length
    const names = ['buf_a', 'buf_b', 'buf_c', 'buf_d']
    const next: Allocation = {
      id: idx,
      label: names[idx] ?? `buf_${idx}`,
      offset: idx * 16,
      length: 16,
      ...SLICE_PALETTE[idx % SLICE_PALETTE.length],
    }
    setAllocs((prev) => [...prev, next])
    setWriteSliceId(idx)
    setWriteLane(0)
    setSelectedByte(next.offset)
    playTick()
    setStatusMsg(
      `blood_alloc(16, 16) returned ptr 0x${next.offset.toString(16).toUpperCase().padStart(4, '0')} for ${next.label} (Float32Array(4)).`
    )
  }

  const handleWrite = (overrideMode?: 'f32' | 'u32', overrideVal?: string) => {
    if (detached) {
      playError()
      setStatusMsg('TypeError: Cannot perform write on detached ArrayBuffer view. Rebuild views!')
      return
    }
    const targetAlloc = allocs.find((a) => a.id === writeSliceId)
    if (!targetAlloc) return
    const mode = overrideMode ?? inputMode
    const raw = (overrideVal ?? inputValue).trim()
    const offset = targetAlloc.offset + writeLane * 4

    const ab = new ArrayBuffer(4)
    const dv = new DataView(ab)

    if (mode === 'u32') {
      const parsed = raw.startsWith('0x') || raw.startsWith('0X') ? Number.parseInt(raw, 16) : Number(raw)
      if (!Number.isFinite(parsed)) {
        playError()
        setStatusMsg(`Invalid u32 literal "${raw}". Try 0xDEADBEEF or 42.`)
        return
      }
      dv.setUint32(0, parsed >>> 0, true)
    } else {
      const parsed = Number(raw)
      if (!Number.isFinite(parsed)) {
        playError()
        setStatusMsg(`Invalid f32 literal "${raw}". Try 3.14159 or -1.0.`)
        return
      }
      dv.setFloat32(0, parsed, true)
    }

    const written = new Uint8Array(ab)
    setBytes((prev) => {
      const copy = prev.slice()
      for (let i = 0; i < 4; i++) copy[offset + i] = written[i]
      return copy
    })
    setSelectedByte(offset)
    playTick()
    const hexWord = toHexU32(dv.getUint32(0, true))
    setStatusMsg(
      `Wrote ${mode === 'u32' ? hexWord : dv.getFloat32(0, true).toPrecision(5)} (${hexWord}) little-endian at ${targetAlloc.label}[${writeLane}] (0x${offset.toString(16).toUpperCase().padStart(4, '0')}).`
    )
  }

  const handleGrow = () => {
    setPages((p) => p + 1)
    setDetached(true)
    playError()
    setStatusMsg(
      `memory.grow(1) succeeded (${(pages + 1) * 64} KiB). Previous Uint8Array / Float32Array views are now STALE / DETACHED.`
    )
  }

  const handleRebuild = () => {
    setDetached(false)
    playComplete()
    setStatusMsg(
      `Rebound Uint8Array(memory.buffer) and Float32Array views to the ${totalKiB} KiB buffer. Bytes preserved.`
    )
  }

  const handleReset = () => {
    const ab = new ArrayBuffer(VIEW_SIZE)
    const dv = new DataView(ab)
    dv.setFloat32(0, 3.14159, true)
    dv.setFloat32(4, -1.0, true)
    dv.setUint32(12, 0xdeadbeef, true)
    const view = new Uint8Array(ab)
    setBytes(Array.from(view))
    setAllocs([{ id: 0, label: 'buf_a', offset: 0, length: 16, ...SLICE_PALETTE[0] }])
    setPages(1)
    setDetached(false)
    setSelectedByte(12)
    setWriteSliceId(0)
    setWriteLane(3)
    setInputMode('u32')
    setInputValue('0xDEADBEEF')
    playTick()
    setStatusMsg('Heap reset to 1 page (64 KiB). Slice buf_a active at 0x0000.')
  }

  const bloodSnippet = useMemo(() => {
    const activeAlloc = allocs.find((a) => a.id === writeSliceId)
    const ptrHex = activeAlloc ? `0x${activeAlloc.offset.toString(16).toUpperCase().padStart(4, '0')}` : '0x0000'
    return `@export("blood_alloc")
pub fn blood_alloc(n: u32, align: u32) -> u32 {
    let base = (HEAP_PTR + align - 1) & !(align - 1)
    HEAP_PTR = base + n
    base // ${ptrHex} (next: 0x${heapPtr.toString(16).toUpperCase().padStart(4, '0')})
}

// JS host glue:
let mem8 = new Uint8Array(memory.buffer) // ${detached ? 'DETACHED!' : `${totalKiB} KiB live`}
let raw  = dv.getUint32(${inspected.offset}, true)   // ${toHexU32(inspected.u32Unsigned)}
let trap = raw | 0                           // ${inspected.jsSignedTrap} (signed trap)
let u32  = raw >>> 0                         // ${inspected.jsFixed} (unsigned)`
  }, [allocs, detached, heapPtr, inspected, totalKiB, writeSliceId])

  return (
    <div className="border border-[#262626] bg-[#111110] text-[#e3e1dd] font-mono">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262626] bg-[#0d0d0c] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Cpu className="h-4 w-4 text-[#dc1f3a]" aria-hidden="true" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f2f2f2]">
            WASM Linear Memory Lab
          </span>
          <span className="border border-[#262626] bg-[#161615] px-1.5 py-0.5 text-[10px] text-[#a8a195]">
            pages: {pages} ({totalKiB} KiB)
          </span>
          <span
            className={`border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] ${
              detached
                ? 'border-[#dc1f3a] bg-[#dc1f3a]/20 text-[#ff4057]'
                : 'border-[#444440] bg-[#161615] text-[#d1bc8c]'
            }`}
          >
            {detached ? 'STALE / DETACHED' : 'VIEW LIVE'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAlloc}
            className="inline-flex items-center gap-1.5 border border-[#444440] bg-[#161615] px-2.5 py-1.5 text-[11px] uppercase tracking-[0.08em] text-[#e3e1dd] transition-[border-color,background-color,color] duration-150 hover:border-[#d1bc8c] hover:text-[#f2f2f2] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-[#d1bc8c]" aria-hidden="true" />
            blood_alloc(16, 16)
          </button>

          {detached ? (
            <button
              type="button"
              onClick={handleRebuild}
              className="inline-flex items-center gap-1.5 border border-[#d1bc8c] bg-[#d1bc8c] px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#090909] transition-[background-color,border-color] duration-150 hover:bg-[#e1cfa6] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Rebuild views
            </button>
          ) : (
            <button
              type="button"
              onClick={handleGrow}
              className="inline-flex items-center gap-1.5 border border-[#dc1f3a] bg-[#dc1f3a]/15 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#ff4057] transition-[background-color,color] duration-150 hover:bg-[#dc1f3a] hover:text-[#090909] cursor-pointer"
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              memory.grow(1)
            </button>
          )}

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 border border-[#262626] bg-[#0a0a0a] px-2 py-1.5 text-[11px] uppercase tracking-[0.08em] text-[#a2a2a2] transition-[border-color,color] duration-150 hover:border-[#444440] hover:text-[#e3e1dd] cursor-pointer"
            aria-label="Reset WASM memory"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Reset
          </button>
        </div>
      </div>

      {/* Main layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left: 64-byte hex grid */}
        <div className="p-4 lg:col-span-7 lg:border-r lg:border-[#262626]">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[10px] uppercase tracking-[0.12em] text-[#757575]">
            <span>64-byte linear heap slice (little-endian)</span>
            <span>bump ptr: 0x{heapPtr.toString(16).toUpperCase().padStart(4, '0')} / 0x0040</span>
          </div>

          <div className="relative overflow-x-auto border border-[#262626] bg-[#0a0a0a] p-2.5">
            {detached && (
              <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#0a0a0a]/72 backdrop-blur-[1px]">
                <div className="border border-[#dc1f3a] bg-[#0a0a0a] px-4 py-2.5 text-center">
                  <div className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#ff4057]">
                    <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    STALE / DETACHED VIEW
                  </div>
                  <p className="mt-1 text-[10px] text-[#a8a195]">
                    memory.grow(1) replaced memory.buffer. Old Uint8Array length is now 0.
                  </p>
                </div>
              </div>
            )}

            <div className={`min-w-[520px] transition-opacity duration-200 ${detached ? 'opacity-30' : 'opacity-100'}`}>
              {/* Column offset ruler */}
              <div className="mb-1 grid grid-cols-[54px_repeat(16,minmax(0,1fr))] gap-1 text-[9px] text-[#757575]">
                <span>ADDR</span>
                {Array.from({ length: 16 }).map((_, c) => (
                  <span key={c} className="text-center">
                    +{c.toString(16).toUpperCase()}
                  </span>
                ))}
              </div>

              {/* 4 rows x 16 bytes */}
              {[0, 16, 32, 48].map((rowBase) => (
                <div key={rowBase} className="mb-1 grid grid-cols-[54px_repeat(16,minmax(0,1fr))] gap-1 last:mb-0">
                  <span className="flex items-center text-[10px] text-[#a8a195]">
                    0x{rowBase.toString(16).toUpperCase().padStart(4, '0')}
                  </span>
                  {Array.from({ length: 16 }).map((_, c) => {
                    const addr = rowBase + c
                    const alloc = findAllocAt(addr)
                    const inSelectedWord = addr >= inspectedWordOffset && addr < inspectedWordOffset + 4
                    const val = bytes[addr] ?? 0
                    return (
                      <button
                        key={addr}
                        type="button"
                        onClick={() => {
                          setSelectedByte(addr)
                          playTick()
                        }}
                        style={{
                          borderColor: inSelectedWord
                            ? '#ff4057'
                            : alloc
                              ? alloc.border
                              : '#1f1f1d',
                          backgroundColor: inSelectedWord
                            ? 'rgba(220, 31, 58, 0.28)'
                            : alloc
                              ? alloc.bg
                              : '#111110',
                          color: val === 0 ? '#555550' : inSelectedWord ? '#f2f2f2' : alloc ? alloc.color : '#a2a2a2',
                        }}
                        className={`h-7 border text-[10px] font-medium transition-[border-color,background-color,color] duration-100 cursor-pointer ${
                          c % 4 === 3 && c !== 15 ? 'mr-0.5' : ''
                        }`}
                        title={`0x${addr.toString(16).toUpperCase().padStart(4, '0')} = 0x${toHexByte(val)} (${val})`}
                      >
                        {toHexByte(val)}
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* Allocation legend */}
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[10px]">
            {allocs.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => {
                  setWriteSliceId(a.id)
                  setSelectedByte(a.offset)
                  playTick()
                }}
                style={{ borderColor: writeSliceId === a.id ? a.color : '#262626' }}
                className="inline-flex items-center gap-1.5 border bg-[#0a0a0a] px-2 py-0.5 text-[#e3e1dd] transition-[border-color] duration-150 cursor-pointer"
              >
                <span className="h-2 w-2" style={{ backgroundColor: a.border }} aria-hidden="true" />
                <span>{a.label}</span>
                <span className="text-[#757575]">
                  0x{a.offset.toString(16).toUpperCase().padStart(2, '0')}..+16
                </span>
              </button>
            ))}
            <span className="text-[#757575]">Click any byte to inspect its 4-byte word.</span>
          </div>

          {/* Write controls */}
          <div className="mt-4 border border-[#262626] bg-[#0a0a0a] p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] uppercase tracking-[0.12em] text-[#a8a195]">
                Write Float32Array / u32 Lane
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setInputMode(p.kind)
                      setInputValue(p.value)
                      handleWrite(p.kind, p.value)
                    }}
                    className="border border-[#262626] bg-[#161615] px-2 py-0.5 text-[10px] text-[#d1bc8c] transition-[border-color,color] duration-150 hover:border-[#d1bc8c] hover:text-[#f2f2f2] cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={writeSliceId}
                onChange={(e) => setWriteSliceId(Number(e.target.value))}
                className="border border-[#262626] bg-[#111110] px-2 py-1.5 text-[11px] text-[#e3e1dd] focus:border-[#dc1f3a] focus:outline-none"
                aria-label="Target allocation"
              >
                {allocs.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label} (0x{a.offset.toString(16).toUpperCase().padStart(2, '0')})
                  </option>
                ))}
              </select>

              <select
                value={writeLane}
                onChange={(e) => setWriteLane(Number(e.target.value))}
                className="border border-[#262626] bg-[#111110] px-2 py-1.5 text-[11px] text-[#e3e1dd] focus:border-[#dc1f3a] focus:outline-none"
                aria-label="Lane index"
              >
                {[0, 1, 2, 3].map((l) => (
                  <option key={l} value={l}>
                    lane [{l}] (+{l * 4}B)
                  </option>
                ))}
              </select>

              <div className="inline-flex border border-[#262626]">
                {(['f32', 'u32'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setInputMode(m)}
                    className={`px-2 py-1.5 text-[10px] uppercase transition-[background-color,color] duration-100 cursor-pointer ${
                      inputMode === m ? 'bg-[#dc1f3a] text-[#090909] font-semibold' : 'bg-[#111110] text-[#a2a2a2]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                className="w-32 border border-[#262626] bg-[#111110] px-2 py-1.5 text-[11px] text-[#d1bc8c] focus:border-[#dc1f3a] focus:outline-none"
                aria-label="Value to write"
              />

              <button
                type="button"
                onClick={() => handleWrite()}
                className="border border-[#dc1f3a] bg-[#dc1f3a] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#090909] transition-[background-color] duration-150 hover:bg-[#ff4057] cursor-pointer"
              >
                Write Lane
              </button>
            </div>
          </div>
        </div>

        {/* Right: u32 signed JS trap inspector + live Blood code */}
        <div className="flex flex-col justify-between p-4 lg:col-span-5">
          <div>
            <div className="mb-2 flex items-center justify-between text-[10px] uppercase tracking-[0.12em] text-[#a8a195]">
              <span>Word Inspector @ 0x{inspected.offset.toString(16).toUpperCase().padStart(4, '0')}</span>
              <span className={inspected.highBitSet ? 'text-[#ff4057]' : 'text-[#757575]'}>
                bit31 = {inspected.highBitSet ? '1 (TRAP)' : '0'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="border border-[#262626] bg-[#0a0a0a] p-2.5">
                <div className="text-[9px] uppercase tracking-[0.1em] text-[#757575]">hex bytes</div>
                <div className="mt-1 font-semibold text-[#f2f2f2]">{toHexU32(inspected.u32Unsigned)}</div>
              </div>
              <div className="border border-[#262626] bg-[#0a0a0a] p-2.5">
                <div className="text-[9px] uppercase tracking-[0.1em] text-[#757575]">f32 view</div>
                <div className="mt-1 font-semibold text-[#d1bc8c]">
                  {Number.isFinite(inspected.f32Val) ? inspected.f32Val.toPrecision(6) : 'NaN / Inf'}
                </div>
              </div>
              <div
                className={`border p-2.5 ${
                  inspected.highBitSet ? 'border-[#dc1f3a] bg-[#dc1f3a]/10' : 'border-[#262626] bg-[#0a0a0a]'
                }`}
              >
                <div className="text-[9px] uppercase tracking-[0.1em] text-[#757575]">JS trap (val | 0)</div>
                <div className={`mt-1 font-semibold ${inspected.highBitSet ? 'text-[#ff4057]' : 'text-[#e3e1dd]'}`}>
                  {inspected.jsSignedTrap}
                </div>
              </div>
              <div className="border border-[#444440] bg-[#0a0a0a] p-2.5">
                <div className="text-[9px] uppercase tracking-[0.1em] text-[#757575]">Fixed (val &gt;&gt;&gt; 0)</div>
                <div className="mt-1 font-semibold text-[#d1bc8c]">{inspected.jsFixed}</div>
              </div>
            </div>

            {inspected.highBitSet && (
              <p className="mt-2 border-l-2 border-[#dc1f3a] bg-[#dc1f3a]/8 px-2.5 py-1.5 text-[10px] leading-relaxed text-[#e3e1dd]">
                Sign-bit trap triggered: JavaScript bitwise ops treat bit 31 as negative. Always apply{' '}
                <code className="text-[#d1bc8c]">&gt;&gt;&gt; 0</code> to recover Blood&apos;s true{' '}
                <code className="text-[#a8a195]">u32</code> pointer or bitfield.
              </p>
            )}

            <div className="mt-3 overflow-x-auto border border-[#262626] bg-[#0a0a0a] p-3 text-[11px]">
              {renderBlood(bloodSnippet)}
            </div>
          </div>

          <div
            className={`mt-3 border-t border-[#262626] pt-2.5 text-[11px] ${
              detached ? 'text-[#ff4057]' : 'text-[#a8a195]'
            }`}
          >
            &gt; {statusMsg}
          </div>
        </div>
      </div>
    </div>
  )
}
