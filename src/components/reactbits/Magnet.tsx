import { useCallback, useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";

export interface MagnetProps {
  children: ReactNode;
  className?: string;
  maxOffset?: number;
  padding?: number;
  strength?: number;
  disabled?: boolean;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Subtle magnetic pull wrapper (capped at `maxOffset`, default 6px) for primary
 * CTA buttons. Disabled automatically under `prefers-reduced-motion`.
 */
export function Magnet({
  children,
  className = "",
  maxOffset = 6,
  padding = 14,
  strength = 0.28,
  disabled = false,
}: MagnetProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const wrapperRef = useRef<HTMLDivElement>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 260, damping: 22, mass: 0.4 });
  const y = useSpring(rawY, { stiffness: 260, damping: 22, mass: 0.4 });

  const reset = useCallback(() => {
    rawX.set(0);
    rawY.set(0);
  }, [rawX, rawY]);

  useEffect(() => {
    if (disabled || prefersReducedMotion) {
      reset();
      return;
    }

    const handlePointerMove = (event: PointerEvent) => {
      const node = wrapperRef.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      const withinX =
        event.clientX >= rect.left - padding &&
        event.clientX <= rect.right + padding;
      const withinY =
        event.clientY >= rect.top - padding &&
        event.clientY <= rect.bottom + padding;

      if (withinX && withinY) {
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const offsetX = clamp((event.clientX - centerX) * strength, -maxOffset, maxOffset);
        const offsetY = clamp((event.clientY - centerY) * strength, -maxOffset, maxOffset);
        rawX.set(offsetX);
        rawY.set(offsetY);
      } else {
        reset();
      }
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerleave", reset);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerleave", reset);
    };
  }, [disabled, maxOffset, padding, prefersReducedMotion, rawX, rawY, reset, strength]);

  return (
    <motion.div
      ref={wrapperRef}
      style={prefersReducedMotion || disabled ? undefined : { x, y }}
      className={`inline-block ${className}`}
    >
      {children}
    </motion.div>
  );
}
