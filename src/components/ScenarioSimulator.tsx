import { memo, useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { AllergyEntry, UserMedication, UserProfile } from '@/types';
import { calculateOrganLoad, generateTimeline } from '@/engines/simulation';
import { analyzeMedications } from '@/engines/safetyEngine';
import { X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { TimelineChart } from '@/components/TimelineChart';
import { computePeakContributionAtPeak, findPeakTimelinePoint, type OrganKey } from '@/lib/peakTimelineAnalysis';
import { getPatientContext, getPatientContextMessages, getSensitivityFactor, getSmartRecommendations, scaleTimelineForSensitivity } from '@/lib/intelligence';
import { filterStackByDrugId } from '@/lib/stackFilters';

interface ScenarioSimulatorProps {
  medications: UserMedication[];
  allergies: AllergyEntry[];
  profile: UserProfile;
  selectedDrugId?: string;
  onScenarioSummaryChange?: (summary: string | null) => void;
}

function riskRank(riskLevel: 'safe' | 'moderate' | 'high' | 'critical') {
  if (riskLevel === 'safe') return 0;
  if (riskLevel === 'moderate') return 1;
  if (riskLevel === 'high') return 2;
  return 3;
}

// Used to keep the visualization timeline stable (profile effects applied visually only).
const TIMELINE_BASELINE_PROFILE: UserProfile = {
  age: 40,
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

type ScenarioEdits = Record<string, { dose?: number; timeOfDay?: UserMedication['timeOfDay']; removed?: boolean }>;

export const ScenarioSimulator = memo(function ScenarioSimulator({
  medications,
  allergies,
  profile,
  selectedDrugId = 'all',
  onScenarioSummaryChange,
}: ScenarioSimulatorProps) {
  const [scenarioEdits, setScenarioEdits] = useState<ScenarioEdits>({});
  const [doseDraftById, setDoseDraftById] = useState<Record<string, string>>({});
  const doseTimersRef = useRef<Record<string, number>>({});

  const clearDoseTimers = useCallback(() => {
    for (const t of Object.values(doseTimersRef.current)) window.clearTimeout(t);
    doseTimersRef.current = {};
  }, []);

  useEffect(() => {
    return () => clearDoseTimers();
  }, [clearDoseTimers]);

  useEffect(() => {
    setDoseDraftById(prev => {
      const next: Record<string, string> = {};
      for (const med of medications) {
        next[med.id] = prev[med.id] ?? String(med.dose);
      }
      return next;
    });
  }, [medications]);

  const updateScenarioDose = useCallback((id: string, dose: number) => {
    setScenarioEdits(prev => ({
      ...prev,
      [id]: { ...(prev[id] ?? {}), dose, removed: false },
    }));
  }, []);

  const updateScenarioTime = useCallback((id: string, timeOfDay: UserMedication['timeOfDay']) => {
    setScenarioEdits(prev => ({
      ...prev,
      [id]: { ...(prev[id] ?? {}), timeOfDay, removed: false },
    }));
  }, []);

  const removeScenarioMedication = useCallback((id: string) => {
    setScenarioEdits(prev => ({
      ...prev,
      [id]: { ...(prev[id] ?? {}), removed: true },
    }));
  }, []);

  const scenarioStack = useMemo(() => {
    return medications
      .map(m => {
        const edit = scenarioEdits[m.id];
        if (edit?.removed) return null;
        return {
          ...m,
          dose: edit?.dose ?? m.dose,
          timeOfDay: edit?.timeOfDay ?? m.timeOfDay,
        };
      })
      .filter((m): m is UserMedication => Boolean(m));
  }, [medications, scenarioEdits]);

  const filteredCurrentStack = useMemo(() => {
    return filterStackByDrugId(medications, selectedDrugId);
  }, [medications, selectedDrugId]);

  const filteredScenarioStack = useMemo(() => {
    return filterStackByDrugId(scenarioStack, selectedDrugId);
  }, [scenarioStack, selectedDrugId]);

  const currentOrganLoad = useMemo(
    () => calculateOrganLoad(filteredCurrentStack, profile),
    [filteredCurrentStack, profile],
  );

  const currentAnalysis = useMemo(
    () => analyzeMedications(filteredCurrentStack, allergies, currentOrganLoad),
    [filteredCurrentStack, allergies, currentOrganLoad],
  );

  const currentTimelineBase = useMemo(() => {
    return generateTimeline(filteredCurrentStack, TIMELINE_BASELINE_PROFILE);
  }, [filteredCurrentStack]);

  const currentTimeline = useMemo(() => {
    const factor = getSensitivityFactor(getPatientContext(profile));
    return scaleTimelineForSensitivity(currentTimelineBase, factor);
  }, [currentTimelineBase, profile]);

  const scenarioOrganLoad = useMemo(
    () => calculateOrganLoad(filteredScenarioStack, profile),
    [filteredScenarioStack, profile],
  );

  const scenarioTimelineBase = useMemo(() => {
    return generateTimeline(filteredScenarioStack, TIMELINE_BASELINE_PROFILE);
  }, [filteredScenarioStack]);

  const scenarioTimeline = useMemo(() => {
    const factor = getSensitivityFactor(getPatientContext(profile));
    return scaleTimelineForSensitivity(scenarioTimelineBase, factor);
  }, [scenarioTimelineBase, profile]);

  const scenarioTimelineDrugOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const med of filteredScenarioStack) {
      if (!map.has(med.drug.id)) map.set(med.drug.id, med.drug.name);
    }
    return Array.from(map.entries())
      .map(([drugId, name]) => ({ drugId, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [filteredScenarioStack]);

  const scenarioTimelineByDrugIdBase = useMemo(() => {
    if (filteredScenarioStack.length === 0) return new Map<string, ReturnType<typeof generateTimeline>>();
    const grouped = new Map<string, typeof medications>();
    for (const med of filteredScenarioStack) {
      const arr = grouped.get(med.drug.id) ?? [];
      arr.push(med);
      grouped.set(med.drug.id, arr);
    }

    const map = new Map<string, ReturnType<typeof generateTimeline>>();
    for (const [drugId, meds] of grouped.entries()) {
      map.set(drugId, generateTimeline(meds, TIMELINE_BASELINE_PROFILE));
    }
    return map;
  }, [filteredScenarioStack]);

  const scenarioTimelineByDrugId = useMemo(() => {
    const factor = getSensitivityFactor(getPatientContext(profile));
    const map = new Map<string, ReturnType<typeof generateTimeline>>();
    for (const [drugId, tl] of scenarioTimelineByDrugIdBase.entries()) {
      map.set(drugId, scaleTimelineForSensitivity(tl, factor));
    }
    return map;
  }, [scenarioTimelineByDrugIdBase, profile]);

  const scenarioPeakDriver = useMemo(() => {
    if (!scenarioTimeline.length) {
      return {
        peakLabel: undefined as string | undefined,
        dominantOrganKey: undefined as OrganKey | undefined,
        mainDrivenBy: undefined as string | undefined,
        contribution: [] as Array<{ drugName: string; pct: number }>,
      };
    }

    const peak = findPeakTimelinePoint(scenarioTimeline);
    if (!peak) {
      return {
        peakLabel: undefined as string | undefined,
        dominantOrganKey: undefined as OrganKey | undefined,
        mainDrivenBy: undefined as string | undefined,
        contribution: [] as Array<{ drugName: string; pct: number }>,
      };
    }

    const peakContribution = computePeakContributionAtPeak({
      peakIdx: peak.peakIdx,
      dominantKey: peak.dominantKey,
      timelineDrugOptions: scenarioTimelineDrugOptions,
      timelineByDrugId: scenarioTimelineByDrugId,
    });

    return {
      peakLabel: peak.peakLabel,
      dominantOrganKey: peak.dominantKey,
      mainDrivenBy: peakContribution.mainDrivenBy,
      contribution: peakContribution.contribution,
    };
  }, [scenarioTimeline, scenarioTimelineDrugOptions, scenarioTimelineByDrugId]);

  const scenarioAnalysis = useMemo(() => {
    return analyzeMedications(filteredScenarioStack, allergies, scenarioOrganLoad);
  }, [filteredScenarioStack, scenarioOrganLoad, allergies]);

  const changes = useMemo(() => {
    if (!scenarioAnalysis) return null;

    const currentAlertKeys = new Set(currentAnalysis.alerts.map(a => a.id));
    const scenarioAlertKeys = new Set(scenarioAnalysis.alerts.map(a => a.id));

    const newAlerts = scenarioAnalysis.alerts.filter(a => !currentAlertKeys.has(a.id));
    const resolvedAlerts = currentAnalysis.alerts.filter(a => !scenarioAlertKeys.has(a.id));

    const organKeys = Object.keys(currentOrganLoad) as Array<keyof typeof currentOrganLoad>;
    const organChanges = organKeys.map(k => {
      const cur = currentOrganLoad[k];
      const next = scenarioOrganLoad ? scenarioOrganLoad[k] : cur;
      return { organ: k, current: cur, scenario: next, delta: next - cur };
    });

    const riskScoreDelta = scenarioAnalysis.riskScore - currentAnalysis.riskScore;
    const riskLevelDelta = riskRank(scenarioAnalysis.riskLevel) - riskRank(currentAnalysis.riskLevel);

    return {
      riskChange: {
        riskLevelFrom: currentAnalysis.riskLevel,
        riskLevelTo: scenarioAnalysis.riskLevel,
        riskScoreFrom: currentAnalysis.riskScore,
        riskScoreTo: scenarioAnalysis.riskScore,
        riskScoreDelta,
        riskLevelDelta,
      },
      newAlerts,
      resolvedAlerts,
      organChanges,
    };
  }, [scenarioAnalysis, currentAnalysis, currentOrganLoad, scenarioOrganLoad]);

  // Clean comparison structure (useful for consistent logic and future UI).
  const analysisResult = useMemo(() => {
    if (!scenarioAnalysis || !changes) return null;
    return {
      current: currentAnalysis,
      scenario: scenarioAnalysis,
      changes: {
        riskChange: changes.riskChange,
        newAlerts: changes.newAlerts,
        resolvedAlerts: changes.resolvedAlerts,
        organChanges: changes.organChanges,
      },
    };
  }, [scenarioAnalysis, changes, currentAnalysis]);

  const scenarioDoseWarnings = useMemo(() => {
    if (!scenarioAnalysis) return [];
    return scenarioAnalysis.alerts.filter(a => a.title.toLowerCase().includes('dose limit exceeded'));
  }, [scenarioAnalysis]);

  const riskMeta = useMemo(() => {
    if (!scenarioAnalysis || !changes) {
      return {
        label: 'No Significant Change',
        delta: 0,
        colorClass: 'text-muted-foreground',
        category: 'none' as const,
        showArrow: false,
      };
    }

    const delta = changes.riskChange.riskScoreDelta;
    const abs = Math.abs(delta);

    // UI thresholds only (does NOT change safety calculations).
    const hasVisibleIncrease = analysisResult
      ? analysisResult.changes.organChanges.some(o => o.delta > 0 && Math.abs(o.delta) >= 2)
      : false;

    if (abs <= 7) {
      if (hasVisibleIncrease) {
        return {
          label: 'Minor Increase in Risk (low clinical significance)',
          delta,
          colorClass: 'text-warning',
          category: 'minor' as const,
          showArrow: true,
        };
      }
      return { label: 'No Significant Change', delta, colorClass: 'text-muted-foreground', category: 'none' as const, showArrow: false };
    }

    if (delta < 0) {
      return { label: 'Risk Decreased', delta, colorClass: 'text-safe', category: 'decreased' as const, showArrow: true };
    }

    if (delta < 15) {
      return {
        label: 'Minor Increase in Risk (low clinical significance)',
        delta,
        colorClass: 'text-warning',
        category: 'minor' as const,
        showArrow: true,
      };
    }

    if (delta < 30) {
      return { label: 'Moderate Increase in Risk', delta, colorClass: 'text-warning', category: 'moderate' as const, showArrow: true };
    }

    return {
      label: 'Risk Increased (clinically significant)',
      delta,
      colorClass: 'text-critical',
      category: 'high' as const,
      showArrow: true,
    };
  }, [scenarioAnalysis, changes, analysisResult]);

  const scoreArrow = useMemo(() => {
    if (!scenarioAnalysis || !changes) return '';
    const delta = scenarioAnalysis.riskScore - currentAnalysis.riskScore;
    if (delta > 0) return '↑';
    if (delta < 0) return '↓';
    return '';
  }, [scenarioAnalysis, currentAnalysis, changes]);

  const topOrganChanges = useMemo(() => {
    if (!analysisResult) return [];
    return analysisResult.changes.organChanges
      .filter(o => Math.abs(o.delta) >= 2)
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
      .slice(0, 3);
  }, [analysisResult]);

  const organName = useCallback((k: string) => {
    if (k === 'liver') return 'Liver';
    if (k === 'kidney') return 'Kidney';
    if (k === 'cns') return 'CNS';
    if (k === 'bleeding') return 'Bleeding';
    return k;
  }, []);

  const patientContext = useMemo(() => {
    if (!profile) return null;
    return getPatientContext(profile);
  }, [profile]);
  const patientContextLines = useMemo(() => getPatientContextMessages(patientContext), [patientContext]);

  const explanationLine = useMemo(() => {
    if (!analysisResult || !changes) {
      const fallbackDrug = filteredScenarioStack[0]?.drug?.name ?? 'Selected medication';
      return `${fallbackDrug} currently shows no major organ shift in this scenario, based on existing safety outputs.`;
    }

    const effectMap: Record<string, string> = {
      bleeding: 'platelet function and clotting',
      kidney: 'filtration workload and renal function',
      liver: 'metabolic processing load',
      cns: 'nervous system activity',
    };

    const dominantOrganKey = scenarioPeakDriver.dominantOrganKey;

    const dominantOrganChange =
      (dominantOrganKey
        ? changes.organChanges.find(o => o.organ === dominantOrganKey)
        : undefined) ?? topOrganChanges[0];

    const focusOrganKey = dominantOrganKey ?? (dominantOrganChange?.organ ? String(dominantOrganChange.organ) : null);
    const focusOrganLabel = focusOrganKey ? organName(String(focusOrganKey)) : undefined;
    const focusOrganLower = focusOrganLabel ? focusOrganLabel.toLowerCase() : undefined;
    const focusEffect = focusOrganKey ? effectMap[focusOrganKey] ?? '' : '';

    const focusFrom = dominantOrganChange ? Math.round(dominantOrganChange.current) : null;
    const focusTo = dominantOrganChange ? Math.round(dominantOrganChange.scenario) : null;
    const focusDelta = dominantOrganChange ? dominantOrganChange.delta : 0;

    const primaryDrug = scenarioPeakDriver.mainDrivenBy ?? filteredScenarioStack[0]?.drug?.name;

    if (!primaryDrug || !focusOrganKey || !focusOrganLower) {
      return 'This scenario updates your organ workload based on the modified medication stack.';
    }

    const verb = focusDelta > 0 ? 'increases' : focusDelta < 0 ? 'reduces' : 'shifts';
    const riskDelta = changes.riskChange.riskScoreDelta;
    const riskDirection = riskDelta > 0 ? 'higher' : riskDelta < 0 ? 'lower' : 'stable';
    const profileClause =
      patientContext?.kidneySensitivity === 'high' && focusOrganKey === 'kidney'
        ? ' This may be more relevant due to increased kidney sensitivity.'
        : patientContext?.liverSensitivity === 'high' && focusOrganKey === 'liver'
          ? ' This may be more relevant due to increased liver sensitivity.'
          : '';

    if (focusFrom !== null && focusTo !== null && focusEffect) {
      return `${primaryDrug} ${verb} ${focusOrganLower} impact (${focusFrom}% → ${focusTo}%) due to ${focusEffect}, and overall risk is ${riskDirection} for this scenario.${profileClause}`;
    }

    return `${primaryDrug} changes ${focusOrganLower} impact due to ${focusEffect}, and overall risk is ${riskDirection} for this scenario.${profileClause}`;
  }, [analysisResult, changes, organName, scenarioPeakDriver, topOrganChanges, filteredScenarioStack, patientContext]);

  const topOrganForRecommendation = useMemo(() => {
    const top = topOrganChanges[0];
    if (!top) return undefined;
    return String(top.organ) as 'liver' | 'kidney' | 'cns' | 'bleeding';
  }, [topOrganChanges]);

  const smartRecommendations = useMemo(() => {
    const hasInteraction = Boolean(analysisResult?.changes.newAlerts.some(a => a.type === 'interaction'));
    return getSmartRecommendations({
      medications: filteredScenarioStack,
      topOrgan: topOrganForRecommendation ?? 'kidney',
      hasInteraction,
      patientContext,
    });
  }, [analysisResult, filteredScenarioStack, topOrganForRecommendation, patientContext]);

  const actionableSuggestion = useMemo(() => {
    if (!analysisResult || !changes) return 'Consider adjusting dose and/or timing to improve safety outcomes.';

    const delta = changes.riskChange.riskScoreDelta;
    if (Math.abs(delta) <= 7) {
      const focusDrug = scenarioPeakDriver.mainDrivenBy ?? filteredScenarioStack[0]?.drug?.name ?? 'Current medication';
      const focusOrgan = scenarioPeakDriver.dominantOrganKey ? organName(String(scenarioPeakDriver.dominantOrganKey)).toLowerCase() : 'organ';
      return `${focusDrug} remains relatively stable for ${focusOrgan} impact; continue with monitoring and follow your prescribed plan.`;
    }

    if (delta < 0) {
      return 'This scenario looks safer. If clinically appropriate, consider adopting these adjustments.';
    }

    // risk increased
    if (scenarioDoseWarnings.length > 0) {
      return 'Reduce the dose or adjust timing to stay within your configured daily limits.';
    }

    const newAllergyAlerts = analysisResult.changes.newAlerts.filter(a => a.type === 'allergy');
    if (newAllergyAlerts.length > 0) {
      const top = newAllergyAlerts[0];
      const med = top.drugName ?? top.title.replace(/^Allergy Alert:\s*/i, '').trim();
      if (top.severity === 'critical') return `Do not take ${med}. Consult your clinician immediately.`;
      if (top.severity === 'high') return `${med} has a strong allergy warning in this scenario. Discuss with your clinician before continuing.`;
      return `${med} has an allergy match in this scenario. Consider alternatives and monitor closely.`;
    }

    if (analysisResult.changes.newAlerts.some(a => a.type === 'interaction')) {
      return 'Avoid combining these medications unless necessary; ask your clinician about alternatives or spacing doses.';
    }

    return 'Consider reducing dose or adjusting timing to lower safety risk.';
  }, [analysisResult, changes, scenarioDoseWarnings.length, scenarioPeakDriver, filteredScenarioStack, organName]);

  const currentPeak = useMemo(() => findPeakTimelinePoint(currentTimeline), [currentTimeline]);
  const scenarioPeak = useMemo(() => findPeakTimelinePoint(scenarioTimeline), [scenarioTimeline]);
  const peakDeltaInsight = useMemo(() => {
    if (!currentPeak || !scenarioPeak) return null;
    const delta = Math.round(scenarioPeak.peakVal - currentPeak.peakVal);
    if (delta === 0) return null;
    if (delta > 0) return `Peak increased by +${delta}% at ${scenarioPeak.peakLabel}`;
    return `Peak decreased by ${delta}% at ${scenarioPeak.peakLabel}`;
  }, [currentPeak, scenarioPeak]);

  const scenarioSummary = useMemo(() => {
    if (!scenarioAnalysis || !changes) return null;
    const delta = changes.riskChange.riskScoreDelta;
    const deltaLabel = delta > 0 ? `+${delta}` : `${delta}`;
    const peak = scenarioPeak?.peakLabel ?? 'N/A';
    const driver = scenarioPeakDriver.mainDrivenBy ?? 'N/A';
    return `${riskMeta.label} (${currentAnalysis.riskScore} -> ${scenarioAnalysis.riskScore}, delta ${deltaLabel}). Peak at ${peak}, driven by ${driver}.`;
  }, [scenarioAnalysis, changes, riskMeta.label, currentAnalysis.riskScore, scenarioPeak, scenarioPeakDriver.mainDrivenBy]);

  useEffect(() => {
    onScenarioSummaryChange?.(scenarioSummary);
  }, [onScenarioSummaryChange, scenarioSummary]);

  if (medications.length === 0) return null;

  return (
    <div className="space-y-3">
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="space-y-3 overflow-hidden"
        >
            <div className="flex items-center justify-between">
              <span className="label-text">Scenario Editor</span>
              {selectedDrugId !== 'all' && (
                <span className="text-[11px] text-muted-foreground">Filtered to selected timeline drug</span>
              )}
            </div>

            <div className="space-y-2 max-h-[200px] overflow-y-auto">
              {filteredScenarioStack.length === 0 ? (
                <div className="inner-card">
                  <p className="text-xs text-muted-foreground">No medications available for the selected filter.</p>
                </div>
              ) : filteredScenarioStack.map(med => (
                <div key={med.id} className="inner-card flex items-center gap-2">
                  <span className="text-xs font-medium text-foreground flex-1 truncate">{med.drug.name}</span>
                  <input
                    type="number"
                    value={doseDraftById[med.id] ?? String(med.dose)}
                    onChange={(e) => {
                      const next = e.target.value;
                      setDoseDraftById(prev => ({ ...prev, [med.id]: next }));

                      // Debounce commits to scenario state.
                      if (doseTimersRef.current[med.id]) window.clearTimeout(doseTimersRef.current[med.id]);
                      const trimmed = next.trim();
                      if (trimmed === '') return;
                      const parsedAtSchedule = Number(trimmed);
                      if (!Number.isFinite(parsedAtSchedule)) return;

                      doseTimersRef.current[med.id] = window.setTimeout(() => {
                        updateScenarioDose(med.id, parsedAtSchedule);
                      }, 250);
                    }}
                    className="w-16 px-2 py-1 bg-card border border-border rounded text-xs tabular-nums text-center focus:outline-none focus:ring-1 focus:ring-primary/30"
                  />
                  <span className="text-[10px] text-muted-foreground">mg</span>
                  <select
                    value={med.timeOfDay}
                    onChange={e => updateScenarioTime(med.id, e.target.value as UserMedication['timeOfDay'])}
                    className="px-2 py-1 bg-card border border-border rounded text-xs focus:outline-none focus:ring-1 focus:ring-primary/30"
                  >
                    <option value="morning">AM</option>
                    <option value="afternoon">PM</option>
                    <option value="night">Night</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => removeScenarioMedication(med.id)}
                    className="p-1 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                    aria-label={`Remove ${med.drug.name} from scenario`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {scenarioAnalysis && changes && analysisResult && (
              <div className="space-y-3">
                <div className="inner-card space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-muted-foreground">Scenario Result</p>
                      <p
                        className={cn(
                          'mt-1 text-[20px] font-semibold tabular-nums leading-tight',
                          riskMeta.colorClass,
                        )}
                      >
                        {riskMeta.label}
                        {riskMeta.showArrow ? ` ${scoreArrow}` : ''}
                      </p>
                      <p className="text-[13px] text-muted-foreground mt-1">
                        {currentAnalysis.riskScore} → {scenarioAnalysis.riskScore} {scoreArrow}
                      </p>
                    </div>
                  </div>

                    {scenarioPeakDriver.peakLabel && scenarioPeakDriver.dominantOrganKey && (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted-foreground">
                          <span>
                            Peak at <span className="font-medium text-foreground">{scenarioPeakDriver.peakLabel}</span>
                          </span>
                          <span>•</span>
                          <span>
                            Highest impact: <span className="font-medium text-foreground">{organName(String(scenarioPeakDriver.dominantOrganKey))}</span>
                          </span>
                          <span>•</span>
                          <span>
                            Driven by: <span className="font-medium text-foreground">{scenarioPeakDriver.mainDrivenBy ?? '—'}</span>
                          </span>
                        </div>
                        <TimelineChart
                          data={scenarioTimeline}
                          currentData={currentTimeline}
                          scenarioData={scenarioTimeline}
                          compare
                          compact
                          peakMainDrivenBy={scenarioPeakDriver.mainDrivenBy}
                          peakContribution={scenarioPeakDriver.contribution}
                        />
                        {peakDeltaInsight && (
                          <p className="text-[12px] text-muted-foreground">{peakDeltaInsight}</p>
                        )}
                      </div>
                    )}

                  {topOrganChanges.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[14px] font-semibold text-muted-foreground">What Changed</p>
                      <div className="space-y-1">
                        {topOrganChanges.map(ch => {
                          const direction = ch.delta > 0 ? 'increased' : 'decreased';
                          const deltaAbs = Math.abs(ch.delta);
                          const organClass = ch.delta > 0
                            ? deltaAbs < 5
                              ? 'text-warning'
                              : 'text-critical'
                            : 'text-safe';
                          return (
                            <p
                              key={String(ch.organ)}
                              className={cn('text-sm font-medium', organClass)}
                            >
                              {organName(String(ch.organ))} risk {direction} ({Math.round(ch.current)}% → {Math.round(ch.scenario)}%)
                            </p>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="space-y-1">
                    <p className="text-[14px] font-semibold text-muted-foreground">Why This Happened</p>
                    <p className="text-[13px] text-muted-foreground leading-relaxed">{explanationLine}</p>
                    {patientContextLines.length > 0 && (
                      <div className="space-y-0.5">
                        {patientContextLines.map((line) => (
                          <p key={line} className="text-[12px] text-muted-foreground">{line}</p>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <p className="text-[14px] font-semibold text-muted-foreground">What You Should Do</p>
                    <p
                      className={cn(
                        'text-[14px] font-semibold',
                        riskMeta.category === 'high' ? 'text-critical' : riskMeta.delta > 0 ? 'text-warning' : 'text-safe',
                      )}
                    >
                      {actionableSuggestion}
                    </p>
                    {smartRecommendations.length > 0 && (
                      <div className="space-y-0.5">
                        {smartRecommendations.map((rec) => (
                          <p key={rec} className="text-[12px] text-primary">{rec}</p>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
});
