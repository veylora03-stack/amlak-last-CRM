'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import DatePicker, { DateObject, Calendar as RMDCalendar } from 'react-multi-date-picker';
import persian_cal from 'react-date-object/calendars/persian';
import persian_fa_locale from 'react-date-object/locales/persian_fa';
import gregorian_cal from 'react-date-object/calendars/gregorian';
import gregorian_en_locale from 'react-date-object/locales/gregorian_en';
import { Calendar as CalendarIcon, X, GripHorizontal } from 'lucide-react';

interface JalaliDatePickerProps {
  value?: string;           // ISO/Gregorian date string (YYYY-MM-DD)
  onChange?: (value: string) => void;
  placeholder?: string;
  label?: string;
  className?: string;
  readOnly?: boolean;
  disabled?: boolean;
}

// ── Constants ──
const PERSIAN = persian_cal;
const PERSIAN_FA = persian_fa_locale;
const GREGORIAN = gregorian_cal;
const GREGORIAN_EN = gregorian_en_locale;

/**
 * Jalali (Persian/Shamsi) date picker component — production-ready.
 *
 * KEY FIX: Drag now uses direct DOM manipulation (style.left/style.top)
 * instead of React state updates. This eliminates the "jump-to-corner"
 * bug caused by re-render lag during drag.
 *
 * How it works:
 *  - openPanel → sets panelPos state (for initial position)
 *  - drag → directly writes to panelRef.style.left/top (no re-render)
 *  - dragEnd → syncs panelPos state from the DOM position
 *  - When React re-renders (calendar month change, etc.), it reads
 *    panelPos which is kept in sync, so no jump occurs.
 */
export function JalaliDatePicker({
  value, onChange, placeholder = 'انتخاب تاریخ (مثال: 1405/05/15)', label,
  className = '', readOnly = false, disabled = false,
}: JalaliDatePickerProps) {
  // ── Calendar display state ──
  const [dateObj, setDateObj] = useState<DateObject | null>(null);
  const [showPanel, setShowPanel] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [mounted, setMounted] = useState(false); // SSR-safe guard for createPortal

  // ── Panel position (used for initial placement & React rendering) ──
  const [panelPos, setPanelPos] = useState({ x: 0, y: 0 });

  // ── Drag state — refs only, NO state updates during drag ──
  const isDraggingRef = useRef(false);
  const dragOffsetRef = useRef({ offsetX: 0, offsetY: 0 });
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // ── Mount guard for Portal (document.body doesn't exist during SSR) ──
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional: `mounted` is an SSR hydration guard (server renders false, flips once on mount) to keep createPortal safe
    setMounted(true);
  }, []);

  // ── Convert incoming ISO string to DateObject for display ──
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- intentional: converts the external `value` prop (Gregorian ISO) into internal Jalali display state whenever it changes; the picker's text input is deliberately controlled by this derived state */
    if (value) {
      try {
        const d = new DateObject({
          date: value,
          format: 'YYYY-MM-DD',
          calendar: GREGORIAN,
          locale: GREGORIAN_EN,
        });
        d.convert(PERSIAN, PERSIAN_FA);
        setDateObj(d);
        setInputValue(d.format('YYYY/MM/DD'));
      } catch {
        setDateObj(null);
        setInputValue('');
      }
    } else {
      setDateObj(null);
      setInputValue('');
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [value]);

  // ── Close panel when clicking outside ──
  useEffect(() => {
    if (!showPanel) return;
    const handleClickOutside = (e: MouseEvent) => {
      // Don't close if currently dragging
      if (isDraggingRef.current) return;
      const target = e.target as HTMLElement;
      if (panelRef.current && panelRef.current.contains(target)) return;
      if (inputRef.current && inputRef.current.contains(target)) return;
      if (target.closest('.jalali-calendar-panel, .rmdp-wrapper, .rmdp-container, .rmdp-calendar, .rmdp-year-picker, .rmdp-month-picker, .ep-popper-shadow')) return;
      setShowPanel(false);
    };
    const timer = setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside);
    }, 100);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showPanel]);

  // ── Drag handlers — direct DOM manipulation, NO state updates ──
  // handleDragEnd references itself to detach its own listeners, so it is
  // stored in a ref (handleDragEndRef) that the callbacks read/write instead of
  // self-referencing the const directly (which would be a TDZ violation).
  // All three callbacks are stable, so the unmount-cleanup effect never churns.
  const handleDragEndRef = useRef<() => void>(() => {});
  const handleDragMove = useCallback((e: MouseEvent | TouchEvent) => {
    if (!isDraggingRef.current || !panelRef.current) return;
    e.preventDefault();

    const clientX = e instanceof MouseEvent ? e.clientX : (e as TouchEvent).touches[0].clientX;
    const clientY = e instanceof MouseEvent ? e.clientY : (e as TouchEvent).touches[0].clientY;

    const newX = clientX - dragOffsetRef.current.offsetX;
    const newY = clientY - dragOffsetRef.current.offsetY;

    // Constrain to viewport
    const panelWidth = panelRef.current.offsetWidth || 310;
    const panelHeight = panelRef.current.offsetHeight || 360;
    const constrainedX = Math.max(0, Math.min(window.innerWidth - panelWidth, newX));
    const constrainedY = Math.max(0, Math.min(window.innerHeight - panelHeight, newY));

    // *** KEY FIX: Direct DOM manipulation — no React state update during drag ***
    panelRef.current.style.left = `${constrainedX}px`;
    panelRef.current.style.top = `${constrainedY}px`;
  }, []);

  const handleDragEnd = useCallback(() => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;

    // *** Sync React state from the actual DOM position — prevents jump on next re-render ***
    if (panelRef.current) {
      const rect = panelRef.current.getBoundingClientRect();
      setPanelPos({ x: rect.left, y: rect.top });
    }

    document.removeEventListener('mousemove', handleDragMove);
    document.removeEventListener('mouseup', handleDragEndRef.current);
    document.removeEventListener('touchmove', handleDragMove);
    document.removeEventListener('touchend', handleDragEndRef.current);
  }, [handleDragMove]);

  // Keep the ref pointing at the latest callback (handleDragEnd is stable, so this runs once)
  useEffect(() => {
    handleDragEndRef.current = handleDragEnd;
  }, [handleDragEnd]);

  const handleDragStart = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    isDraggingRef.current = true;

    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    // Use getBoundingClientRect for the ACTUAL rendered position (not state)
    const rect = panelRef.current?.getBoundingClientRect();
    if (rect) {
      dragOffsetRef.current = {
        offsetX: clientX - rect.left,
        offsetY: clientY - rect.top,
      };
    }

    // Add global listeners
    document.addEventListener('mousemove', handleDragMove);
    document.addEventListener('mouseup', handleDragEndRef.current);
    document.addEventListener('touchmove', handleDragMove, { passive: false });
    document.addEventListener('touchend', handleDragEndRef.current);
  }, [handleDragMove]);

  // ── Open calendar panel positioned near the input ──
  const openPanel = useCallback(() => {
    if (readOnly || disabled) return;
    if (inputRef.current) {
      const rect = inputRef.current.getBoundingClientRect();
      let x = rect.right - 310;
      let y = rect.bottom + 8;
      if (x < 10) x = 10;
      if (x > window.innerWidth - 320) x = window.innerWidth - 320;
      if (y > window.innerHeight - 370) y = rect.top - 360;
      if (y < 10) y = 10;
      setPanelPos({ x, y });
    }
    setShowPanel(true);
  }, [readOnly, disabled]);

  // ── Handle date selection from inline calendar ──
  const handleCalendarChange = useCallback((selected: DateObject | DateObject[] | null) => {
    if (!selected || readOnly) return;
    const sel = Array.isArray(selected) ? selected[0] : selected;
    if (!sel) return;

    const gregorianDate = new DateObject(sel);
    gregorianDate.convert(GREGORIAN, GREGORIAN_EN);
    const isoDate = gregorianDate.format('YYYY-MM-DD');
    const year = gregorianDate.year;
    if (year < 1900 || year > 2100) return;

    setInputValue(sel.format('YYYY/MM/DD'));
    setDateObj(sel);
    onChange?.(isoDate);
    setShowPanel(false);
  }, [readOnly, onChange]);

  // ── Handle manual input (typing) ──
  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setInputValue(raw);
    if (!raw) { onChange?.(''); setDateObj(null); return; }
    const match = raw.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
    if (match) {
      try {
        const jalaliStr = `${match[1]}/${match[2]}/${match[3]}`;
        const d = new DateObject({ date: jalaliStr, format: 'YYYY/MM/DD', calendar: PERSIAN, locale: PERSIAN_FA });
        d.convert(GREGORIAN, GREGORIAN_EN);
        const isoDate = d.format('YYYY-MM-DD');
        const year = d.year;
        if (year >= 1900 && year <= 2100) {
          setDateObj(d);
          onChange?.(isoDate);
        }
      } catch { /* keep input for further editing */ }
    }
  }, [onChange]);

  // ── Handle input key press ──
  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') openPanel();
    else if (e.key === 'Escape') setShowPanel(false);
  }, [openPanel]);

  // ── Cleanup drag listeners on unmount ──
  useEffect(() => {
    return () => {
      document.removeEventListener('mousemove', handleDragMove);
      document.removeEventListener('mouseup', handleDragEnd);
      document.removeEventListener('touchmove', handleDragMove);
      document.removeEventListener('touchend', handleDragEnd);
    };
  }, [handleDragMove, handleDragEnd]);

  // ── Keep panelPos in sync with DOM after any re-render (e.g. calendar month change) ──
  useEffect(() => {
    if (showPanel && panelRef.current && !isDraggingRef.current) {
      const rect = panelRef.current.getBoundingClientRect();
      // Only sync if there's a meaningful drift (avoids micro-loops)
      if (Math.abs(rect.left - panelPos.x) > 1 || Math.abs(rect.top - panelPos.y) > 1) {
        setPanelPos({ x: rect.left, y: rect.top });
      }
    }
  }, [showPanel, dateObj]); // sync when dateObj changes (calendar re-renders)

  return (
    <div className={`jalali-datepicker-wrapper ${className}`} dir="rtl">
      {label && (
        <label className="text-crm-primary/80 font-medium text-sm mb-1.5 block">
          {label}
        </label>
      )}
      <div className="relative">
        {/* Calendar icon button */}
        <button
          type="button"
          className="absolute right-3 top-1/2 -translate-y-1/2 text-crm-primary/65 hover:text-crm-primary z-10 p-0.5 transition-colors"
          onClick={openPanel}
          tabIndex={-1}
          aria-label="انتخاب تاریخ"
        >
          <CalendarIcon className="w-4 h-4" />
        </button>

        {/* Input field for manual typing */}
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          readOnly={readOnly}
          disabled={disabled}
          className="jalali-datepicker-input w-full pr-10 pl-10 py-2.5 rounded-lg text-sm border border-crm-border/50 bg-crm-surface/80 text-crm-text focus:border-crm-primary focus:ring-2 focus:ring-crm-primary/20 outline-none transition-all"
          dir="rtl"
          style={{ textAlign: 'right', fontFamily: 'Vazirmatn, system-ui, sans-serif' }}
        />

        {/* Clear button */}
        {inputValue && !readOnly && !disabled && (
          <button
            type="button"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-crm-text-muted hover:text-crm-danger z-10 p-0.5 transition-colors"
            onClick={() => { setInputValue(''); setDateObj(null); onChange?.(''); setShowPanel(false); }}
            tabIndex={-1}
            aria-label="پاک کردن تاریخ"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* ── Floating Draggable Calendar Panel — rendered via Portal ── */}
      {/* Portal ensures the panel is attached to document.body, NOT inside any Dialog/transform container.
          Without Portal, a parent with transform (e.g. Dialog's translate) creates a new stacking context,
          causing position:fixed to be relative to the Dialog instead of the viewport — which breaks dragging. */}
      {showPanel && mounted && createPortal(
        <div
          ref={panelRef}
          className="jalali-calendar-panel"
          style={{
            position: 'fixed',
            left: `${panelPos.x}px`,
            top: `${panelPos.y}px`,
            zIndex: 99999,
            borderRadius: '12px',
            boxShadow: '0 8px 32px rgba(0,0,0,0.18), 0 2px 8px rgba(0,0,0,0.08)',
            overflow: 'hidden',
            animation: 'jalali-panel-in 0.15s ease-out',
          }}
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => {
            if (!isDraggingRef.current) e.stopPropagation();
          }}
        >
          {/* ── Drag Handle Header ── */}
          <div
            className="jalali-drag-handle"
            onMouseDown={handleDragStart}
            onTouchStart={handleDragStart}
            style={{
              cursor: 'grab',
              background: 'linear-gradient(135deg, #3b82f6, #6366f1)',
              color: '#fff',
              fontSize: '13px',
              fontWeight: 600,
              padding: '9px 16px',
              textAlign: 'center',
              userSelect: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              fontFamily: 'Vazirmatn, system-ui, sans-serif',
              direction: 'rtl',
              touchAction: 'none',
            }}
          >
            <GripHorizontal className="w-5 h-5 opacity-80" />
            <span>تقویم شمسی — قابل جابجایی</span>
          </div>

          {/* ── Inline Calendar ── */}
          <RMDCalendar
            value={dateObj}
            onChange={handleCalendarChange}
            calendar={PERSIAN}
            locale={PERSIAN_FA}
            format="YYYY/MM/DD"
            readOnly={readOnly}
            disabled={disabled}
            monthYearSeparator="|"
            highlightToday
          />
        </div>,
        document.body
      )}
    </div>
  );
}

// ── Utility exports ──

/** Convert Gregorian ISO date string to Jalali display string */
export function toJalali(isoDate: string): string {
  if (!isoDate) return '';
  try {
    const d = new DateObject({ date: isoDate, format: 'YYYY-MM-DD', calendar: GREGORIAN, locale: GREGORIAN_EN });
    d.convert(PERSIAN, PERSIAN_FA);
    return d.format('YYYY/MM/DD');
  } catch { return isoDate; }
}

/** Convert Jalali string (YYYY/MM/DD) to Gregorian ISO (YYYY-MM-DD) */
export function toGregorian(jalaliDate: string): string {
  if (!jalaliDate) return '';
  try {
    const d = new DateObject({ date: jalaliDate, format: 'YYYY/MM/DD', calendar: PERSIAN, locale: PERSIAN_FA });
    d.convert(GREGORIAN, GREGORIAN_EN);
    return d.format('YYYY-MM-DD');
  } catch { return jalaliDate; }
}
