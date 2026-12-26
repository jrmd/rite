interface BloodMarkProps {
  size?: number
  className?: string
  title?: string
}

/**
 * Custom Nano Banana Rite emblem (crimson halftone droplet + diamond/chevron
 * seal ring) blended cleanly onto the #0a0a0a obsidian canvas.
 */
export function BloodMark({ size = 24, className = '', title = 'Rite' }: BloodMarkProps) {
  const clamped = Math.max(16, Math.min(160, size))
  return (
    <img
      src="/images/rite-logo.jpg"
      width={clamped}
      height={clamped}
      alt={title}
      draggable={false}
      style={{
        mixBlendMode: 'screen',
        WebkitMaskImage: 'radial-gradient(circle, #000 56%, transparent 72%)',
        maskImage: 'radial-gradient(circle, #000 56%, transparent 72%)',
      }}
      className={`inline-block shrink-0 select-none rounded-full object-contain ${className}`}
    />
  )
}

interface BloodWordmarkProps {
  size?: number
  subtitle?: string
  className?: string
}

export function BloodWordmark({ size = 28, subtitle, className = '' }: BloodWordmarkProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <BloodMark size={size} />
      <span className="inline-flex flex-col leading-none">
        <span
          className="font-wordmark text-[#f2f2f2] uppercase"
          style={{ fontSize: Math.max(18, Math.round(size * 1.15)) }}
        >
          RITE
        </span>
        {subtitle && (
          <span className="text-[11px] font-mono tracking-[0.06em] text-[#a2a2a2] mt-0.5">
            {subtitle}
          </span>
        )}
      </span>
    </span>
  )
}
