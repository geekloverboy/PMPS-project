import { Drug, Interaction, OrganLoad, TimelinePoint, UserMedication, UserProfile } from '@/types';
import { drugDatabase } from '@/data/drugs';

export interface PatientContext {
  ageGroup: 'young' | 'adult' | 'elderly';
  kidneySensitivity: 'low' | 'moderate' | 'high';
  liverSensitivity: 'low' | 'moderate' | 'high';
  weightCategory?: 'low' | 'normal' | 'high';
}

export function getPatientContext(profile?: Partial<UserProfile> | null): PatientContext | null {
  if (!profile) return null;

  const age = Number(profile.age ?? 0);
  const ageGroup: PatientContext['ageGroup'] =
    age >= 65 ? 'elderly' : age >= 18 ? 'adult' : 'young';

  const kidneySensitivity: PatientContext['kidneySensitivity'] =
    profile.renalFunction === 'severe' ? 'high'
    : profile.renalFunction === 'moderate' ? 'high'
    : profile.renalFunction === 'mild' ? 'moderate'
    : 'low';

  const liverSensitivity: PatientContext['liverSensitivity'] =
    profile.hepaticFunction === 'severe' ? 'high'
    : profile.hepaticFunction === 'moderate' ? 'high'
    : profile.hepaticFunction === 'mild' ? 'moderate'
    : profile.alcoholUse === 'heavy' ? 'moderate'
    : 'low';

  const weight = Number(profile.weight ?? 0);
  const weightCategory: PatientContext['weightCategory'] =
    weight > 0 && weight < 60 ? 'low' : weight >= 90 ? 'high' : 'normal';

  return { ageGroup, kidneySensitivity, liverSensitivity, weightCategory };
}

export function getPatientContextMessages(context: PatientContext | null): string[] {
  if (!context) return [];
  const out: string[] = [];
  if (context.kidneySensitivity === 'high') {
    out.push('Kidney impact may be higher due to reduced renal tolerance.');
  } else if (context.kidneySensitivity === 'moderate') {
    out.push('Kidney sensitivity may be mildly elevated for this profile.');
  }
  if (context.liverSensitivity === 'high') {
    out.push('Liver processing may be slightly elevated based on patient profile.');
  } else if (context.liverSensitivity === 'moderate') {
    out.push('Liver sensitivity may be mildly elevated for this profile.');
  }
  if (out.length < 2 && context.ageGroup === 'elderly') {
    out.push('Age-related sensitivity may increase medication burden.');
  }
  return out.slice(0, 2);
}

export function getSensitivityFactor(patientContext: PatientContext | null): number {
  if (!patientContext) return 1;
  let factor = 1;
  // Interpretation-only scaling for visualization.
  if (patientContext.ageGroup === 'elderly') factor += 0.2;
  if (patientContext.kidneySensitivity === 'high') factor += 0.2;
  if (patientContext.weightCategory === 'low') factor += 0.1;
  return factor;
}

export function scaleTimelineForSensitivity(timeline: TimelinePoint[], factor: number): TimelinePoint[] {
  if (!Array.isArray(timeline) || timeline.length === 0) return timeline;
  const clamp = (v: number) => Math.min(100, Math.max(0, v));
  return timeline.map(p => ({
    ...p,
    liver: clamp(p.liver * factor),
    kidney: clamp(p.kidney * factor),
  }));
}

export function explainInteraction(interaction: Interaction): string {
  const label = interaction.description.toLowerCase();
  if (label.includes('bleed')) {
    return `${interaction.drug1} and ${interaction.drug2} both affect blood clotting, increasing bleeding risk.`;
  }
  if (label.includes('kidney') || label.includes('renal')) {
    return `${interaction.drug1} and ${interaction.drug2} both increase renal workload, raising kidney strain.`;
  }
  if (label.includes('liver') || label.includes('hepatic')) {
    return `${interaction.drug1} and ${interaction.drug2} both increase liver processing load, raising hepatic impact.`;
  }
  if (label.includes('cns') || label.includes('sedation') || label.includes('drows')) {
    return `${interaction.drug1} and ${interaction.drug2} both affect nervous system activity, increasing CNS burden.`;
  }
  return `${interaction.drug1} and ${interaction.drug2} affect overlapping pathways, increasing combined safety risk.`;
}

export function getTimingSuggestion(
  timeline: TimelinePoint[],
  label: string,
  patientContext?: PatientContext | null,
): string | null {
  if (timeline.length === 0) return null;
  const getOverall = (p: TimelinePoint) => Math.max(p.liver, p.kidney, p.cns, p.bleeding);
  let peak = timeline[0];
  for (const p of timeline) {
    if (getOverall(p) > getOverall(peak)) peak = p;
  }
  const hour = Number.parseInt(peak.label.split(':')[0] ?? '', 10);
  const hasSensitivity = patientContext?.kidneySensitivity === 'high' || patientContext?.liverSensitivity === 'high';
  if (!Number.isFinite(hour)) {
    return hasSensitivity
      ? `Spacing medications by 3–4 hours may reduce peak overlap in ${label}, especially considering increased sensitivity.`
      : `Spacing medications by 2–3 hours may reduce combined load in ${label}.`;
  }
  const shiftedHour = (hour + 2) % 24;
  const shifted = `${String(shiftedHour).padStart(2, '0')}:00`;
  if (hasSensitivity) {
    return `Peak overlap occurs around ${peak.label}; spacing medications by 3–4 hours (for example near ${shifted}) may reduce peak overlap, especially considering increased sensitivity.`;
  }
  return `Peak overlap occurs around ${peak.label}; spacing doses by 2–3 hours (for example near ${shifted}) may reduce combined load in ${label}.`;
}

function bestAlternativeForOrgan(current: Drug, meds: UserMedication[], organ: keyof OrganLoad): Drug | null {
  const existingIds = new Set(meds.map(m => m.drug.id));
  const candidates = drugDatabase.filter(d =>
    d.id !== current.id &&
    !existingIds.has(d.id) &&
    d.category === current.category
  );
  if (candidates.length === 0) return null;
  const sorted = candidates
    .slice()
    .sort((a, b) => a.organImpact[organ] - b.organImpact[organ] || a.name.localeCompare(b.name));
  return sorted[0] ?? null;
}

export function getSmartRecommendations(params: {
  medications: UserMedication[];
  topOrgan?: keyof OrganLoad;
  hasInteraction: boolean;
  patientContext?: PatientContext | null;
}): string[] {
  const { medications, topOrgan = 'kidney', hasInteraction, patientContext = null } = params;
  if (medications.length === 0) return [];
  const recommendations: string[] = [];

  if (hasInteraction) {
    const lead = medications[0]?.drug;
    if (lead) {
      const alt = bestAlternativeForOrgan(lead, medications, topOrgan);
      if (alt) {
        if (patientContext?.kidneySensitivity === 'high' || patientContext?.liverSensitivity === 'high') {
          recommendations.push(`Consider ${alt.name} instead of ${lead.name}; ${alt.name} may be a safer alternative for this profile.`);
        } else {
          recommendations.push(`Consider ${alt.name} instead of ${lead.name} to reduce ${topOrgan} strain.`);
        }
      }
    }
  }

  if (recommendations.length < 2) {
    if (patientContext?.kidneySensitivity === 'high') {
      recommendations.push('Reducing dose may lower kidney strain for this profile.');
    } else if (patientContext?.liverSensitivity === 'high') {
      recommendations.push('Reducing dose may lower liver processing strain for this profile.');
    } else {
      recommendations.push(`Reducing dose or spacing medications by 2–3 hours may lower ${topOrgan} load.`);
    }
  }

  return recommendations.slice(0, 2);
}

export function buildExportReportText(input: {
  profile: UserProfile;
  medications: UserMedication[];
  riskScore: number;
  riskLevel: string;
  alerts: Array<{ severity: string; title: string; message: string }>;
  timelineSummary: string;
  scenarioSummary?: string;
}): string {
  const { profile, medications, riskScore, riskLevel, alerts, timelineSummary, scenarioSummary } = input;
  const medLines = medications.map(m => `- ${m.drug.name} ${m.dose}mg (${m.timeOfDay})`).join('\n');
  const alertLines = alerts.slice(0, 6).map(a => `- [${a.severity}] ${a.title}: ${a.message}`).join('\n');
  return [
    'PMPS Safety Report',
    `Generated: ${new Date().toLocaleString()}`,
    '',
    'Patient Profile',
    `- Age: ${profile.age}`,
    `- Weight: ${profile.weight} kg`,
    `- Height: ${profile.height} cm`,
    `- Kidney function: ${profile.renalFunction}`,
    `- Liver function: ${profile.hepaticFunction}`,
    '',
    'Medication Stack',
    medLines || '- None',
    '',
    'Safety Overview',
    `- Risk score: ${riskScore}`,
    `- Risk level: ${riskLevel}`,
    '',
    'Key Alerts',
    alertLines || '- None',
    '',
    'Timeline Summary',
    `- ${timelineSummary}`,
    '',
    'Scenario Summary',
    `- ${scenarioSummary ?? 'No active scenario changes.'}`,
  ].join('\n');
}

