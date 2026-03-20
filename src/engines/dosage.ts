import { Drug } from '@/types';

const DEFAULT_DOSAGE_OPTIONS_MG = [50, 100, 250];

export function getDosageOptionsMg(drug: Drug): number[] {
  if (drug.dosageOptionsMg && drug.dosageOptionsMg.length > 0) {
    return [...new Set(drug.dosageOptionsMg)].sort((a, b) => a - b);
  }

  // Lightweight deterministic defaults by common categories
  const cat = drug.category.toLowerCase();
  if (cat.includes('nsaid')) return [200, 400, 600];
  if (cat.includes('analgesic') || drug.id === 'paracetamol') return [250, 500, 650];

  return DEFAULT_DOSAGE_OPTIONS_MG;
}

export function getDefaultDoseMg(drug: Drug): number {
  const opts = getDosageOptionsMg(drug);
  // Prefer 500mg when available; otherwise take the middle option.
  if (opts.includes(500)) return 500;
  return opts[Math.floor(opts.length / 2)] ?? 100;
}

