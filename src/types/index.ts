export interface Drug {
  id: string;
  name: string;
  genericName: string;
  brandNames: string[];
  category: string;
  halfLife: number; // hours
  bioavailability: number; // 0-1
  metabolism: string;
  /**
   * Optional ingredient list (generic or known active ingredients).
   * Used for allergy matching and explanations.
   */
  ingredients?: string[];
  /**
   * Group used for duplicate detection (e.g., same generic).
   * If omitted, consumers should fall back to a normalized genericName/id.
   */
  duplicateGroup?: string;
  /**
   * Predefined dosage options (mg) for fast selection in UI.
   */
  dosageOptionsMg?: number[];
  /**
   * Max recommended total daily dose (mg) for deterministic dosage checks.
   * If omitted, dosage checks should use a conservative default per class or skip.
   */
  maxDailyDoseMg?: number;
  organImpact: {
    liver: number;  // 0-1
    kidney: number; // 0-1
    cns: number;    // 0-1
    bleeding: number; // 0-1
  };
  commonSideEffects: string[];
  rxcui?: string;
  drugClass?: string; // e.g. "penicillin", "nsaid", "statin"
}

export interface UserMedication {
  id: string;
  drug: Drug;
  dose: number; // mg
  timeOfDay: 'morning' | 'afternoon' | 'night';
  mealRelation: 'before' | 'after' | 'with' | 'anytime';
  addedAt: number;
}

export interface UserProfile {
  age: number;
  weight: number; // kg
  height: number; // cm
  sex: 'male' | 'female' | 'other';
  sleepHours: number;
  hydration: 'low' | 'normal' | 'high';
  renalFunction: 'normal' | 'mild' | 'moderate' | 'severe';
  hepaticFunction: 'normal' | 'mild' | 'moderate' | 'severe';
  pregnant: boolean;
  smoker: boolean;
  alcoholUse: 'none' | 'light' | 'moderate' | 'heavy';
}

export interface AllergyEntry {
  id: string;
  /**
   * Stable drug identifier coming from the local Indian A-Z dataset.
   * Used for cross-referencing safety logic across modules.
   */
  drugId?: string;
  drugName: string;
  drugClass?: string; // optional class-level allergy e.g. "penicillin"
  severity: 'low' | 'moderate' | 'high';
  status?: 'active' | 'overridden' | 'resolved';
  overriddenMedicationIds?: string[];
}

export interface SafetyAlert {
  id: string;
  type: 'allergy' | 'interaction' | 'organ-stress';
  severity: 'low' | 'moderate' | 'high' | 'critical';
  title: string;
  message: string;
  recommendation: string;
  drugName?: string;
  timestamp: number;
}

export interface OrganLoad {
  liver: number;
  kidney: number;
  cns: number;
  bleeding: number;
}

export interface TimelinePoint {
  hour: number;
  label: string;
  liver: number;
  kidney: number;
  cns: number;
  bleeding: number;
}

export interface Insight {
  id: string;
  type: 'warning' | 'info' | 'optimization';
  organ?: string;
  title: string;
  description: string;
  contributor?: string;
}

export interface Interaction {
  severity: 'high' | 'moderate' | 'low';
  drug1: string;
  drug2: string;
  description: string;
}

export interface SymptomEntry {
  id: string;
  symptom: string;
  timestamp: number;
  severity: number; // 1-5
}
