import { useState, useEffect, useCallback, memo, forwardRef, useRef, useMemo } from 'react';
import { Drug, UserMedication, AllergyEntry, SafetyAlert, OrganLoad } from '@/types';
import { runSafetyChecks } from '@/engines/safetyEngine';
import { getDosageOptionsMg, getDefaultDoseMg } from '@/engines/dosage';
import { useOpenFdaWarnings } from '@/hooks/useOpenFdaWarnings';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { MedicationSearchAutocomplete } from './MedicationSearchAutocomplete';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface MedicationSearchProps {
  onAdd: (med: UserMedication) => void;
  medications: UserMedication[];
  allergies: AllergyEntry[];
  organLoad: OrganLoad;
  onSafetyAlert: (alert: SafetyAlert) => void;
}

function createId() {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  } catch {
    // ignore
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizeNameForDuplicate(value?: string) {
  return (value ?? '').toLowerCase().replace(/[^a-z]/g, '').trim();
}

function normalizeIdForDuplicate(value?: string) {
  return (value ?? '').toLowerCase().trim();
}

function ingredientKeySet(drug: Drug) {
  const set = new Set<string>();
  (drug.ingredients ?? []).forEach(i => {
    const key = normalizeNameForDuplicate(i);
    if (key) set.add(key);
  });
  return set;
}

/** Pre-add safety alert preview */
const SafetyPreview = memo(forwardRef<HTMLDivElement, { alerts: SafetyAlert[] }>(function SafetyPreview(
  { alerts },
  ref
) {
  if (alerts.length === 0) return null;

  const sorted = [...alerts].sort((a, b) => {
    const rank = (sev: SafetyAlert['severity']) =>
      sev === 'critical' ? 3 : sev === 'high' ? 2 : sev === 'moderate' ? 1 : 0;
    const rankDiff = rank(b.severity) - rank(a.severity);
    if (rankDiff !== 0) return rankDiff;
    return (b.timestamp - a.timestamp) || a.id.localeCompare(b.id);
  });

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden space-y-1.5"
    >
      {sorted.map(alert => (
        <div
          key={alert.id}
          className={cn(
            'rounded-lg border p-2.5 text-xs',
            alert.severity === 'critical' || alert.severity === 'high'
              ? 'border-critical/30 bg-critical/5 text-critical'
              : alert.severity === 'moderate'
              ? 'border-warning/30 bg-warning/5 text-warning'
              : 'border-border bg-secondary/50 text-muted-foreground'
          )}
        >
          <p className="font-semibold">{alert.title}</p>
          <p className="mt-0.5 opacity-80">{alert.message}</p>
        </div>
      ))}
    </motion.div>
  );
}));

/** Dose & schedule configuration form */
type DoseFormProps = {
  dose: string; setDose: (v: string) => void;
  dosageOptions: number[];
  isDoseValid: boolean;
  timeOfDay: 'morning' | 'afternoon' | 'night'; setTimeOfDay: (v: 'morning' | 'afternoon' | 'night') => void;
  mealRelation: 'before' | 'after' | 'with' | 'anytime'; setMealRelation: (v: 'before' | 'after' | 'with' | 'anytime') => void;
  onAdd: () => void; hasHighRisk: boolean;
  requiresCriticalOverride: boolean;
};

const DoseForm = memo(forwardRef<HTMLDivElement, DoseFormProps>(function DoseForm(
  {
    dose, setDose, dosageOptions, timeOfDay, setTimeOfDay, mealRelation, setMealRelation,
    onAdd, hasHighRisk, isDoseValid, requiresCriticalOverride,
  },
  ref
) {
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      className="space-y-3 overflow-hidden"
    >
      <div className="inner-card space-y-3">
        {dosageOptions.length > 0 && (
          <div>
            <p className="label-text mb-1">Quick doses</p>
            <div className="flex flex-wrap gap-1.5">
              {dosageOptions.map(opt => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setDose(String(opt))}
                  className={cn(
                    'px-2.5 py-1 rounded-md text-xs font-medium transition-colors border',
                    Number(dose) === opt
                      ? 'bg-primary text-primary-foreground border-primary/30'
                      : 'bg-card text-muted-foreground border-border hover:text-foreground hover:bg-secondary/60'
                  )}
                >
                  {opt} mg
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label-text mb-1 block">Dose (mg)</label>
            <input
              type="number"
              min={1}
              step={1}
              value={dose}
              onChange={(e) => setDose(e.target.value)}
              className="w-full px-3 py-2 bg-card border border-border rounded-lg text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <div>
            <label className="label-text mb-1 block">Time</label>
            <select
              value={timeOfDay}
              onChange={(e) => setTimeOfDay(e.target.value as typeof timeOfDay)}
              className="w-full px-3 py-2 bg-card border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="morning">Morning</option>
              <option value="afternoon">Afternoon</option>
              <option value="night">Night</option>
            </select>
          </div>
        </div>
        <div>
          <label className="label-text mb-1 block">Meal Relation</label>
          <div className="flex gap-1.5 flex-wrap">
            {(['before', 'after', 'with', 'anytime'] as const).map(opt => (
              <button
                key={opt}
                onClick={() => setMealRelation(opt)}
                className={cn(
                  'px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors',
                  mealRelation === opt
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-card border border-border text-muted-foreground hover:text-foreground'
                )}
              >
                {opt === 'anytime' ? 'Anytime' : `${opt} meal`}
              </button>
            ))}
          </div>
        </div>
        <button
          onClick={onAdd}
          disabled={!dose || !isDoseValid}
          className={cn(
            'w-full py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
            hasHighRisk
              ? 'bg-critical text-critical-foreground hover:bg-critical/90'
              : 'bg-primary text-primary-foreground hover:bg-primary/90'
          )}
        >
          {requiresCriticalOverride
            ? 'Critical Allergy Override Required'
            : hasHighRisk
              ? 'Add Anyway (Risk Acknowledged)'
              : 'Add to Stack'}
        </button>
      </div>
    </motion.div>
  );
}));

export function MedicationSearch({ onAdd, medications, allergies, organLoad, onSafetyAlert }: MedicationSearchProps) {
  const [dose, setDose] = useState('');
  const [selectedDrug, setSelectedDrug] = useState<Drug | null>(null);
  const dosageOptions = selectedDrug ? getDosageOptionsMg(selectedDrug) : [];
  const doseNumber = Number(dose);
  const isDoseValid = Number.isFinite(doseNumber) && doseNumber > 0;
  const [medicineInfoOpen, setMedicineInfoOpen] = useState(false);
  const [fdaFetchEnabled, setFdaFetchEnabled] = useState(false);
  const openFda = useOpenFdaWarnings(selectedDrug?.genericName, { enabled: fdaFetchEnabled });
  const [timeOfDay, setTimeOfDay] = useState<'morning' | 'afternoon' | 'night'>('morning');
  const [mealRelation, setMealRelation] = useState<'before' | 'after' | 'with' | 'anytime'>('anytime');
  const [preAddAlerts, setPreAddAlerts] = useState<SafetyAlert[]>([]);
  const [autocompleteResetKey, setAutocompleteResetKey] = useState(0);
  const [confirmCriticalOverrideOpen, setConfirmCriticalOverrideOpen] = useState(false);
  const [confirmCriticalOverrideText, setConfirmCriticalOverrideText] = useState('');
  const isConfirmCriticalOverrideCorrect = confirmCriticalOverrideText.trim().toUpperCase() === 'ADD';
  const confirmCriticalOverrideInputRef = useRef<HTMLInputElement | null>(null);

  const duplicateMatch = useMemo(() => {
    if (!selectedDrug) return null;

    const selectedDrugId = normalizeIdForDuplicate(selectedDrug.id);
    const selectedGeneric = normalizeNameForDuplicate(selectedDrug.genericName);
    const selectedName = normalizeNameForDuplicate(selectedDrug.name);
    const selectedGroup = normalizeNameForDuplicate(selectedDrug.duplicateGroup);
    const selectedIngredients = ingredientKeySet(selectedDrug);

    const match = medications.find(m => {
      const existing = m.drug;
      const existingId = normalizeIdForDuplicate(existing.id);
      const existingGeneric = normalizeNameForDuplicate(existing.genericName);
      const existingName = normalizeNameForDuplicate(existing.name);
      const existingGroup = normalizeNameForDuplicate(existing.duplicateGroup);
      const existingIngredients = ingredientKeySet(existing);

      const idMatch = selectedDrugId && existingId && selectedDrugId === existingId;
      const genericMatch = selectedGeneric && existingGeneric && selectedGeneric === existingGeneric;
      const nameMatch = selectedName && existingName && selectedName === existingName;
      const groupMatch = selectedGroup && existingGroup && selectedGroup === existingGroup;
      const ingredientMatch = [...selectedIngredients].some(i => existingIngredients.has(i));

      return idMatch || genericMatch || nameMatch || groupMatch || ingredientMatch;
    });

    if (!match) return null;
    return {
      existingMedId: match.id,
      existingDrugName: match.drug.name,
      message: `Duplicate medication detected: ${selectedDrug.name} already exists in your stack.`,
    };
  }, [selectedDrug, medications]);

  const handleSelect = useCallback((drug: Drug) => {
    setSelectedDrug(drug);
    setDose(String(getDefaultDoseMg(drug)));
  }, []);

  // Recompute pre-add alerts as selection/dose changes (deterministic, local).
  useEffect(() => {
    if (!selectedDrug) return;

    const proposedDose = isDoseValid ? doseNumber : getDefaultDoseMg(selectedDrug);
    const alerts = runSafetyChecks(selectedDrug, medications, allergies, organLoad, proposedDose);
    setPreAddAlerts(alerts);
  }, [selectedDrug, doseNumber, isDoseValid, medications, allergies, organLoad]);

  // Reset openFDA-driven UI when a new drug is selected.
  useEffect(() => {
    setMedicineInfoOpen(false);
    setFdaFetchEnabled(false);
    setConfirmCriticalOverrideOpen(false);
    setConfirmCriticalOverrideText('');
  }, [selectedDrug?.id]);

  useEffect(() => {
    if (!confirmCriticalOverrideOpen) return;
    // Defer to next tick so the dialog content is mounted before focusing.
    const t = window.setTimeout(() => {
      confirmCriticalOverrideInputRef.current?.focus();
    }, 0);
    return () => window.clearTimeout(t);
  }, [confirmCriticalOverrideOpen]);

  const handleAdd = useCallback(() => {
    if (!selectedDrug || !isDoseValid) return;

    const hasCriticalAllergyAlert = preAddAlerts.some(
      a => a.type === 'allergy' && a.severity === 'critical'
    );
    if (hasCriticalAllergyAlert) {
      setConfirmCriticalOverrideText('');
      setConfirmCriticalOverrideOpen(true);
      return;
    }

    if (duplicateMatch) {
      onSafetyAlert({
        id: `duplicate-${selectedDrug.id}-${duplicateMatch.existingMedId}`,
        type: 'interaction',
        severity: 'moderate',
        title: `Duplicate medication detected: ${selectedDrug.name}`,
        message: duplicateMatch.message,
        recommendation: 'Review the stack before continuing to avoid duplicate therapy.',
        drugName: selectedDrug.name,
        timestamp: Date.now(),
      });
    }

    preAddAlerts.forEach(a => onSafetyAlert(a));

    onAdd({
      id: createId(),
      drug: selectedDrug,
      dose: doseNumber,
      timeOfDay,
      mealRelation,
      addedAt: Date.now(),
    });
    setSelectedDrug(null);
    setDose('');
    setTimeOfDay('morning');
    setMealRelation('anytime');
    setPreAddAlerts([]);
    setAutocompleteResetKey(k => k + 1);
  }, [selectedDrug, doseNumber, timeOfDay, mealRelation, onAdd, preAddAlerts, onSafetyAlert, isDoseValid, duplicateMatch]);

  const handleConfirmCriticalOverride = useCallback(() => {
    if (!selectedDrug || !isDoseValid) return;

    setConfirmCriticalOverrideText('');
    if (duplicateMatch) {
      onSafetyAlert({
        id: `duplicate-${selectedDrug.id}-${duplicateMatch.existingMedId}`,
        type: 'interaction',
        severity: 'moderate',
        title: `Duplicate medication detected: ${selectedDrug.name}`,
        message: duplicateMatch.message,
        recommendation: 'Review the stack before continuing to avoid duplicate therapy.',
        drugName: selectedDrug.name,
        timestamp: Date.now(),
      });
    }
    preAddAlerts.forEach(a => onSafetyAlert(a));
    onAdd({
      id: createId(),
      drug: selectedDrug,
      dose: doseNumber,
      timeOfDay,
      mealRelation,
      addedAt: Date.now(),
    });

    setConfirmCriticalOverrideOpen(false);
    setSelectedDrug(null);
    setDose('');
    setTimeOfDay('morning');
    setMealRelation('anytime');
    setPreAddAlerts([]);
    setAutocompleteResetKey(k => k + 1);
  }, [selectedDrug, isDoseValid, preAddAlerts, onSafetyAlert, onAdd, doseNumber, timeOfDay, mealRelation, duplicateMatch]);

  const criticalAllergyAlert = preAddAlerts.find(
    a => a.type === 'allergy' && a.severity === 'critical'
  );

  return (
    <div className="space-y-3">
      <MedicationSearchAutocomplete
        onSelect={handleSelect}
        resetKey={autocompleteResetKey}
      />

      {/* Pre-add safety alerts */}
      <AnimatePresence>
        <SafetyPreview alerts={preAddAlerts} />
      </AnimatePresence>

      {duplicateMatch && (
        <div className="rounded-lg border border-warning/40 bg-warning/10 p-2.5">
          <p className="text-xs font-semibold text-warning">Duplicate medication warning</p>
          <p className="text-xs text-warning/90 mt-0.5">{duplicateMatch.message}</p>
        </div>
      )}

      {/* Know your medicine (optional openFDA enrichment; only fetch on click) */}
      {selectedDrug && (
        <div className="inner-card">
          <div className="flex items-center justify-between gap-3">
            <p className="label-text">Know your medicine</p>
            <button
              type="button"
              onClick={() => {
                setFdaFetchEnabled(true);
                setMedicineInfoOpen(v => !v);
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-border bg-secondary/50 text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            >
              {medicineInfoOpen ? 'Hide' : 'Learn more'}
            </button>
          </div>

          <AnimatePresence>
            {medicineInfoOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-3 space-y-2">
                  {openFda.isFetching && (
                    <p className="text-[11px] text-muted-foreground">Loading medicine info…</p>
                  )}

                  {openFda.data && openFda.data.length > 0 ? (
                    <ul className="space-y-1.5">
                      {openFda.data.slice(0, 6).map((w, idx) => (
                        <li key={idx} className="text-[11px] text-muted-foreground leading-relaxed">
                          - {w}
                        </li>
                      ))}
                    </ul>
                  ) : !openFda.isFetching ? (
                    <p className="text-[11px] text-muted-foreground">
                      No label warnings found from openFDA for this generic name.
                    </p>
                  ) : null}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      <AnimatePresence>
        {selectedDrug && (
          <DoseForm
            dose={dose} setDose={setDose}
            dosageOptions={dosageOptions}
            isDoseValid={isDoseValid}
            timeOfDay={timeOfDay} setTimeOfDay={setTimeOfDay}
            mealRelation={mealRelation} setMealRelation={setMealRelation}
            onAdd={handleAdd}
            hasHighRisk={preAddAlerts.some(a => a.severity === 'high' || a.severity === 'critical')}
            requiresCriticalOverride={Boolean(criticalAllergyAlert)}
          />
        )}
      </AnimatePresence>

      <AlertDialog
        open={confirmCriticalOverrideOpen}
        onOpenChange={(open) => {
          setConfirmCriticalOverrideOpen(open);
          if (!open) setConfirmCriticalOverrideText('');
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Critical Allergy Conflict</AlertDialogTitle>
            <AlertDialogDescription>
              {criticalAllergyAlert?.message ?? 'This medication conflicts with your allergy profile.'}
              {' '}Adding it may be dangerous. Confirm only if explicitly prescribed by your clinician.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <label className="text-xs text-muted-foreground block">
              Type <span className="font-semibold text-foreground">ADD</span> to confirm
            </label>
            <input
              value={confirmCriticalOverrideText}
              onChange={(e) => setConfirmCriticalOverrideText(e.target.value)}
              ref={confirmCriticalOverrideInputRef}
              placeholder="ADD"
              className="w-full px-3 py-2 bg-card border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => {
                setConfirmCriticalOverrideOpen(false);
                setConfirmCriticalOverrideText('');
              }}
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmCriticalOverride}
              disabled={!isConfirmCriticalOverrideCorrect}
              className="bg-critical text-critical-foreground hover:bg-critical/90 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Confirm + Add
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
