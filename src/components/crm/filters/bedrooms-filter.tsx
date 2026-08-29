'use client';

/**
 * Bedrooms filter control — quick select (۱ تا ۴ خواب) + manual typed number.
 *
 * UX: the old plain Select only offered 1..4, so units with 5+ bedrooms could
 * never be filtered. Now the last option («عدد دلخواه») swaps the Select for a
 * numeric input where any count can be typed; an inline × returns to quick mode.
 *
 * Contract: `value` is the raw filter string ('' = cleared — caller strips it
 * before building query params). The custom mode is pure component state, so
 * nothing extra leaks into the filters object.
 */

import React, { useState } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { X } from 'lucide-react';

const ALL = '__all__';
const CUSTOM = '__custom__';
const QUICK = ['1', '2', '3', '4'];

interface BedroomsFilterProps {
  value: string;
  onChange: (v: string) => void;
  className?: string;
}

export function BedroomsFilter({ value, onChange, className }: BedroomsFilterProps) {
  const isCustomValue = value !== '' && !QUICK.includes(value);
  // Entered manually (via the menu) OR restoring a previously typed value after remount
  const [customMode, setCustomMode] = useState(isCustomValue);
  const showCustom = customMode || isCustomValue;

  if (showCustom) {
    return (
      <div className={`relative ${className || ''}`}>
        <input
          type="number"
          dir="ltr"
          autoFocus
          min={1}
          step={1}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder="مثلاً ۵"
          aria-label="تعداد خواب (عدد دلخواه)"
          className="crm-input rounded-xl bg-crm-bg/50 border-crm-border pl-9 text-left"
        />
        <button
          type="button"
          onClick={() => { setCustomMode(false); onChange(''); }}
          aria-label="بازگشت به انتخاب سریع خواب"
          title="بازگشت به انتخاب سریع"
          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground/60 hover:text-red-500 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <Select
      value={value || ALL}
      onValueChange={v => {
        if (v === ALL) onChange('');
        else if (v === CUSTOM) { setCustomMode(true); onChange(''); }
        else onChange(v);
      }}
    >
      <SelectTrigger className={`crm-select-trigger rounded-xl px-4 py-2.5 border-crm-border bg-crm-bg/50 ${className || ''}`} aria-label="تعداد خواب">
        <SelectValue placeholder="تعداد خواب" />
      </SelectTrigger>
      <SelectContent className="bg-crm-surface border border-crm-border">
        <SelectItem value={ALL} className="text-muted-foreground">همه</SelectItem>
        <SelectItem value="1">۱ خواب</SelectItem>
        <SelectItem value="2">۲ خواب</SelectItem>
        <SelectItem value="3">۳ خواب</SelectItem>
        <SelectItem value="4">۴ خواب</SelectItem>
        <SelectItem value={CUSTOM} className="text-emerald-600 font-medium">عدد دلخواه (۵ خواب یا بیشتر)…</SelectItem>
      </SelectContent>
    </Select>
  );
}
