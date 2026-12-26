/**
 * Hidden SVG filter definitions and fixed ink-grain overlay matching
 * blood-lang.org's editorial crimson stamp aesthetic.
 *
 * Mount once near the root of the app so `.blood-stamp` elements can
 * reference `filter: url(#bs-stamp-ink)`.
 */
export function BloodFilters() {
  return (
    <>
      <svg
        aria-hidden="true"
        focusable="false"
        width="0"
        height="0"
        style={{
          position: "fixed",
          width: 0,
          height: 0,
          overflow: "hidden",
          pointerEvents: "none",
        }}
      >
        <defs>
          <filter
            id="bs-stamp-ink"
            x="-8%"
            y="-18%"
            width="116%"
            height="136%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.045 0.09"
              numOctaves="3"
              seed="7"
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="2.6"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>
      <div className="blood-grain" aria-hidden="true" />
    </>
  );
}
