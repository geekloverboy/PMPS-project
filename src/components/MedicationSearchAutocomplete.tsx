import { useEffect, useMemo, useRef, useState } from 'react';
import { Drug } from '@/types';
import { searchDrugs } from '@/data/drugs';
import { Search, Pill } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { HighlightMatch } from '@/lib/highlight.tsx';

interface MedicationSearchAutocompleteProps {
  onSelect: (drug: Drug) => void;
  placeholder?: string;
  resetKey?: number;
  maxResults?: number;
}

export function MedicationSearchAutocomplete({
  onSelect,
  placeholder = 'Search medications...',
  resetKey = 0,
  maxResults = 5,
}: MedicationSearchAutocompleteProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Drug[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const normalizedQuery = useMemo(() => query.trim(), [query]);
  const [debouncedQuery, setDebouncedQuery] = useState(normalizedQuery);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(normalizedQuery), 80);
    return () => window.clearTimeout(t);
  }, [normalizedQuery]);

  useEffect(() => {
    setQuery('');
    setResults([]);
    setIsOpen(false);
    setHasSearched(false);
    setActiveIndex(-1);
  }, [resetKey]);

  useEffect(() => {
    if (debouncedQuery.length < 1) {
      setResults([]);
      setIsOpen(false);
      setHasSearched(false);
      setActiveIndex(-1);
      return;
    }

    // LOCAL PRIMARY: immediate local search on typing, no Enter required and no external APIs.
    const local = searchDrugs(debouncedQuery).slice(0, maxResults);
    setResults(local);
    setIsOpen(true);
    setHasSearched(true);
    setActiveIndex(local.length > 0 ? 0 : -1);
  }, [debouncedQuery, maxResults]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  return (
    <div ref={containerRef} className="space-y-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => {
            if (debouncedQuery.length > 0) setIsOpen(true);
          }}
          placeholder={placeholder}
          role="combobox"
          aria-expanded={isOpen}
          aria-controls="medication-search-list"
          aria-activedescendant={activeIndex >= 0 ? `medication-search-option-${results[activeIndex]?.id}` : undefined}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (!isOpen || activeIndex < 0 || !results[activeIndex]) return;
              onSelect(results[activeIndex]);
              setQuery('');
              setIsOpen(false);
              setHasSearched(false);
              setActiveIndex(-1);
              return;
            }

            if (e.key === 'Escape') {
              setIsOpen(false);
              setActiveIndex(-1);
              return;
            }

            if (!results.length) return;

            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setIsOpen(true);
              setActiveIndex(prev => Math.min(results.length - 1, prev < 0 ? 0 : prev + 1));
              return;
            }

            if (e.key === 'ArrowUp') {
              e.preventDefault();
              setIsOpen(true);
              setActiveIndex(prev => Math.max(0, prev < 0 ? results.length - 1 : prev - 1));
              return;
            }
          }}
          className="w-full pl-10 pr-10 py-2.5 bg-secondary/50 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all placeholder:text-muted-foreground"
        />

        <AnimatePresence>
          {isOpen && (
            <motion.div
              id="medication-search-list"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15, ease: [0.25, 0.1, 0.25, 1] }}
              className="absolute z-50 top-full mt-1 w-full bg-card border border-border rounded-lg shadow-modal overflow-hidden max-h-64 overflow-y-auto"
            >
              {results.length > 0 ? (
                results.map((drug, idx) => {
                  const isBest = idx === 0;
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={drug.id}
                      type="button"
                      onClick={() => {
                        onSelect(drug);
                        // Clear input on selection (requested)
                        setQuery('');
                        setIsOpen(false);
                        setHasSearched(false);
                        setActiveIndex(-1);
                      }}
                      id={`medication-search-option-${drug.id}`}
                      className={cn(
                        'w-full text-left px-4 py-3 transition-colors border-b border-border/50 last:border-0',
                        isActive
                          ? 'bg-primary/10'
                          : isBest
                            ? 'bg-secondary/30 ring-1 ring-primary/20'
                            : 'hover:bg-secondary/60'
                      )}
                    >
                      <p className="text-sm font-medium text-foreground">
                        <HighlightMatch text={drug.name} query={query} />
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {drug.genericName}
                        {drug.brandNames.length > 0 ? ` · ${drug.brandNames[0]}` : ''}
                      </p>
                    </button>
                  );
                })
              ) : hasSearched ? (
                <div className="flex flex-col items-center py-6 px-4 text-center">
                  <Pill className="h-6 w-6 text-muted-foreground/30 mb-2" />
                  <p className="text-sm text-muted-foreground">No medications found.</p>
                  <p className="text-xs text-muted-foreground/60 mt-0.5">Try a different name.</p>
                </div>
              ) : null}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

