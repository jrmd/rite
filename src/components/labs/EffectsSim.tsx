import { useState } from 'react'
import { CheckCircle2, Play, ShieldAlert } from 'lucide-react'
import { playComplete, playError, playTick } from '../../lib/sfx'
import { tokenizeBlood } from '../../lib/bloodSyntax'

type LayerMode = 'prod' | 'test' | 'unwired'

interface LayerConfig {
  id: LayerMode
  label: string
  subtitle: string
  provideCode: string
  fsProvider: string
  clockProvider: string
  compiles: boolean
  diagnostic: string
}

const LAYERS: LayerConfig[] = [
  {
    id: 'prod',
    label: 'Production',
    subtitle: 'provide { std.sys.Host }',
    provideCode: [
      'pub fn main() -> u8 {',
      '    provide { std.sys.Host } {',
      '        let bytes = save_note("notes/log.txt", body)?',
      '        0',
      '    }',
      '}',
    ].join('\n'),
    fsProvider: 'OS POSIX / real disk',
    clockProvider: 'OS monotonic + wall clock',
    compiles: true,
    diagnostic: 'ok: Host bundle supplies std.sys.Fs and std.sys.Clock',
  },
  {
    id: 'test',
    label: 'Unit Test',
    subtitle: 'MemFs + Clock.Fixed',
    provideCode: [
      'test "save_note writes timestamped line" {',
      '    provide { std.sys.MemFs, std.sys.Clock.Fixed } {',
      '        let bytes = save_note("notes/log.txt", body)?',
      '        assert(bytes > 0)',
      '    }',
      '}',
    ].join('\n'),
    fsProvider: 'std.sys.MemFs (in-memory)',
    clockProvider: 'std.sys.Clock.Fixed (1700000000)',
    compiles: true,
    diagnostic: 'ok: deterministic in-memory providers wired; 0 disk syscalls',
  },
  {
    id: 'unwired',
    label: 'Unwired',
    subtitle: 'missing provide',
    provideCode: [
      'pub fn main() -> u8 {',
      '    // Forgot `provide { ... }` at root!',
      '    let bytes = save_note("notes/log.txt", body)?',
      '    0',
      '}',
    ].join('\n'),
    fsProvider: 'MISSING',
    clockProvider: 'MISSING',
    compiles: false,
    diagnostic:
      'error[service_wiring]: call to `save_note` has no provider in scope\nerror[missing_provider]: required `std.sys.Fs` and `std.sys.Clock`\n  fix: wrap root call in `provide { std.sys.Host } { ... }` or add to `needs`',
  },
]

const BUSINESS_LOGIC = [
  '/// Untouched across Production, Unit Test, and Unwired:',
  'pub fn save_note(path: str, body: str) -> u64',
  '    needs { std.sys.Fs, std.sys.Clock }',
  '    fails { std.sys.IoError }',
  '{',
  '    let ts = std.sys.Clock.now_unix()',
  '    let line = "[$ts] $body\\n"',
  '    std.sys.write_text(path, line)?',
  '    line.len()',
  '}',
].join('\n')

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

interface RunLog {
  mode: LayerMode
  ok: boolean
  lines: string[]
}

export function EffectsSim() {
  const [layer, setLayer] = useState<LayerMode>('test')
  const [path, setPath] = useState<string>('notes/log.txt')
  const [body, setBody] = useState<string>('shipped zero-rc build')
  const [memFs, setMemFs] = useState<Record<string, string>>({})
  const [lastRun, setLastRun] = useState<RunLog | null>(null)

  const config = LAYERS.find((l) => l.id === layer)!

  function selectLayer(next: LayerMode) {
    setLayer(next)
    setLastRun(null)
    if (next === 'unwired') playError()
    else playTick()
  }

  function runSaveNote() {
    const cleanPath = path.trim() || 'notes/log.txt'
    const cleanBody = body.trim() || 'empty note'

    if (layer === 'unwired') {
      playError()
      setLastRun({
        mode: layer,
        ok: false,
        lines: [
          'REFUSED TO COMPILE: cannot execute `save_note`',
          'error[service_wiring]: missing provider for `std.sys.Fs`',
          'error[missing_provider]: missing provider for `std.sys.Clock`',
        ],
      })
      return
    }

    if (layer === 'test') {
      const ts = 1700000000
      const line = `[${ts}] ${cleanBody}\n`
      setMemFs((prev) => ({ ...prev, [cleanPath]: line }))
      playComplete()
      setLastRun({
        mode: layer,
        ok: true,
        lines: [
          `[Clock.Fixed] now_unix() -> ${ts} (deterministic)`,
          `[MemFs]       std.sys.write_text("${cleanPath}", ${line.length}B) -> Ok(())`,
          `return: ${line.length}u64 | disk syscalls: 0 | PASS (0.2ms)`,
        ],
      })
      return
    }

    const ts = Math.floor(Date.now() / 1000)
    const line = `[${ts}] ${cleanBody}\n`
    playComplete()
    setLastRun({
      mode: layer,
      ok: true,
      lines: [
        `[Host.Clock] now_unix() -> ${ts} (OS wall clock)`,
        `[Host.Fs]    std.sys.write_text("/app/${cleanPath}", ${line.length}B) -> Ok(())`,
        `return: ${line.length}u64 | durable write flushed to disk`,
      ],
    })
  }

  const memKeys = Object.keys(memFs)

  return (
    <div className="border border-[#262626] bg-[#111110] text-[#e3e1dd]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262626] bg-[#161615] px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="inline-block h-2 w-2 bg-[#dc1f3a]" aria-hidden="true" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f2f2f2]">
            Typed Effects &amp; `provide` Layer Wirer
          </span>
        </div>
        {config.compiles ? (
          <span className="inline-flex items-center gap-1 border border-[#444440] bg-[#0a0a0a] px-2 py-0.5 text-[10px] uppercase tracking-[0.1em] text-[#c9d6a3]">
            <CheckCircle2 className="h-3 w-3" />
            providers wired
          </span>
        ) : (
          <span className="blood-stamp-flat inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.08em]">
            <ShieldAlert className="h-3 w-3" />
            DOES NOT COMPILE
          </span>
        )}
      </div>

      {/* Layer toggle strip */}
      <div className="grid grid-cols-1 border-b border-[#262626] bg-[#0e0e0d] sm:grid-cols-3">
        {LAYERS.map((item) => {
          const active = item.id === layer
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectLayer(item.id)}
              className={`border-b border-[#262626] px-4 py-3 text-left transition-colors sm:border-b-0 sm:border-r last:border-r-0 last:border-b-0 ${
                active
                  ? 'bg-[#161615] text-[#f2f2f2] tab-underline'
                  : 'bg-[#0e0e0d] text-[#a8a195] hover:bg-[#141413] hover:text-[#e3e1dd]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold">{item.label}</span>
                <span
                  className={`text-[9px] uppercase tracking-[0.1em] ${
                    item.compiles ? 'text-[#757575]' : 'text-[#ff4057]'
                  }`}
                >
                  {item.compiles ? 'wired' : 'error'}
                </span>
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-[#757575]">{item.subtitle}</div>
            </button>
          )
        })}
      </div>

      {/* Side-by-side: Untouched Business Logic vs Swapped Layer */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className="border-b border-[#262626] bg-[#0a0a0a] p-4 lg:col-span-6 lg:border-b-0 lg:border-r">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#757575]">
              Business Logic (0 lines changed)
            </span>
            <span className="border border-[#262626] px-1.5 py-0.5 text-[9px] uppercase tracking-[0.1em] text-[#d1bc8c]">
              locked
            </span>
          </div>
          <pre className="overflow-x-auto border border-[#262626] bg-[#0e0e0d] p-3 font-mono text-[11.5px] leading-[1.65]">
            <BloodCode code={BUSINESS_LOGIC} />
          </pre>

          {/* Service binding readout */}
          <div className="mt-3 grid grid-cols-2 gap-2 text-[10px]">
            <div className="border border-[#262626] bg-[#111110] p-2">
              <div className="uppercase tracking-[0.1em] text-[#757575]">std.sys.Fs</div>
              <div
                className={`mt-1 font-mono text-[11px] ${
                  config.compiles ? 'text-[#d1bc8c]' : 'text-[#ff4057] font-semibold'
                }`}
              >
                {config.fsProvider}
              </div>
            </div>
            <div className="border border-[#262626] bg-[#111110] p-2">
              <div className="uppercase tracking-[0.1em] text-[#757575]">std.sys.Clock</div>
              <div
                className={`mt-1 font-mono text-[11px] ${
                  config.compiles ? 'text-[#d1bc8c]' : 'text-[#ff4057] font-semibold'
                }`}
              >
                {config.clockProvider}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between bg-[#0a0a0a] p-4 lg:col-span-6">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#757575]">
                Root Wiring (`provide` boundary)
              </span>
              <span className="text-[10px] text-[#a8a195]">{config.label}</span>
            </div>
            <pre
              className={`overflow-x-auto border p-3 font-mono text-[11.5px] leading-[1.65] ${
                config.compiles
                  ? 'border-[#262626] bg-[#0e0e0d]'
                  : 'border-[#dc1f3a] bg-[#1a0e10]'
              }`}
            >
              <BloodCode code={config.provideCode} />
            </pre>

            <div
              className={`mt-2.5 border px-3 py-2 font-mono text-[11px] whitespace-pre-wrap leading-relaxed ${
                config.compiles
                  ? 'border-[#2c3322] bg-[#10120d] text-[#c9d6a3]'
                  : 'border-[#5e1621] bg-[#140a0c] text-[#ff4057]'
              }`}
            >
              {config.diagnostic}
            </div>
          </div>

          {/* Inputs + Run */}
          <div className="mt-4 border-t border-[#262626] pt-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="block">
                <span className="text-[9px] uppercase tracking-[0.12em] text-[#757575]">
                  path: str
                </span>
                <input
                  type="text"
                  value={path}
                  onChange={(e) => setPath(e.target.value)}
                  className="mt-1 w-full border border-[#262626] bg-[#111110] px-2.5 py-1.5 font-mono text-[11px] text-[#f2f2f2] outline-none focus:border-[#dc1f3a]"
                />
              </label>
              <label className="block">
                <span className="text-[9px] uppercase tracking-[0.12em] text-[#757575]">
                  body: str
                </span>
                <input
                  type="text"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="mt-1 w-full border border-[#262626] bg-[#111110] px-2.5 py-1.5 font-mono text-[11px] text-[#f2f2f2] outline-none focus:border-[#dc1f3a]"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={runSaveNote}
              className={`mt-2.5 inline-flex w-full items-center justify-center gap-1.5 border px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] transition-colors ${
                config.compiles
                  ? 'border-[#dc1f3a] bg-[#dc1f3a] text-[#090909] hover:opacity-90'
                  : 'border-[#5e1621] bg-[#1a0e10] text-[#ff4057] hover:border-[#dc1f3a]'
              }`}
            >
              <Play className="h-3.5 w-3.5" />
              Run save_note
            </button>
          </div>
        </div>
      </div>

      {/* Live execution output */}
      <div className="border-t border-[#262626] bg-[#111110] px-4 py-3">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#757575]">
            Execution Output
          </span>
          {layer === 'test' && memKeys.length > 0 && (
            <span className="text-[10px] text-[#d1bc8c]">
              MemFs files: {memKeys.length}
            </span>
          )}
        </div>
        {lastRun ? (
          <div className="border border-[#262626] bg-[#0a0a0a] p-3 font-mono text-[11.5px] leading-[1.6]">
            {lastRun.lines.map((line, i) => (
              <div
                key={i}
                className={
                  lastRun.ok
                    ? i === lastRun.lines.length - 1
                      ? 'text-[#c9d6a3]'
                      : 'text-[#e3e1dd]'
                    : 'text-[#ff4057]'
                }
              >
                {line}
              </div>
            ))}
          </div>
        ) : (
          <div className="border border-dashed border-[#262626] bg-[#0a0a0a] px-3 py-2.5 text-[11px] text-[#757575]">
            Click &ldquo;Run save_note&rdquo; to execute the function under the current `provide` layer.
          </div>
        )}

        {layer === 'test' && memKeys.length > 0 && (
          <div className="mt-2.5 border border-[#262626] bg-[#0e0e0d] p-2.5">
            <div className="mb-1 text-[9px] uppercase tracking-[0.12em] text-[#757575]">
              In-Memory MemFs Snapshot
            </div>
            {memKeys.map((k) => (
              <div key={k} className="font-mono text-[11px] text-[#d1bc8c]">
                {k} =&gt; <span className="text-[#e3e1dd]">{JSON.stringify(memFs[k])}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
