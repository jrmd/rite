import { useState } from 'react'
import { CheckCircle2, ShieldAlert, Wrench } from 'lucide-react'
import { playComplete, playError, playTick } from '../../lib/sfx'
import { tokenizeBlood } from '../../lib/bloodSyntax'

type ScenarioId = 'borrow' | 'move' | 'live_view' | 'arena'

interface StackSlot {
  name: string
  addr: string
  ptr: string
  len: string
  cap: string
  status: 'owner' | 'borrow' | 'moved' | 'dangling' | 'view'
  badge: string
  note: string
}

interface HeapSlot {
  addr: string
  label: string
  bytes: string
  owner: string
  status: 'live' | 'moved' | 'realloc' | 'freed'
  rcText: string
}

interface VariantView {
  verdict: 'ok' | 'error'
  codeTag: string
  headline: string
  code: string
  errorLine?: number
  diagnostic: string
  stackSlots: StackSlot[]
  heapSlots: HeapSlot[]
  explanation: string
}

interface Scenario {
  id: ScenarioId
  label: string
  shortTag: string
  broken?: VariantView
  fixed: VariantView
  fixLabel?: string
}

const SCENARIOS: Scenario[] = [
  {
    id: 'borrow',
    label: 'Read Borrow',
    shortTag: 'ok',
    fixed: {
      verdict: 'ok',
      codeTag: 'zero-rc certified',
      headline: 'PASS: Borrow keeps `s` alive',
      code: [
        'let s: str = "blood-zero-rc-runtime-buffer" // 28B heap',
        'let n = s.len()   // bare param borrows `s`',
        'assert(n == 28)',
        'dbg(s)            // `s` is still the sole owner',
      ].join('\n'),
      diagnostic: 'ok: 0 errors, 0 refcount ops, 0 clones',
      stackSlots: [
        {
          name: 's: str (24B)',
          addr: 'sp+0x00',
          ptr: '0x600001a0',
          len: '28',
          cap: '32',
          status: 'owner',
          badge: 'OWNER',
          note: 'Sole owner on stack; dropped once at end of scope.',
        },
        {
          name: 'len(self)',
          addr: 'sp+0x18',
          ptr: '-> sp+0x00',
          len: '28',
          cap: '-',
          status: 'borrow',
          badge: 'READ BORROW',
          note: 'Temporary read-only borrow; cannot mutate or free.',
        },
      ],
      heapSlots: [
        {
          addr: '0x600001a0',
          label: '"blood-zero-rc-runtime-buffer"',
          bytes: '28 / 32 B',
          owner: 's',
          status: 'live',
          rcText: 'no RC header',
        },
      ],
      explanation:
        'Parameters borrow by default in Blood. Calling `s.len()` reads the 24-byte stack header without cloning, moving, or touching any atomic reference count.',
    },
  },
  {
    id: 'move',
    label: 'Move',
    shortTag: 'use_after_move',
    fixLabel: 'Clone before move (or borrow)',
    broken: {
      verdict: 'error',
      codeTag: 'use_after_move',
      headline: 'DOES NOT COMPILE: use_after_move',
      code: [
        'fn consume(move buf: str) -> u64 { buf.len() }',
        'let s: str = "blood-zero-rc-runtime-buffer"',
        'let n = consume(move s)  // ownership leaves `s`',
        'dbg(s)                   // ERROR: `s` was moved',
      ].join('\n'),
      errorLine: 3,
      diagnostic:
        'error[use_after_move]: `s` used after it was moved into `consume(move s)`\n  fix: move it once, or call `.clone()` before the move',
      stackSlots: [
        {
          name: 's: str (24B)',
          addr: 'sp+0x00',
          ptr: 'MOVED',
          len: '-',
          cap: '-',
          status: 'moved',
          badge: 'EMPTY / MOVED',
          note: 'Compiler statically forbids reading `s` after line 3.',
        },
        {
          name: 'buf: str (24B)',
          addr: 'call+0x00',
          ptr: '0x600001a0',
          len: '28',
          cap: '32',
          status: 'owner',
          badge: 'NEW OWNER',
          note: 'Frees heap slot 0x600001a0 when `consume` returns.',
        },
      ],
      heapSlots: [
        {
          addr: '0x600001a0',
          label: '"blood-zero-rc-runtime-buffer"',
          bytes: '28 / 32 B',
          owner: 'consume.buf (freed on return)',
          status: 'moved',
          rcText: 'no RC header',
        },
      ],
      explanation:
        'With zero reference counting, a heap buffer has exactly one owner. Once `move s` hands ownership to `consume`, `s` is empty and reusing it would be a use-after-free.',
    },
    fixed: {
      verdict: 'ok',
      codeTag: 'fixed',
      headline: 'PASS: Independent `.clone()` keeps `s` valid',
      code: [
        'fn consume(move buf: str) -> u64 { buf.len() }',
        'let s: str = "blood-zero-rc-runtime-buffer"',
        'let n = consume(s.clone()) // deep copy for callee',
        'dbg(s)                     // original `s` still live',
      ].join('\n'),
      diagnostic: 'ok: 2 independent heap owners, zero hidden CoW',
      stackSlots: [
        {
          name: 's: str (24B)',
          addr: 'sp+0x00',
          ptr: '0x600001a0',
          len: '28',
          cap: '32',
          status: 'owner',
          badge: 'OWNER #1',
          note: 'Remains live until enclosing scope exits.',
        },
        {
          name: 'buf: str (24B)',
          addr: 'call+0x00',
          ptr: '0x600004f0',
          len: '28',
          cap: '32',
          status: 'owner',
          badge: 'OWNER #2',
          note: 'Owns distinct copy; freed when `consume` returns.',
        },
      ],
      heapSlots: [
        {
          addr: '0x600001a0',
          label: '"blood-zero-rc-runtime-buffer"',
          bytes: '28 / 32 B',
          owner: 's',
          status: 'live',
          rcText: 'no RC header',
        },
        {
          addr: '0x600004f0',
          label: '"blood-zero-rc-runtime-buffer"',
          bytes: '28 / 32 B',
          owner: 'consume.buf',
          status: 'live',
          rcText: 'no RC header',
        },
      ],
      explanation:
        'Calling `.clone()` makes the heap copy explicit. Even better: if `consume` only needs to read, drop `move` from its signature to borrow with zero allocation.',
    },
  },
  {
    id: 'live_view',
    label: 'Live View',
    shortTag: 'live_view',
    fixLabel: 'Clone element before `push`',
    broken: {
      verdict: 'error',
      codeTag: 'live_view',
      headline: 'DOES NOT COMPILE: live_view conflict',
      code: [
        'let rows: Vec<str> = ["alpha-row-buffer-000001"]',
        'let r = rows.get_view(0) // live loan into `rows`',
        'rows.push("beta-row")    // ERROR: may realloc buffer',
        'dbg(r)',
      ].join('\n'),
      errorLine: 2,
      diagnostic:
        'error[live_view]: write to `rows` conflicts with live loan `r`\n  fix: bind `.clone()`, take `mut`, or drop `r` before `rows.push(...)`',
      stackSlots: [
        {
          name: 'rows: Vec<str> (24B)',
          addr: 'sp+0x00',
          ptr: '0x60000800 -> ?',
          len: '1 -> 2',
          cap: '1 -> 4',
          status: 'owner',
          badge: 'REALLOC RISK',
          note: 'Growing `rows` can move backing buffer to a new address.',
        },
        {
          name: 'r: Option<view str>',
          addr: 'sp+0x18',
          ptr: '0x60000800',
          len: '23',
          cap: '-',
          status: 'view',
          badge: 'LIVE VIEW',
          note: 'Points straight into old heap slot; invalidated on push.',
        },
      ],
      heapSlots: [
        {
          addr: '0x60000800',
          label: 'rows backing buffer (old cap=1)',
          bytes: '24 / 24 B',
          owner: 'rows (may free on realloc!)',
          status: 'realloc',
          rcText: 'no RC header',
        },
      ],
      explanation:
        'Views in Blood do not keep buffers alive. If `rows.push(...)` reallocates the vector buffer while `r` is still live, `r` would dangle into freed memory.',
    },
    fixed: {
      verdict: 'ok',
      codeTag: 'fixed',
      headline: 'PASS: `.get_cloned(0)` severs the loan',
      code: [
        'let rows: Vec<str> = ["alpha-row-buffer-000001"]',
        'let r = rows.get_cloned(0) // owns independent copy',
        'rows.push("beta-row")      // safe to realloc now',
        'dbg(r)',
      ].join('\n'),
      diagnostic: 'ok: no live loan crosses `rows.push(...)`',
      stackSlots: [
        {
          name: 'rows: Vec<str> (24B)',
          addr: 'sp+0x00',
          ptr: '0x60000c20',
          len: '2',
          cap: '4',
          status: 'owner',
          badge: 'OWNER',
          note: 'Free to grow and reallocate without aliasing `r`.',
        },
        {
          name: 'r: Option<str>',
          addr: 'sp+0x18',
          ptr: '0x60000990',
          len: '23',
          cap: '24',
          status: 'owner',
          badge: 'OWNED COPY',
          note: 'Detached from `rows`; completely unaffected by push.',
        },
      ],
      heapSlots: [
        {
          addr: '0x60000c20',
          label: 'rows backing buffer (new cap=4)',
          bytes: '48 / 96 B',
          owner: 'rows',
          status: 'live',
          rcText: 'no RC header',
        },
        {
          addr: '0x60000990',
          label: 'cloned "alpha-row-buffer-000001"',
          bytes: '23 / 24 B',
          owner: 'r',
          status: 'live',
          rcText: 'no RC header',
        },
      ],
      explanation:
        'Using `.get_cloned(0)` (or cloning `rows[0]`) gives `r` its own storage so `rows` can reallocate safely. Alternatively, finish using `r` before calling `rows.push(...)`.',
    },
  },
  {
    id: 'arena',
    label: 'Arena Escape',
    shortTag: 'region_escape_return',
    fixLabel: 'Return owned `str`',
    broken: {
      verdict: 'error',
      codeTag: 'region_escape_return',
      headline: 'DOES NOT COMPILE: region_escape_return',
      code: [
        'pub fn bad_slice() -> view str {',
        '    provide { std.mem.Arena } {',
        '        let s = build_scratch_in_arena()',
        '        return s.view_of() // ERROR: escapes Arena',
        '    }',
        '}',
      ].join('\n'),
      errorLine: 3,
      diagnostic:
        'error[region_escape_return]: slice returned out of the `Arena` block that supplies it\n  fix: return an owned value, or keep the scan inside the block',
      stackSlots: [
        {
          name: 'return: view str',
          addr: 'ret+0x00',
          ptr: '0x70001000',
          len: '16',
          cap: '-',
          status: 'dangling',
          badge: 'DANGLING SLICE',
          note: 'Caller would read memory wiped when Arena exits.',
        },
      ],
      heapSlots: [
        {
          addr: '0x70001000',
          label: 'std.mem.Arena slab',
          bytes: '4096 B slab',
          owner: 'FREED on `}` exit',
          status: 'freed',
          rcText: 'bump pointer reset',
        },
      ],
      explanation:
        'An `Arena` frees all its allocations in O(1) when `provide { std.mem.Arena } { ... }` exits. Returning a `view` into it would leak a dangling pointer.',
    },
    fixed: {
      verdict: 'ok',
      codeTag: 'fixed',
      headline: 'PASS: Owned value outlives the `Arena`',
      code: [
        'pub fn good_owned() -> str {',
        '    provide { std.mem.Arena } {',
        '        let s = build_scratch_in_arena()',
        '        return s.to_owned() // promoted to caller',
        '    }',
        '}',
      ].join('\n'),
      diagnostic: 'ok: arena slab freed on exit; returned `str` is owned',
      stackSlots: [
        {
          name: 'return: str (24B)',
          addr: 'ret+0x00',
          ptr: '0x60000e40',
          len: '16',
          cap: '16',
          status: 'owner',
          badge: 'OWNED RETURN',
          note: 'Allocated outside the arena; caller owns and frees it.',
        },
      ],
      heapSlots: [
        {
          addr: '0x70001000',
          label: 'std.mem.Arena slab',
          bytes: '0 B (reset)',
          owner: 'reclaimed cleanly',
          status: 'freed',
          rcText: 'bump pointer reset',
        },
        {
          addr: '0x60000e40',
          label: 'promoted owned result',
          bytes: '16 / 16 B',
          owner: 'caller',
          status: 'live',
          rcText: 'no RC header',
        },
      ],
      explanation:
        'Do temporary parsing or scratch work in `provide { std.mem.Arena }`, then return an owned value (or consume the view entirely inside the block).',
    },
  },
]

const STACK_STYLE: Record<StackSlot['status'], string> = {
  owner: 'border-[#444440] bg-[#161615]',
  borrow: 'border-[#d1bc8c] bg-[#181611]',
  moved: 'border-dashed border-[#dc1f3a] bg-[#160d0f] opacity-80',
  dangling: 'border-2 border-[#dc1f3a] bg-[#1f0e11]',
  view: 'border-[#dc1f3a] bg-[#1a1012]',
}

const BADGE_STYLE: Record<StackSlot['status'], string> = {
  owner: 'bg-[#262626] text-[#e3e1dd]',
  borrow: 'bg-[#d1bc8c] text-[#090909]',
  moved: 'bg-[#dc1f3a] text-[#090909]',
  dangling: 'bg-[#dc1f3a] text-[#090909]',
  view: 'border border-[#dc1f3a] text-[#ff4057]',
}

const HEAP_STYLE: Record<HeapSlot['status'], string> = {
  live: 'border-[#444440] bg-[#111110]',
  moved: 'border-[#d1bc8c] bg-[#16140f]',
  realloc: 'border-2 border-dashed border-[#dc1f3a] bg-[#1a0e10]',
  freed: 'border-dashed border-[#555552] bg-[#0e0e0d] opacity-75',
}

function BloodCode({ code }: { code: string }) {
  return (
    <>
      {tokenizeBlood(code).map((tok, i) => (
        <span key={i} className={`tk-${tok.kind}`}>
          {tok.text}
        </span>
      ))}
    </>
  )
}

export function OwnershipSim() {
  const [scenarioId, setScenarioId] = useState<ScenarioId>('move')
  const [fixedMap, setFixedMap] = useState<Record<ScenarioId, boolean>>({
    borrow: true,
    move: false,
    live_view: false,
    arena: false,
  })

  const scenario = SCENARIOS.find((s) => s.id === scenarioId)!
  const isFixed = !scenario.broken || fixedMap[scenarioId]
  const view = isFixed ? scenario.fixed : scenario.broken!

  function pickScenario(id: ScenarioId) {
    setScenarioId(id)
    const target = SCENARIOS.find((s) => s.id === id)!
    const willBeOk = !target.broken || fixedMap[id]
    if (willBeOk) playTick()
    else playError()
  }

  function applyToggleFix() {
    if (!scenario.broken) return
    const nextVal = !fixedMap[scenarioId]
    setFixedMap((prev) => ({ ...prev, [scenarioId]: nextVal }))
    if (nextVal) playComplete()
    else playError()
  }

  return (
    <div className="min-w-0 overflow-hidden border border-[#262626] bg-[#111110] text-[#e3e1dd]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262626] bg-[#161615] px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="inline-block h-2 w-2 bg-[#dc1f3a]" aria-hidden="true" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f2f2f2]">
            Zero-RC Ownership &amp; Borrow Checker
          </span>
        </div>
        <div className="flex items-center gap-2">
          {view.verdict === 'error' ? (
            <span className="blood-stamp-flat inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.08em]">
              <ShieldAlert className="h-3 w-3" />
              {view.codeTag}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 border border-[#444440] bg-[#0a0a0a] px-2 py-0.5 text-[10px] uppercase tracking-[0.1em] text-[#c9d6a3]">
              <CheckCircle2 className="h-3 w-3" />
              {view.codeTag}
            </span>
          )}
        </div>
      </div>

      {/* Scenario tabs */}
      <div className="grid grid-cols-2 border-b border-[#262626] bg-[#0e0e0d] sm:grid-cols-4">
        {SCENARIOS.map((sc) => {
          const active = sc.id === scenarioId
          const scFixed = !sc.broken || fixedMap[sc.id]
          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => pickScenario(sc.id)}
              className={`border-b border-r border-[#262626] px-3 py-2.5 text-left transition-colors last:border-r-0 sm:border-b-0 ${
                active
                  ? 'bg-[#161615] text-[#f2f2f2] tab-underline'
                  : 'bg-[#0e0e0d] text-[#a8a195] hover:bg-[#141413] hover:text-[#e3e1dd]'
              }`}
            >
              <div className="text-[11px] font-semibold">{sc.label}</div>
              <div
                className={`mt-0.5 font-mono text-[10px] ${
                  scFixed ? 'text-[#757575]' : 'text-[#ff4057]'
                }`}
              >
                {scFixed ? 'certified' : sc.shortTag}
              </div>
            </button>
          )
        })}
      </div>

      {/* Code + diagnostic + one-click fix */}
      <div className="border-b border-[#262626] bg-[#0a0a0a] p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span
            className={`text-[11px] font-semibold ${
              view.verdict === 'error' ? 'text-[#ff4057]' : 'text-[#c9d6a3]'
            }`}
          >
            {view.headline}
          </span>

          {scenario.broken && (
            <button
              type="button"
              onClick={applyToggleFix}
              className={`inline-flex items-center gap-1.5 border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] transition-colors ${
                isFixed
                  ? 'border-[#444440] bg-[#161615] text-[#a8a195] hover:border-[#dc1f3a] hover:text-[#f2f2f2]'
                  : 'border-[#dc1f3a] bg-[#dc1f3a] text-[#090909] hover:opacity-90'
              }`}
            >
              <Wrench className="h-3 w-3" />
              {isFixed ? 'Show broken code' : `Apply fix: ${scenario.fixLabel}`}
            </button>
          )}
        </div>

        <div className="border border-[#262626] bg-[#0e0e0d] py-2 font-mono text-[12px] leading-[1.65] overflow-x-auto">
          {view.code.split('\n').map((line, i) => {
            const isErr = view.errorLine === i
            return (
              <div
                key={i}
                className={`flex gap-3 border-l-2 px-3 ${
                  isErr
                    ? 'border-[#dc1f3a] bg-[#1f0e11]'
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

        <div
          className={`mt-2.5 border px-3 py-2 font-mono text-[11px] whitespace-pre-wrap leading-relaxed ${
            view.verdict === 'error'
              ? 'border-[#5e1621] bg-[#140a0c] text-[#ff4057]'
              : 'border-[#2c3322] bg-[#10120d] text-[#c9d6a3]'
          }`}
        >
          {view.diagnostic}
        </div>
      </div>

      {/* Memory layout visualizer: 24-byte stack header vs heap slot */}
      <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-12">
        {/* Stack frame */}
        <div className="lg:col-span-7">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#757575]">
              Stack (24-byte header: ptr, len, cap)
            </span>
            <span className="text-[10px] text-[#a8a195]">64-bit host</span>
          </div>
          <div className="space-y-2.5">
            {view.stackSlots.map((slot) => (
              <div key={slot.name} className={`border p-3 ${STACK_STYLE[slot.status]}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[12px] font-semibold text-[#f2f2f2]">
                      {slot.name}
                    </span>
                    <span className="text-[10px] text-[#757575]">{slot.addr}</span>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] ${BADGE_STYLE[slot.status]}`}
                  >
                    {slot.badge}
                  </span>
                </div>

                {/* Exact 3 x 8B word layout */}
                <div className="mt-2 grid grid-cols-3 gap-1.5 font-mono text-[11px]">
                  <div className="border border-[#262626] bg-[#0a0a0a] px-2 py-1.5">
                    <div className="text-[9px] uppercase text-[#6f6f6a]">ptr (8B)</div>
                    <div
                      className={`mt-0.5 truncate ${
                        slot.status === 'moved' || slot.status === 'dangling'
                          ? 'text-[#ff4057] font-semibold'
                          : 'text-[#d1bc8c]'
                      }`}
                    >
                      {slot.ptr}
                    </div>
                  </div>
                  <div className="border border-[#262626] bg-[#0a0a0a] px-2 py-1.5">
                    <div className="text-[9px] uppercase text-[#6f6f6a]">len (8B)</div>
                    <div className="mt-0.5 text-[#e3e1dd]">{slot.len}</div>
                  </div>
                  <div className="border border-[#262626] bg-[#0a0a0a] px-2 py-1.5">
                    <div className="text-[9px] uppercase text-[#6f6f6a]">cap (8B)</div>
                    <div className="mt-0.5 text-[#e3e1dd]">{slot.cap}</div>
                  </div>
                </div>
                <p className="mt-2 text-[11px] text-[#a8a195]">{slot.note}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Heap slot */}
        <div className="lg:col-span-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#757575]">
              Heap Allocation Slot
            </span>
            <span className="text-[10px] text-[#dc1f3a]">0B refcount overhead</span>
          </div>
          <div className="space-y-2.5">
            {view.heapSlots.map((heap) => (
              <div key={heap.addr} className={`border p-3 ${HEAP_STYLE[heap.status]}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-[#d1bc8c]">
                    {heap.addr}
                  </span>
                  <span className="border border-[#262626] bg-[#0a0a0a] px-1.5 py-0.5 text-[9px] uppercase tracking-[0.08em] text-[#757575]">
                    {heap.rcText}
                  </span>
                </div>
                <div className="mt-2 border border-[#262626] bg-[#0a0a0a] px-2.5 py-2 font-mono text-[11px] text-[#e3e1dd] break-words">
                  {heap.label}
                </div>
                <div className="mt-2 flex flex-wrap justify-between gap-2 text-[10px] text-[#a8a195]">
                  <span>size: {heap.bytes}</span>
                  <span>owner: {heap.owner}</span>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-3 border-t border-[#262626] pt-2.5 text-[11px] leading-relaxed text-[#757575]">
            Tip: short `str` values (&lt;=23 bytes) live inline inside the 24-byte header with zero heap
            allocation at all.
          </p>
        </div>
      </div>

      {/* Footer insight */}
      <div className="border-t border-[#262626] bg-[#161615] px-4 py-2.5 text-[11px] leading-relaxed text-[#a8a195]">
        <span className="font-semibold text-[#dc1f3a]">Why:</span> {view.explanation}
      </div>
    </div>
  )
}
