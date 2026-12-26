import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

export type AnimatedDirection = "up" | "down" | "left" | "right" | "none";

export interface AnimatedContentProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  duration?: number;
  distance?: number;
  direction?: AnimatedDirection;
  once?: boolean;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Scroll-triggered subtle rise/fade container using `amount: "some"` so tall
 * blocks always reveal reliably across desktop and mobile viewports.
 */
export function AnimatedContent({
  children,
  className = "",
  delay = 0,
  duration = 0.5,
  distance = 16,
  direction = "up",
  once = true,
}: AnimatedContentProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  const initialOffset = {
    x: direction === "left" ? distance : direction === "right" ? -distance : 0,
    y: direction === "up" ? distance : direction === "down" ? -distance : 0,
  };

  return (
    <motion.div
      className={className}
      initial={
        prefersReducedMotion
          ? false
          : { opacity: 0, x: initialOffset.x, y: initialOffset.y }
      }
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once, amount: "some" }}
      transition={{
        duration: prefersReducedMotion ? 0 : duration,
        delay: prefersReducedMotion ? 0 : delay,
        ease: EASE_OUT_EXPO,
      }}
    >
      {children}
    </motion.div>
  );
}
