import { useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { CHEATSHEET, DIAGNOSTICS, PKG_DIRECTORY, RUST_VS_BLOOD } from '../data'
import { CodeBlock } from './CodeBlock'
import { BloodEditor } from './BloodEditor'
import { LAB_CATALOG, LabStage } from './LabStage'
import type { LabId } from '../types/curriculum'
import { playTick } from '../lib/sfx'

export type ReferenceTab = 'cheatsheet' | 'diagnostics' | 'rust' | 'packages' | 'labs' | 'playground'

const PLAYGROUND_STARTER = `namespace sandbox.demo

@derive(Copy, Eq, Show)
pub struct Vec2 {
    x: f32
    y: f32
}

// Try introducing mistakes like "let mut", "::", "as", or "Some(x)"
// to watch the live Blood 0.0.30 pitfall linter catch them.
pub fn sum_to(n: u64) -> u64 {
    loop (i: u64 = 0, acc: u64 = 0) {
        if i > n { break acc }
        continue(i + 1, acc + i)
    }
}

pub fn describe(opt: Option<u64>) -> str {
    if opt is .Some(v) {
        "value is $v"
    } else {
        "empty"
    }
}

test "sandbox" {
    assert sum_to(10) == 55
    assert describe(.Some(42)) == "value is 42"
}
`

interface ReferenceViewProps {
  initialTab?: ReferenceTab
  initialDiagQuery?: string
  initialPlaygroundCode?: string | null
  initialLab?: LabId | null
}

export function ReferenceView({
  initialTab = 'cheatsheet',
  initialDiagQuery = '',
  initialPlaygroundCode = null,
  initialLab = null,
}: ReferenceViewProps) {
  const [tab, setTab] = useState<ReferenceTab>(initialTab)
  const [search, setSearch] = useState(initialDiagQuery)
  const [cheatCat, setCheatCat] = useState<string>('all')
  const [diagCat, setDiagCat] = useState<string>('all')
  const [playgroundCode, setPlaygroundCode] = useState(initialPlaygroundCode ?? PLAYGROUND_STARTER)
  const [activeLab, setActiveLab] = useState<LabId>(initialLab ?? 'blood-game')

  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])

  useEffect(() => {
    if (initialDiagQuery) setSearch(initialDiagQuery)
  }, [initialDiagQuery])

  useEffect(() => {
    if (initialPlaygroundCode) setPlaygroundCode(initialPlaygroundCode)
  }, [initialPlaygroundCode])

  useEffect(() => {
    if (initialLab) setActiveLab(initialLab)
  }, [initialLab])

  const filteredCheats = useMemo(() => {
    const q = search.trim().toLowerCase()
    return CHEATSHEET.filter((c) => {
      if (cheatCat !== 'all' && c.category !== cheatCat) return false
      if (!q) return true
      return `${c.topic} ${c.write} ${c.not} ${c.note} ${c.category}`.toLowerCase().includes(q)
    })
  }, [search, cheatCat])

  const filteredDiags = useMemo(() => {
    const q = search.trim().toLowerCase()
    return DIAGNOSTICS.filter((d) => {
      if (diagCat !== 'all' && d.category !== diagCat) return false
      if (!q) return true
      return `${d.code} ${d.meaning} ${d.fix} ${d.category} ${d.example ?? ''}`.toLowerCase().includes(q)
    })
  }, [search, diagCat])

  const tabs: { id: ReferenceTab; label: string }[] = [
    { id: 'cheatsheet', label: 'Cheatsheet' },
    { id: 'diagnostics', label: 'Error decoder' },
    { id: 'labs', label: 'Interactive labs' },
    { id: 'playground', label: 'Lint playground' },
    { id: 'rust', label: 'Rust vs Blood' },
    { id: 'packages', label: 'Packages' },
  ]

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 md:px-8">
      <header className="mb-8 border-b border-[#262626] pb-6">
        <h1 className="font-wordmark text-[clamp(2.5rem,6vw,4rem)] text-[#f2f2f2]">
          Field reference
        </h1>
        <p className="mt-2 max-w-[62ch] text-[15px] text-[#a2a2a2]">
          Offline Blood 0.0.30 syntax rules, compiler diagnostics, first-party packages, and live browser labs.
        </p>

        <nav className="mt-7 flex flex-wrap gap-x-6 gap-y-2 border-b border-[#262626]" aria-label="Reference sections">
          {tabs.map((t) => {
            const active = tab === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  playTick()
                  setTab(t.id)
                }}
                className={`pb-3 text-[14px] transition-colors ${
                  active
                    ? 'tab-underline font-medium text-[#f2f2f2]'
                    : 'text-[#8a8a8a] hover:text-[#f2f2f2]'
                }`}
              >
                {t.label}
              </button>
            )
          })}
        </nav>
      </header>

      {(tab === 'cheatsheet' || tab === 'diagnostics') && (
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="relative w-full md:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#757575]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tab === 'cheatsheet' ? 'Filter syntax rules...' : 'Filter diagnostic codes...'}
              className="w-full border border-[#262626] bg-[#111110] py-2 pl-9 pr-3 text-[14px] text-[#f2f2f2] placeholder:text-[#6f6f6a] focus:border-[#dc1f3a] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-2 text-[13px]" role="tablist">
            {(tab === 'cheatsheet'
              ? ['all', 'syntax', 'ownership', 'effects', 'stdlib', 'cli', 'wasm', 'ui']
              : ['all', 'ownership', 'effects', 'syntax', 'types', 'runtime', 'lint']
            ).map((cat) => {
              const current = tab === 'cheatsheet' ? cheatCat : diagCat
              const active = current === cat
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    playTick()
                    if (tab === 'cheatsheet') setCheatCat(cat)
                    else setDiagCat(cat)
                  }}
                  className={`pb-1 transition-colors ${
                    active ? 'border-b border-[#dc1f3a] text-[#f2f2f2]' : 'text-[#8a8a8a] hover:text-[#d1bc8c]'
                  }`}
                >
                  {cat}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {tab === 'cheatsheet' && (
        <div className="overflow-x-auto border-t border-[#262626]">
          <table className="w-full border-collapse text-left text-[14px]">
            <thead>
              <tr className="border-b border-[#262626] text-[13px] text-[#8a8a8a]">
                <th className="py-3 pr-4 font-medium">Topic</th>
                <th className="py-3 pr-4 font-medium">Write</th>
                <th className="py-3 pr-4 font-medium">Avoid</th>
                <th className="py-3 font-medium">Note</th>
              </tr>
            </thead>
            <tbody>
              {filteredCheats.map((row) => (
                <tr key={`${row.category}-${row.topic}`} className="border-b border-[#1c1c1a] align-top">
                  <td className="py-3.5 pr-4 font-medium text-[#f2f2f2]">{row.topic}</td>
                  <td className="py-3.5 pr-4 font-mono text-[13px] text-[#d1bc8c]">{row.write}</td>
                  <td className="py-3.5 pr-4 font-mono text-[13px] text-[#ff4057]/85 line-through decoration-[#dc1f3a]/50">
                    {row.not}
                  </td>
                  <td className="py-3.5 text-[13px] text-[#a2a2a2]">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredCheats.length === 0 && (
            <p className="py-10 text-center text-[14px] text-[#8a8a8a]">No cheatsheet entries match "{search}".</p>
          )}
        </div>
      )}

      {tab === 'diagnostics' && (
        <div className="divide-y divide-[#262626] border-t border-[#262626]">
          {filteredDiags.map((diag) => (
            <article key={diag.code} className="grid gap-4 py-6 md:grid-cols-12">
              <div className="min-w-0 md:col-span-4">
                <h2 className="break-words font-mono text-[15px] font-semibold text-[#dc1f3a]">{diag.code}</h2>
                <p className="mt-1 text-[13px] text-[#8a8a8a]">{diag.category}</p>
              </div>
              <div className="min-w-0 space-y-2 md:col-span-8">
                <p className="break-words text-[14px] text-[#f2f2f2]">{diag.meaning}</p>
                <p className="break-words text-[14px] text-[#a2a2a2]">Fix: {diag.fix}</p>
                {diag.example && (
                  <div className="min-w-0 pt-2">
                    <CodeBlock code={diag.example} filename="example.blood" />
                  </div>
                )}
              </div>
            </article>
          ))}
          {filteredDiags.length === 0 && (
            <p className="py-10 text-center text-[14px] text-[#8a8a8a]">No diagnostic codes match "{search}".</p>
          )}
        </div>
      )}

      {tab === 'labs' && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-x-5 gap-y-2 border-b border-[#262626] pb-4" role="tablist">
            {LAB_CATALOG.map((lab) => {
              const active = activeLab === lab.id
              return (
                <button
                  key={lab.id}
                  type="button"
                  onClick={() => {
                    playTick()
                    setActiveLab(lab.id)
                  }}
                  className={`pb-1 text-[13px] transition-colors ${
                    active ? 'border-b-2 border-[#dc1f3a] font-medium text-[#f2f2f2]' : 'text-[#8a8a8a] hover:text-[#f2f2f2]'
                  }`}
                >
                  {lab.title}
                </button>
              )
            })}
          </div>
          <div className="space-y-2">
            <h2 className="text-[18px] font-semibold text-[#f2f2f2]">
              {LAB_CATALOG.find((l) => l.id === activeLab)?.title}
            </h2>
            <p className="text-[14px] text-[#a2a2a2]">
              {LAB_CATALOG.find((l) => l.id === activeLab)?.summary}
            </p>
          </div>
          <LabStage labId={activeLab} />
        </div>
      )}

      {tab === 'playground' && (
        <div className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-[18px] font-semibold text-[#f2f2f2]">Blood 0.0.30 pitfall linter</h2>
            <p className="max-w-[65ch] text-[14px] text-[#a2a2a2]">
              Write or paste Blood code below to catch common mistakes from Rust, TypeScript, or older Blood versions in real time. Copy clean snippets straight into a project with{' '}
              <code className="bg-[#1c1c1a] px-1.5 py-0.5 text-[0.92em] text-[#d1bc8c]">
                blood test
              </code>
              .
            </p>
          </div>
          <BloodEditor
            value={playgroundCode}
            onChange={setPlaygroundCode}
            onReset={() => setPlaygroundCode(PLAYGROUND_STARTER)}
            label="playground.blood"
            minHeight={360}
          />
        </div>
      )}

      {tab === 'rust' && (
        <div className="divide-y divide-[#262626] border-t border-[#262626]">
          {RUST_VS_BLOOD.map((item) => (
            <section key={item.title} className="space-y-4 py-8">
              <div>
                <h2 className="text-[18px] font-semibold text-[#f2f2f2]">{item.title}</h2>
                <p className="mt-1 text-[14px] text-[#a2a2a2]">{item.note}</p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <CodeBlock code={item.rust} filename="Rust" />
                <CodeBlock code={item.blood} filename="Blood 0.0.30" verify />
              </div>
            </section>
          ))}
        </div>
      )}

      {tab === 'packages' && (
        <div className="space-y-10">
          <p className="max-w-[65ch] text-[14px] text-[#a2a2a2]">
            Add any first-party package with{' '}
            <code className="bg-[#1c1c1a] px-1.5 py-0.5 text-[0.92em] text-[#d1bc8c]">
              blood pkg add &lt;name&gt;
            </code>
            . Cryptography and TLS packages are pre-alpha and unaudited: do not use them in production.
          </p>
          <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
            {PKG_DIRECTORY.map((group) => (
              <section key={group.category} className="border-t border-[#262626] pt-4">
                <h2 className="text-[15px] font-semibold text-[#f2f2f2]">{group.category}</h2>
                <ul className="mt-3 divide-y divide-[#1a1a18] text-[13px]">
                  {group.packages.map((pkg) => (
                    <li key={pkg.name} className="grid grid-cols-12 gap-3 py-2">
                      <span className="col-span-4 font-mono text-[#d1bc8c]">{pkg.name}</span>
                      <span className="col-span-8 text-[#a2a2a2]">{pkg.desc}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
