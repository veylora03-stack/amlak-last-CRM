'use client';

/* ============================================================
   CRM Animation System — barrel re-export file
   
   Heavy animation components are now split into focused sub-modules:
   - animations-stagger.tsx → StaggerContainer, StaggerItem, ScrollReveal
   - animations-input.tsx   → AnimatedInputWrapper
   
   This file re-exports from sub-modules for backward compatibility
   and also contains the premium animation components & hooks that
   are not yet used by any module, available for future use.
   ============================================================ */

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { motion, AnimatePresence, useInView, useAnimation, useMotionValue, useTransform, useSpring, useMotionTemplate, Variants, MotionValue } from 'framer-motion';

// ─── Re-export from lean sub-modules (used by 22 files) ───
export { StaggerContainer, StaggerItem, ScrollReveal } from './animations-stagger';
export { AnimatedInputWrapper } from './animations-input';

// ═══════════════════════════════════════════════════════════
// MOTION VARIANTS (available for future use)
// ═══════════════════════════════════════════════════════════

export const pageTransition: Variants = {
  initial: { opacity: 0, y: 24, scale: 0.97, filter: 'blur(4px)' },
  animate: { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, y: -12, scale: 0.97, filter: 'blur(2px)', transition: { duration: 0.3, ease: [0.55, 0, 1, 0.45] } },
};

export const pageTransitionRTL: Variants = {
  initial: { opacity: 0, x: -30, scale: 0.98, filter: 'blur(6px)' },
  animate: { opacity: 1, x: 0, scale: 1, filter: 'blur(0px)', transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, x: 30, scale: 0.98, filter: 'blur(4px)', transition: { duration: 0.25, ease: [0.55, 0, 1, 0.45] } },
};

export const staggerContainer: Variants = {
  animate: {
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.08,
    },
  },
};

export const staggerItem: Variants = {
  initial: { opacity: 0, y: 20, scale: 0.94 },
  animate: {
    opacity: 1, y: 0, scale: 1,
    transition: { type: 'spring', stiffness: 350, damping: 22 },
  },
  exit: { opacity: 0, y: -8, scale: 0.96, transition: { duration: 0.2 } },
};

export const staggerItemRTL: Variants = {
  initial: { opacity: 0, x: -24, scale: 0.94 },
  animate: {
    opacity: 1, x: 0, scale: 1,
    transition: { type: 'spring', stiffness: 350, damping: 22 },
  },
  exit: { opacity: 0, x: 24, scale: 0.96, transition: { duration: 0.2 } },
};

export const fadeSlideUp: Variants = {
  initial: { opacity: 0, y: 28 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, y: -12, transition: { duration: 0.2 } },
};

export const scaleIn: Variants = {
  initial: { opacity: 0, scale: 0.82 },
  animate: { opacity: 1, scale: 1, transition: { type: 'spring', stiffness: 400, damping: 22 } },
  exit: { opacity: 0, scale: 0.85, transition: { duration: 0.2 } },
};

export const slideInRTL: Variants = {
  initial: { opacity: 0, x: -36 },
  animate: { opacity: 1, x: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, x: 36, transition: { duration: 0.2 } },
};

export const popIn: Variants = {
  initial: { opacity: 0, scale: 0.5 },
  animate: {
    opacity: 1, scale: 1,
    transition: { type: 'spring', stiffness: 500, damping: 22 },
  },
  exit: { opacity: 0, scale: 0.7, transition: { duration: 0.15 } },
};

export const flipIn: Variants = {
  initial: { opacity: 0, rotateY: -18 },
  animate: {
    opacity: 1, rotateY: 0,
    transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] },
  },
  exit: { opacity: 0, rotateY: 12, transition: { duration: 0.2 } },
};

export const liquidMorphIn: Variants = {
  initial: { opacity: 0, scale: 0.6, borderRadius: '50%', filter: 'blur(8px)' },
  animate: { opacity: 1, scale: 1, borderRadius: '12px', filter: 'blur(0px)', transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, scale: 0.7, borderRadius: '50%', filter: 'blur(4px)', transition: { duration: 0.3 } },
};

/** ═══ Hover Variants ═══ */
export const cardHover = {
  whileHover: {
    y: -6,
    boxShadow: '0 12px 40px rgba(59,130,246,0.15), 0 0 20px rgba(59,130,246,0.08)',
    borderColor: 'rgba(59,130,246,0.25)',
    scale: 1.02,
    transition: { type: 'spring', stiffness: 300, damping: 20 },
  },
  whileTap: { scale: 0.96, transition: { type: 'spring', stiffness: 500, damping: 25 } },
};

export const buttonHover = {
  whileHover: {
    boxShadow: '0 0 20px rgba(59,130,246,0.15), 0 0 40px rgba(59,130,246,0.10)',
    scale: 1.04,
    transition: { type: 'spring', stiffness: 400, damping: 20 },
  },
  whileTap: { scale: 0.92, transition: { type: 'spring', stiffness: 600, damping: 20 } },
};

export const listItemHover = {
  whileHover: {
    x: -8,
    backgroundColor: 'rgba(59,130,246,0.05)',
    boxShadow: '6px 0 16px rgba(59,130,246,0.10)',
    transition: { type: 'spring', stiffness: 300, damping: 25 },
  },
};

export const badgePulse = {
  animate: {
    scale: [1, 1.12, 1],
    boxShadow: [
      '0 0 0 0 rgba(239,68,68,0.4)',
      '0 0 0 8px rgba(239,68,68,0)',
      '0 0 0 0 rgba(239,68,68,0)',
    ],
    transition: { duration: 1.5, repeat: Infinity, ease: 'easeInOut' },
  },
};

export const crmSubtlePulse = {
  animate: {
    opacity: [1, 0.85, 1],
    transition: { duration: 2, repeat: Infinity, ease: 'easeInOut' },
  },
};

export const pulseRing = {
  animate: {
    boxShadow: [
      '0 0 0 0 rgba(59, 130, 246, 0.3)',
      '0 0 0 10px rgba(59, 130, 246, 0)',
      '0 0 0 0 rgba(59, 130, 246, 0)',
    ],
    transition: { duration: 1.5, repeat: Infinity, ease: 'easeOut' },
  },
};

export const dataStream = {
  animate: {
    backgroundPosition: ['0% 0%', '200% 0%'],
    transition: { duration: 3, repeat: Infinity, ease: 'linear' },
  },
};

export const floating: Variants = {
  animate: {
    y: [0, -8, 0],
    transition: { duration: 4, repeat: Infinity, ease: 'easeInOut' },
  },
};

// ═══════════════════════════════════════════════════════════
// PREMIUM ANIMATION COMPONENTS (available for future use)
// ═══════════════════════════════════════════════════════════

interface PageTransitionProps {
  children: React.ReactNode;
  tabKey: string;
  variant?: 'default' | 'rtl' | 'liquid';
}

export function PageTransition({ children, tabKey, variant = 'rtl' }: PageTransitionProps) {
  const v = variant === 'liquid' ? liquidMorphIn : variant === 'rtl' ? pageTransitionRTL : pageTransition;
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={tabKey} variants={v} initial="initial" animate="animate" exit="exit" style={{ willChange: 'opacity, transform, filter' }}>
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

interface AnimatedCardProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  hoverEffect?: boolean;
  onClick?: () => void;
  tilt?: boolean;
  glowColor?: string;
}

export function AnimatedCard({ children, className, delay = 0, hoverEffect = true, onClick, tilt = false, glowColor = 'rgba(59,130,246,0.12)' }: AnimatedCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const rotateX = useTransform(mouseY, [-0.5, 0.5], [8, -8]);
  const rotateY = useTransform(mouseX, [-0.5, 0.5], [-8, 8]);
  const springRotateX = useSpring(rotateX, { stiffness: 200, damping: 20 });
  const springRotateY = useSpring(rotateY, { stiffness: 200, damping: 20 });
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!tilt || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    mouseX.set((e.clientX - rect.left - rect.width / 2) / rect.width);
    mouseY.set((e.clientY - rect.top - rect.height / 2) / rect.height);
  }, [tilt, mouseX, mouseY]);
  const handleMouseLeave = useCallback(() => { mouseX.set(0); mouseY.set(0); }, [mouseX, mouseY]);
  return (
    <motion.div ref={cardRef} className={className} initial={{ opacity: 0, y: 20, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.96 }}
      transition={{ delay, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      whileHover={hoverEffect ? { y: -6, boxShadow: `0 12px 40px ${glowColor}, 0 0 20px ${glowColor.replace('0.15', '0.08')}`, borderColor: glowColor.replace('0.15', '0.5'), scale: 1.02, transition: { type: 'spring', stiffness: 300, damping: 20 } } : undefined}
      whileTap={onClick ? { scale: 0.96 } : undefined}
      onClick={onClick} onMouseMove={handleMouseMove} onMouseLeave={handleMouseLeave}
      style={tilt ? { willChange: 'opacity, transform, filter', transformStyle: 'preserve-3d', rotateX: springRotateX, rotateY: springRotateY, perspective: 800 } : { willChange: 'opacity, transform' }}>
      {children}
    </motion.div>
  );
}

interface AnimatedStatCardProps {
  children: React.ReactNode;
  className?: string;
  index?: number;
  onClick?: () => void;
}

export function AnimatedStatCard({ children, className, index = 0, onClick }: AnimatedStatCardProps) {
  return (
    <motion.div className={className} initial={{ opacity: 0, scale: 0.5, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.7 }}
      transition={{ delay: index * 0.06, type: 'spring', stiffness: 400, damping: 20 }}
      whileHover={{ y: -6, boxShadow: '0 12px 30px rgba(59,130,246,0.12), 0 0 16px rgba(59,130,246,0.08)', scale: 1.04, transition: { type: 'spring', stiffness: 300, damping: 20 } }}
      whileTap={{ scale: 0.94 }} onClick={onClick} style={{ willChange: 'opacity, transform' }}>
      {children}
    </motion.div>
  );
}

interface AnimatedButtonProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'danger' | 'ghost' | 'lime' | 'purple';
  magnetic?: boolean;
}

export function AnimatedButton({ children, className, onClick, disabled, variant = 'primary', magnetic = true }: AnimatedButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 300, damping: 20 });
  const springY = useSpring(y, { stiffness: 300, damping: 20 });
  const glowColors: Record<string, { g1: string; g2: string }> = {
    primary: { g1: 'rgba(59,130,246,0.15)', g2: 'rgba(59,130,246,0.10)' },
    danger: { g1: 'rgba(239,68,68,0.3)', g2: 'rgba(239,68,68,0.12)' },
    ghost: { g1: 'rgba(59,130,246,0.10)', g2: 'rgba(59,130,246,0.04)' },
    success: { g1: 'rgba(34,197,94,0.3)', g2: 'rgba(34,197,94,0.12)' },
    brand: { g1: 'rgba(168,85,247,0.3)', g2: 'rgba(168,85,247,0.12)' },
  };
  const gc = glowColors[variant] || glowColors.primary;
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!magnetic || !ref.current || disabled) return;
    const rect = ref.current.getBoundingClientRect();
    x.set(Math.max(-30, Math.min(30, (e.clientX - rect.left - rect.width / 2) * 0.3)));
    y.set(Math.max(-30, Math.min(30, (e.clientY - rect.top - rect.height / 2) * 0.3)));
  }, [magnetic, disabled, x, y]);
  const handleMouseLeave = useCallback(() => { x.set(0); y.set(0); }, [x, y]);
  return (
    <motion.button ref={ref} className={className} onClick={onClick} disabled={disabled} onMouseMove={handleMouseMove} onMouseLeave={handleMouseLeave}
      whileHover={!disabled ? { boxShadow: `0 0 20px ${gc.g1}, 0 0 40px ${gc.g2}`, scale: 1.04 } : undefined}
      whileTap={!disabled ? { scale: 0.92 } : undefined}
      style={{ x: springX, y: springY, willChange: 'transform' }}>
      {children}
    </motion.button>
  );
}

interface AnimatedTableRowProps {
  children: React.ReactNode;
  className?: string;
  index?: number;
  onClick?: () => void;
}

export function AnimatedTableRow({ children, className, index = 0, onClick }: AnimatedTableRowProps) {
  return (
    <motion.tr className={className} initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }}
      transition={{ delay: index * 0.04, type: 'spring', stiffness: 300, damping: 24 }}
      whileHover={{ backgroundColor: 'rgba(59,130,246,0.05)', x: -6, boxShadow: '6px 0 16px rgba(59,130,246,0.10)' }}
      whileTap={{ scale: 0.98 }} onClick={onClick} style={{ willChange: 'opacity, transform' }}>
      {children}
    </motion.tr>
  );
}

export function CRMLoader({ className }: { className?: string }) {
  return (
    <motion.div className={`flex items-center justify-center ${className || ''}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="relative w-14 h-14" animate={{ rotate: 360 }} transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}>
        <motion.div className="absolute inset-0 border-2 border-transparent border-t-crm-primary border-b-crm-primary rounded-full" animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 1.2, repeat: Infinity }} />
        <motion.div className="absolute inset-2 border-2 border-transparent border-l-crm-accent border-r-crm-accent rounded-full" animate={{ opacity: [0.5, 1, 0.5], rotate: -360 }} transition={{ duration: 1.5, repeat: Infinity }} />
        <motion.div className="absolute inset-[12px] w-2.5 h-2.5 bg-crm-primary rounded-full shadow-[0_0_10px_var(--crm-primary)]" animate={{ scale: [0.7, 1.3, 0.7], opacity: [0.6, 1, 0.6] }} transition={{ duration: 0.8, repeat: Infinity }} />
      </motion.div>
    </motion.div>
  );
}

interface AnimatedHeaderProps {
  icon: React.ReactNode;
  title: string;
  className?: string;
  accent?: string;
  color?: 'cyan' | 'magenta' | 'lime' | 'red';
}

const headerColorMap = {
  cyan: { text: 'crm-text-primary', bg: 'bg-crm-primary/15', border: 'border-crm-primary/30' },
  magenta: { text: 'crm-text-accent', bg: 'bg-crm-accent/15', border: 'border-crm-accent/30' },
  lime: { text: 'crm-text-success', bg: 'bg-crm-success/15', border: 'border-crm-success/30' },
  red: { text: 'crm-text-danger', bg: 'bg-crm-danger/15', border: 'border-crm-danger/30' },
};

export function AnimatedHeader({ icon, title, className, accent, color = 'cyan' }: AnimatedHeaderProps) {
  const c = headerColorMap[color];
  return (
    <motion.div className={`flex items-center gap-4 mb-2 ${className || ''}`} initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
      <motion.div className={`w-11 h-11 rounded-lg ${c.bg} border ${c.border} flex items-center justify-center`} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3 }}>
        {icon}
      </motion.div>
      <h1 className={`${c.text} text-2xl font-bold tracking-wide`}>{title}</h1>
      {accent && <motion.div className="flex-1" initial={{ scaleX: 0, opacity: 0 }} animate={{ scaleX: 1, opacity: 1 }} transition={{ delay: 0.3, duration: 0.5 }} style={{ originX: 0 }}>
        <div className="h-[1px] bg-gradient-to-r from-crm-primary/30 to-transparent" />
      </motion.div>}
    </motion.div>
  );
}

interface AnimatedBadgeProps {
  children: React.ReactNode;
  className?: string;
  pulse?: boolean;
  color?: 'cyan' | 'red' | 'lime' | 'orange' | 'magenta';
}

export function AnimatedBadge({ children, className, pulse = false, color }: AnimatedBadgeProps) {
  if (pulse) {
    return <motion.span className={className} animate={{ scale: [1, 1.1, 1] }} transition={{ duration: 1.5, repeat: Infinity }}>{children}</motion.span>;
  }
  return <motion.span className={className} initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 18 }} whileHover={{ scale: 1.12 }}>{children}</motion.span>;
}

interface AnimatedSidebarItemProps {
  children: React.ReactNode;
  isActive?: boolean;
  className?: string;
  onClick?: () => void;
}

export function AnimatedSidebarItem({ children, isActive, className, onClick }: AnimatedSidebarItemProps) {
  return (
    <motion.button className={className} onClick={onClick} initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }}
      whileHover={{ backgroundColor: 'rgba(59,130,246,0.05)', x: -6, boxShadow: '6px 0 16px rgba(59,130,246,0.10)' }}
      whileTap={{ scale: 0.94 }} style={{ willChange: 'transform' }}>
      {children}
    </motion.button>
  );
}

interface AnimatedDialogContentProps { children: React.ReactNode; className?: string; }
export function AnimatedDialogContent({ children, className }: AnimatedDialogContentProps) {
  return <motion.div className={className} initial={{ opacity: 0, scale: 0.88, y: 20, filter: 'blur(6px)' }} animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, scale: 0.88, y: 20 }} transition={{ type: 'spring', stiffness: 350, damping: 25 }} style={{ willChange: 'opacity, transform, filter' }}>{children}</motion.div>;
}

interface AnimatedCounterProps { value: number; className?: string; formatter?: (n: number) => string; duration?: number; }
export function AnimatedCounter({ value, className, formatter }: AnimatedCounterProps) {
  return <motion.span className={className} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 20 }}>{formatter ? formatter(value) : value}</motion.span>;
}

interface MorphingIconProps { from: React.ReactNode; to: React.ReactNode; isToggled: boolean; className?: string; }
export function MorphingIcon({ from, to, isToggled, className }: MorphingIconProps) {
  return (
    <motion.div className={className} layout transition={{ type: 'spring', stiffness: 400, damping: 25 }}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={isToggled ? 'to' : 'from'} initial={{ opacity: 0, scale: 0.5, rotate: -30 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, scale: 0.5, rotate: 30 }} transition={{ type: 'spring', stiffness: 500, damping: 25 }}>
          {isToggled ? to : from}
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}

interface AnimatedToastProps { children: React.ReactNode; className?: string; type?: 'success' | 'error' | 'warning' | 'info'; }
export function AnimatedToast({ children, className, type = 'info' }: AnimatedToastProps) {
  const typeColors = {
    success: { border: 'border-crm-success/30', glow: 'rgba(34,197,94,0.2)' },
    error: { border: 'border-crm-danger/30', glow: 'rgba(239,68,68,0.2)' },
    warning: { border: 'border-crm-warning/30', glow: 'rgba(212,118,60,0.2)' },
    info: { border: 'border-crm-primary/30', glow: 'rgba(59,130,246,0.12)' },
  };
  const tc = typeColors[type];
  return <motion.div className={`${tc.border} ${className || ''}`} initial={{ opacity: 0, y: -20, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1, boxShadow: `0 0 16px ${tc.glow}` }} exit={{ opacity: 0, y: 20 }} transition={{ type: 'spring', stiffness: 400, damping: 25 }}>{children}</motion.div>;
}

interface StaggeredListProps { children: React.ReactNode[]; className?: string; staggerDelay?: number; initialDelay?: number; viewportTrigger?: boolean; }
export function StaggeredList({ children, className, staggerDelay = 0.05, initialDelay = 0.08, viewportTrigger = true }: StaggeredListProps) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: '-50px' as any });
  return (
    <motion.div ref={ref} className={className}>
      <AnimatePresence>
        {(viewportTrigger ? isInView : true) && children.map((child, i) => (
          <motion.div key={i} initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }}
            transition={{ delay: initialDelay + i * staggerDelay, type: 'spring', stiffness: 350, damping: 22 }}>{child}</motion.div>
        ))}
      </AnimatePresence>
    </motion.div>
  );
}

interface CRMSkeletonProps { className?: string; variant?: 'line' | 'card' | 'circle' | 'table-row'; width?: string; height?: string; }
export function CRMSkeleton({ className, variant = 'line', width, height }: CRMSkeletonProps) {
  const heights = { line: '16px', card: '120px', circle: '48px', 'table-row': '56px' };
  const widths = { line: '100%', card: '100%', circle: '48px', 'table-row': '100%' };
  return (
    <motion.div className={`rounded-md overflow-hidden ${className || ''}`} style={{ height: height || heights[variant], width: width || widths[variant], borderRadius: variant === 'circle' ? '50%' : variant === 'card' ? '12px' : '8px' }}
      animate={{ background: ['linear-gradient(90deg, #1a1a2e 0%, rgba(59,130,246,0.08) 50%, #1a1a2e 100%)', 'linear-gradient(90deg, var(--crm-surface) 0%, rgba(59,130,246,0.04) 50%, var(--crm-surface) 100%)'] }}
      transition={{ duration: 1.5, repeat: Infinity }}>
      <motion.div className="absolute inset-0 bg-gradient-to-r from-transparent via-crm-primary/6 to-transparent" animate={{ x: ['-100%', '200%'] }} transition={{ duration: 2, repeat: Infinity }} style={{ width: '50%' }} />
    </motion.div>
  );
}

interface AnimatedProgressProps { value: number; max?: number; className?: string; color?: string; height?: number; showLabel?: boolean; }
export function AnimatedProgress({ value, max = 100, className, color = 'var(--crm-primary)', height = 6, showLabel = false }: AnimatedProgressProps) {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));
  const width = useMotionValue(0);
  const springWidth = useSpring(width, { stiffness: 100, damping: 20 });
  useEffect(() => { width.set(percentage); }, [percentage, width]);
  return (
    <div className={`relative w-full ${className || ''}`}>
      <div className="w-full bg-crm-bg rounded-full overflow-hidden" style={{ height }}>
        <motion.div className="h-full rounded-full relative" style={{ width: springWidth, background: `linear-gradient(90deg, ${color}, ${color}88)`, boxShadow: `0 0 8px ${color}44` }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
          <motion.div className="absolute right-0 top-0 h-full w-[20px]" style={{ background: `radial-gradient(circle at right, ${color}66, transparent)` }} animate={{ opacity: [0.6, 1, 0.6] }} transition={{ duration: 1.5, repeat: Infinity }} />
        </motion.div>
      </div>
      {showLabel && <motion.span className="absolute -top-5 text-xs font-medium" style={{ color }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}>{Math.round(percentage)}%</motion.span>}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// HOOKS (available for future use)
// ═══════════════════════════════════════════════════════════

export function usePageTransition() {
  const [isAnimating, setIsAnimating] = useState(false);
  const startTransition = () => { setIsAnimating(true); setTimeout(() => setIsAnimating(false), 500); };
  return { isAnimating, startTransition };
}

export function useMagneticHover(strength: number = 0.3, maxDistance: number = 30) {
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0); const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 300, damping: 20 });
  const springY = useSpring(y, { stiffness: 300, damping: 20 });
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    x.set(Math.max(-maxDistance, Math.min(maxDistance, (e.clientX - rect.left - rect.width / 2) * strength)));
    y.set(Math.max(-maxDistance, Math.min(maxDistance, (e.clientY - rect.top - rect.height / 2) * strength)));
  }, [strength, maxDistance, x, y]);
  const handleMouseLeave = useCallback(() => { x.set(0); y.set(0); }, [x, y]);
  return { ref, style: { x: springX, y: springY }, handleMouseMove, handleMouseLeave };
}

export function use3DTilt(maxTilt: number = 10) {
  const mouseX = useMotionValue(0.5); const mouseY = useMotionValue(0.5);
  const rotateX = useTransform(mouseY, [0, 1], [maxTilt, -maxTilt]);
  const rotateY = useTransform(mouseX, [0, 1], [-maxTilt, maxTilt]);
  const springRotateX = useSpring(rotateX, { stiffness: 200, damping: 20 });
  const springRotateY = useSpring(rotateY, { stiffness: 200, damping: 20 });
  return { rotateX: springRotateX, rotateY: springRotateY };
}

export function useRipple() {
  const [ripples, setRipples] = useState<{ id: number; x: number; y: number; size: number }[]>([]);
  const createRipple = useCallback((e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setRipples(prev => [...prev, { id: Date.now(), x: e.clientX - rect.left, y: e.clientY - rect.top, size: Math.max(rect.width, rect.height) * 2 }]);
  }, []);
  return { ripples, createRipple };
}

export function useAnimatedCounter(target: number) {
  const motionVal = useMotionValue(0);
  const display = useTransform(motionVal, (v) => Math.round(v));
  useEffect(() => { motionVal.set(target); }, [target, motionVal]);
  return display;
}

export function useInViewStagger(margin: string = '-80px') {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: margin as any });
  const controls = useAnimation();
  useEffect(() => { if (isInView) controls.start('animate'); }, [isInView, controls]);
  return { ref, isInView, controls };
}

// ═══════════════════════════════════════════════════════════
// COMPOSITE ANIMATION PRESETS (available for future use)
// ═══════════════════════════════════════════════════════════

export const dashboardStatPreset: Variants = { initial: { opacity: 0, scale: 0.4, y: 30 }, animate: { opacity: 1, scale: 1, y: 0, transition: { type: 'spring', stiffness: 500, damping: 18 } } };
export const tableRowPreset: Variants = { initial: { opacity: 0, x: -24, scale: 0.98 }, animate: { opacity: 1, x: 0, scale: 1, transition: { type: 'spring', stiffness: 300, damping: 24 } }, exit: { opacity: 0, x: 24, transition: { duration: 0.2 } } };
export const formFieldPreset: Variants = { initial: { opacity: 0, y: 16, scale: 0.96 }, animate: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 400, damping: 22 } } };
export const dialogPreset: Variants = { initial: { opacity: 0, scale: 0.85, y: 24, filter: 'blur(8px)' }, animate: { opacity: 1, scale: 1, y: 0, filter: 'blur(0px)', transition: { type: 'spring', stiffness: 350, damping: 25 } }, exit: { opacity: 0, scale: 0.85, y: 24, filter: 'blur(6px)', transition: { duration: 0.25 } } };
export const toastPreset: Variants = { initial: { opacity: 0, y: -24, scale: 0.9, filter: 'blur(4px)' }, animate: { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', transition: { type: 'spring', stiffness: 400, damping: 25 } }, exit: { opacity: 0, y: 24, scale: 0.9, filter: 'blur(4px)', transition: { duration: 0.2 } } };
export const sidebarItemPreset: Variants = { initial: { opacity: 0, x: -30 }, animate: { opacity: 1, x: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } } };
export const cardGridStagger: Variants = { initial: {}, animate: { transition: { staggerChildren: 0.06, delayChildren: 0.1 } } };
export const cardGridChild: Variants = { initial: { opacity: 0, y: 24, scale: 0.94 }, animate: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 350, damping: 22 } } };
export const emptyStatePreset: Variants = { initial: { opacity: 0, scale: 0.9 }, animate: { opacity: 1, scale: 1, transition: { type: 'spring', stiffness: 200, damping: 20 } } };
export const successPreset: Variants = { initial: { opacity: 0, scale: 0.5 }, animate: { opacity: 1, scale: 1, transition: { type: 'spring', stiffness: 600, damping: 15 } } };
export const deleteShakePreset: Variants = { initial: { opacity: 0, x: 0 }, animate: { opacity: 1, x: [0, -6, 6, -4, 4, 0], transition: { duration: 0.5 } } };
