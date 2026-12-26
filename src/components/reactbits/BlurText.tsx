import { motion, useReducedMotion } from "framer-motion";

export type BlurTextTag = "span" | "p" | "h1" | "h2" | "h3" | "div";

export interface BlurTextProps {
  text: string;
  className?: string;
  wordClassName?: string;
  delay?: number;
  stagger?: number;
  duration?: number;
  yOffset?: number;
  blur?: number;
  animateOn?: "mount" | "view";
  as?: BlurTextTag;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Smooth word-by-word entrance combining opacity, subtle vertical rise, and
 * Gaussian blur settle. Uses `amount: "some"` for scroll triggers so tall
 * headings never remain stuck at opacity 0.
 */
export function BlurText({
  text,
  className = "",
  wordClassName = "",
  delay = 0,
  stagger = 0.045,
  duration = 0.48,
  yOffset = 10,
  blur = 6,
  animateOn = "view",
  as = "span",
}: BlurTextProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const words = text.split(/\s+/).filter(Boolean);
  const Tag = as;

  const targetState = { opacity: 1, y: 0, filter: "blur(0px)" };
  const initialState = prefersReducedMotion
    ? false
    : { opacity: 0, y: yOffset, filter: `blur(${blur}px)` };

  return (
    <Tag className={className}>
      {words.map((word, index) => (
        <span
          key={`${word}-${index}`}
          className={`inline-block ${index < words.length - 1 ? "mr-[0.26em]" : ""}`}
        >
          <motion.span
            className={`inline-block ${wordClassName}`}
            style={{ willChange: prefersReducedMotion ? undefined : "transform, opacity, filter" }}
            initial={initialState}
            animate={animateOn === "mount" ? targetState : undefined}
            whileInView={animateOn === "view" ? targetState : undefined}
            viewport={animateOn === "view" ? { once: true, amount: "some" } : undefined}
            transition={{
              duration: prefersReducedMotion ? 0 : duration,
              delay: prefersReducedMotion ? 0 : delay + index * stagger,
              ease: EASE_OUT_EXPO,
            }}
          >
            {word}
          </motion.span>
        </span>
      ))}
    </Tag>
  );
}
