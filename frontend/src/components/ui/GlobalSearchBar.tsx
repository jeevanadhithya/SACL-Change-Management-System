import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  Clock,
  Compass,
  CornerDownLeft,
  FileText,
  Package,
  Search,
  Tag,
  X,
} from 'lucide-react';
import type {
  ChangeRequestRecord,
  CompanyRecord,
  PartMasterRecord,
} from '../../types/pcms';
import type { NavSectionKey } from '../AppShell';
import { WORKFLOW_STAGE_ORDER } from '../../utils/workflow';

const RECENT_SEARCHES_KEY = 'sacl_pcms_recent_searches_v1';
const MAX_RECENT_SEARCHES = 6;

export interface SearchableNavItem {
  key: NavSectionKey;
  label: string;
  group: string;
}

interface GlobalSearchBarProps {
  searchQuery: string;
  pcrfs: ChangeRequestRecord[];
  companies: CompanyRecord[];
  parts: PartMasterRecord[];
  navItems: SearchableNavItem[];
  canViewCompanies: boolean;
  onSearchSubmit: (query: string) => void;
  onClearSearch: () => void;
  onSelectNav: (key: NavSectionKey) => void;
  onOpenPCRF: (pcrfId: string) => void;
  onViewCompany?: (companyId: string) => void;
}

type SuggestionKind = 'query' | 'recent' | 'pcrf' | 'page' | 'company' | 'part' | 'term';

interface SearchSuggestion {
  id: string;
  kind: SuggestionKind;
  primaryText: string;
  secondaryText?: string;
  badge?: string;
  searchTerm?: string;
  pcrfId?: string;
  navKey?: NavSectionKey;
  companyId?: string;
  score: number;
}

function loadRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, MAX_RECENT_SEARCHES)
      : [];
  } catch {
    return [];
  }
}

function saveRecentSearches(items: string[]) {
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(items.slice(0, MAX_RECENT_SEARCHES)));
  } catch {
    // ignore storage errors
  }
}

/**
 * Renders Google-style predictive completion highlighting:
 * - Prefix match: typed prefix normal weight, predicted remainder bold
 * - Substring match: matched term bold
 */
function renderPredictedText(text: string, query: string): React.ReactNode {
  const q = query.trim();
  if (!q) return <span>{text}</span>;

  const lowerText = text.toLowerCase();
  const lowerQ = q.toLowerCase();
  const idx = lowerText.indexOf(lowerQ);
  if (idx === -1) return <span>{text}</span>;

  if (idx === 0) {
    const prefix = text.slice(0, q.length);
    const completion = text.slice(q.length);
    return (
      <>
        <span className="font-normal text-[#111318]">{prefix}</span>
        <span className="font-bold text-[#111318]">{completion}</span>
      </>
    );
  }

  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + q.length);
  const after = text.slice(idx + q.length);
  return (
    <>
      <span className="font-normal text-[#344054]">{before}</span>
      <span className="font-bold text-[#111318]">{match}</span>
      <span className="font-normal text-[#344054]">{after}</span>
    </>
  );
}

export function GlobalSearchBar({
  searchQuery,
  pcrfs,
  companies,
  parts,
  navItems,
  canViewCompanies,
  onSearchSubmit,
  onClearSearch,
  onSelectNav,
  onOpenPCRF,
  onViewCompany,
}: GlobalSearchBarProps) {
  const [inputValue, setInputValue] = useState(searchQuery);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => loadRecentSearches());

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Sync external searchQuery reset/update
  useEffect(() => {
    setInputValue(searchQuery);
  }, [searchQuery]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function handleOutsideClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [open]);

  function recordRecentSearch(term: string) {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((t) => t.toLowerCase() !== clean.toLowerCase())].slice(
        0,
        MAX_RECENT_SEARCHES,
      );
      saveRecentSearches(next);
      return next;
    });
  }

  function removeRecentSearch(term: string, e: React.MouseEvent) {
    e.stopPropagation();
    e.preventDefault();
    setRecentSearches((prev) => {
      const next = prev.filter((t) => t !== term);
      saveRecentSearches(next);
      return next;
    });
  }

  const suggestions = useMemo<SearchSuggestion[]>(() => {
    const raw = inputValue.trim();
    const q = raw.toLowerCase();

    // Never show suggestions when search box is empty
    if (!q) {
      return [];
    }

    const matches: SearchSuggestion[] = [];
    const seenPrimary = new Set<string>();

    // 1. Top "Search for typed text" row
    matches.push({
      id: `query-${q}`,
      kind: 'query',
      primaryText: raw,
      secondaryText: 'Search Change Requests',
      searchTerm: raw,
      score: 1000,
    });

    // 2. Matching recent searches (prefix prioritized)
    for (const term of recentSearches) {
      const lower = term.toLowerCase();
      if (lower.includes(q) && lower !== q) {
        const starts = lower.startsWith(q);
        seenPrimary.add(lower);
        matches.push({
          id: `recent-${term}`,
          kind: 'recent',
          primaryText: term,
          searchTerm: term,
          score: starts ? 920 : 840,
        });
      }
    }

    // 3. Matching navigation pages (role-filtered)
    for (const nav of navItems) {
      const labelLower = nav.label.toLowerCase();
      const groupLower = nav.group.toLowerCase();
      if (labelLower.includes(q) || groupLower.includes(q)) {
        const starts = labelLower.startsWith(q);
        seenPrimary.add(labelLower);
        matches.push({
          id: `page-${nav.key}`,
          kind: 'page',
          primaryText: nav.label,
          secondaryText: nav.group,
          badge: 'Page',
          navKey: nav.key,
          score: starts ? 900 : 780,
        });
      }
    }

    // 4. Matching Change Requests (PCRFs)
    for (const p of pcrfs) {
      const stageLabel =
        WORKFLOW_STAGE_ORDER.find((s) => s.key === p.currentStage)?.label || p.currentStage;
      const pcrfNoLower = p.pcrfNo.toLowerCase();
      const partNameLower = (p.form1.partName || '').toLowerCase();
      const partNoLower = (p.form1.partNo || '').toLowerCase();
      const customerLower = (p.form1.customer || '').toLowerCase();
      const deptLower = (p.form1.department || '').toLowerCase();
      const companyLower = (p.companyName || '').toLowerCase();
      const statusLower = (p.overallStatus || '').toLowerCase();
      const stageLower = stageLabel.toLowerCase();

      const matched =
        pcrfNoLower.includes(q) ||
        partNameLower.includes(q) ||
        partNoLower.includes(q) ||
        customerLower.includes(q) ||
        deptLower.includes(q) ||
        companyLower.includes(q) ||
        statusLower.includes(q) ||
        stageLower.includes(q);

      if (matched) {
        const starts =
          pcrfNoLower.startsWith(q) ||
          partNameLower.startsWith(q) ||
          partNoLower.startsWith(q) ||
          customerLower.startsWith(q);
        const primary =
          partNameLower.startsWith(q)
            ? p.form1.partName
            : pcrfNoLower.startsWith(q)
              ? p.pcrfNo
              : `${p.pcrfNo} — ${p.form1.partName}`;
        matches.push({
          id: `pcrf-${p.id}`,
          kind: 'pcrf',
          primaryText: primary,
          secondaryText: `${p.pcrfNo} · ${p.form1.customer}`,
          badge: 'PCRF',
          pcrfId: p.id,
          score: starts ? 890 : 760,
        });
      }
    }

    // 5. Matching Companies (if permitted)
    if (canViewCompanies) {
      for (const c of companies) {
        const codeLower = c.code.toLowerCase();
        const nameLower = c.name.toLowerCase();
        const unitLower = (c.unitName || '').toLowerCase();
        const locLower = (c.location || '').toLowerCase();
        if (
          codeLower.includes(q) ||
          nameLower.includes(q) ||
          unitLower.includes(q) ||
          locLower.includes(q)
        ) {
          const starts = nameLower.startsWith(q) || codeLower.startsWith(q);
          matches.push({
            id: `company-${c.id}`,
            kind: 'company',
            primaryText: c.name,
            secondaryText: `${c.code} · ${c.location || c.unitName}`,
            badge: 'Company',
            companyId: c.id,
            score: starts ? 870 : 730,
          });
        }
      }
    }

    // 6. Matching Parts / Components
    for (const pt of parts) {
      const partNameLower = pt.partName.toLowerCase();
      const partNoLower = pt.partNumber.toLowerCase();
      const custLower = (pt.customer || '').toLowerCase();
      if (partNameLower.includes(q) || partNoLower.includes(q) || custLower.includes(q)) {
        const key = `${partNameLower}|${partNoLower}`;
        if (!seenPrimary.has(key)) {
          seenPrimary.add(key);
          const starts = partNameLower.startsWith(q) || partNoLower.startsWith(q);
          matches.push({
            id: `part-${pt.id}`,
            kind: 'part',
            primaryText: pt.partName,
            secondaryText: `${pt.partNumber}${pt.customer ? ` · ${pt.customer}` : ''}`,
            badge: 'Part',
            searchTerm: pt.partNumber,
            score: starts ? 830 : 700,
          });
        }
      }
    }

    // 7. Predictive website keywords (departments, customers, facilities, statuses)
    const termPool = new Set<string>();
    for (const p of pcrfs) {
      if (p.form1.customer) termPool.add(p.form1.customer);
      if (p.form1.department) termPool.add(p.form1.department);
      if (p.form1.partName) termPool.add(p.form1.partName);
    }
    for (const staticTerm of [
      'Foundry Operations',
      'Machine Shop',
      'In Review',
      'In Implementation',
      'Closed',
      'Returned',
      'Feasibility Report',
      'Risk Analysis',
      'Timing Plan',
      'PTR Initiation',
      'PPAP Initiation',
    ]) {
      termPool.add(staticTerm);
    }

    for (const term of termPool) {
      const lower = term.toLowerCase();
      if (lower.startsWith(q) && lower !== q && !seenPrimary.has(lower)) {
        seenPrimary.add(lower);
        matches.push({
          id: `term-${lower}`,
          kind: 'term',
          primaryText: term,
          searchTerm: term,
          score: 810,
        });
      }
    }

    // Sort highest score first and cap cleanly at 7 suggestions
    return matches.sort((a, b) => b.score - a.score).slice(0, 7);
  }, [inputValue, recentSearches, pcrfs, companies, parts, navItems, canViewCompanies]);

  function executeSuggestion(item: SearchSuggestion) {
    setOpen(false);
    setActiveIndex(-1);

    if (item.kind === 'pcrf' && item.pcrfId) {
      recordRecentSearch(item.primaryText);
      onOpenPCRF(item.pcrfId);
      return;
    }

    if (item.kind === 'page' && item.navKey) {
      onSelectNav(item.navKey);
      return;
    }

    if (item.kind === 'company' && item.companyId && onViewCompany) {
      recordRecentSearch(item.primaryText);
      onViewCompany(item.companyId);
      return;
    }

    const queryToRun = (item.searchTerm ?? item.primaryText).trim();
    setInputValue(queryToRun);
    if (queryToRun) {
      recordRecentSearch(queryToRun);
      onSearchSubmit(queryToRun);
    } else {
      onClearSearch();
    }
  }

  function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    if (open && activeIndex >= 0 && suggestions[activeIndex]) {
      executeSuggestion(suggestions[activeIndex]);
      return;
    }
    const clean = inputValue.trim();
    setOpen(false);
    setActiveIndex(-1);
    if (clean) {
      recordRecentSearch(clean);
      onSearchSubmit(clean);
    } else {
      onClearSearch();
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    const hasQuery = inputValue.trim().length > 0;
    if (e.key === 'ArrowDown') {
      if (!hasQuery || suggestions.length === 0) return;
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(0);
      } else {
        setActiveIndex((prev) => (prev + 1) % suggestions.length);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      if (!hasQuery || suggestions.length === 0) return;
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(suggestions.length - 1);
      } else {
        setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
      }
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      handleSubmit();
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      setActiveIndex(-1);
      inputRef.current?.blur();
    }
  }

  function handleClear() {
    setInputValue('');
    setActiveIndex(-1);
    setOpen(false);
    onClearSearch();
    inputRef.current?.focus();
  }

  function renderIcon(kind: SuggestionKind) {
    switch (kind) {
      case 'recent':
        return <Clock className="w-3.5 h-3.5 text-[#98A2B3] shrink-0" />;
      case 'pcrf':
        return <FileText className="w-3.5 h-3.5 text-[#F28C00] shrink-0" />;
      case 'page':
        return <Compass className="w-3.5 h-3.5 text-[#5C6470] shrink-0" />;
      case 'company':
        return <Building2 className="w-3.5 h-3.5 text-[#D97700] shrink-0" />;
      case 'part':
        return <Package className="w-3.5 h-3.5 text-[#5C6470] shrink-0" />;
      case 'term':
        return <Tag className="w-3.5 h-3.5 text-[#98A2B3] shrink-0" />;
      default:
        return <Search className="w-3.5 h-3.5 text-[#5C6470] shrink-0" />;
    }
  }

  const showDropdown = open && inputValue.trim().length > 0 && suggestions.length > 0;

  return (
    <div ref={containerRef} className="relative hidden md:block w-64 lg:w-80">
      <form onSubmit={handleSubmit} role="search" className="relative flex items-center">
        <Search
          className={`w-4 h-4 absolute left-3 pointer-events-none transition-colors ${
            showDropdown ? 'text-[#D97700]' : 'text-[#98A2B3]'
          }`}
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showDropdown}
          aria-controls="global-search-suggestions"
          aria-label="Search PCRF, part, customer, or page"
          autoComplete="off"
          spellCheck={false}
          value={inputValue}
          onFocus={() => {
            if (inputValue.trim().length > 0) {
              setOpen(true);
            }
          }}
          onChange={(e) => {
            const val = e.target.value;
            setInputValue(val);
            setActiveIndex(-1);
            setOpen(val.trim().length > 0);
            if (!val.trim() && searchQuery) {
              onClearSearch();
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search PCRF, part, customer..."
          className={`w-full h-9 pl-9 ${
            inputValue ? 'pr-8' : 'pr-3'
          } text-xs bg-[#F8F9FB] border border-[#E4E7EC] rounded-lg text-[#111318] placeholder:text-[#98A2B3] focus:outline-none focus:bg-white focus:border-[#F28C00] focus:ring-2 focus:ring-[#F28C00]/15 transition-all`}
        />
        {inputValue && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={handleClear}
            className="absolute right-2 w-5 h-5 rounded-full flex items-center justify-center text-[#98A2B3] hover:text-[#111318] hover:bg-[#EEF0F4] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </form>

      {showDropdown && (
        <div
          id="global-search-suggestions"
          role="listbox"
          aria-label="Search suggestions"
          className="absolute left-0 right-0 top-full mt-1.5 w-full z-[120] overflow-y-auto max-h-[288px] rounded-lg border border-[#D4D8E0] bg-white p-1.5 shadow-[0_12px_32px_-8px_rgba(16,24,40,0.16),0_4px_12px_-4px_rgba(16,24,40,0.06)] focus:outline-none"
        >
          <div className="space-y-0.5">
            {suggestions.map((item, idx) => {
              const isHighlighted = idx === activeIndex;
              const isDirectQuery = item.kind === 'query';
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={isHighlighted}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    executeSuggestion(item);
                  }}
                  className={`w-full text-left px-2.5 py-2 rounded-md text-[13px] leading-5 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    isHighlighted
                      ? 'bg-[#FFF6EB] text-[#B45309] font-medium'
                      : 'text-[#111318] font-normal hover:bg-[#F4F5F7]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    {renderIcon(item.kind)}
                    <div className="min-w-0 flex-1">
                      <div className="text-[12.5px] leading-4 truncate">
                        {isDirectQuery ? (
                          <>
                            <span className="font-semibold text-[#111318]">{item.primaryText}</span>
                            <span className="text-[#5C6470] text-[11.5px]"> — Search</span>
                          </>
                        ) : (
                          renderPredictedText(item.primaryText, inputValue)
                        )}
                      </div>
                      {!isDirectQuery && item.secondaryText && (
                        <p className="text-[10.5px] leading-3.5 text-[#667085] truncate mt-0.5">
                          {item.secondaryText}
                        </p>
                      )}
                    </div>
                  </div>

                  {item.kind === 'recent' ? (
                    <span
                      role="button"
                      tabIndex={-1}
                      aria-label={`Remove ${item.primaryText} from recent searches`}
                      onMouseDown={(e) => removeRecentSearch(item.primaryText, e)}
                      className="w-5 h-5 rounded flex items-center justify-center text-[#98A2B3] hover:text-[#111318] hover:bg-[#EAECF0] transition-colors shrink-0"
                    >
                      <X className="w-3 h-3" />
                    </span>
                  ) : item.badge ? (
                    <span className="text-[10px] font-medium text-[#667085] bg-[#F4F5F7] px-1.5 py-0.5 rounded shrink-0">
                      {item.badge}
                    </span>
                  ) : isDirectQuery ? (
                    <CornerDownLeft className="w-3.5 h-3.5 text-[#98A2B3] shrink-0" aria-hidden="true" />
                  ) : (
                    <ArrowUpRight className="w-3 h-3 text-[#98A2B3] shrink-0" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
