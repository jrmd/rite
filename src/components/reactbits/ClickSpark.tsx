import { useCallback, useEffect, useRef, useState } from "react";
import type { MouseEvent, ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

export interface ClickSparkProps {
  children: ReactNode;
  className?: string;
  color?: string;
  sparkCount?: number;
  radius?: number;
  duration?: number;
  disabled?: boolean;
}

interface SparkBurst {
  id: number;
  x: number;
  y: number;
}

const SPARK_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Wraps children and emits a crisp 8-ray crimson ink spark burst at the click
 * location. Automatically cleans up bursts and skips animation under
 * `prefers-reduced-motion`.
 */
export function ClickSpark({
  children,
  className = "",
  color = "#dc1f3a",
  sparkCount = 8,
  radius = 22,
  duration = 380,
  disabled = false,
}: ClickSparkProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const containerRef = useRef<HTMLDivElement>(null);
  const nextIdRef = useRef(0);
  const timersRef = useRef<Map<number, number>>(new Map());
  const [bursts, setBursts] = useState<SparkBurst[]>([]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  const handleClick = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      if (disabled || prefersReducedMotion || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const id = nextIdRef.current;
      nextIdRef.current += 1;

      setBursts((prev) => [...prev, { id, x, y }]);

      const timerId = window.setTimeout(() => {
        timersRef.current.delete(id);
        setBursts((prev) => prev.filter((burst) => burst.id !== id));
      }, duration + 40);

      timersRef.current.set(id, timerId);
    },
    [disabled, duration, prefersReducedMotion],
  );

  const svgSize = radius * 2 + 12;
  const center = svgSize / 2;
  const durationSec = duration / 1000;

  return (
    <div
      ref={containerRef}
      onClick={handleClick}
      className={`relative inline-block ${className}`}
    >
      {children}
      {bursts.map((burst) => (
        <svg
          key={burst.id}
          aria-hidden="true"
          width={svgSize}
          height={svgSize}
          viewBox={`0 0 ${svgSize} ${svgSize}`}
          className="pointer-events-none absolute z-50 overflow-visible"
          style={{
            left: burst.x - center,
            top: burst.y - center,
          }}
        >
          {Array.from({ length: sparkCount }, (_, idx) => {
            const angle = (idx / sparkCount) * 360;
            const rayLength = idx % 2 === 0 ? 7.5 : 5;
            return (
              <g key={idx} transform={`translate(${center} ${center}) rotate(${angle})`}>
                <motion.line
                  x1={0}
                  y1={0}
                  x2={rayLength}
                  y2={0}
                  stroke={color}
                  strokeWidth={idx % 2 === 0 ? 1.75 : 1.25}
                  strokeLinecap="square"
                  initial={{ x: 4, scaleX: 1, opacity: 1 }}
                  animate={{ x: radius - rayLength * 0.5, scaleX: 0.18, opacity: 0 }}
                  transition={{ duration: durationSec, ease: SPARK_EASE }}
                  style={{ transformOrigin: "left center", transformBox: "fill-box" }}
                />
              </g>
            );
          })}
        </svg>
      ))}
    </div>
  );
}
