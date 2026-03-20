import { UserMedication } from '@/types';
import { X, Clock, Pill } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useMemo } from 'react';
import { cn } from '@/lib/utils';

interface MedicationStackProps {
  medications: UserMedication[];
  onRemove: (id: string) => void;
}

const timeIcons: Record<string, string> = {
  morning: '🌅',
  afternoon: '☀️',
  night: '🌙',
};

export function MedicationStack({ medications, onRemove }: MedicationStackProps) {
  const duplicateIds = useMemo(() => {
    const normalizeName = (v?: string) => (v ?? '').toLowerCase().replace(/[^a-z]/g, '').trim();
    const normalizeId = (v?: string) => (v ?? '').toLowerCase().trim();
    const ingredientKey = (m: UserMedication) =>
      new Set((m.drug.ingredients ?? []).map(i => normalizeName(i)).filter(Boolean));

    const out = new Set<string>();
    for (let i = 0; i < medications.length; i++) {
      for (let j = i + 1; j < medications.length; j++) {
        const a = medications[i];
        const b = medications[j];
        const aId = normalizeId(a.drug.id);
        const bId = normalizeId(b.drug.id);
        const aGeneric = normalizeName(a.drug.genericName);
        const bGeneric = normalizeName(b.drug.genericName);
        const aGroup = normalizeName(a.drug.duplicateGroup);
        const bGroup = normalizeName(b.drug.duplicateGroup);
        const aIng = ingredientKey(a);
        const bIng = ingredientKey(b);
        const ingredientMatch = [...aIng].some(k => bIng.has(k));

        if (
          (aId && bId && aId === bId) ||
          (aGeneric && bGeneric && aGeneric === bGeneric) ||
          (aGroup && bGroup && aGroup === bGroup) ||
          ingredientMatch
        ) {
          out.add(a.id);
          out.add(b.id);
        }
      }
    }
    return out;
  }, [medications]);

  if (medications.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center">
        <Pill className="h-8 w-8 text-muted-foreground/30 mb-2" />
        <p className="text-sm text-muted-foreground">No medications added</p>
        <p className="text-xs text-muted-foreground/60 mt-1">Search above to add medications</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <AnimatePresence mode="popLayout">
        {medications.map(med => (
          <motion.div
            key={med.id}
            layout
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className={cn(
              'inner-card flex items-start justify-between gap-2',
              duplicateIds.has(med.id) && 'border-warning/60 bg-warning/5'
            )}
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-foreground truncate">{med.drug.name}</span>
                <span className="text-xs tabular-nums text-muted-foreground">{med.dose}mg</span>
              </div>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs">{timeIcons[med.timeOfDay]}</span>
                <span className="text-xs text-muted-foreground capitalize">{med.timeOfDay}</span>
                <span className="text-muted-foreground/30">·</span>
                <Clock className="h-3 w-3 text-muted-foreground/50" />
                <span className="text-xs text-muted-foreground capitalize">{med.mealRelation === 'anytime' ? 'Anytime' : `${med.mealRelation} meal`}</span>
              </div>
              <p className="text-[10px] text-muted-foreground/60 mt-1">
                t½ {med.drug.halfLife}h · {med.drug.category}
              </p>
              {duplicateIds.has(med.id) && (
                <p className="text-[10px] text-warning mt-1">
                  Duplicate medication detected for this stack entry.
                </p>
              )}
            </div>
            <button
              onClick={() => onRemove(med.id)}
              className="p-1 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors flex-shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
