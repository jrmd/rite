import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";

export type DecryptedTextTrigger = "mount" | "hover" | "view" | "mount+hover";

export interface DecryptedTextProps {
  text: string;
  className?: string;
  duration?: number;
  characters?: string;
  animateOn?: DecryptedTextTrigger;
  preserveSpaces?: boolean;
}

const DEFAULT_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/_#+-=*<>:[]";

/**
 * Monospace ASCII cipher scramble reveal that settles swiftly (default 440ms).
 * Renders the final readable text immediately under `prefers-reduced-motion`.
 */
export function DecryptedText({
  text,
  className = "",
  duration = 440,
  characters = DEFAULT_CHARS,
  animateOn = "mount",
  preserveSpaces = true,
}: DecryptedTextProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const spanRef = useRef<HTMLSpanElement>(null);
  const rafRef = useRef<number | null>(null);
  const hasViewedRef = useRef(false);
  const [display, setDisplay] = useState(text);
  const [scrambling, setScrambling] = useState(false);

  const stop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const runScramble = useCallback(() => {
    if (prefersReducedMotion || text.length === 0) {
      setDisplay(text);
      setScrambling(false);
      return;
    }

    stop();
    const settledDuration = Math.max(180, duration);
    const startTime = performance.now();
    const charPoolLength = characters.length;
    let lastTick = 0;
    setScrambling(true);

    const frame = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / settledDuration);

      if (progress >= 1) {
        setDisplay(text);
        setScrambling(false);
        rafRef.current = null;
        return;
      }

      // Throttle glyph updates slightly (~32ms) so characters stay legible.
      if (now - lastTick >= 30) {
        lastTick = now;
        const lockedCount = Math.floor(progress * text.length);
        let next = "";
        for (let i = 0; i < text.length; i += 1) {
          const target = text[i];
          if (i < lockedCount || (preserveSpaces && /\s/.test(target))) {
            next += target;
          } else {
            const idx = Math.floor(Math.random() * charPoolLength);
            next += characters[idx];
          }
        }
        setDisplay(next);
      }

      rafRef.current = requestAnimationFrame(frame);
    };

    rafRef.current = requestAnimationFrame(frame);
  }, [characters, duration, prefersReducedMotion, preserveSpaces, stop, text]);

  useEffect(() => {
    if (prefersReducedMotion) {
      stop();
      setDisplay(text);
      setScrambling(false);
      return;
    }

    if (animateOn === "mount" || animateOn === "mount+hover") {
      runScramble();
    } else {
      setDisplay(text);
    }

    return stop;
  }, [animateOn, prefersReducedMotion, runScramble, stop, text]);

  useEffect(() => {
    if (animateOn !== "view" || prefersReducedMotion) return;
    const node = spanRef.current;
    if (!node) return;

    if (typeof IntersectionObserver === "undefined") {
      runScramble();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && !hasViewedRef.current) {
          hasViewedRef.current = true;
          runScramble();
          observer.disconnect();
        }
      },
      { threshold: 0.1 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [animateOn, prefersReducedMotion, runScramble]);

  const handleMouseEnter = useCallback(() => {
    if (animateOn === "hover" || animateOn === "mount+hover") {
      runScramble();
    }
  }, [animateOn, runScramble]);

  return (
    <span
      ref={spanRef}
      onMouseEnter={handleMouseEnter}
      aria-label={scrambling ? text : undefined}
      className={className}
    >
      {prefersReducedMotion ? text : display}
    </span>
  );
}
