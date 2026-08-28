'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { StaggerContainer, StaggerItem, ScrollReveal } from './animations-stagger';
import React, { useState, useEffect, useCallback } from 'react';
import { useCRMStore } from '@/lib/store';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Search, X, Loader2, Zap } from 'lucide-react';
import { apiGet, handleApiResponse } from '@/lib/api-client';
import type { SearchChip } from '@/types/crm-core';

export function SmartSearch() {
  const { searchQuery, setSearchQuery, setSearchFilters, removeSearchFilter, clearSearchFilters, setActiveTab, activeTab } = useCRMStore();
  const [chips, setChips] = useState<SearchChip[]>([]);
  const [loading, setLoading] = useState(false);

  const parseQuery = useCallback(async (q: string) => {
    if (!q || q.length < 1) { setChips([]); setSearchFilters([]); return; }
    setLoading(true);
    try {
      // ── CODE-BASED SEARCH: prioritize property code search ──
      // Convert Persian digits to standard for code matching
      const normalized = q
        .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d).toString())
        .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString())
        .trim();

      // If the query is numeric (e.g. "18", "00018") or contains a code pattern (e.g. "P-00018"),
      // create a direct code-based filter without going through the generic search API
      const isNumericOrCode = /^[\d]+$/.test(normalized) || /^P-[\d]+$/.test(normalized) || /^[Pp][\d]+$/.test(normalized);

      if (isNumericOrCode) {
        // Direct code search — construct chip for the code
        let codeValue = normalized;
        // If purely numeric, also search for P-padded format
        if (/^[\d]+$/.test(normalized)) {
          codeValue = normalized; // Keep the raw number for display, API will handle matching
        }
        setChips([{ key: 'code', label: `کد: ${q}`, value: codeValue }]);
        setSearchFilters([{ key: 'code', label: `کد: ${q}`, value: codeValue }]);
        // Auto-switch to appropriate tab: stay on current property tab, or default to rental
        const currentTab = useCRMStore.getState().activeTab;
        if (currentTab === 'sale-properties') {
          // Stay on sale-properties tab
        } else {
          setActiveTab('rental-properties');
        }
        setLoading(false);
        return;
      }

      // ── For non-code queries, use the smart search API for natural language parsing ──
      const data = await handleApiResponse(await apiGet(`/api/search?q=${encodeURIComponent(q)}`));
      if (data.chips) {
        setChips((data.chips as SearchChip[]));
        setSearchFilters((data.chips as any[]).map((c: any) => ({ key: c.key, label: c.label, value: c.value })));
        // Auto-switch tab based on parsed listingType or current context
        const listingTypeChip = (data.chips as any[]).find((c: any) => c.key === 'listingType');
        if (listingTypeChip?.value === 'sale') {
          setActiveTab('sale-properties');
        } else if (listingTypeChip?.value === 'rental') {
          setActiveTab('rental-properties');
        } else {
          // No explicit listingType — if there's a price filter, switch to sale
          const hasSaleChip = (data.chips as unknown[]).some((c: any) => c.key === 'maxTotalPrice');
          const hasRentalChip = (data.chips as unknown[]).some((c: any) => c.key === 'maxMortgage' || c.key === 'maxRent');
          if (hasSaleChip) {
            setActiveTab('sale-properties');
          } else if (hasRentalChip) {
            setActiveTab('rental-properties');
          } else {
            // Stay on current tab or default to rental
            const currentTab = useCRMStore.getState().activeTab;
            if (currentTab !== 'sale-properties' && currentTab !== 'rental-properties') {
              setActiveTab('rental-properties');
            }
          }
        }
      }
    } catch(e: any) { setChips([]); setSearchFilters([]); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => { if (searchQuery.length >= 1) parseQuery(searchQuery); else { setChips([]); setSearchFilters([]); } }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, parseQuery]);

  const handleChipClick = () => {
    const listingTypeChip = chips.find(c => c.key === 'listingType');
    if (listingTypeChip?.value === 'sale') {
      setActiveTab('sale-properties');
    } else if (listingTypeChip?.value === 'rental') {
      setActiveTab('rental-properties');
    } else if (chips.some(c => c.key === 'code')) {
      // Code search → stay on current property tab or default to rental
      const currentTab = useCRMStore.getState().activeTab;
      if (currentTab === 'sale-properties') {
        // Already on sale, stay
      } else {
        setActiveTab('rental-properties');
      }
    } else if (chips.some(c => c.key === 'maxTotalPrice')) {
      setActiveTab('sale-properties');
    } else if (chips.some(c => c.key === 'maxMortgage' || c.key === 'maxRent')) {
      setActiveTab('rental-properties');
    } else {
      setActiveTab('rental-properties');
    }
  };

  const handleRemoveChip = (key: string) => {
    setChips(chips.filter(c => c.key !== key));
    removeSearchFilter(key);
  };

  return (
    <motion.div initial={{ opacity: 0, x: -24, scale: 0.98, filter: 'blur(6px)' }} animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, x: 24, scale: 0.98, filter: 'blur(3px)' }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
    <div className="relative crm-search-animate">
      <div className="flex items-center gap-2 bg-crm-surface border border-crm-border rounded-lg p-2 transition-all duration-300 hover:border-crm-primary/30 focus-within:border-crm-primary/50 focus-within:shadow-[0_0_15px_rgba(59,130,246,0.15)]">
        <Search className="w-4 h-4 text-crm-primary/65" />
        <Input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="جست‌وجوی کد ملک... مثال: 18 یا P-00018"
          className="text-right bg-transparent border-0 focus-visible:ring-0 focus-visible:ring-offset-0 text-sm placeholder:text-muted-foreground/50"
        />
        {loading && <Loader2 className="w-4 h-4 animate-spin text-crm-primary/70" />}
        {searchQuery && (
          <Button variant="ghost" size="icon" className="h-5 w-5 hover:bg-crm-danger/10" onClick={() => { setSearchQuery(''); setChips([]); clearSearchFilters(); }}>
            <X className="w-3 h-3 text-muted-foreground/70" />
          </Button>
        )}
      </div>
      {chips.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="flex gap-1.5 mt-2 flex-wrap" onClick={handleChipClick}>
          {chips.map(chip => (
            <Badge key={chip.key} className="text-xs cursor-pointer crm-badge-active crm-badge-animate group hover:bg-crm-primary/15 transition-colors">
              <Zap className="w-2.5 h-2.5 ms-1 text-crm-primary/70" />
              {chip.label}
              <X className="w-3 h-3 ms-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => { e.stopPropagation(); handleRemoveChip(chip.key); }} />
            </Badge>
          ))}
        </motion.div>
      )}
    </div>
    </motion.div>
  );
}
