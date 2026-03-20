import { UserMedication, UserProfile, OrganLoad, TimelinePoint, Insight, Interaction } from '@/types';

// === METABOLISM ENGINE ===

const calculateRemainingLoad = (dose: number, bioavailability: number, halfLife: number, hoursElapsed: number): number => {
  const k = Math.LN2 / halfLife;
  const initialConcentration = dose * bioavailability;
  return initialConcentration * Math.exp(-k * hoursElapsed);
};

const getProfileFactors = (profile: UserProfile) => {
  const hydrationFactor = profile.hydration === 'high' ? 0.85 : profile.hydration === 'low' ? 1.15 : 1.0;
  const ageFactor = profile.age > 65 ? 1.25 : profile.age > 50 ? 1.1 : profile.age < 18 ? 1.15 : 1.0;
  const sleepFactor = profile.sleepHours < 6 ? 1.1 : profile.sleepHours > 8 ? 0.95 : 1.0;
  return { hydrationFactor, ageFactor, sleepFactor };
};

// === BURDEN ENGINE ===

const timeToHour: Record<string, number> = {
  morning: 8,
  afternoon: 14,
  night: 22,
};

export function calculateOrganLoad(medications: UserMedication[], profile: UserProfile): OrganLoad {
  const { hydrationFactor, ageFactor, sleepFactor } = getProfileFactors(profile);
  const now = new Date();
  const currentHour = now.getHours();

  const load: OrganLoad = { liver: 0, kidney: 0, cns: 0, bleeding: 0 };

  medications.forEach(med => {
    const doseHour = timeToHour[med.timeOfDay];
    let hoursElapsed = currentHour - doseHour;
    if (hoursElapsed < 0) hoursElapsed += 24;

    const remaining = calculateRemainingLoad(med.dose, med.drug.bioavailability, med.drug.halfLife, hoursElapsed);
    const normalizedDose = remaining / 500; // normalize to ~500mg reference

    load.liver += normalizedDose * med.drug.organImpact.liver * ageFactor * sleepFactor;
    load.kidney += normalizedDose * med.drug.organImpact.kidney * hydrationFactor;
    load.cns += normalizedDose * med.drug.organImpact.cns * sleepFactor;
    load.bleeding += normalizedDose * med.drug.organImpact.bleeding;
  });

  // Clamp to 0-100
  return {
    liver: Math.min(100, Math.max(0, load.liver * 100)),
    kidney: Math.min(100, Math.max(0, load.kidney * 100)),
    cns: Math.min(100, Math.max(0, load.cns * 100)),
    bleeding: Math.min(100, Math.max(0, load.bleeding * 100)),
  };
}

// === TIMELINE ENGINE ===

export function generateTimeline(medications: UserMedication[], profile: UserProfile): TimelinePoint[] {
  const { hydrationFactor, ageFactor, sleepFactor } = getProfileFactors(profile);
  const points: TimelinePoint[] = [];

  for (let hour = 0; hour < 24; hour++) {
    const point: TimelinePoint = {
      hour,
      label: `${hour.toString().padStart(2, '0')}:00`,
      liver: 0,
      kidney: 0,
      cns: 0,
      bleeding: 0,
    };

    medications.forEach(med => {
      const doseHour = timeToHour[med.timeOfDay];
      let hoursElapsed = hour - doseHour;
      if (hoursElapsed < 0) hoursElapsed += 24;

      // Only calculate load after dose time
      if (hoursElapsed >= 0 && hoursElapsed < 24) {
        const remaining = calculateRemainingLoad(med.dose, med.drug.bioavailability, med.drug.halfLife, hoursElapsed);
        const normalizedDose = remaining / 500;

        point.liver += normalizedDose * med.drug.organImpact.liver * ageFactor * sleepFactor * 100;
        point.kidney += normalizedDose * med.drug.organImpact.kidney * hydrationFactor * 100;
        point.cns += normalizedDose * med.drug.organImpact.cns * sleepFactor * 100;
        point.bleeding += normalizedDose * med.drug.organImpact.bleeding * 100;
      }
    });

    point.liver = Math.min(100, point.liver);
    point.kidney = Math.min(100, point.kidney);
    point.cns = Math.min(100, point.cns);
    point.bleeding = Math.min(100, point.bleeding);

    points.push(point);
  }

  return points;
}

// === INSIGHT ENGINE ===

export function generateInsights(medications: UserMedication[], organLoad: OrganLoad): Insight[] {
  const insights: Insight[] = [];

  // High organ load warnings
  const organs: Array<{ key: keyof OrganLoad; label: string }> = [
    { key: 'liver', label: 'Liver' },
    { key: 'kidney', label: 'Kidney' },
    { key: 'cns', label: 'CNS' },
    { key: 'bleeding', label: 'Bleeding Risk' },
  ];

  organs.forEach(organ => {
    const value = organLoad[organ.key];
    if (value > 80) {
      const topContributor = medications.reduce((top, med) => {
        const impact = med.drug.organImpact[organ.key] * med.dose * med.drug.bioavailability;
        return impact > (top?.impact || 0) ? { name: med.drug.name, impact } : top;
      }, null as { name: string; impact: number } | null);

      insights.push({
        id: `high-${organ.key}`,
        type: 'warning',
        organ: organ.label,
        title: `High ${organ.label} workload detected`,
        description: `Current ${organ.label.toLowerCase()} load is at ${Math.round(value)}%.${topContributor ? ` Primary contributor: ${topContributor.name}.` : ''} Consider spacing doses or consulting your physician.`,
        contributor: topContributor?.name,
      });
    } else if (value > 50) {
      insights.push({
        id: `moderate-${organ.key}`,
        type: 'info',
        organ: organ.label,
        title: `Moderate ${organ.label} activity`,
        description: `${organ.label} load is at ${Math.round(value)}%. Currently within acceptable range but worth monitoring.`,
      });
    }
  });

  // Multiple NSAIDs warning
  const nsaids = medications.filter(m => m.drug.category.includes('NSAID'));
  if (nsaids.length > 1) {
    insights.push({
      id: 'multiple-nsaids',
      type: 'warning',
      title: 'Multiple NSAIDs detected',
      description: `Taking ${nsaids.map(n => n.drug.name).join(' and ')} together increases bleeding and kidney risk. Consider alternatives.`,
    });
  }

  // CNS depressants
  const cnsDepressants = medications.filter(m => m.drug.organImpact.cns > 0.4);
  if (cnsDepressants.length > 1) {
    insights.push({
      id: 'cns-combo',
      type: 'warning',
      title: 'CNS depressant combination',
      description: `Multiple CNS-active medications detected. Watch for excessive drowsiness or cognitive impairment.`,
    });
  }

  // Optimization suggestions
  const morningMeds = medications.filter(m => m.timeOfDay === 'morning');
  if (morningMeds.length > 3) {
    insights.push({
      id: 'spread-morning',
      type: 'optimization',
      title: 'Consider spreading morning doses',
      description: `${morningMeds.length} medications taken in the morning creates a peak load. Shifting some to afternoon may reduce peak organ stress.`,
    });
  }

  if (insights.length === 0 && medications.length > 0) {
    insights.push({
      id: 'all-clear',
      type: 'info',
      title: 'Looking good',
      description: 'All organ workloads are within normal ranges. Continue your current routine.',
    });
  }

  return insights;
}

// === INTERACTION DETECTION (local) ===

const knownInteractions: Array<{ drugs: [string, string]; severity: Interaction['severity']; description: string }> = [
  { drugs: ['aspirin', 'ibuprofen'], severity: 'high', description: 'Ibuprofen may reduce the antiplatelet effect of Aspirin and increase GI bleeding risk.' },
  { drugs: ['aspirin', 'clopidogrel'], severity: 'moderate', description: 'Combined antiplatelet therapy increases bleeding risk. Monitor closely.' },
  { drugs: ['ibuprofen', 'diclofenac'], severity: 'high', description: 'Concurrent NSAIDs significantly increase GI bleeding and kidney injury risk.' },
  { drugs: ['alprazolam', 'cetirizine'], severity: 'moderate', description: 'Combined CNS depression may cause excessive sedation.' },
  { drugs: ['metformin', 'ciprofloxacin'], severity: 'moderate', description: 'Ciprofloxacin may alter blood glucose levels in patients on Metformin.' },
  { drugs: ['atorvastatin', 'azithromycin'], severity: 'moderate', description: 'Risk of rhabdomyolysis may increase when combining statin with macrolide.' },
  { drugs: ['losartan', 'telmisartan'], severity: 'high', description: 'Dual ARB therapy is not recommended. Risk of hyperkalemia and renal failure.' },
  { drugs: ['omeprazole', 'clopidogrel'], severity: 'high', description: 'Omeprazole significantly reduces antiplatelet effect of Clopidogrel (CYP2C19 inhibition).' },
  { drugs: ['aspirin', 'diclofenac'], severity: 'high', description: 'High risk of GI bleeding with combined NSAID and Aspirin.' },
  { drugs: ['metoprolol', 'amlodipine'], severity: 'moderate', description: 'Combined use may cause excessive bradycardia and hypotension.' },
];

export function detectInteractions(medications: UserMedication[]): Interaction[] {
  const interactions: Interaction[] = [];
  
  for (let i = 0; i < medications.length; i++) {
    for (let j = i + 1; j < medications.length; j++) {
      const id1 = medications[i].drug.id;
      const id2 = medications[j].drug.id;
      
      const match = knownInteractions.find(
        ki => (ki.drugs[0] === id1 && ki.drugs[1] === id2) || (ki.drugs[0] === id2 && ki.drugs[1] === id1)
      );
      
      if (match) {
        interactions.push({
          severity: match.severity,
          drug1: medications[i].drug.name,
          drug2: medications[j].drug.name,
          description: match.description,
        });
      }
    }
  }
  
  return interactions;
}

// === OPTIMIZATION ENGINE ===

export function optimizeSchedule(medications: UserMedication[], profile: UserProfile): { optimized: UserMedication[]; peakReduction: number } {
  const currentTimeline = generateTimeline(medications, profile);
  const currentPeak = Math.max(...currentTimeline.map(p => Math.max(p.liver, p.kidney, p.cns, p.bleeding)));

  // Try different time distributions
  const times: Array<'morning' | 'afternoon' | 'night'> = ['morning', 'afternoon', 'night'];
  let bestSchedule = [...medications];
  let bestPeak = currentPeak;

  // Simple greedy: for each high-impact med, try moving it
  medications.forEach((med, idx) => {
    times.forEach(time => {
      if (time === med.timeOfDay) return;
      const trial = medications.map((m, i) => i === idx ? { ...m, timeOfDay: time } : m);
      const timeline = generateTimeline(trial, profile);
      const peak = Math.max(...timeline.map(p => Math.max(p.liver, p.kidney, p.cns, p.bleeding)));
      if (peak < bestPeak) {
        bestPeak = peak;
        bestSchedule = trial;
      }
    });
  });

  return {
    optimized: bestSchedule,
    peakReduction: Math.round(currentPeak - bestPeak),
  };
}
