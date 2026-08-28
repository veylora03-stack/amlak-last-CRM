'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useCRMStore } from '@/lib/store';
import { Sun, Moon } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function ThemeToggle() {
  const { theme, toggleTheme, _hydrated } = useCRMStore();
  const [mounted, setMounted] = useState(false);

  // Sync theme class to <html> element on mount & changes
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional: `mounted` is an SSR hydration guard (must start false on server, flip once on mount) — the standard pattern for preventing a hydration mismatch.
    setMounted(true);
    const root = document.documentElement;
    root.classList.remove('dark', 'light');
    root.classList.add(theme);
  }, [theme]);

  // Render a stable placeholder during SSR & before hydration
  // to prevent mismatch between server (always 'dark') and client (may be 'light')
  if (!mounted || !_hydrated) {
    return (
      <Button
        variant="ghost"
        size="icon"
        className="relative rounded-lg overflow-hidden"
        aria-label="تغییر تم"
      >
        <Sun className="w-5 h-5 opacity-0" />
      </Button>
    );
  }

  return (
    <motion.div
      whileHover={{ scale: 1.08 }}
      whileTap={{ scale: 0.92 }}
      className="relative"
    >
      <Button
        variant="ghost"
        size="icon"
        onClick={toggleTheme}
        className="relative rounded-lg overflow-hidden group"
        title={theme === 'dark' ? 'تغییر به حالت روز' : 'تغییر به حالت شب'}
      >
        {/* Subtle background ripple on hover */}
        <div className="absolute inset-0 rounded-lg bg-crm-primary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
        <AnimatePresence mode="wait">
          {theme === 'dark' ? (
            <motion.div
              key="sun"
              initial={{ rotate: -90, scale: 0, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={{ rotate: 90, scale: 0, opacity: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-0 flex items-center justify-center"
            >
              <Sun className="w-5 h-5 text-crm-primary/80" />
            </motion.div>
          ) : (
            <motion.div
              key="moon"
              initial={{ rotate: 90, scale: 0, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={{ rotate: -90, scale: 0, opacity: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-0 flex items-center justify-center"
            >
              <Moon className="w-5 h-5 text-foreground/70" />
            </motion.div>
          )}
        </AnimatePresence>
        {/* Invisible spacer so button maintains size */}
        <Sun className="w-5 h-5 opacity-0" />
      </Button>
    </motion.div>
  );
}
