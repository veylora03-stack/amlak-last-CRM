'use client';

/**
 * Shared advanced attribute filters for property / requirement modules.
 *
 * UX (v2 — grouped cards): each attribute (انباری، سال ساخت، طبقه، …) renders
 * as its own titled card so «از/تا» pairs are never ambiguous. Active cards
 * get an emerald highlight + dot, and every card (and the whole section) has a
 * one-click clear. A live count of active special filters is shown in the header.
 *
 * Contract (consumers MUST follow):
 * - `values` is a flat filter object. Number inputs ALWAYS emit the raw string
 *   value via `onChange` (including '' when cleared) — the CALLER is responsible
 *   for stripping empty strings before writing URL params.
 * - Selects emit '' when cleared (same stripping contract on the caller side).
 * - Switches emit booleans (callers map true → param 'true').
 * - Keys are emitted as `<prefix + Key>`: prefix='' → 'minFloor', prefix='req' → 'reqMinFloor'.
 * - The floorType manual text is kept under `<prefix>floorTypeCustom` (UI-only
 *   helper key) and resolved into floorType as `OTHER:<متن>` / 'OTHER' — callers
 *   never map the custom key to a query param.
 */

import React from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { DIRECTION_MAP, BATHROOM_TYPES, FLOOR_TYPES, toPersianDigits } from '@/lib/utils-crm';
import { SlidersHorizontal, X } from 'lucide-react';

interface PropertyAttributeFiltersProps {
  /** current filter values (flat object) */
  values: Record<string, any>;
  /** merge this patch into filters — caller handles setPage(1) and empty-strip */
  onChange: (patch: Record<string, any>) => void;
  /** 'property' → property wording/keys, 'requirement' → requirement wording/keys */
  mode: 'property' | 'requirement';
  /** '' for property/requirement modules, 'req' for customers module */
  prefix?: string;
}

// Sentinel for "cleared" select values (Radix Select forbids empty-string item values)
const ALL = '__all__';

export function PropertyAttributeFilters({ values, onChange, mode, prefix = '' }: PropertyAttributeFiltersProps) {
  // '' → keys as-is; 'req' → 'reqMinFloor' …
  const pk = (key: string) => (prefix ? `${prefix}${key.charAt(0).toUpperCase()}${key.slice(1)}` : key);

  const isActive = (key: string) => {
    const v = values[pk(key)];
    return v === true || (typeof v === 'string' && v.trim() !== '');
  };

  // Clear a whole group in one patch ('' = cleared — callers strip empties)
  const clearKeys = (...keys: string[]) => {
    const patch: Record<string, any> = {};
    keys.forEach(k => { patch[pk(k)] = ''; });
    onChange(patch);
  };

  // Number input: emits raw string ('' when cleared) — caller strips empties before params.set
  const numberInput = (field: string, placeholder: string) => {
    const key = pk(field);
    return (
      <input
        key={key}
        type="number"
        dir="ltr"
        value={values[key] || ''}
        onChange={e => onChange({ [key]: e.target.value })}
        placeholder={placeholder}
        aria-label={placeholder}
        className="crm-input rounded-lg bg-crm-surface/80 border-crm-border text-sm"
      />
    );
  };

  // Compact «از / تا» pair (context comes from the card title)
  const rangePair = (fromField: string, toField: string, fromPh = 'از', toPh = 'تا') => (
    <div className="grid grid-cols-2 gap-2">
      {numberInput(fromField, fromPh)}
      {numberInput(toField, toPh)}
    </div>
  );

  // Select: empty value '' = cleared (caller strips empties)
  const selectControl = (field: string, placeholder: string, options: Record<string, string>) => {
    const key = pk(field);
    return (
      <Select key={key} value={values[key] || ALL} onValueChange={v => onChange({ [key]: v === ALL ? '' : v })}>
        <SelectTrigger className="crm-select-trigger rounded-lg px-3 py-2.5 border-crm-border bg-crm-surface/80 text-sm" aria-label={placeholder}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent className="bg-crm-surface border border-crm-border">
          <SelectItem value={ALL} className="text-muted-foreground">همه</SelectItem>
          {Object.entries(options).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
        </SelectContent>
      </Select>
    );
  };

  // Borderless switch row — used INSIDE group cards (no nested border boxes)
  const switchControl = (field: string, label: string) => {
    const key = pk(field);
    return (
      <label key={key} className="flex items-center gap-2.5 cursor-pointer select-none py-0.5">
        <Switch checked={!!values[key]} onCheckedChange={v => onChange({ [key]: v })} aria-label={label} />
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
      </label>
    );
  };

  // ── isRenovated (property mode only): ''=همه / 'true' / 'false' ──
  const renovatedSelect = () => {
    const key = pk('isRenovated');
    const current = values[key] === 'true' ? 'true' : values[key] === 'false' ? 'false' : ALL;
    return (
      <Select key={key} value={current} onValueChange={v => onChange({ [key]: v === ALL ? '' : v })}>
        <SelectTrigger className="crm-select-trigger rounded-lg px-3 py-2.5 border-crm-border bg-crm-surface/80 text-sm" aria-label="بازسازی">
          <SelectValue placeholder="همه" />
        </SelectTrigger>
        <SelectContent className="bg-crm-surface border border-crm-border">
          <SelectItem value={ALL} className="text-muted-foreground">همه</SelectItem>
          <SelectItem value="true">بازسازی شده</SelectItem>
          <SelectItem value="false">بازسازی نشده</SelectItem>
        </SelectContent>
      </Select>
    );
  };

  // ── floorType + manual custom value (OTHER:<متن>) ──
  const floorTypeKey = pk('floorType');
  const floorTypeCustomKey = pk('floorTypeCustom');
  const floorTypeValue: string = values[floorTypeKey] || '';
  const isOtherFloor = floorTypeValue === 'OTHER' || floorTypeValue.startsWith('OTHER:');

  const floorTypeSelect = () => (
    <Select
      key={floorTypeKey}
      value={floorTypeValue || ALL}
      onValueChange={v => {
        if (v === ALL) onChange({ [floorTypeKey]: '' });
        else if (v === 'OTHER') {
          const custom = String(values[floorTypeCustomKey] || '').trim();
          onChange({ [floorTypeKey]: custom ? `OTHER:${custom}` : 'OTHER' });
        } else onChange({ [floorTypeKey]: v });
      }}
    >
      <SelectTrigger className="crm-select-trigger rounded-lg px-3 py-2.5 border-crm-border bg-crm-surface/80 text-sm" aria-label="جنس کف">
        <SelectValue placeholder="همه" />
      </SelectTrigger>
      <SelectContent className="bg-crm-surface border border-crm-border">
        <SelectItem value={ALL} className="text-muted-foreground">همه</SelectItem>
        {Object.entries(FLOOR_TYPES).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
      </SelectContent>
    </Select>
  );

  const floorTypeCustomInput = () => (
    <input
      key={floorTypeCustomKey}
      type="text"
      dir="rtl"
      value={values[floorTypeCustomKey] || ''}
      onChange={e => {
        const text = e.target.value;
        onChange({
          [floorTypeCustomKey]: text,
          [floorTypeKey]: text.trim() ? `OTHER:${text.trim()}` : 'OTHER',
        });
      }}
      placeholder="نوع کف‌پوش را دستی وارد کنید"
      aria-label="نوع کف‌پوش دستی"
      className="crm-input rounded-lg bg-crm-surface/80 border-crm-border text-sm"
    />
  );

  // ── Group card (plain function, NOT a component — avoids remount/focus loss) ──
  const groupCard = (title: string, keys: string[], content: React.ReactNode) => {
    const active = keys.some(isActive);
    return (
      <div
        className={`rounded-2xl border p-3 space-y-2.5 transition-colors duration-200 ${
          active
            ? 'border-emerald-500/40 bg-emerald-500/[0.04] shadow-[0_0_0_1px_rgba(16,185,129,0.08)]'
            : 'border-crm-border/70 bg-crm-bg/30'
        }`}
      >
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            {active && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" aria-hidden />}
            <span className={`text-xs font-bold truncate ${active ? 'text-emerald-700 dark:text-emerald-400' : 'text-foreground/80'}`}>{title}</span>
          </div>
          {active && (
            <button
              type="button"
              onClick={() => clearKeys(...keys)}
              aria-label={`پاک کردن فیلتر ${title}`}
              title={`پاک کردن فیلتر ${title}`}
              className="text-muted-foreground/50 hover:text-red-500 transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        {content}
      </div>
    );
  };

  // ── Active count across all special keys of this mode (UI-only *Custom keys excluded) ──
  const specialKeys = mode === 'property'
    ? ['hasStorage', 'minStorageCount', 'maxStorageCount', 'minStorageArea', 'maxStorageArea',
       'minYearBuilt', 'maxYearBuilt', 'minFloor', 'maxFloor', 'minUnitsPerFloor', 'maxUnitsPerFloor',
       'direction', 'bathroomType', 'hasBalcony', 'minBalconyArea', 'maxBalconyArea',
       'floorType', 'isRenovated', 'minPassageWidth', 'maxPassageWidth']
    : ['storageRequired', 'minStorageCount', 'maxStorageCount', 'minStorageArea', 'maxStorageArea',
       'minYearBuilt', 'maxYearBuilt', 'minFloor', 'maxFloor', 'minUnitsPerFloor', 'maxUnitsPerFloor',
       'direction', 'bathroomType', 'balconyRequired', 'minBalconyArea', 'maxBalconyArea',
       'floorType', 'renovatedRequired', 'minPassageWidth', 'maxPassageWidth'];
  const activeCount = specialKeys.filter(isActive).length;

  return (
    <div className="space-y-3">
      {/* Section header: title + live active count + clear-all */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-emerald-600" />
          <span className="text-foreground font-bold text-sm tracking-wide">
            {mode === 'property' ? 'فیلترهای ویژه املاک' : 'فیلترهای ویژه درخواست'}
          </span>
          {activeCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
              {toPersianDigits(activeCount)} فعال
            </span>
          )}
        </div>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={() => clearKeys(...specialKeys)}
            className="text-[11px] font-medium text-muted-foreground/70 hover:text-red-500 transition-colors underline underline-offset-4 decoration-dotted"
          >
            پاک کردن همه ویژه‌ها
          </button>
        )}
      </div>

      {/* Group cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 items-start">
        {/* 1) انباری */}
        {groupCard('انباری',
          mode === 'property'
            ? ['hasStorage', 'minStorageCount', 'maxStorageCount', 'minStorageArea', 'maxStorageArea']
            : ['storageRequired', 'minStorageCount', 'maxStorageCount', 'minStorageArea', 'maxStorageArea'],
          <>
            {mode === 'property' ? switchControl('hasStorage', 'انباری دارد') : switchControl('storageRequired', 'انباری داشته باشد')}
            {rangePair('minStorageCount', 'maxStorageCount', 'تعداد از', 'تعداد تا')}
            {rangePair('minStorageArea', 'maxStorageArea', 'متراژ از', 'متراژ تا')}
          </>
        )}

        {/* 2) سال ساخت */}
        {groupCard('سال ساخت', ['minYearBuilt', 'maxYearBuilt'],
          rangePair('minYearBuilt', 'maxYearBuilt')
        )}

        {/* 3) طبقه (یکی خالی = باز) */}
        {groupCard('طبقه', ['minFloor', 'maxFloor'],
          rangePair('minFloor', 'maxFloor')
        )}

        {/* 4) چند واحدی (واحد در هر طبقه) */}
        {groupCard('واحد در هر طبقه', ['minUnitsPerFloor', 'maxUnitsPerFloor'],
          rangePair('minUnitsPerFloor', 'maxUnitsPerFloor')
        )}

        {/* 5) موقعیت */}
        {groupCard('موقعیت', ['direction'],
          selectControl('direction', 'موقعیت', DIRECTION_MAP)
        )}

        {/* 6) سرویس بهداشتی */}
        {groupCard('سرویس بهداشتی', ['bathroomType'],
          selectControl('bathroomType', 'نوع سرویس', BATHROOM_TYPES)
        )}

        {/* 7) تراس */}
        {groupCard('تراس',
          mode === 'property'
            ? ['hasBalcony', 'minBalconyArea', 'maxBalconyArea']
            : ['balconyRequired', 'minBalconyArea', 'maxBalconyArea'],
          <>
            {mode === 'property' ? switchControl('hasBalcony', 'تراس/بالکن دارد') : switchControl('balconyRequired', 'تراس داشته باشد')}
            {rangePair('minBalconyArea', 'maxBalconyArea', 'متراژ از', 'متراژ تا')}
          </>
        )}

        {/* 8) جنس کف (+ متن دستی برای OTHER) */}
        {groupCard('جنس کف', ['floorType'],
          <div className="space-y-2">
            {floorTypeSelect()}
            {isOtherFloor && floorTypeCustomInput()}
          </div>
        )}

        {/* 9) بازسازی شده */}
        {groupCard('بازسازی', mode === 'property' ? ['isRenovated'] : ['renovatedRequired'],
          mode === 'property' ? renovatedSelect() : switchControl('renovatedRequired', 'بازسازی‌شده داشته باشد')
        )}

        {/* 10) معبر (عرض کوچه، متر) */}
        {groupCard('معبر (عرض کوچه)', ['minPassageWidth', 'maxPassageWidth'],
          rangePair('minPassageWidth', 'maxPassageWidth', 'از (متر)', 'تا (متر)')
        )}
      </div>
    </div>
  );
}
