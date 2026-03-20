import { AllergyEntry, Drug, SafetyAlert } from '@/types';

// Drug class mappings for cross-reactivity detection
const drugClassMap: Record<string, string[]> = {
  penicillin: ['amoxicillin', 'ampicillin', 'penicillin', 'piperacillin', 'flucloxacillin', 'augmentin'],
  cephalosporin: ['cephalexin', 'cefuroxime', 'ceftriaxone', 'cefixime', 'cefpodoxime'],
  nsaid: ['ibuprofen', 'diclofenac', 'naproxen', 'aspirin', 'piroxicam', 'mefenamic-acid', 'indomethacin'],
  sulfonamide: ['sulfamethoxazole', 'sulfasalazine', 'cotrimoxazole'],
  statin: ['atorvastatin', 'rosuvastatin', 'simvastatin', 'pravastatin'],
  ace_inhibitor: ['enalapril', 'ramipril', 'lisinopril', 'captopril'],
  arb: ['losartan', 'telmisartan', 'valsartan', 'olmesartan'],
  fluoroquinolone: ['ciprofloxacin', 'levofloxacin', 'moxifloxacin', 'ofloxacin'],
  macrolide: ['azithromycin', 'clarithromycin', 'erythromycin'],
  benzodiazepine: ['alprazolam', 'diazepam', 'lorazepam', 'clonazepam'],
  ssri: ['fluoxetine', 'sertraline', 'escitalopram', 'paroxetine'],
  beta_blocker: ['metoprolol', 'atenolol', 'propranolol', 'bisoprolol'],
  calcium_channel_blocker: ['amlodipine', 'nifedipine', 'diltiazem', 'verapamil'],
  ppi: ['omeprazole', 'pantoprazole', 'esomeprazole', 'rabeprazole', 'lansoprazole'],
  antihistamine: ['cetirizine', 'loratadine', 'fexofenadine', 'levocetirizine'],
};

// Cross-reactivity between classes
const crossReactivity: Record<string, string[]> = {
  penicillin: ['cephalosporin'], // ~10% cross-reactivity
};

function getDrugClasses(drugId: string): string[] {
  const classes: string[] = [];
  for (const [className, members] of Object.entries(drugClassMap)) {
    if (members.includes(drugId)) {
      classes.push(className);
    }
  }
  return classes;
}

function getClassForAllergyName(name: string): string | undefined {
  const lower = name.toLowerCase().trim();
  // Check if the allergy name IS a class name
  for (const className of Object.keys(drugClassMap)) {
    if (className === lower || className.replace(/_/g, ' ') === lower) {
      return className;
    }
  }
  // Check if it's a drug that belongs to a class
  for (const [className, members] of Object.entries(drugClassMap)) {
    if (members.some(m => m === lower || m.replace(/-/g, ' ') === lower)) {
      return className;
    }
  }
  return undefined;
}

function normalizeNameForMatch(input: string | undefined | null): string {
  // Lowercase + remove non-alphabet characters (A-Z). This makes "Ibuprofen" match "ibuprofen," etc.
  return (input ?? '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
}

function normalizeIdForMatch(input: string | undefined | null): string {
  // Drug IDs in this dataset are stable string identifiers; keep digits/hyphens.
  return (input ?? '').toLowerCase().trim();
}

export function checkAllergyForDrug(
  drug: Drug,
  allergies: AllergyEntry[]
): SafetyAlert | null {
  if (allergies.length === 0) return null;

  const mapAllergySeverityToAlert = (severity: AllergyEntry['severity']): SafetyAlert['severity'] => {
    // UX contract:
    // - High -> block (critical)
    // - Moderate -> strong warning (high)
    // - Low -> soft warning (low, hidden by default)
    if (severity === 'high') return 'critical';
    if (severity === 'moderate') return 'high';
    return 'low';
  };

  const getAllergyRecommendation = (severity: AllergyEntry['severity']): string => {
    if (severity === 'high') return 'Do NOT take this medication. Consult your physician for alternatives.';
    if (severity === 'moderate') return 'Strong allergy warning. Avoid this medication unless a clinician confirms it is safe.';
    return 'Soft allergy warning. Use with caution and discuss with your clinician before taking.';
  };

  const drugId = normalizeIdForMatch(drug.id);
  const drugGenericName = normalizeNameForMatch(drug.genericName);
  const drugName = normalizeNameForMatch(drug.name);
  const drugBrandNames = (drug.brandNames ?? []).map(b => normalizeNameForMatch(b)).filter(Boolean);
  const drugIngredients = drug.ingredients?.map(i => normalizeNameForMatch(i)).filter(Boolean) ?? [];
  const drugClasses = getDrugClasses(drugId);

  for (const allergy of allergies) {
    const alertSeverity = allergy.status === 'overridden'
      ? 'low'
      : mapAllergySeverityToAlert(allergy.severity);
    const recommendation = getAllergyRecommendation(allergy.severity);

    const allergyName = normalizeNameForMatch(allergy.drugName);
    const allergyDrugId = allergy.drugId ? normalizeIdForMatch(allergy.drugId) : '';

    // 0. Stable ID match from local dataset (best/fastest)
    if (allergy.drugId && drugId === allergyDrugId) {
      return {
        id: `allergy-id-${drug.id}-${allergy.id}`,
        type: 'allergy',
        severity: alertSeverity,
        title: `Allergy Alert: ${drug.name}`,
        message: `You have a recorded ${allergy.severity}-severity allergy to ${allergy.drugName} (${allergy.drugId}). This matches the medication by drug ID.`,
        recommendation: allergy.status === 'overridden'
          ? 'This allergy conflict is currently overridden. Keep close monitoring and reconfirm with your clinician.'
          : recommendation,
        drugName: drug.name,
        timestamp: Date.now(),
      };
    }

    // 1. Normalized generic name match (generic_name equivalence)
    if (drugGenericName && allergyName && drugGenericName === allergyName) {
      return {
        id: `allergy-generic-${drug.id}-${allergy.id}`,
        type: 'allergy',
        severity: alertSeverity,
        title: `Allergy Alert: ${drug.name}`,
        message: `You have a recorded ${allergy.severity}-severity allergy to ${allergy.drugName}. This matches the medication generic name.`,
        recommendation: allergy.status === 'overridden'
          ? 'This allergy conflict is currently overridden. Keep close monitoring and reconfirm with your clinician.'
          : recommendation,
        drugName: drug.name,
        timestamp: Date.now(),
      };
    }

    // 2. Normalized medication name match (covers brand label vs stored allergy label)
    if (drugName && allergyName && drugName === allergyName) {
      return {
        id: `allergy-name-${drug.id}-${allergy.id}`,
        type: 'allergy',
        severity: alertSeverity,
        title: `Allergy Alert: ${drug.name}`,
        message: `You have a recorded ${allergy.severity}-severity allergy to ${allergy.drugName}. This matches the medication name.`,
        recommendation: allergy.status === 'overridden'
          ? 'This allergy conflict is currently overridden. Keep close monitoring and reconfirm with your clinician.'
          : recommendation,
        drugName: drug.name,
        timestamp: Date.now(),
      };
    }

    // 3. Normalized brand name match (drug.brandNames equivalence)
    if (allergyName && drugBrandNames.includes(allergyName)) {
      return {
        id: `allergy-brand-${drug.id}-${allergy.id}`,
        type: 'allergy',
        severity: alertSeverity,
        title: `Allergy Alert: ${drug.name}`,
        message: `${drug.name} is also known as ${allergy.drugName}. You have a recorded ${allergy.severity}-severity allergy to this label.`,
        recommendation: allergy.status === 'overridden'
          ? 'This allergy conflict is currently overridden. Keep close monitoring and reconfirm with your clinician.'
          : recommendation,
        drugName: drug.name,
        timestamp: Date.now(),
      };
    }

    // 4. Ingredient match (dataset ingredients vs stored allergy label)
    if (drugIngredients.length > 0 && allergyName && drugIngredients.includes(allergyName)) {
      return {
        id: `allergy-ingredient-${drug.id}-${allergy.id}`,
        type: 'allergy',
        severity: alertSeverity,
        title: `Allergy Ingredient Alert: ${drug.name}`,
        message: `This medication contains an ingredient (${allergy.drugName}) that matches your recorded ${allergy.severity}-severity allergy.`,
        recommendation: allergy.status === 'overridden'
          ? 'This allergy conflict is currently overridden. Keep close monitoring and reconfirm with your clinician.'
          : recommendation,
        drugName: drug.name,
        timestamp: Date.now(),
      };
    }

    // 5. Drug class match (keep existing class logic, but ensure it is deterministic)
    const allergyClass = allergy.drugClass || getClassForAllergyName(allergy.drugName);
    if (allergyClass && drugClasses.includes(allergyClass)) {
      return {
        id: `allergy-class-${drug.id}-${allergy.id}`,
        type: 'allergy',
        severity: alertSeverity,
        title: `Class Allergy: ${drug.name}`,
        message: `This medication belongs to the ${allergyClass.replace(/_/g, ' ')} class. You have a recorded ${allergy.severity}-severity allergy associated with this class.`,
        recommendation: allergy.status === 'overridden'
          ? 'This allergy conflict is currently overridden. Keep close monitoring and reconfirm with your clinician.'
          : recommendation,
        drugName: drug.name,
        timestamp: Date.now(),
      };
    }

    // 6. Cross-reactivity check
    if (allergyClass) {
      const crossClasses = crossReactivity[allergyClass] || [];
      for (const crossClass of crossClasses) {
        if (drugClasses.includes(crossClass)) {
          return {
            id: `allergy-cross-${drug.id}-${allergy.id}`,
            type: 'allergy',
            severity: alertSeverity,
            title: `Cross-Reactivity Warning: ${drug.name}`,
            message: `You have a recorded ${allergy.severity}-severity allergy to ${allergy.drugName} (${allergyClass.replace(/_/g, ' ')}). ${drug.name} is a ${crossClass.replace(/_/g, ' ')}, which has known cross-reactivity.`,
            recommendation: allergy.status === 'overridden'
              ? 'This cross-reactivity warning is currently overridden. Keep close monitoring and reconfirm with your clinician.'
              : recommendation,
            drugName: drug.name,
            timestamp: Date.now(),
          };
        }
      }
    }
  }

  return null;
}

export { drugClassMap, getClassForAllergyName };
