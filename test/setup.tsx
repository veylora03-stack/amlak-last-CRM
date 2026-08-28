// ── Vitest global setup ──
// This file is referenced by vitest.config.ts (setupFiles) but was missing,
// which broke ALL 17 test files with "Cannot find module test/setup.tsx".
// Standard setup: extend Vitest's expect with jest-dom DOM matchers.
import '@testing-library/jest-dom/vitest';

// jsdom does not implement matchMedia — provide a no-op stub so components
// that branch on media queries (e.g. responsive dialogs) don't crash in tests.
if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList;
}

// jsdom lacks ResizeObserver (used by some UI libraries) — no-op stub.
if (typeof window !== 'undefined' && !('ResizeObserver' in window)) {
  (window as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

// jsdom lacks scrollIntoView — no-op stub.
if (typeof window !== 'undefined' && !Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}
