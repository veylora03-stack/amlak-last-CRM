'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';

/* ============================================================
   CRM Animated Input Wrapper — lean sub-module
   Only includes AnimatedInputWrapper (used by 7 form components).
   ============================================================ */

interface AnimatedInputWrapperProps {
  children: React.ReactNode;
  className?: string;
}

export function AnimatedInputWrapper({ children, className }: AnimatedInputWrapperProps) {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <motion.div
      className={`relative ${className || ''}`}
      animate={isFocused ? {
        boxShadow: '0 0 12px var(--crm-shadow-primary), 0 0 24px var(--crm-shadow-primary)',
      } : {
        boxShadow: '0 0 0px transparent',
      }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
    >
      {children}
      {/* Animated underline on focus */}
      <motion.div
        className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-crm-primary via-crm-accent to-crm-primary"
        initial={{ scaleX: 0, opacity: 0 }}
        animate={isFocused ? { scaleX: 1, opacity: 1 } : { scaleX: 0, opacity: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        style={{ originX: 0.5 }}
      />
    </motion.div>
  );
}
