import { AllergyEntry, Drug, Interaction, OrganLoad, SafetyAlert, UserMedication } from '@/types';
import { checkAllergyForDrug } from './allergyEngine';
import { detectInteractions } from './simulation';

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function normalizeGroup(drug: Drug): string {
  const g = drug.duplicateGroup?.trim().toLowerCase();
  if (g) return g;
  const generic = drug.genericName?.trim().toLowerCase();
  if (generic) return generic;
  return drug.id.trim().toLowerCase();
}

export function runSafetyChecks(
  drug: Drug,
  currentMedications: UserMedication[],
  allergies: AllergyEntry[],
  organLoad: OrganLoad,
  proposedDoseMg: number = 500
): SafetyAlert[] {
  const alerts: SafetyAlert[] = [];
  const alertIds = new Set<string>();
  const pushAlert = (alert: SafetyAlert) => {
    if (alertIds.has(alert.id)) return;
    alertIds.add(alert.id);
    alerts.push(alert);
  };

  // 1. Allergy check
  const allergyAlert = checkAllergyForDrug(drug, allergies);
  if (allergyAlert) {
    pushAlert(allergyAlert);
  }

  // 1b. Duplicate detection (same duplicate group)
  const group = normalizeGroup(drug);
  const dupes = currentMedications.filter(m => normalizeGroup(m.drug) === group);
  if (dupes.length > 0) {
    pushAlert({
      id: `duplicate-${group}-${drug.id}`,
      type: 'interaction',
      severity: 'moderate',
      title: 'Possible duplicate medication',
      message: `${drug.name} appears to duplicate ${dupes.map(d => d.drug.name).join(', ')} (same generic/group).`,
      recommendation: 'Avoid duplicate therapy unless explicitly prescribed. Verify generic/brand overlap.',
      drugName: drug.name,
      timestamp: Date.now(),
    });
  }

  // 1b. Ingredient-level duplicate detection (only if duplicateGroup didn't already match)
  if (dupes.length === 0) {
    const proposedIngredients = (drug.ingredients ?? []).map(i => i.toLowerCase().trim().replace(/\s+/g, '-'));
    if (proposedIngredients.length > 0) {
      let matchedIngredient: string | null = null;
      let matchedMeds: string[] = [];

      for (const m of currentMedications) {
        const currentIngredients = (m.drug.ingredients ?? []).map(i => i.toLowerCase().trim().replace(/\s+/g, '-'));
        const overlap = proposedIngredients.find(ing => currentIngredients.includes(ing));
        if (overlap) {
          matchedIngredient = overlap;
          matchedMeds = [m.drug.name];
          break;
        }
      }

      if (matchedIngredient) {
        pushAlert({
          id: `duplicate-ingredient-${matchedIngredient}-${drug.id}`,
          type: 'interaction',
          severity: 'moderate',
          title: 'Possible duplicate ingredient',
          message: `${drug.name} contains an ingredient (${matchedIngredient.replace(/-/g, ' ')}), which overlaps with ${matchedMeds.join(', ')}.`,
          recommendation: 'Avoid duplicated active ingredients unless explicitly prescribed.',
          drugName: drug.name,
          timestamp: Date.now(),
        });
      }
    }
  }

  // 1c. Dosage threshold check (deterministic)
  const maxDaily = drug.maxDailyDoseMg;
  if (typeof maxDaily === 'number' && maxDaily > 0) {
    const currentTotal = currentMedications
      .filter(m => normalizeGroup(m.drug) === group)
      .reduce((sum, m) => sum + (Number.isFinite(m.dose) ? m.dose : 0), 0);
    const totalWithNew = currentTotal + (Number.isFinite(proposedDoseMg) ? proposedDoseMg : 0);

    if (totalWithNew > maxDaily) {
      pushAlert({
        id: `dose-max-${group}-${drug.id}`,
        type: 'organ-stress',
        severity: 'high',
        title: 'Dose limit exceeded',
        message: `Total daily dose for ${drug.name} would be ${totalWithNew} mg, exceeding the configured max of ${maxDaily} mg/day.`,
        recommendation: 'Do NOT exceed recommended daily limits. Reduce total dose or consult a clinician.',
        drugName: drug.name,
        timestamp: Date.now(),
      });
    } else if (totalWithNew > maxDaily * 0.8) {
      pushAlert({
        id: `dose-nearmax-${group}-${drug.id}`,
        type: 'organ-stress',
        severity: 'moderate',
        title: 'Approaching dose limit',
        message: `Total daily dose for ${drug.name} would be ${totalWithNew} mg (max ${maxDaily} mg/day).`,
        recommendation: 'Monitor total daily intake and avoid additional doses unless advised.',
        drugName: drug.name,
        timestamp: Date.now(),
      });
    }
  }

  // 2. Interaction check against current medications
  const tempMed: UserMedication = {
    id: 'temp-check',
    drug,
    dose: proposedDoseMg,
    timeOfDay: 'morning',
    mealRelation: 'anytime',
    addedAt: Date.now(),
  };
  const interactions: Interaction[] = detectInteractions([...currentMedications, tempMed]);
  const newInteractions = interactions.filter(
    i => i.drug1 === drug.name || i.drug2 === drug.name
  );
  for (const interaction of newInteractions) {
    pushAlert({
      id: `interaction-${interaction.drug1}-${interaction.drug2}`,
      type: 'interaction',
      severity: interaction.severity,
      title: `Drug Interaction: ${interaction.drug1} + ${interaction.drug2}`,
      message: interaction.description,
      recommendation: 'Monitor closely or consult your physician about alternatives.',
      drugName: drug.name,
      timestamp: Date.now(),
    });
  }

  // 3. Organ stress check
  const organs: Array<{ key: keyof OrganLoad; label: string; impact: number }> = [
    { key: 'liver', label: 'Liver', impact: drug.organImpact.liver },
    { key: 'kidney', label: 'Kidney', impact: drug.organImpact.kidney },
    { key: 'cns', label: 'CNS', impact: drug.organImpact.cns },
    { key: 'bleeding', label: 'Bleeding', impact: drug.organImpact.bleeding },
  ];

  for (const organ of organs) {
    // Stack-level risk: multiple existing meds already stressing the same organ.
    // Keep this in the moderate band to avoid overlapping the high rule (>70%).
    if (organLoad[organ.key] > 50 && organLoad[organ.key] <= 70 && organ.impact > 0.25) {
      const stressedCount = currentMedications.filter(m => m.drug.organImpact[organ.key] > 0.4).length;
      if (stressedCount >= 2) {
        pushAlert({
          id: `organ-stress-stack-${organ.key}-${drug.id}`,
          type: 'organ-stress',
          severity: 'moderate',
          title: `${organ.label} Stack Stress Risk`,
          message: `${organ.label} load is currently ${Math.round(organLoad[organ.key])}% and multiple meds in your stack may increase cumulative stress.`,
          recommendation: 'Consider spacing doses or discussing alternatives with your clinician.',
          drugName: drug.name,
          timestamp: Date.now(),
        });
      }
    }

    if (organLoad[organ.key] > 70 && organ.impact > 0.3) {
      pushAlert({
        id: `organ-stress-${organ.key}-${drug.id}`,
        type: 'organ-stress',
        severity: organLoad[organ.key] > 85 ? 'high' : 'moderate',
        title: `${organ.label} Stress Warning`,
        message: `${organ.label} load is already at ${Math.round(organLoad[organ.key])}%. Adding ${drug.name} (${organ.label.toLowerCase()} impact: ${Math.round(organ.impact * 100)}%) will increase stress further.`,
        recommendation: `Consider spacing doses or choosing a medication with lower ${organ.label.toLowerCase()} impact.`,
        drugName: drug.name,
        timestamp: Date.now(),
      });
    }
  }

  return alerts;
}

export function generateOrganStressAlerts(organLoad: OrganLoad): SafetyAlert[] {
  const alerts: SafetyAlert[] = [];
  const organs: Array<{ key: keyof OrganLoad; label: string }> = [
    { key: 'liver', label: 'Liver' },
    { key: 'kidney', label: 'Kidney' },
    { key: 'cns', label: 'CNS' },
    { key: 'bleeding', label: 'Bleeding Risk' },
  ];

  for (const organ of organs) {
    const value = organLoad[organ.key];
    if (value > 85) {
      alerts.push({
        id: `critical-${organ.key}`,
        type: 'organ-stress',
        severity: 'high',
        title: `Critical ${organ.label} Load`,
        message: `${organ.label} workload is at ${Math.round(value)}% — critically high.`,
        recommendation: 'Immediately consult your physician. Consider reducing medication load.',
        timestamp: Date.now(),
      });
    }
  }

  return alerts;
}

function severityRank(sev: SafetyAlert['severity']) {
  if (sev === 'critical') return 3;
  if (sev === 'high') return 2;
  if (sev === 'moderate') return 1;
  return 0;
}

function normalizeForKey(input: string | undefined): string {
  return (input ?? '').toLowerCase().replace(/[^a-z]/g, '');
}

function interactionKeyFromTitle(title: string): string | null {
  // Expected: "Drug Interaction: X + Y"
  const parts = title.split(':');
  if (parts.length < 2) return null;
  const rhs = parts.slice(1).join(':').trim();
  if (!rhs.includes(' + ')) return null;
  const [a, b] = rhs.split(' + ').map(s => s.trim());
  if (!a || !b) return null;
  const na = normalizeForKey(a);
  const nb = normalizeForKey(b);
  if (!na || !nb) return null;
  return [na, nb].sort().join('|');
}

function dedupeKey(alert: SafetyAlert): string {
  if (alert.type === 'interaction') {
    const keyPair = interactionKeyFromTitle(alert.title);
    if (keyPair) return `interaction:${keyPair}`;
  }

  // For non-interactions: message/type (as requested). Include severity to reduce collisions.
  return `${alert.type}:${alert.severity}:${alert.message}`;
}

/**
 * Single source of truth for what-if analysis.
 * - Runs safety engine checks across the whole stack
 * - Deduplicates alerts using deterministic keys
 * - Computes riskScore/riskLevel deterministically from alerts + organLoad
 */
export function analyzeMedications(stack: UserMedication[], allergies: AllergyEntry[], organLoad: OrganLoad): {
  riskScore: number;
  riskLevel: 'safe' | 'moderate' | 'high' | 'critical';
  alerts: SafetyAlert[];
  organImpact: Array<{ organ: keyof OrganLoad; value: number }>;
  interactionCount: number;
} {
  const alertsByKey = new Map<string, SafetyAlert>();

  // Organ-only stress alerts
  for (const alert of generateOrganStressAlerts(organLoad)) {
    const key = dedupeKey(alert);
    if (!alertsByKey.has(key)) alertsByKey.set(key, { ...alert, id: key });
  }

  // Safety engine alerts per medication (evaluated against the rest of the stack)
  for (const med of stack) {
    const others = stack.filter(m => m.id !== med.id);
    const alerts = runSafetyChecks(med.drug, others, allergies, organLoad, med.dose);
    for (const alert of alerts) {
      const key = dedupeKey(alert);
      if (!alertsByKey.has(key)) alertsByKey.set(key, { ...alert, id: key });
    }
  }

  const alerts = Array.from(alertsByKey.values());

  const hasAllergyCritical = alerts.some(a => a.type === 'allergy' && a.severity === 'critical');
  const high = alerts.filter(a => a.severity === 'high').length;
  const moderate = alerts.filter(a => a.severity === 'moderate').length;
  const low = alerts.filter(a => a.severity === 'low').length;
  const critical = alerts.filter(a => a.severity === 'critical').length;

  // Deterministic scoring (no timestamps, no randomness).
  const peakOrgan = Math.max(organLoad.liver, organLoad.kidney, organLoad.cns, organLoad.bleeding);
  const scoreFromOrgans = peakOrgan * 0.8; // 0..80
  const scoreFromAlerts = high * 12 + moderate * 6 + low * 2 + critical * 18;
  const scoreFromAllergy = hasAllergyCritical ? 20 : 0;
  const riskScore = clamp(Math.round(scoreFromOrgans + scoreFromAlerts + scoreFromAllergy), 0, 100);

  const riskLevel =
    hasAllergyCritical ? 'critical'
      : riskScore >= 85 ? 'high'
        : riskScore >= 55 ? 'moderate'
          : 'safe';

  const organImpact = (Object.keys(organLoad) as Array<keyof OrganLoad>)
    .map(k => ({ organ: k, value: Math.round(organLoad[k]) }))
    .sort((a, b) => b.value - a.value);

  const interactionCount = alerts.filter(a => a.type === 'interaction').length;

  // Deterministic alert ordering for UI stability.
  const severitySorted = [...alerts].sort((a, b) => {
    const rankDiff = severityRank(b.severity) - severityRank(a.severity);
    if (rankDiff !== 0) return rankDiff;
    return a.title.localeCompare(b.title) || a.message.localeCompare(b.message);
  });

  return {
    riskScore,
    riskLevel,
    alerts: severitySorted,
    organImpact,
    interactionCount,
  };
}

