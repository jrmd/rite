import { useCallback, useRef, useState } from "react";
import type { HTMLAttributes, KeyboardEvent, MouseEvent, PointerEvent, ReactNode } from "react";
import { useReducedMotion } from "framer-motion";

export interface SpotlightCardProps extends Omit<HTMLAttributes<HTMLDivElement>, "onClick"> {
  children: ReactNode;
  active?: boolean;
  spotlightColor?: string;
  onClick?: (event: MouseEvent<HTMLDivElement>) => void;
  className?: string;
}

/**
 * Mouse-tracking radial crimson spotlight surface with crisp hairline borders.
 * Updates spotlight coordinates via CSS custom properties to avoid re-renders
 * on pointer movement.
 */
export function SpotlightCard({
  children,
  active = false,
  spotlightColor = "rgba(220, 31, 58, 0.12)",
  onClick,
  className = "",
  onPointerMove,
  onPointerEnter,
  onPointerLeave,
  onKeyDown,
  role,
  tabIndex,
  ...rest
}: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);
  const prefersReducedMotion = Boolean(useReducedMotion());

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      onPointerMove?.(event);
      if (prefersReducedMotion || !cardRef.current) return;
      const rect = cardRef.current.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      cardRef.current.style.setProperty("--spot-x", `${x}px`);
      cardRef.current.style.setProperty("--spot-y", `${y}px`);
    },
    [onPointerMove, prefersReducedMotion],
  );

  const handlePointerEnter = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      onPointerEnter?.(event);
      if (!prefersReducedMotion) {
        setHovered(true);
      }
    },
    [onPointerEnter, prefersReducedMotion],
  );

  const handlePointerLeave = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      onPointerLeave?.(event);
      setHovered(false);
    },
    [onPointerLeave],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      onKeyDown?.(event);
      if (
        onClick &&
        !event.defaultPrevented &&
        (event.key === "Enter" || event.key === " ")
      ) {
        event.preventDefault();
        event.currentTarget.click();
      }
    },
    [onClick, onKeyDown],
  );

  const borderClass = active
    ? "border-[#dc1f3a]/70 bg-[#161615]"
    : "border-[#262626] bg-[#111110] hover:border-[#444440]";

  return (
    <div
      ref={cardRef}
      role={role ?? (onClick ? "button" : undefined)}
      tabIndex={tabIndex ?? (onClick ? 0 : undefined)}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      onPointerMove={handlePointerMove}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      className={`relative overflow-hidden border transition-[border-color,background-color] duration-200 ease-out ${
        onClick ? "cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#dc1f3a]" : ""
      } ${borderClass} ${className}`}
      {...rest}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-200 ease-out"
        style={{
          opacity: hovered && !prefersReducedMotion ? 1 : active ? 0.55 : 0,
          background: active && !hovered
            ? `radial-gradient(420px circle at 50% 0%, ${spotlightColor}, transparent 70%)`
            : `radial-gradient(360px circle at var(--spot-x, 50%) var(--spot-y, 50%), ${spotlightColor}, transparent 68%)`,
        }}
      />
      <div className="relative z-10 flex h-full flex-1 flex-col">{children}</div>
    </div>
  );
}
