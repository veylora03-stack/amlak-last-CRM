'use client';

import React, { useRef, useEffect } from 'react';
import { motion, useInView, useAnimation, Variants } from 'framer-motion';

/* ============================================================
   CRM Stagger Animation Components — lean sub-module
   Only includes StaggerContainer, StaggerItem, ScrollReveal
   and their required motion variants.
   ============================================================ */

// ═══ Required Motion Variants ═══

/** Stagger child — fade + slide + scale with spring */
const staggerItem: Variants = {
  initial: { opacity: 0, y: 20, scale: 0.94 },
  animate: {
    opacity: 1, y: 0, scale: 1,
    transition: { type: 'spring', stiffness: 350, damping: 22 },
  },
  exit: { opacity: 0, y: -8, scale: 0.96, transition: { duration: 0.2 } },
};

/** RTL stagger child — slide from right direction */
const staggerItemRTL: Variants = {
  initial: { opacity: 0, x: -24, scale: 0.94 },
  animate: {
    opacity: 1, x: 0, scale: 1,
    transition: { type: 'spring', stiffness: 350, damping: 22 },
  },
  exit: { opacity: 0, x: 24, scale: 0.96, transition: { duration: 0.2 } },
};

/** Scale entrance with spring physics */
const scaleIn: Variants = {
  initial: { opacity: 0, scale: 0.82 },
  animate: { opacity: 1, scale: 1, transition: { type: 'spring', stiffness: 400, damping: 22 } },
  exit: { opacity: 0, scale: 0.85, transition: { duration: 0.2 } },
};

/** Pop entrance — spring overshoot */
const popIn: Variants = {
  initial: { opacity: 0, scale: 0.5 },
  animate: {
    opacity: 1, scale: 1,
    transition: { type: 'spring', stiffness: 500, damping: 22 },
  },
  exit: { opacity: 0, scale: 0.7, transition: { duration: 0.15 } },
};

/** Fade + slide up — elegant entrance */
const fadeSlideUp: Variants = {
  initial: { opacity: 0, y: 28 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, y: -12, transition: { duration: 0.2 } },
};

// ═══ Components ═══

interface StaggerContainerProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  stagger?: number;
  viewportTrigger?: boolean;
  viewportMargin?: string;
}

export function StaggerContainer({ children, className, delay = 0.08, stagger = 0.05, viewportTrigger = false, viewportMargin = '-80px' }: StaggerContainerProps) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: viewportMargin as any });
  const controls = useAnimation();

  useEffect(() => {
    if (viewportTrigger && isInView) {
      controls.start('animate');
    } else if (!viewportTrigger) {
      controls.start('animate');
    }
  }, [isInView, viewportTrigger, controls]);

  return (
    <motion.div
      ref={ref}
      className={className}
      initial="initial"
      animate={controls}
      variants={{
        animate: {
          transition: {
            staggerChildren: stagger,
            delayChildren: delay,
          },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

interface StaggerItemProps {
  children: React.ReactNode;
  className?: string;
  variant?: 'default' | 'rtl' | 'scale' | 'pop';
}

export function StaggerItem({ children, className, variant = 'rtl' }: StaggerItemProps) {
  const v = variant === 'rtl' ? staggerItemRTL : variant === 'scale' ? scaleIn : variant === 'pop' ? popIn : staggerItem;
  return (
    <motion.div className={className} variants={v}>
      {children}
    </motion.div>
  );
}

interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  direction?: 'up' | 'down' | 'left' | 'right';
  delay?: number;
  duration?: number;
  once?: boolean;
}

export function ScrollReveal({ children, className, direction = 'up', delay = 0, duration = 0.5, once = true }: ScrollRevealProps) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once, margin: '-60px' as any });

  const directionMap = {
    up: { y: 36, x: 0 },
    down: { y: -36, x: 0 },
    left: { x: 36, y: 0 },  // RTL: content comes from right
    right: { x: -36, y: 0 },
  };

  const initial = { opacity: 0, ...directionMap[direction] };

  return (
    <motion.div
      ref={ref}
      className={className}
      initial={initial}
      animate={isInView ? { opacity: 1, x: 0, y: 0 } : initial}
      transition={{ delay, duration, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
