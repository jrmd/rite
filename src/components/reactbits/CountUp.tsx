import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";

export interface CountUpProps {
  to: number;
  from?: number;
  duration?: number;
  delay?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  separator?: string;
  className?: string;
  animateOnView?: boolean;
}

function formatNumber(value: number, decimals: number, separator: string): string {
  const fixed = value.toFixed(decimals);
  if (!separator) return fixed;
  const [intPart, fracPart] = fixed.split(".");
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, separator);
  return fracPart !== undefined ? `${grouped}.${fracPart}` : grouped;
}

/**
 * Smooth tabular-nums animated counter for XP, lesson completion, and metrics.
 * Snaps immediately under `prefers-reduced-motion`.
 */
export function CountUp({
  to,
  from = 0,
  duration = 0.72,
  delay = 0,
  decimals = 0,
  prefix = "",
  suffix = "",
  separator = ",",
  className = "",
  animateOnView = true,
}: CountUpProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const spanRef = useRef<HTMLSpanElement>(null);
  const currentRef = useRef<number>(prefersReducedMotion ? to : from);
  const hasStartedRef = useRef(!animateOnView);
  const [inView, setInView] = useState(!animateOnView);
  const [displayValue, setDisplayValue] = useState<number>(
    prefersReducedMotion ? to : from,
  );

  useEffect(() => {
    if (!animateOnView || prefersReducedMotion || inView) return;
    const node = spanRef.current;
    if (!node) return;

    if (typeof IntersectionObserver === "undefined") {
      hasStartedRef.current = true;
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          hasStartedRef.current = true;
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [animateOnView, inView, prefersReducedMotion]);

  useEffect(() => {
    if (prefersReducedMotion) {
      currentRef.current = to;
      setDisplayValue(to);
      return;
    }

    if (animateOnView && !inView) return;

    const startValue = hasStartedRef.current ? currentRef.current : from;
    const delta = to - startValue;
    if (Math.abs(delta) < 1e-6) {
      currentRef.current = to;
      setDisplayValue(to);
      return;
    }

    let rafId: number | null = null;
    let delayTimer: number | null = null;
    const durationMs = Math.max(120, duration * 1000);

    const startAnimation = () => {
      const startTime = performance.now();
      const step = (now: number) => {
        const progress = Math.min(1, (now - startTime) / durationMs);
        // Smooth ease-out cubic curve
        const eased = 1 - Math.pow(1 - progress, 3);
        const value = startValue + delta * eased;
        currentRef.current = value;
        setDisplayValue(value);

        if (progress < 1) {
          rafId = requestAnimationFrame(step);
        } else {
          currentRef.current = to;
          setDisplayValue(to);
          rafId = null;
        }
      };
      rafId = requestAnimationFrame(step);
    };

    if (delay > 0) {
      delayTimer = window.setTimeout(startAnimation, delay * 1000);
    } else {
      startAnimation();
    }

    return () => {
      if (delayTimer !== null) window.clearTimeout(delayTimer);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [animateOnView, delay, duration, from, inView, prefersReducedMotion, to]);

  return (
    <span ref={spanRef} className={`tabular-nums ${className}`}>
      {prefix}
      {formatNumber(prefersReducedMotion ? to : displayValue, decimals, separator)}
      {suffix}
    </span>
  );
}
