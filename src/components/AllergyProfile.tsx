import { useState } from 'react';
import { AllergyEntry, Drug, UserMedication } from '@/types';
import { ShieldAlert, X, Plus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { MedicationSearchAutocomplete } from './MedicationSearchAutocomplete';
import { checkAllergyForDrug } from '@/engines/allergyEngine';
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

interface AllergyProfileProps {
  allergies: AllergyEntry[];
  medications?: UserMedication[];
  onAdd: (entry: Omit<AllergyEntry, 'id'>) => void;
  onRemove: (id: string) => void;
  onRemoveMedication?: (id: string) => void;
}

const severityColors: Record<string, string> = {
  low: 'bg-safe/10 text-safe border-safe/20',
  moderate: 'bg-warning/10 text-warning border-warning/20',
  high: 'bg-critical/10 text-critical border-critical/20',
};

const severityRank: Record<AllergyEntry['severity'], number> = {
  low: 0,
  moderate: 1,
  high: 2,
};

export function AllergyProfile({ allergies, medications = [], onAdd, onRemove, onRemoveMedication }: AllergyProfileProps) {
  const [severity, setSeverity] = useState<'low' | 'moderate' | 'high'>('moderate');
  const [showForm, setShowForm] = useState(false);
  const [selectedDrug, setSelectedDrug] = useState<Drug | null>(null);
  const [autocompleteResetKey, setAutocompleteResetKey] = useState(0);
  const [formError, setFormError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [removeConfirmText, setRemoveConfirmText] = useState('');
  const [pendingRemoveId, setPendingRemoveId] = useState<string | null>(null);
  const [pendingConflict, setPendingConflict] = useState<{
    entry: Omit<AllergyEntry, 'id'>;
    conflictingMeds: UserMedication[];
  } | null>(null);

  const normalizeName = (value?: string) => (value ?? '').toLowerCase().replace(/[^a-z]/g, '');
  const normalizeId = (value?: string) => (value ?? '').toLowerCase().trim();
  const isConfirmCorrect = confirmText.trim().toUpperCase() === 'ADD';
  const isRemoveConfirmCorrect = removeConfirmText.trim().toUpperCase() === 'REMOVE';

  const getDuplicateMatches = (drug: Drug) => {
    const selectedId = normalizeId(drug.id);
    const selectedName = normalizeName(drug.genericName ?? drug.name);
    return allergies.filter(a => {
      const existingId = normalizeId(a.drugId);
      const existingName = normalizeName(a.drugName);
      return (
        (selectedId.length > 0 && existingId === selectedId) ||
        (selectedName.length > 0 && existingName === selectedName)
      );
    });
  };

  const requestAdd = () => {
    if (!selectedDrug) return;

    setFormError('');
    const duplicates = getDuplicateMatches(selectedDrug);
    if (duplicates.length > 0) {
      const maxExistingRank = Math.max(...duplicates.map(a => severityRank[a.severity]));
      const incomingRank = severityRank[severity];

      // Allow only severity escalation (e.g., Moderate -> High).
      if (incomingRank <= maxExistingRank) {
        setFormError('This allergy is already recorded at the same or higher severity.');
        return;
      }
    }

    // Open confirmation step instead of directly adding.
    setConfirmText('');
    setConfirmOpen(true);
  };

  const confirmAdd = () => {
    if (!selectedDrug) return;
    if (!isConfirmCorrect) return;

    const entry: Omit<AllergyEntry, 'id'> = {
      drugId: selectedDrug.id,
      // Store allergy against the dataset generic name for consistent matching.
      drugName: selectedDrug.genericName ?? selectedDrug.name,
      drugClass: selectedDrug.drugClass,
      severity,
      status: 'active',
    };

    const conflictingMeds = medications.filter((med) => Boolean(checkAllergyForDrug(med.drug, [entry as AllergyEntry])));
    if (conflictingMeds.length > 0) {
      setPendingConflict({ entry, conflictingMeds });
      setConfirmOpen(false);
      setConfirmText('');
      return;
    }

    onAdd(entry);

    setConfirmOpen(false);
    setConfirmText('');
    setFormError('');
    setSelectedDrug(null);
    setSeverity('moderate');
    setShowForm(false);
    setAutocompleteResetKey(k => k + 1);
  };

  const labelForSeverity = (s: AllergyEntry['severity']) => {
    if (s === 'high') return 'Critical';
    if (s === 'moderate') return 'Moderate';
    return 'Low';
  };

  const pendingAllergy: AllergyEntry | null = selectedDrug
    ? {
      id: 'pending-preview',
      drugId: selectedDrug.id,
      drugName: selectedDrug.genericName ?? selectedDrug.name,
      drugClass: selectedDrug.drugClass,
      severity,
    }
    : null;

  const matchedStackMeds = pendingAllergy
    ? (() => {
      const seen = new Set<string>();
      const matches: string[] = [];
      for (const med of medications) {
        const medIdKey = normalizeId(med.drug.id);
        const alert = checkAllergyForDrug(med.drug, [pendingAllergy]);
        if (!alert) continue;
        if (seen.has(medIdKey)) continue;
        seen.add(medIdKey);
        matches.push(med.drug.name);
      }
      return matches;
    })()
    : [];

  const matchedCount = matchedStackMeds.length;

  const sortedAllergies = allergies
    .slice()
    .sort((a, b) => severityRank[b.severity] - severityRank[a.severity] || a.drugName.localeCompare(b.drugName));

  const conflictCountByAllergyId = new Map<string, number>();
  for (const allergy of sortedAllergies) {
    const count = medications.filter((med) => Boolean(checkAllergyForDrug(med.drug, [allergy]))).length;
    conflictCountByAllergyId.set(allergy.id, count);
  }

  return (
    <div className="clinical-card">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-critical" />
            <h2 className="label-text text-[16px] font-semibold">Allergy Profile</h2>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="p-1 rounded-md hover:bg-secondary transition-colors"
        >
          <Plus className="h-4 w-4 text-muted-foreground" />
        </button>
      </div>

      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="inner-card space-y-2 mb-3">
              <MedicationSearchAutocomplete
                resetKey={autocompleteResetKey}
                onSelect={(drug) => {
                  setSelectedDrug(drug);
                  setFormError('');
                }}
                placeholder="Search medications for allergy..."
              />

              {selectedDrug && (
                <div className="text-[11px] text-muted-foreground -mt-1">
                  Selected: <span className="font-medium text-foreground">{selectedDrug.name}</span>
                </div>
              )}

              {selectedDrug && (
                <div className="rounded-lg border border-border/60 bg-secondary/30 p-2">
                  <p className="text-[11px] font-medium text-foreground">
                    Matches current stack: {matchedCount}
                  </p>
                  {matchedCount > 0 ? (
                    <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                      {matchedStackMeds.slice(0, 3).join(', ')}
                      {matchedCount > 3 ? '…' : ''}
                    </p>
                  ) : (
                    <p className="text-[11px] text-muted-foreground mt-0.5">No current medications would trigger alerts.</p>
                  )}
                </div>
              )}
              <div>
                <label className="label-text mb-1 block">Severity</label>
                <div className="flex gap-1.5">
                  {(['low', 'moderate', 'high'] as const).map(s => (
                    <button
                      key={s}
                      onClick={() => setSeverity(s)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
                        severity === s
                          ? severityColors[s] + ' border'
                          : 'bg-card border border-border text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="text-[11px] text-critical/90">
                Allergy conflicts will trigger warnings based on the severity you select: high blocks, moderate is a strong warning, low is a soft warning.
              </div>

              <button
                onClick={requestAdd}
                disabled={!selectedDrug}
                className="w-full py-2 bg-critical text-critical-foreground rounded-lg text-sm font-medium hover:bg-critical/90 transition-colors disabled:opacity-50"
              >
                Add Allergy
              </button>

              {formError && <p className="text-[11px] text-critical">{formError}</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Confirmation dialog (critical security UX) */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Allergy Addition</AlertDialogTitle>
            <AlertDialogDescription>
              You are marking <span className="font-medium">{selectedDrug?.name ?? 'a medication'}</span> as an allergy.
              This will trigger allergy safety alerts in the system.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="space-y-2">
            <label className="text-xs text-muted-foreground block">
              Type <span className="font-semibold text-foreground">ADD</span> to confirm
            </label>
            <input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder='ADD'
              className="w-full px-3 py-2 bg-card border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            />

            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <span className={`px-2 py-0.5 rounded-full border ${severityColors[severity]} border-border/40`}>
                {labelForSeverity(severity)}
              </span>
              <span>Severity badge shown for your reference.</span>
            </div>
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => {
                setConfirmOpen(false);
                setConfirmText('');
              }}
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmAdd}
              disabled={!selectedDrug || !isConfirmCorrect}
              className="bg-critical text-critical-foreground hover:bg-critical/90 disabled:opacity-50"
            >
              Confirm Allergy
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={Boolean(pendingConflict)}
        onOpenChange={(open) => {
          if (!open) setPendingConflict(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Allergy Conflict Resolution</AlertDialogTitle>
            <AlertDialogDescription>
              This allergy conflicts with medication(s) already in your stack. Choose how to proceed.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="rounded-lg border border-border/70 bg-secondary/20 p-3">
            <p className="text-xs font-medium text-foreground">Conflicting medications</p>
            <p className="text-xs text-muted-foreground mt-1">
              {pendingConflict?.conflictingMeds.map(m => m.drug.name).join(', ') || 'None'}
            </p>
          </div>

          <AlertDialogFooter className="sm:justify-between">
            <AlertDialogCancel
              onClick={() => setPendingConflict(null)}
            >
              Cancel
            </AlertDialogCancel>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="px-3 py-2 rounded-md text-sm border border-border bg-secondary hover:bg-secondary/80 transition-colors"
                onClick={() => {
                  if (!pendingConflict) return;
                  pendingConflict.conflictingMeds.forEach((med) => onRemoveMedication?.(med.id));
                  onAdd({
                    ...pendingConflict.entry,
                    status: 'resolved',
                    overriddenMedicationIds: [],
                  });
                  setPendingConflict(null);
                  setFormError('');
                  setSelectedDrug(null);
                  setSeverity('moderate');
                  setShowForm(false);
                  setAutocompleteResetKey(k => k + 1);
                }}
              >
                Remove Medication
              </button>
              <button
                type="button"
                className="px-3 py-2 rounded-md text-sm bg-warning text-warning-foreground hover:bg-warning/90 transition-colors"
                onClick={() => {
                  if (!pendingConflict) return;
                  onAdd({
                    ...pendingConflict.entry,
                    status: 'overridden',
                    overriddenMedicationIds: pendingConflict.conflictingMeds.map(m => m.id),
                  });
                  setPendingConflict(null);
                  setFormError('');
                  setSelectedDrug(null);
                  setSeverity('moderate');
                  setShowForm(false);
                  setAutocompleteResetKey(k => k + 1);
                }}
              >
                Keep Medication (Override)
              </button>
            </div>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Safe removal confirmation (optional but recommended) */}
      <AlertDialog
        open={pendingRemoveId !== null}
        onOpenChange={(open) => {
          if (!open) setPendingRemoveId(null);
          if (!open) setRemoveConfirmText('');
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Allergy</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the allergy from your profile. Are you sure you want to proceed?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <label className="text-xs text-muted-foreground block">
              Type <span className="font-semibold text-foreground">REMOVE</span> to confirm
            </label>
            <input
              value={removeConfirmText}
              onChange={(e) => setRemoveConfirmText(e.target.value)}
              placeholder="REMOVE"
              className="w-full px-3 py-2 bg-card border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-destructive/20"
            />
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => {
                setPendingRemoveId(null);
                setRemoveConfirmText('');
              }}
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
              disabled={!pendingRemoveId || !isRemoveConfirmCorrect}
              onClick={() => {
                if (!pendingRemoveId) return;
                if (!isRemoveConfirmCorrect) return;
                onRemove(pendingRemoveId);
                setPendingRemoveId(null);
                setRemoveConfirmText('');
              }}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {sortedAllergies.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-3">No allergies recorded</p>
      ) : (
        <div className="space-y-1.5">
          <AnimatePresence>
            {sortedAllergies.map(a => (
              <motion.div
                key={a.id}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className={`flex items-center justify-between px-3 py-2 rounded-lg border ${
                  (conflictCountByAllergyId.get(a.id) ?? 0) > 0 && a.status !== 'overridden'
                    ? 'border-critical/40 bg-critical/5'
                    : severityColors[a.severity]
                }`}
              >
                <div>
                  <span className="text-sm font-medium">{a.drugName}</span>
                  {a.drugClass && (
                    <span className="ml-2 text-[10px] uppercase tracking-wider opacity-70">
                      {a.drugClass.replace(/_/g, ' ')} class
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    {a.status ?? 'active'}
                  </span>
                  {(conflictCountByAllergyId.get(a.id) ?? 0) > 0 && (
                    <span className="text-[10px] uppercase tracking-wider font-semibold text-critical">
                      {(conflictCountByAllergyId.get(a.id) ?? 0)} stack conflict
                    </span>
                  )}
                  <span className="text-[10px] uppercase tracking-wider font-medium">{labelForSeverity(a.severity)}</span>
                  <button onClick={() => setPendingRemoveId(a.id)} className="opacity-60 hover:opacity-100 transition-opacity">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
