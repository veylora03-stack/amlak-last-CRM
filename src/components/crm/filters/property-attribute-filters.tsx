'use client';

/**
 * Shared advanced attribute filters for property / requirement modules.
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
import { DIRECTION_MAP, BATHROOM_TYPES, FLOOR_TYPES } from '@/lib/utils-crm';
import { SlidersHorizontal } from 'lucide-react';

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
        className="crm-input rounded-xl bg-crm-bg/50 border-crm-border"
      />
    );
  };

  // Select: empty value '' = cleared (caller strips empties)
  const selectControl = (field: string, placeholder: string, options: Record<string, string>) => {
    const key = pk(field);
    return (
      <Select key={key} value={values[key] || ALL} onValueChange={v => onChange({ [key]: v === ALL ? '' : v })}>
        <SelectTrigger className="crm-select-trigger rounded-xl px-4 py-2.5 border-crm-border bg-crm-bg/50" aria-label={placeholder}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent className="bg-crm-surface border border-crm-border">
          <SelectItem value={ALL} className="text-muted-foreground">همه</SelectItem>
          {Object.entries(options).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
        </SelectContent>
      </Select>
    );
  };

  const switchControl = (field: string, label: string) => {
    const key = pk(field);
    return (
      <div key={key} className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-crm-bg/50 border border-crm-border">
        <Switch checked={!!values[key]} onCheckedChange={v => onChange({ [key]: v })} aria-label={label} />
        <span className="text-sm text-muted-foreground font-medium">{label}</span>
      </div>
    );
  };

  // ── isRenovated (property mode only): ''=همه / 'true' / 'false' ──
  const renovatedSelect = () => {
    const key = pk('isRenovated');
    const current = values[key] === 'true' ? 'true' : values[key] === 'false' ? 'false' : ALL;
    return (
      <Select key={key} value={current} onValueChange={v => onChange({ [key]: v === ALL ? '' : v })}>
        <SelectTrigger className="crm-select-trigger rounded-xl px-4 py-2.5 border-crm-border bg-crm-bg/50" aria-label="بازسازی">
          <SelectValue placeholder="بازسازی" />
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
      <SelectTrigger className="crm-select-trigger rounded-xl px-4 py-2.5 border-crm-border bg-crm-bg/50" aria-label="جنس کف">
        <SelectValue placeholder="جنس کف" />
      </SelectTrigger>
      <SelectContent className="bg-crm-surface border border-crm-border">
        <SelectItem value={ALL} className="text-muted-foreground">همه</SelectItem>
        {Object.entries(FLOOR_TYPES).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
      </SelectContent>
    </Select>
  );

  const floorTypeCustomInput = () => (
    <div key={floorTypeCustomKey} className="col-span-full">
      <input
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
        className="crm-input rounded-xl bg-crm-bg/50 border-crm-border"
      />
    </div>
  );

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {/* Section title */}
      <div className="col-span-full flex items-center gap-2">
        <SlidersHorizontal className="w-4 h-4 text-emerald-600" />
        <span className="text-foreground font-bold text-sm tracking-wide">
          {mode === 'property' ? 'فیلترهای ویژه املاک' : 'فیلترهای ویژه درخواست'}
        </span>
      </div>

      {/* 1) انباری */}
      {mode === 'property' ? switchControl('hasStorage', 'انباری') : switchControl('storageRequired', 'انباری داشته باشد')}
      {mode === 'property' && numberInput('minStorageCount', 'تعداد از')}
      {mode === 'property' && numberInput('maxStorageCount', 'تعداد تا')}
      {mode === 'requirement' && numberInput('minStorageCount', 'حداقل تعداد')}
      {numberInput('minStorageArea', 'متراژ از')}
      {numberInput('maxStorageArea', 'متراژ تا')}

      {/* 2) سال ساخت */}
      {numberInput('minYearBuilt', 'سال ساخت از')}
      {numberInput('maxYearBuilt', 'سال ساخت تا')}

      {/* 3) طبقه (یکی خالی = باز) */}
      {numberInput('minFloor', 'طبقه از')}
      {numberInput('maxFloor', 'طبقه تا')}

      {/* 4) چند واحدی (واحد در طبقه) */}
      {numberInput('minUnitsPerFloor', 'واحد در طبقه از')}
      {numberInput('maxUnitsPerFloor', 'واحد در طبقه تا')}

      {/* 5) موقعیت */}
      {selectControl('direction', 'موقعیت', DIRECTION_MAP)}

      {/* 6) سرویس */}
      {selectControl('bathroomType', 'نوع سرویس', BATHROOM_TYPES)}

      {/* 7) تراس */}
      {mode === 'property' ? switchControl('hasBalcony', 'تراس/بالکن') : switchControl('balconyRequired', 'تراس داشته باشد')}
      {numberInput('minBalconyArea', 'متراژ تراس از')}
      {numberInput('maxBalconyArea', 'متراژ تراس تا')}

      {/* 8) جنس کف (+ متن دستی برای OTHER) */}
      {floorTypeSelect()}
      {isOtherFloor && floorTypeCustomInput()}

      {/* 9) بازسازی شده */}
      {mode === 'property' ? renovatedSelect() : switchControl('renovatedRequired', 'بازسازی‌شده')}

      {/* 10) معبر (عرض کوچه، متر) */}
      {numberInput('minPassageWidth', 'معبر از (متر)')}
      {numberInput('maxPassageWidth', 'معبر تا (متر)')}
    </div>
  );
}
