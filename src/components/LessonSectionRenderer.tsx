import type { ReactNode } from 'react'
import { AlertTriangle, Compass, Info, Sparkles } from 'lucide-react'
import type { LabId, LessonSection } from '../types/curriculum'
import { CodeBlock } from './CodeBlock'
import { playTick } from '../lib/sfx'

interface LessonSectionRendererProps {
  section: LessonSection
  renderLab: (labId: LabId) => ReactNode
  onOpenPlayground?: (code: string) => void
}

function renderRichText(text: string): ReactNode[] {
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g)
  return tokens.map((token, idx) => {
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 bg-[#161615] text-[#d1bc8c] text-[0.91em] border border-[#262626] rounded-[2px]"
        >
          {token.slice(1, -1)}
        </code>
      )
    }
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#f2f2f2]">
          {token.slice(2, -2)}
        </strong>
      )
    }
    return <span key={idx}>{token}</span>
  })
}

export function LessonSectionRenderer({
  section,
  renderLab,
  onOpenPlayground,
}: LessonSectionRendererProps) {
  switch (section.kind) {
    case 'prose':
      return (
        <section className="space-y-4">
          <h2 className="text-[19px] sm:text-[21px] font-semibold text-[#f2f2f2] tracking-[-0.015em] leading-[1.25]">
            {section.heading}
          </h2>
          <div className="space-y-3.5 max-w-[74ch]">
            {section.body.map((paragraph, idx) => (
              <p
                key={idx}
                className="text-[14px] leading-[1.72] text-[#e3e1dd]"
              >
                {renderRichText(paragraph)}
              </p>
            ))}
          </div>
        </section>
      )

    case 'callout': {
      const meta =
        section.tone === 'warning'
          ? {
              border: 'border-l-[#dc1f3a]',
              labelColor: 'text-[#ff4057]',
              label: 'Watch out',
              Icon: AlertTriangle,
            }
          : section.tone === 'mental-model'
            ? {
                border: 'border-l-[#dc1f3a]',
                labelColor: 'text-[#dc1f3a]',
                label: 'Mental model',
                Icon: Compass,
              }
            : {
                border: 'border-l-[#d1bc8c]',
                labelColor: 'text-[#d1bc8c]',
                label: 'Tip',
                Icon: Info,
              }
      const CalloutIcon = meta.Icon

      return (
        <aside
          className={`border-l-2 ${meta.border} bg-[#111110] pl-5 pr-5 py-4 space-y-2`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <CalloutIcon className={`w-3.5 h-3.5 ${meta.labelColor} shrink-0`} />
            <span
              className={`text-[11px] font-mono uppercase tracking-[0.12em] ${meta.labelColor}`}
            >
              {meta.label}
            </span>
            <span className="text-[#444440]">/</span>
            <h3 className="text-[13px] font-semibold text-[#f2f2f2]">
              {section.title}
            </h3>
          </div>
          <p className="text-[13.5px] leading-[1.68] text-[#e3e1dd] max-w-[72ch]">
            {renderRichText(section.body)}
          </p>
        </aside>
      )
    }

    case 'code':
      return (
        <section className="space-y-3">
          <h3 className="text-[15px] font-semibold text-[#f2f2f2]">
            {section.title}
          </h3>
          <CodeBlock
            code={section.code}
            filename={section.filename}
            highlights={section.highlights}
            verify={section.verify}
            onOpenPlayground={onOpenPlayground}
          />
          {section.caption && (
            <p className="text-[12.5px] leading-[1.6] text-[#a2a2a2] max-w-[74ch]">
              {renderRichText(section.caption)}
            </p>
          )}
        </section>
      )

    case 'compare':
      return (
        <section className="space-y-3">
          <h3 className="text-[15px] font-semibold text-[#f2f2f2]">
            {section.title}
          </h3>
          <div className="grid grid-cols-1 lg:grid-cols-2 border border-[#262626] divide-y lg:divide-y-0 lg:divide-x divide-[#262626] bg-[#111110]">
            <div className="min-w-0">
              <div className="flex items-center gap-2 px-3.5 py-2 bg-[#161615] border-b border-[#262626]">
                <span className="w-1.5 h-1.5 bg-[#dc1f3a] shrink-0" />
                <span className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#ff4057]">
                  {section.avoidLabel}
                </span>
              </div>
              <CodeBlock
                code={section.avoid}
                showLineNumbers={false}
                hideHeader
                className="border-0"
              />
            </div>

            <div className="min-w-0">
              <div className="flex items-center justify-between gap-2 px-3.5 py-2 bg-[#161615] border-b border-[#262626]">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-[#d1bc8c] shrink-0" />
                  <span className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#d1bc8c]">
                    {section.preferLabel}
                  </span>
                </div>
                {onOpenPlayground && (
                  <button
                    type="button"
                    onClick={() => {
                      playTick()
                      onOpenPlayground(section.prefer)
                    }}
                    className="text-[11px] font-mono text-[#a8a195] hover:text-[#f2f2f2] transition-colors cursor-pointer"
                  >
                    Try it
                  </button>
                )}
              </div>
              <CodeBlock
                code={section.prefer}
                showLineNumbers={false}
                hideHeader
                className="border-0"
              />
            </div>
          </div>
          <p className="text-[12.5px] leading-[1.6] text-[#a2a2a2] max-w-[74ch]">
            {renderRichText(section.note)}
          </p>
        </section>
      )

    case 'steps':
      return (
        <section className="space-y-3">
          <h3 className="text-[15px] font-semibold text-[#f2f2f2]">
            {section.title}
          </h3>
          <ol className="border-t border-b border-[#262626] divide-y divide-[#262626]">
            {section.items.map((item, idx) => (
              <li
                key={idx}
                className="py-4 grid grid-cols-1 sm:grid-cols-[44px_1fr] gap-2 sm:gap-4"
              >
                <span className="font-mono text-[12px] text-[#dc1f3a] tabular-nums pt-0.5">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div className="space-y-2.5 min-w-0">
                  <h4 className="text-[14px] font-semibold text-[#f2f2f2]">
                    {item.label}
                  </h4>
                  <p className="text-[13.5px] leading-[1.65] text-[#e3e1dd] max-w-[70ch]">
                    {renderRichText(item.detail)}
                  </p>
                  {item.code && (
                    <CodeBlock
                      code={item.code}
                      showLineNumbers={false}
                      onOpenPlayground={onOpenPlayground}
                    />
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )

    case 'table':
      return (
        <section className="space-y-3">
          <h3 className="text-[15px] font-semibold text-[#f2f2f2]">
            {section.title}
          </h3>
          <div className="overflow-x-auto border-t border-b border-[#262626]">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-[#161615] border-b border-[#262626]">
                  {section.headers.map((header, idx) => (
                    <th
                      key={idx}
                      className="px-3.5 py-2.5 font-mono text-[11px] uppercase tracking-[0.1em] text-[#a8a195] font-medium whitespace-nowrap"
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262626] bg-[#111110]">
                {section.rows.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className="hover:bg-[#161615]/70 transition-colors"
                  >
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={`px-3.5 py-2.5 align-top leading-[1.55] ${
                          cIdx === 0 ? 'text-[#f2f2f2]' : 'text-[#e3e1dd]'
                        }`}
                      >
                        {renderRichText(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )

    case 'lab':
      return (
        <section className="space-y-3 pt-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-[#dc1f3a]" />
              <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#dc1f3a]">
                Interactive lab
              </span>
            </div>
            <h3 className="text-[17px] font-semibold text-[#f2f2f2]">
              {section.title}
            </h3>
            {section.caption && (
              <p className="text-[13px] leading-[1.6] text-[#a2a2a2] max-w-[74ch]">
                {renderRichText(section.caption)}
              </p>
            )}
          </div>
          <div>{renderLab(section.labId)}</div>
        </section>
      )
  }
}
