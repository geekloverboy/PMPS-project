import { useState, useCallback } from 'react';
import { UserMedication, UserProfile, SymptomEntry, AllergyEntry, SafetyAlert } from '@/types';

const defaultProfile: UserProfile = {
  age: 30,
  weight: 70,
  height: 170,
  sex: 'male',
  sleepHours: 7,
  hydration: 'normal',
  renalFunction: 'normal',
  hepaticFunction: 'normal',
  pregnant: false,
  smoker: false,
  alcoholUse: 'none',
};

export function useMedications() {
  const [medications, setMedications] = useState<UserMedication[]>([]);
  const [profile, setProfile] = useState<UserProfile>(defaultProfile);
  const [symptoms, setSymptoms] = useState<SymptomEntry[]>([]);
  const [allergies, setAllergies] = useState<AllergyEntry[]>([]);
  const [activeAlerts, setActiveAlerts] = useState<SafetyAlert[]>([]);

  const addMedication = useCallback((med: UserMedication) => {
    setMedications(prev => [...prev, med]);
  }, []);

  const removeMedication = useCallback((id: string) => {
    setMedications(prev => prev.filter(m => m.id !== id));
  }, []);

  const updateMedication = useCallback((id: string, updates: Partial<UserMedication>) => {
    setMedications(prev => prev.map(m => m.id === id ? { ...m, ...updates } : m));
  }, []);

  const addSymptom = useCallback((symptom: string, severity: number) => {
    setSymptoms(prev => [...prev, {
      id: crypto.randomUUID(),
      symptom,
      timestamp: Date.now(),
      severity,
    }]);
  }, []);

  const addAllergy = useCallback((entry: Omit<AllergyEntry, 'id'>) => {
    const normalizeName = (value?: string) => (value ?? '').toLowerCase().replace(/[^a-z]/g, '');
    const normalizeId = (value?: string) => (value ?? '').toLowerCase().trim();

    setAllergies(prev => {
      const incomingId = normalizeId(entry.drugId);
      const incomingName = normalizeName(entry.drugName);

      const severityRank: Record<AllergyEntry['severity'], number> = { low: 0, moderate: 1, high: 2 };
      const incomingRank = severityRank[entry.severity];

      const duplicateIndices: number[] = [];
      let maxExistingRank = -1;

      prev.forEach((a, idx) => {
        const existingId = normalizeId(a.drugId);
        const existingName = normalizeName(a.drugName);
        const matches =
          (incomingId.length > 0 && existingId === incomingId) ||
          (incomingName.length > 0 && existingName === incomingName);

        if (!matches) return;
        duplicateIndices.push(idx);
        maxExistingRank = Math.max(maxExistingRank, severityRank[a.severity]);
      });

      // Duplicate exists: only allow if this is a severity escalation.
      if (duplicateIndices.length > 0) {
        if (incomingRank <= maxExistingRank) return prev;

        return prev.map((a, idx) => {
          if (!duplicateIndices.includes(idx)) return a;
          return {
            ...a,
            drugId: entry.drugId ?? a.drugId,
            drugName: entry.drugName,
            drugClass: entry.drugClass ?? a.drugClass,
            severity: entry.severity,
            status: entry.status ?? a.status,
            overriddenMedicationIds: entry.overriddenMedicationIds ?? a.overriddenMedicationIds,
          };
        });
      }

      // No duplicates: create new entry.
      return [...prev, { ...entry, id: crypto.randomUUID() }];
    });
  }, []);

  const removeAllergy = useCallback((id: string) => {
    setAllergies(prev => prev.filter(a => a.id !== id));
  }, []);

  const pushAlert = useCallback((alert: SafetyAlert) => {
    setActiveAlerts(prev => {
      const idx = prev.findIndex(a => a.id === alert.id);
      if (idx === -1) return [...prev, alert];
      // Keep stable array positions; update content for real-time severity/escalation changes.
      const existing = prev[idx];
      const isSame =
        existing.severity === alert.severity &&
        existing.title === alert.title &&
        existing.message === alert.message &&
        existing.recommendation === alert.recommendation &&
        existing.drugName === alert.drugName;
      if (isSame) return prev;
      const next = prev.slice();
      next[idx] = alert;
      return next;
    });
  }, []);

  const dismissAlert = useCallback((id: string) => {
    setActiveAlerts(prev => prev.filter(a => a.id !== id));
  }, []);

  const clearAlerts = useCallback(() => {
    setActiveAlerts([]);
  }, []);

  return {
    medications,
    setMedications,
    profile,
    setProfile,
    symptoms,
    allergies,
    activeAlerts,
    addMedication,
    removeMedication,
    updateMedication,
    addSymptom,
    addAllergy,
    removeAllergy,
    pushAlert,
    dismissAlert,
    clearAlerts,
  };
}
