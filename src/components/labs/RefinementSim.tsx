import { useState } from 'react'
import { CheckCircle2, ShieldAlert, SlidersHorizontal } from 'lucide-react'
import { playComplete, playError, playTick } from '../../lib/sfx'
import { tokenizeBlood } from '../../lib/bloodSyntax'

type RefinedTypeId = 'month' | 'percent'

interface RefinedSpec {
  id: RefinedTypeId
  name: string
  base: string
  decl: string
  predicate: string
  min: number
  max: number
  presets: number[]
  guardExpr: string
}

const SPECS: RefinedSpec[] = [
  {
    id: 'month',
    name: 'Month',
    base: 'u8',
    decl: 'type Month = u8 where self >= 1 && self <= 12',
    predicate: 'self >= 1 && self <= 12',
    min: 1,
    max: 12,
    presets: [0, 1, 12, 13, 100, 101],
    guardExpr: 'n >= 1 && n <= 12',
  },
  {
    id: 'percent',
    name: 'Percent',
    base: 'u64',
    decl: 'type Percent = u64 where self <= 100',
    predicate: 'self <= 100',
    min: 0,
    max: 100,
    presets: [0, 1, 12, 13, 100, 101],
    guardExpr: 'n <= 100',
  },
]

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

export function RefinementSim() {
  const [typeId, setTypeId] = useState<RefinedTypeId>('month')
  const [rawInput, setRawInput] = useState<string>('13')
  const [isDynamic, setIsDynamic] = useState<boolean>(false)

  const spec = SPECS.find((s) => s.id === typeId)!
  const parsed = rawInput.trim() === '' ? NaN : Number(rawInput)
  const isInteger = Number.isInteger(parsed) && Number.isFinite(parsed)
  const isNegative = isInteger && parsed < 0
  const inRange = isInteger && parsed >= spec.min && parsed <= spec.max

  type VerdictKind = 'proven' | 'rejected' | 'dynamic' | 'invalid'
  let verdict: VerdictKind = 'invalid'
  if (!isInteger) {
    verdict = 'invalid'
  } else if (isDynamic) {
    verdict = 'dynamic'
  } else if (inRange) {
    verdict = 'proven'
  } else {
    verdict = 'rejected'
  }

  function pickType(id: RefinedTypeId) {
    playTick()
    setTypeId(id)
  }

  function pickPreset(val: number) {
    setRawInput(String(val))
    const ok = val >= spec.min && val <= spec.max
    if (isDynamic) playTick()
    else if (ok) playComplete()
    else playError()
  }

  function toggleDynamic() {
    const next = !isDynamic
    setIsDynamic(next)
    playTick()
  }

  const sampleCode = isDynamic
    ? [
        `pub fn parse_${spec.name.toLowerCase()}(n: ${spec.base}) -> Option<${spec.name}> {`,
        `    // unguarded ${spec.name}(n) -> type_mismatch`,
        `    ${spec.name}.check(n)  // returns .Some or .None`,
        '}',
      ].join('\n')
    : [
        spec.decl,
        `let v: ${spec.name} = ${spec.name}(${isInteger ? parsed : '?'})`,
      ].join('\n')

  const guardedCode = [
    `if ${spec.guardExpr} {`,
    `    let v = ${spec.name}(n)  // PROVEN on this path`,
    '}',
  ].join('\n')

  return (
    <div className="border border-[#262626] bg-[#111110] text-[#e3e1dd]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262626] bg-[#161615] px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#dc1f3a]" aria-hidden="true" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f2f2f2]">
            Refinement Type Prover
          </span>
        </div>
        <button
          type="button"
          onClick={toggleDynamic}
          className={`border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] transition-colors ${
            isDynamic
              ? 'border-[#d1bc8c] bg-[#1c1a14] text-[#d1bc8c]'
              : 'border-[#262626] bg-[#0a0a0a] text-[#a8a195] hover:border-[#444440] hover:text-[#f2f2f2]'
          }`}
        >
          {isDynamic ? 'dynamic runtime var n: ON' : 'dynamic runtime var n: OFF'}
        </button>
      </div>

      {/* Type selector */}
      <div className="grid grid-cols-1 border-b border-[#262626] bg-[#0e0e0d] sm:grid-cols-2">
        {SPECS.map((sp) => {
          const active = sp.id === typeId
          return (
            <button
              key={sp.id}
              type="button"
              onClick={() => pickType(sp.id)}
              className={`border-b border-[#262626] px-4 py-2.5 text-left transition-colors sm:border-b-0 sm:border-r last:border-r-0 last:border-b-0 ${
                active
                  ? 'bg-[#161615] text-[#f2f2f2] tab-underline'
                  : 'bg-[#0e0e0d] text-[#a8a195] hover:bg-[#141413] hover:text-[#e3e1dd]'
              }`}
            >
              <div className="font-mono text-[12px] font-semibold">{sp.name}</div>
              <div className="mt-0.5 font-mono text-[10px] text-[#757575]">{sp.decl}</div>
            </button>
          )
        })}
      </div>

      {/* Controls: numeric input + presets */}
      <div className="border-b border-[#262626] bg-[#0a0a0a] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2">
            <span className="text-[10px] uppercase tracking-[0.12em] text-[#757575]">
              {isDynamic ? 'Runtime value of n:' : 'Literal value:'}
            </span>
            <input
              type="number"
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              className="w-24 border border-[#444440] bg-[#111110] px-2.5 py-1 font-mono text-[13px] font-semibold text-[#f2f2f2] outline-none focus:border-[#dc1f3a]"
            />
          </label>
          <div className="flex flex-wrap items-center gap-1.5">
            {spec.presets.map((val) => {
              const selected = isInteger && parsed === val
              const ok = val >= spec.min && val <= spec.max
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => pickPreset(val)}
                  className={`border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                    selected
                      ? ok
                        ? 'border-[#d1bc8c] bg-[#d1bc8c] text-[#090909] font-semibold'
                        : 'border-[#dc1f3a] bg-[#dc1f3a] text-[#090909] font-semibold'
                      : 'border-[#262626] bg-[#111110] text-[#a8a195] hover:border-[#444440] hover:text-[#f2f2f2]'
                  }`}
                >
                  {val}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Main Verdict & Code Proof */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className="border-b border-[#262626] bg-[#0a0a0a] p-4 lg:col-span-7 lg:border-b-0 lg:border-r">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-[0.14em] text-[#757575]">
              Blood Code
            </span>
            <span className="text-[10px] text-[#757575]">
              valid range: [{spec.min} ..= {spec.max}]
            </span>
          </div>
          <pre
            className={`overflow-x-auto border p-3 font-mono text-[12px] leading-[1.65] ${
              verdict === 'rejected'
                ? 'border-[#dc1f3a] bg-[#1a0e10]'
                : verdict === 'dynamic'
                  ? 'border-[#5a4e36] bg-[#15130f]'
                  : 'border-[#262626] bg-[#0e0e0d]'
            }`}
          >
            <BloodCode code={sampleCode} />
          </pre>

          {/* Diagnostic output */}
          {verdict === 'proven' && (
            <div className="mt-3 border border-[#2c3322] bg-[#10120d] p-3 font-mono text-[11px] leading-relaxed text-[#c9d6a3]">
              ok: checker proved `{spec.predicate.replaceAll('self', String(parsed))}` at compile time.
              Zero runtime bounds check emitted!
            </div>
          )}

          {verdict === 'rejected' && (
            <div className="mt-3 border border-[#5e1621] bg-[#140a0c] p-3 font-mono text-[11px] leading-relaxed text-[#ff4057]">
              {isNegative
                ? `error[literal_out_of_range]: negative literal ${parsed} cannot fit unsigned ${spec.base}`
                : `error[contract_violation_static]: ${parsed} fails \`where ${spec.predicate}\` for \`${spec.name}\``}
              {'\n'}
              {`  allowed range: ${spec.min}..=${spec.max}`}
            </div>
          )}

          {verdict === 'dynamic' && (
            <div className="mt-3 border border-[#5a4e36] bg-[#14120c] p-3 font-mono text-[11px] leading-relaxed text-[#d1bc8c]">
              {`error[type_mismatch]: cannot prove \`${spec.predicate.replaceAll('self', 'n')}\` for unguarded runtime \`n: ${spec.base}\``}
              {'\n'}
              {`  fix 1: \`${spec.name}.check(n)\` -> Option<${spec.name}> (safe)`}
              {'\n'}
              {`  fix 2: guard with \`if ${spec.guardExpr}\` (path proof)`}
              {'\n'}
              {`  fix 3: \`${spec.name}(n)\` (traps at runtime if violated)`}
            </div>
          )}

          {verdict === 'invalid' && (
            <div className="mt-3 border border-[#262626] bg-[#111110] p-3 font-mono text-[11px] text-[#a8a195]">
              Enter an integer value to test the refinement constraint.
            </div>
          )}
        </div>

        {/* Right: Stamp verdict + runtime outcome / path proof */}
        <div className="flex flex-col justify-between bg-[#111110] p-4 lg:col-span-5">
          <div>
            <div className="text-[10px] uppercase tracking-[0.14em] text-[#757575]">
              Compiler Verdict
            </div>

            <div className="mt-2.5 min-h-[54px]">
              {verdict === 'proven' && (
                <div>
                  <span className="inline-flex items-center gap-1.5 border border-[#c9d6a3] bg-[#12160f] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#c9d6a3]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    PROVEN AT COMPILE TIME
                  </span>
                  <p className="mt-2 text-[11px] leading-relaxed text-[#a8a195]">
                    Literal `{parsed}` satisfies `{spec.predicate}`. Blood accepts it directly with
                    zero runtime check overhead.
                  </p>
                </div>
              )}

              {verdict === 'rejected' && (
                <div>
                  <span className="blood-stamp inline-flex items-center gap-1.5 text-[12px] uppercase tracking-[0.1em]">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    DOES NOT COMPILE
                  </span>
                  <p className="mt-2 text-[11px] leading-relaxed text-[#a8a195]">
                    Rejected before a binary is ever emitted. No bug can slip past `{spec.name}`
                    with `{parsed}`.
                  </p>
                </div>
              )}

              {verdict === 'dynamic' && (
                <div>
                  <span className="inline-flex items-center gap-1.5 border border-[#d1bc8c] bg-[#1c1a14] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#d1bc8c]">
                    REQUIRES {spec.name.toUpperCase()}.CHECK(n)
                  </span>
                  <div className="mt-2.5 border border-[#262626] bg-[#0a0a0a] p-2.5 font-mono text-[11px]">
                    <div className="text-[9px] uppercase tracking-[0.12em] text-[#757575]">
                      If n == {isInteger ? parsed : '?'} at runtime:
                    </div>
                    <div
                      className={`mt-1 text-[12px] font-semibold ${
                        inRange ? 'text-[#c9d6a3]' : 'text-[#ff4057]'
                      }`}
                    >
                      {spec.name}.check({isInteger ? parsed : '?'}) =&gt;{' '}
                      {inRange ? `.Some(${spec.name}(${parsed}))` : '.None'}
                    </div>
                  </div>
                </div>
              )}

              {verdict === 'invalid' && (
                <div className="text-[12px] text-[#757575]">Waiting for integer input.</div>
              )}
            </div>
          </div>

          {/* Path-sensitive guard callout */}
          <div className="mt-4 border-t border-[#262626] pt-3">
            <div className="mb-1.5 text-[10px] uppercase tracking-[0.12em] text-[#757575]">
              Path-sensitive proof (zero trap)
            </div>
            <pre className="overflow-x-auto border border-[#262626] bg-[#0a0a0a] p-2.5 font-mono text-[11px] leading-[1.55]">
              <BloodCode code={guardedCode} />
            </pre>
          </div>
        </div>
      </div>

      {/* Footer note */}
      <div className="border-t border-[#262626] bg-[#161615] px-4 py-2.5 text-[11px] leading-relaxed text-[#a8a195]">
        <span className="font-semibold text-[#dc1f3a]">Note:</span> Over unsigned bases (`u8`, `u64`),
        Blood proves `where` constraints statically for literals and `if`-guarded values. Outside
        that, use `{spec.name}.check(n)` for an `Option&lt;{spec.name}&gt;`.
      </div>
    </div>
  )
}
