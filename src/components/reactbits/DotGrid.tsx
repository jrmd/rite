import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";

export interface DotGridProps {
  className?: string;
  spacing?: number;
  dotSize?: number;
  radius?: number;
  strength?: number;
  interactive?: boolean;
}

interface DotPoint {
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  jitterAlpha: number;
  crimsonBias: number;
}

function hashSeed(index: number): number {
  const n = Math.sin(index * 127.1 + 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * High-DPI HTML5 canvas stippled monochrome/crimson point-cloud echoing
 * blood-lang.org. Nearby dots subtly displace and tint crimson (`#dc1f3a`)
 * toward the pointer. Renders statically under `prefers-reduced-motion`.
 */
export function DotGrid({
  className = "",
  spacing = 24,
  dotSize = 1.15,
  radius = 148,
  strength = 7.5,
  interactive = true,
}: DotGridProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const prefersReducedMotion = Boolean(useReducedMotion());

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let dots: DotPoint[] = [];
    let rafId: number | null = null;
    let pointerX = -9999;
    let pointerY = -9999;
    let pointerInside = false;

    const buildGrid = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cols = Math.ceil(width / spacing) + 1;
      const rows = Math.ceil(height / spacing) + 1;
      const offsetX = (width - (cols - 1) * spacing) / 2;
      const offsetY = (height - (rows - 1) * spacing) / 2;

      dots = [];
      let index = 0;
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const jitterX = (hashSeed(index * 3 + 1) - 0.5) * spacing * 0.16;
          const jitterY = (hashSeed(index * 3 + 2) - 0.5) * spacing * 0.16;
          const homeX = offsetX + c * spacing + jitterX;
          const homeY = offsetY + r * spacing + jitterY;
          const normX = homeX / width;
          const normY = homeY / height;
          const distFocal = Math.hypot(normX - 0.76, normY - 0.44);
          const crimsonBias = Math.max(0, 1 - distFocal / 0.58) * 0.45;

          dots.push({
            homeX,
            homeY,
            x: homeX,
            y: homeY,
            jitterAlpha: 0.12 + hashSeed(index * 5 + 3) * 0.18,
            crimsonBias,
          });
          index += 1;
        }
      }
    };

    const draw = (): boolean => {
      ctx.clearRect(0, 0, width, height);
      const radiusSq = radius * radius;
      let needsNextFrame = false;

      for (let i = 0; i < dots.length; i += 1) {
        const dot = dots[i];
        let targetX = dot.homeX;
        let targetY = dot.homeY;
        let influence = 0;

        if (interactive && !prefersReducedMotion && pointerInside) {
          const dx = dot.homeX - pointerX;
          const dy = dot.homeY - pointerY;
          const distSq = dx * dx + dy * dy;

          if (distSq < radiusSq && distSq > 0.001) {
            const dist = Math.sqrt(distSq);
            const t = 1 - dist / radius;
            influence = t * t;
            const push = influence * strength;
            targetX = dot.homeX + (dx / dist) * push;
            targetY = dot.homeY + (dy / dist) * push;
          }
        }

        if (prefersReducedMotion) {
          dot.x = dot.homeX;
          dot.y = dot.homeY;
        } else {
          const stepX = (targetX - dot.x) * 0.18;
          const stepY = (targetY - dot.y) * 0.18;
          dot.x += stepX;
          dot.y += stepY;
          if (Math.abs(stepX) > 0.04 || Math.abs(stepY) > 0.04) {
            needsNextFrame = true;
          }
        }

        const crimsonMix = Math.min(1, dot.crimsonBias + influence * 0.92);
        // Stone monochrome (#a8a195 -> 168,161,149) blended toward crimson (#dc1f3a -> 220,31,58)
        const red = Math.round(168 + (220 - 168) * crimsonMix);
        const green = Math.round(161 + (31 - 161) * crimsonMix);
        const blue = Math.round(149 + (58 - 149) * crimsonMix);
        const alpha = Math.min(0.95, dot.jitterAlpha + influence * 0.62);
        const size = dotSize + influence * 0.95;

        ctx.fillStyle = `rgba(${red}, ${green}, ${blue}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, size, 0, Math.PI * 2);
        ctx.fill();
      }

      return needsNextFrame;
    };

    const scheduleFrame = () => {
      if (prefersReducedMotion || rafId !== null) return;
      const tick = () => {
        const keepGoing = draw();
        if (keepGoing) {
          rafId = requestAnimationFrame(tick);
        } else {
          rafId = null;
        }
      };
      rafId = requestAnimationFrame(tick);
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (!interactive || prefersReducedMotion) return;
      const rect = container.getBoundingClientRect();
      const inside =
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom;

      pointerInside = inside;
      if (inside) {
        pointerX = event.clientX - rect.left;
        pointerY = event.clientY - rect.top;
      }
      scheduleFrame();
    };

    const handlePointerLeaveWindow = () => {
      if (!pointerInside) return;
      pointerInside = false;
      scheduleFrame();
    };

    buildGrid();
    draw();

    const resizeObserver = new ResizeObserver(() => {
      buildGrid();
      draw();
    });
    resizeObserver.observe(container);

    if (interactive && !prefersReducedMotion) {
      window.addEventListener("pointermove", handlePointerMove, { passive: true });
      window.addEventListener("pointerleave", handlePointerLeaveWindow);
    }

    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      resizeObserver.disconnect();
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerleave", handlePointerLeaveWindow);
    };
  }, [dotSize, interactive, prefersReducedMotion, radius, spacing, strength]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
