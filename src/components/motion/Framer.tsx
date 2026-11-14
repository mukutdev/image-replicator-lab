import { motion, useReducedMotion, type HTMLMotionProps } from "framer-motion";
import { type ReactNode } from "react";

/** Site-wide motion timing: fast, ease-out. */
export const EASE = [0.16, 1, 0.3, 1] as const;
export const STAGGER_S = 0.04;

/** Fade + 8px rise (fade only with reduced motion). Key it by path for route changes. */
export function FadeUp({ children, className, delay = 0, y = 8 }: { children: ReactNode; className?: string | undefined; delay?: number; y?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div className={className} initial={reduce ? false : { opacity: 0, y }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0 : 0.22, ease: EASE, delay: reduce ? 0 : delay }}>
      {children}
    </motion.div>
  );
}

/** Props for a list item that staggers in (40ms apart) and lifts 2px on hover. */
export function useCardMotion(index = 0): HTMLMotionProps<"article"> {
  const reduce = useReducedMotion();
  return {
    initial: reduce ? false : { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: reduce ? 0 : 0.22, ease: EASE, delay: reduce ? 0 : Math.min(index, 12) * STAGGER_S },
  };
}

/** Wrapper that staggers + lifts any card. */
export function MotionCard({ index = 0, className, children }: { index?: number; className?: string; children: ReactNode }) {
  const m = useCardMotion(index) as HTMLMotionProps<"div">;
  return <motion.div {...m} className={`job-card-lift ${className ?? ""}`}>{children}</motion.div>;
}

/** Drawn check-mark in a soft circle. */
export function AnimatedCheck({ size = 18, className }: { size?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden
      initial={reduce ? false : { scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: reduce ? 0 : 0.2, ease: EASE }}>
      <circle cx="12" cy="12" r="11" fill="currentColor" opacity="0.15" />
      <motion.path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"
        initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduce ? 0 : 0.3, ease: EASE, delay: reduce ? 0 : 0.08 }} />
    </motion.svg>
  );
}
