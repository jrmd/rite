import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Check, Copy, CornerDownLeft, RotateCcw, Terminal } from 'lucide-react'
import { playComplete, playError, playTick } from '../../lib/sfx'

interface OutLine {
  text: string
  tone?: 'default' | 'muted' | 'ok' | 'err' | 'bone' | 'stone' | 'crimson'
}

interface CommandSpec {
  id: string
  command: string
  shortLabel: string
  group: 'start' | 'verify' | 'build' | 'docs'
  ok: boolean
  output: OutLine[]
  note: string
  meta: string
}

const CORE_COMMANDS: CommandSpec[] = [
  {
    id: 'new',
    command: 'blood new app',
    shortLabel: 'blood new app',
    group: 'start',
    ok: true,
    meta: 'scaffold',
    output: [
      { text: 'created app/package.blood', tone: 'bone' },
      { text: 'created app/src/main.blood', tone: 'bone' },
      { text: 'created app/src/main_tests.blood', tone: 'bone' },
      { text: 'initialized store app/.blood/store', tone: 'muted' },
      { text: 'ok: next run `cd app && blood test`', tone: 'ok' },
    ],
    note: 'Every Blood project starts with a minimal manifest `Package { name: "app" }` and a store directory (`.blood/store`). Zero build-script boilerplate.',
  },
  {
    id: 'load',
    command: 'blood load .',
    shortLabel: 'blood load .',
    group: 'start',
    ok: true,
    meta: 'store sync',
    output: [
      { text: 'store: .blood/store (branch: main)', tone: 'muted' },
      { text: 'scanned 3 .blood files (0 syntax errors)', tone: 'stone' },
      { text: 'indexed 14 definitions, 2 tests', tone: 'stone' },
      { text: 'typecheck + ownership: 14/14 certified', tone: 'ok' },
      { text: 'ok: checkout bound in 118ms', tone: 'ok' },
    ],
    note: '`blood load DIR` binds the checkout into the local store and checks the whole workspace. Subsequent edits auto-sync on the default branch unless `--read-only-store` is passed (`--frozen` means `--locked` + `--offline` with caching on).',
  },
  {
    id: 'test',
    command: 'blood test',
    shortLabel: 'blood test',
    group: 'verify',
    ok: true,
    meta: 'inner loop',
    output: [
      { text: 'selected 2 tests (sibling *_tests.blood + 1-hop callers)', tone: 'muted' },
      { text: '  PASS  main.greet_formats_name (0.4ms) [vm]', tone: 'ok' },
      { text: '  PASS  main.exit_code_zero (0.3ms) [vm]', tone: 'ok' },
      { text: 'result: 2 passed, 0 failed in 42ms', tone: 'ok' },
      { text: 'files preserved byte-for-byte', tone: 'muted' },
    ],
    note: '`blood test` is the fast inner loop. It checks selected tests and what they reach, so you can skip separate `check` and `lint` calls while iterating.',
  },
  {
    id: 'test-trace',
    command: 'blood test --trace',
    shortLabel: 'blood test --trace',
    group: 'verify',
    ok: true,
    meta: 'vm trace',
    output: [
      { text: 'trace: main.greet_formats_name [engine=vm]', tone: 'crimson' },
      { text: '  enter main.greet("blood")', tone: 'stone' },
      { text: '    str inline (5B <= 23B, 0 heap allocs)', tone: 'bone' },
      { text: '    format -> "hello, blood" (12B inline)', tone: 'bone' },
      { text: '  return "hello, blood"', tone: 'stone' },
      { text: '  assert eq("hello, blood", "hello, blood") -> ok', tone: 'ok' },
      { text: '  PASS  main.greet_formats_name (0.9ms)', tone: 'ok' },
    ],
    note: '`--trace` prints step-by-step evaluation inside the Blood VM, letting you inspect inline string storage, calls, and assertions without ad-hoc print statements.',
  },
  {
    id: 'check',
    command: 'blood check',
    shortLabel: 'blood check',
    group: 'verify',
    ok: true,
    meta: 'finish gate',
    output: [
      { text: 'checking package app (0.0.30)', tone: 'muted' },
      { text: '  types & refinements .... ok', tone: 'stone' },
      { text: '  ownership & views ...... ok (zero-rc certified)', tone: 'stone' },
      { text: '  effects & providers .... ok (Host wired in main)', tone: 'stone' },
      { text: 'ok: 0 errors in 64ms', tone: 'ok' },
    ],
    note: 'Run `blood check` once at the end as your finish gate. Unlike `blood test`, it checks untested entry points such as `pub fn main() -> u8`.',
  },
  {
    id: 'lint',
    command: 'blood lint',
    shortLabel: 'blood lint',
    group: 'verify',
    ok: true,
    meta: 'style & idioms',
    output: [
      { text: 'linting package app (3 files)', tone: 'muted' },
      { text: 'warn[dot_call] src/main.blood:9:12', tone: 'bone' },
      { text: '  prefer `name.len()` over field form `name.len`', tone: 'stone' },
      { text: '  hint: re-run with `blood lint --fix --dry-run`', tone: 'muted' },
      { text: 'summary: 0 errors, 1 warning (pass --dead for unused items)', tone: 'bone' },
    ],
    note: '`blood lint` enforces Blood 0.0.30 idioms (dot-call methods, lexicon naming rules, dead code via `--dead`). It leaves files untouched unless `--fix` is explicit.',
  },
  {
    id: 'build-wasm',
    command: 'blood build --target wasm32-unknown-unknown',
    shortLabel: 'build wasm32',
    group: 'build',
    ok: true,
    meta: 'cross-compile',
    output: [
      { text: 'target: wasm32-unknown-unknown (no libc)', tone: 'muted' },
      { text: 'pruning @target(os: ...) blocks -> wasm path active', tone: 'stone' },
      { text: 'emitting IR -> clang/wasm-ld link', tone: 'stone' },
      { text: 'wrote .blood/out/wasm32-unknown-unknown/app.wasm (18.4 KB)', tone: 'bone' },
      { text: 'ok: zero-rc runtime, linear memory export ready', tone: 'ok' },
    ],
    note: 'Blood cross-compiles cleanly to `wasm32-unknown-unknown` (`Clang 16+`, or `Clang 18+` / `Apple Clang 17+` on non-Windows arm64). Note that `dbg(expr)` is silently discarded on Wasm targets.',
  },
  {
    id: 'guide-std',
    command: 'blood guide std',
    shortLabel: 'blood guide std',
    group: 'docs',
    ok: true,
    meta: 'offline docs',
    output: [
      { text: 'Blood std (exact sigs; params borrow unless mut/move)', tone: 'crimson' },
      { text: 'str / std.text:', tone: 'bone' },
      { text: '  .len()->u64  .is_empty()->bool  .trim()->str  .split(str)->Vec<str>', tone: 'stone' },
      { text: 'std.Vec<T> (prelude; auto-borrows [T]; v[i] traps):', tone: 'bone' },
      { text: '  []  mut .push(move x:T)  .get_view(u64)->Option<view T>  .len()->u64', tone: 'stone' },
      { text: 'std.Map<K,V> (unseeded; use SecureMap for untrusted keys):', tone: 'bone' },
      { text: '  Map.new()  mut .insert(move k, move v)  .get_view(K)->Option<view V>', tone: 'stone' },
      { text: 'std.sys.Fs (in Host): read_text(str)  write_text(str, str)  exists(str)', tone: 'stone' },
    ],
    note: '`blood guide` ships offline inside the binary. Try topics like `packages`, `ffi`, `effects`, `bytes`, `concurrency`, `testing`, `ui`, or `perf`.',
  },
  {
    id: 'pkg-add',
    command: 'blood pkg add http',
    shortLabel: 'blood pkg add http',
    group: 'docs',
    ok: true,
    meta: 'packages',
    output: [
      { text: 'resolved pkg/http (0.0.30 std-bundled)', tone: 'muted' },
      { text: 'updated package.blood: added Dep { name: "http", ... }', tone: 'bone' },
      { text: 'updated package.lock (sha256 verified)', tone: 'stone' },
      { text: 'note: provide tls.awslc (allow_ffi) for real apps or tls.Unaudited for tests', tone: 'crimson' },
      { text: 'ok: run `blood map --sig \'http.*\'` to inspect public API', tone: 'ok' },
    ],
    note: 'Blood includes rich packages (`pkg/http`, `pkg/csv`, `pkg/sql`, `pkg/bsqlite`, `pkg/ui`, `pkg/regex`). Add a `Dep` instead of reimplementing.',
  },
]

const EXTRA_COMMANDS: Record<string, { ok: boolean; output: OutLine[]; note: string }> = {
  'blood --version': {
    ok: true,
    output: [{ text: 'blood 0.0.30 (std-store synced)', tone: 'bone' }],
    note: 'Version matches the paired `std-store` archive (`sysroot.k2`).',
  },
  'blood --help': {
    ok: true,
    output: [
      { text: 'usage: blood [--db DIR] [--json] [--frozen] VERB [ARGS...]', tone: 'stone' },
      { text: 'verbs: new  load  check  lint  test  build  run  bench  map  show  guide  pkg', tone: 'bone' },
      { text: 'run `blood VERB -h` or `blood --help-all` for full flags', tone: 'muted' },
    ],
    note: 'Every verb accepts `-h` for concise help. Piped stdout switches to compact format automatically.',
  },
  'blood guide': {
    ok: true,
    output: [
      { text: 'available offline guides:', tone: 'bone' },
      { text: '  std  packages  ffi  effects  bytes  concurrency  testing  ui  perf  style  naming', tone: 'stone' },
    ],
    note: 'Run `blood guide <topic>` to read any guide offline without network access.',
  },
  'blood map --sig': {
    ok: true,
    output: [
      { text: 'pub fn main() -> u8 needs { std.sys.Host }', tone: 'stone' },
      { text: 'pub fn greet(name: str) -> str', tone: 'stone' },
    ],
    note: '`blood map --sig` prints public signatures without reading whole source files.',
  },
  help: {
    ok: true,
    output: [
      { text: 'clickable commands above or type one of:', tone: 'muted' },
      ...CORE_COMMANDS.map((c) => ({ text: `  ${c.command}`, tone: 'stone' as const })),
      { text: '  blood --version   blood --help   blood map --sig   clear', tone: 'muted' },
    ],
    note: 'Use ArrowUp / ArrowDown for history, Tab to autocomplete.',
  },
}

interface HistoryEntry {
  id: number
  command: string
  ok: boolean
  output: OutLine[]
  note: string
}

const TONE_CLASS: Record<NonNullable<OutLine['tone']>, string> = {
  default: 'text-[#e3e1dd]',
  muted: 'text-[#757575]',
  ok: 'text-[#c9d6a3]',
  err: 'text-[#ff4057]',
  bone: 'text-[#d1bc8c]',
  stone: 'text-[#a8a195]',
  crimson: 'text-[#dc1f3a]',
}

function resolveCommand(raw: string): { ok: boolean; output: OutLine[]; note: string; matchedCoreId?: string } {
  const normalized = raw.trim().replace(/\s+/g, ' ')
  const core = CORE_COMMANDS.find((c) => c.command === normalized)
  if (core) {
    return { ok: core.ok, output: core.output, note: core.note, matchedCoreId: core.id }
  }
  const extra = EXTRA_COMMANDS[normalized]
  if (extra) {
    return extra
  }
  if (normalized.startsWith('blood ')) {
    const verb = normalized.split(' ')[1]
    return {
      ok: false,
      output: [
        { text: `error: command \`${normalized}\` is not modeled in this simulator`, tone: 'err' },
        { text: `hint: try one of the 9 preset commands above, or type \`help\` (got verb \`${verb}\`)`, tone: 'muted' },
      ],
      note: 'This sandbox models the core Blood 0.0.30 workflow commands. Click any preset pill or type `help` to see all supported commands.',
    }
  }
  return {
    ok: false,
    output: [
      { text: `sh: unknown command: ${normalized}`, tone: 'err' },
      { text: 'hint: Blood commands start with `blood` (type `help` to list)', tone: 'muted' },
    ],
    note: 'Commands in Blood always begin with `blood`. Try `blood new app` or `blood test`.',
  }
}

export function CliSim() {
  const [history, setHistory] = useState<HistoryEntry[]>([
    {
      id: 1,
      command: 'blood --version',
      ok: true,
      output: [{ text: 'blood 0.0.30 (std-store synced)', tone: 'bone' }],
      note: 'Click any command below or type directly into the prompt to explore the Blood 0.0.30 CLI workflow.',
    },
  ])
  const [input, setInput] = useState('')
  const [seenCore, setSeenCore] = useState<string[]>([])
  const [cmdHistory, setCmdHistory] = useState<string[]>(['blood --version'])
  const [histIdx, setHistIdx] = useState<number>(-1)
  const [copied, setCopied] = useState(false)
  const nextId = useRef(2)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [history])

  function execute(raw: string) {
    const trimmed = raw.trim()
    if (!trimmed) return
    if (trimmed === 'clear') {
      playTick()
      setHistory([])
      setInput('')
      setHistIdx(-1)
      return
    }

    const res = resolveCommand(trimmed)
    const entry: HistoryEntry = {
      id: nextId.current++,
      command: trimmed,
      ok: res.ok,
      output: res.output,
      note: res.note,
    }
    setHistory((prev) => [...prev, entry])
    setCmdHistory((prev) => [...prev, trimmed])
    setHistIdx(-1)
    setInput('')

    if (res.matchedCoreId) {
      setSeenCore((prev) => {
        if (prev.includes(res.matchedCoreId!)) {
          playTick()
          return prev
        }
        const next = [...prev, res.matchedCoreId!]
        if (next.length === CORE_COMMANDS.length) {
          playComplete()
        } else {
          playTick()
        }
        return next
      })
    } else if (res.ok) {
      playTick()
    } else {
      playError()
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault()
      execute(input)
      return
    }
    if (e.key === 'Tab') {
      e.preventDefault()
      const q = input.trim()
      if (!q) return
      const candidates = [
        ...CORE_COMMANDS.map((c) => c.command),
        ...Object.keys(EXTRA_COMMANDS),
      ]
      const match = candidates.find((c) => c.startsWith(q) && c !== q)
      if (match) {
        setInput(match)
        playTick()
      }
      return
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (cmdHistory.length === 0) return
      const next = histIdx === -1 ? cmdHistory.length - 1 : Math.max(0, histIdx - 1)
      setHistIdx(next)
      setInput(cmdHistory[next] ?? '')
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (histIdx === -1) return
      const next = histIdx + 1
      if (next >= cmdHistory.length) {
        setHistIdx(-1)
        setInput('')
      } else {
        setHistIdx(next)
        setInput(cmdHistory[next] ?? '')
      }
    }
  }

  function resetAll() {
    playTick()
    setHistory([
      {
        id: nextId.current++,
        command: 'blood --version',
        ok: true,
        output: [{ text: 'blood 0.0.30 (std-store synced)', tone: 'bone' }],
        note: 'Terminal cleared. Click a preset or type a Blood command to inspect its output.',
      },
    ])
    setInput('')
    setHistIdx(-1)
  }

  const lastEntry = history[history.length - 1]

  function copyLast() {
    if (!lastEntry) return
    void navigator.clipboard?.writeText(lastEntry.command)
    setCopied(true)
    playTick()
    window.setTimeout(() => setCopied(false), 1200)
  }

  const exploredPct = Math.round((seenCore.length / CORE_COMMANDS.length) * 100)

  return (
    <div className="border border-[#262626] bg-[#111110] text-[#e3e1dd]">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262626] bg-[#161615] px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <Terminal className="h-3.5 w-3.5 text-[#dc1f3a]" aria-hidden="true" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f2f2f2]">
            CLI Simulator
          </span>
          <span className="border border-[#262626] bg-[#0a0a0a] px-1.5 py-0.5 text-[10px] text-[#a8a195]">
            blood 0.0.30
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase tracking-[0.1em] text-[#757575]">
              {seenCore.length}/{CORE_COMMANDS.length} commands
            </span>
            <div className="h-1.5 w-20 bg-[#0a0a0a] border border-[#262626]">
              <div
                className="h-full bg-[#dc1f3a] transition-[width] duration-200"
                style={{ width: `${exploredPct}%` }}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={copyLast}
            disabled={!lastEntry}
            className="inline-flex items-center gap-1 border border-[#262626] bg-[#0a0a0a] px-2 py-1 text-[10px] uppercase tracking-[0.08em] text-[#a8a195] transition-colors hover:border-[#444440] hover:text-[#f2f2f2] disabled:opacity-40"
            title="Copy last command"
          >
            {copied ? <Check className="h-3 w-3 text-[#d1bc8c]" /> : <Copy className="h-3 w-3" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={resetAll}
            className="inline-flex items-center gap-1 border border-[#262626] bg-[#0a0a0a] px-2 py-1 text-[10px] uppercase tracking-[0.08em] text-[#a8a195] transition-colors hover:border-[#dc1f3a] hover:text-[#f2f2f2]"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>
      </div>

      {/* Preset command strip */}
      <div className="border-b border-[#262626] bg-[#0e0e0d] px-4 py-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[10px] uppercase tracking-[0.14em] text-[#757575]">
            Click a command or type below (Tab autocompletes)
          </span>
          {seenCore.length === CORE_COMMANDS.length && (
            <span className="blood-stamp-flat text-[10px] uppercase tracking-[0.08em]">
              All 9 explored
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CORE_COMMANDS.map((cmd) => {
            const visited = seenCore.includes(cmd.id)
            const active = lastEntry?.command === cmd.command
            return (
              <button
                key={cmd.id}
                type="button"
                onClick={() => execute(cmd.command)}
                className={`border px-2.5 py-1.5 text-left text-[11px] font-mono transition-colors ${
                  active
                    ? 'border-[#dc1f3a] bg-[#dc1f3a] text-[#090909] font-semibold'
                    : visited
                      ? 'border-[#444440] bg-[#161615] text-[#d1bc8c] hover:border-[#dc1f3a]'
                      : 'border-[#262626] bg-[#0a0a0a] text-[#e3e1dd] hover:border-[#dc1f3a] hover:text-[#ffffff]'
                }`}
              >
                <span className="mr-1.5 opacity-60">{visited ? '●' : '○'}</span>
                {cmd.shortLabel}
              </button>
            )
          })}
        </div>
      </div>

      {/* Terminal viewport */}
      <div
        ref={scrollRef}
        onClick={() => inputRef.current?.focus()}
        className="max-h-[300px] min-h-[220px] overflow-y-auto bg-[#0a0a0a] px-4 py-3 font-mono text-[12px] leading-[1.6] cursor-text"
      >
        {history.length === 0 && (
          <div className="text-[#757575]">
            Terminal cleared. Type `help` or click a command above.
          </div>
        )}
        {history.map((entry) => (
          <div key={entry.id} className="mb-3 last:mb-0">
            <div className="flex items-start gap-2">
              <span className="select-none text-[#dc1f3a] font-semibold">$</span>
              <span className="text-[#f2f2f2] font-medium break-all">{entry.command}</span>
              <span
                className={`ml-auto shrink-0 text-[10px] uppercase tracking-[0.08em] ${
                  entry.ok ? 'text-[#757575]' : 'text-[#ff4057]'
                }`}
              >
                {entry.ok ? 'exit 0' : 'exit 1'}
              </span>
            </div>
            <div className="mt-1 pl-4 border-l border-[#262626]">
              {entry.output.map((line, i) => (
                <div
                  key={i}
                  className={`whitespace-pre-wrap break-words ${TONE_CLASS[line.tone ?? 'default']}`}
                >
                  {line.text}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Input line */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          execute(input)
        }}
        className="flex items-center gap-2 border-t border-[#262626] bg-[#161615] px-4 py-2.5"
      >
        <span className="select-none text-[12px] font-semibold text-[#dc1f3a]">$</span>
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type e.g. blood test --trace (or help)"
          aria-label="Blood CLI command input"
          spellCheck={false}
          autoComplete="off"
          className="flex-1 bg-transparent font-mono text-[12px] text-[#f2f2f2] placeholder-[#6f6f6a] outline-none"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1 border border-[#444440] bg-[#0a0a0a] px-2.5 py-1 text-[10px] uppercase tracking-[0.1em] text-[#e3e1dd] transition-colors hover:border-[#dc1f3a] hover:bg-[#dc1f3a] hover:text-[#090909]"
        >
          Run
          <CornerDownLeft className="h-3 w-3" />
        </button>
      </form>

      {/* Contextual explanation strip */}
      {lastEntry && (
        <div className="border-t border-[#262626] bg-[#111110] px-4 py-3">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#dc1f3a]">
              Note
            </span>
            <p className="text-[12px] leading-relaxed text-[#a8a195]">{lastEntry.note}</p>
          </div>
        </div>
      )}
    </div>
  )
}
