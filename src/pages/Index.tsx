import { useMemo, useEffect, lazy, Suspense, useState, useCallback, useRef, memo } from 'react';
import { useMedications } from '@/hooks/useMedications';
import { useNotifications } from '@/hooks/useNotifications';
import { calculateOrganLoad, generateTimeline, detectInteractions } from '@/engines/simulation';
import { generateOrganStressAlerts, analyzeMedications } from '@/engines/safetyEngine';
import { checkAllergyForDrug } from '@/engines/allergyEngine';
import { sendSafetyNotification } from '@/services/notificationService';
import { toast as sonnerToast } from '@/components/ui/sonner';
import { MedicationSearch } from '@/components/MedicationSearch';
import { MedicationStack } from '@/components/MedicationStack';
import { OrganBurdenMeter } from '@/components/OrganBurdenMeter';
import { TimelineChart } from '@/components/TimelineChart';
import { InsightsPanel } from '@/components/InsightsPanel';
import { UserProfilePanel } from '@/components/UserProfilePanel';
import { ContributionAnalysis } from '@/components/ContributionAnalysis';
import { AllergyProfile } from '@/components/AllergyProfile';
import { NotificationBell } from '@/components/NotificationBell';
import { computePeakContributionAtPeak, findPeakTimelinePoint, type OrganKey } from '@/lib/peakTimelineAnalysis';
import { buildExportReportText, getPatientContext, getPatientContextMessages, getSensitivityFactor, getTimingSuggestion, scaleTimelineForSensitivity } from '@/lib/intelligence';
import { Activity, Beaker, Brain, Droplet, Plus, User, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import type { Insight, SafetyAlert, UserProfile } from '@/types';

const ScenarioSimulator = lazy(() => import('@/components/ScenarioSimulator').then(m => ({ default: m.ScenarioSimulator })));

const LoadingSkeleton = memo(function LoadingSkeleton() {
  return (
    <div className="space-y-3 p-4">
      <Skeleton className="h-6 w-32" />
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-20 w-full" />
    </div>
  );
});

// Used to keep the visualization timeline stable.
// Core safety logic still uses the real patient profile via `calculateOrganLoad`.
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

const Index = () => {
  const {
    medications, profile, setProfile,
    addMedication, removeMedication,
    allergies, addAllergy, removeAllergy,
    activeAlerts, pushAlert, dismissAlert,
  } = useMedications();

  const { notifications, pushNotification, markRead, markAllRead, clearAll, pruneInactive } = useNotifications();
  const [showAddMed, setShowAddMed] = useState(false);
  const [showTimeline, setShowTimeline] = useState(true);
  const [timelineViewDrugId, setTimelineViewDrugId] = useState<string>('all');
  const [profileOpen, setProfileOpen] = useState(false);
  const [scenarioSummary, setScenarioSummary] = useState<string | null>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const emittedStackAllergyAlertIdsRef = useRef<Set<string>>(new Set());

  const organLoad = useMemo(() => calculateOrganLoad(medications, profile), [medications, profile]);
  const patientContext = useMemo(() => getPatientContext(profile), [profile]);
  const sensitivityFactor = useMemo(() => getSensitivityFactor(patientContext), [patientContext]);

  // Timeline visualization is intentionally decoupled from profile to avoid UI jitter.
  // Patient profile effects are applied only at the visualization layer (liver/kidney scaling).
  const timelineAllBase = useMemo(
    () => generateTimeline(medications, TIMELINE_BASELINE_PROFILE),
    [medications],
  );
  const timelineAll = useMemo(
    () => scaleTimelineForSensitivity(timelineAllBase, sensitivityFactor),
    [timelineAllBase, sensitivityFactor],
  );
  const timelineDrugOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const med of medications) {
      if (!map.has(med.drug.id)) map.set(med.drug.id, med.drug.name);
    }
    return Array.from(map.entries())
      .map(([drugId, name]) => ({ drugId, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [medications]);

  const viewingLabel = timelineViewDrugId === 'all'
    ? 'All Medications'
    : timelineDrugOptions.find(d => d.drugId === timelineViewDrugId)?.name ?? 'Selected Medication';

  const timelineByDrugIdBase = useMemo(() => {
    const grouped = new Map<string, typeof medications>();
    for (const med of medications) {
      const arr = grouped.get(med.drug.id) ?? [];
      arr.push(med);
      grouped.set(med.drug.id, arr);
    }

    const map = new Map<string, ReturnType<typeof generateTimeline>>();
    for (const [drugId, meds] of grouped.entries()) {
      map.set(drugId, generateTimeline(meds, TIMELINE_BASELINE_PROFILE));
    }
    return map;
  }, [medications]);

  const timelineByDrugId = useMemo(() => {
    const map = new Map<string, ReturnType<typeof generateTimeline>>();
    for (const [drugId, tl] of timelineByDrugIdBase.entries()) {
      map.set(drugId, scaleTimelineForSensitivity(tl, sensitivityFactor));
    }
    return map;
  }, [timelineByDrugIdBase, sensitivityFactor]);

  const timeline = useMemo(() => {
    if (timelineViewDrugId === 'all') return timelineAll;
    return timelineByDrugId.get(timelineViewDrugId) ?? [];
  }, [timelineAll, timelineByDrugId, timelineViewDrugId]);

  useEffect(() => {
    if (timelineViewDrugId === 'all') return;
    const exists = timelineDrugOptions.some(d => d.drugId === timelineViewDrugId);
    if (!exists) setTimelineViewDrugId('all');
  }, [timelineViewDrugId, timelineDrugOptions]);

  const peakTimelineAnalysis = useMemo(() => {
    const baseTimeline = timelineViewDrugId === 'all' ? timelineAll : timeline;
    if (baseTimeline.length === 0) {
      return {
        mainDrivenBy: undefined as string | undefined,
        contribution: [] as Array<{ drugName: string; pct: number }>,
        dominantOrganKey: undefined as 'liver' | 'kidney' | 'cns' | 'bleeding' | undefined,
      };
    }

    const peak = findPeakTimelinePoint(baseTimeline);
    if (!peak) {
      return {
        mainDrivenBy: undefined as string | undefined,
        contribution: [] as Array<{ drugName: string; pct: number }>,
        dominantOrganKey: undefined as 'liver' | 'kidney' | 'cns' | 'bleeding' | undefined,
      };
    }

    const dominantKey = peak.dominantKey as OrganKey;

    // Single-drug view: dominant drug is the selected one.
    if (timelineViewDrugId !== 'all') {
      return {
        mainDrivenBy: viewingLabel,
        contribution: [{ drugName: viewingLabel, pct: 100 }],
        dominantOrganKey: dominantKey,
      };
    }

    if (timelineAll.length === 0 || timelineDrugOptions.length === 0) {
      return {
        mainDrivenBy: undefined as string | undefined,
        contribution: [] as Array<{ drugName: string; pct: number }>,
        dominantOrganKey: dominantKey,
      };
    }
    const peakContribution = computePeakContributionAtPeak({
      peakIdx: peak.peakIdx,
      dominantKey,
      timelineDrugOptions,
      timelineByDrugId,
    });

    return {
      mainDrivenBy: peakContribution.mainDrivenBy,
      dominantOrganKey: dominantKey,
      contribution: peakContribution.contribution,
    };
  }, [timelineViewDrugId, timelineAll, timeline, timelineDrugOptions, timelineByDrugId, viewingLabel]);
  const safetyAnalysis = useMemo(
    () => (medications.length > 0 ? analyzeMedications(medications, allergies, organLoad) : null),
    [medications, allergies, organLoad],
  );
  const interactions = useMemo(() => detectInteractions(medications), [medications]);

  const handleMedicationSafetyAlert = useCallback((alert: SafetyAlert) => {
    pushAlert(alert);
  }, [pushAlert]);

  const insights = useMemo(() => {
    if (!safetyAnalysis) return [];

    const severityRank: Record<string, number> = {
      low: 0,
      moderate: 1,
      high: 2,
      critical: 3,
    };

    const sortedAlerts = [...safetyAnalysis.alerts].sort((a, b) => {
      const rA = severityRank[a.severity] ?? 0;
      const rB = severityRank[b.severity] ?? 0;
      if (rA !== rB) return rB - rA;
      return (a.type + a.title + a.message).localeCompare(b.type + b.title + b.message);
    });

    const allergyAlerts = sortedAlerts.filter(a => a.type === 'allergy');
    const interactionAlerts = sortedAlerts.filter(a => a.type === 'interaction');

    const getOrganLabel = (k: keyof typeof organLoad) =>
      k === 'liver' ? 'Liver' : k === 'kidney' ? 'Kidney' : k === 'cns' ? 'CNS' : 'Bleeding';

    const topOrgan = (Object.entries(organLoad) as Array<[keyof typeof organLoad, number]>).sort((a, b) => b[1] - a[1])[0];
    const topOrganLabel = topOrgan ? getOrganLabel(topOrgan[0]) : '';

    const out: Insight[] = [];
    const patientContext = getPatientContext(profile);

    const labelForAlertSeverity = (sev: SafetyAlert['severity']) =>
      sev === 'critical' ? 'Critical' : sev === 'high' ? 'High' : sev === 'moderate' ? 'Moderate' : 'Low';

    if (allergyAlerts.length > 0) {
      const topAllergy = allergyAlerts[0];
      out.push({
        id: `insight-allergy-conflict`,
        type: 'warning',
        title: `${labelForAlertSeverity(topAllergy.severity)} allergy conflict detected`,
        organ: undefined,
        description: topAllergy.message,
        contributor: undefined,
      });
    } else if (interactionAlerts.length > 0 || safetyAnalysis.interactionCount > 0) {
      const topInteractionTitle = interactionAlerts[0]?.title ?? 'Drug interaction warning';
      out.push({
        id: `insight-interactions`,
        type: 'warning',
        title: 'Drug interaction risk',
        organ: undefined,
        description: `${topInteractionTitle}. Consider spacing doses or selecting alternatives if appropriate.`,
        contributor: undefined,
      });
    } else {
      out.push({
        id: `insight-stack-stable`,
        type: 'optimization',
        title: 'Stack looks stable right now',
        organ: undefined,
        description: 'Current alerts are low-to-moderate, and the safety engine reports no dominant critical conflict.',
        contributor: undefined,
      });
    }

    if (topOrganLabel) {
      out.push({
        id: `insight-organ-load-${topOrganLabel}`,
        type: 'optimization',
        title: `Most load on ${topOrganLabel}`,
        organ: topOrganLabel,
        description: `Organ impact is concentrated in ${topOrganLabel}. Minor dose timing adjustments may smooth the peak workload.`,
        contributor: topOrganLabel,
      });
    }

    // Profile-aware insight layer (interpretation only; no scoring override).
    const hasHighDoseAlert = sortedAlerts.some(a => {
      const text = `${a.title} ${a.message}`.toLowerCase();
      return text.includes('dose limit exceeded') || text.includes('high dose');
    });

    if (patientContext?.ageGroup === 'elderly' && hasHighDoseAlert) {
      out.push({
        id: 'insight-elderly-dose-context',
        type: 'warning',
        title: 'Current dosage may be high for this profile',
        organ: undefined,
        description: 'Higher doses may increase organ strain in older adults. Consider reducing dose or monitoring closely.',
        contributor: undefined,
      });
    } else if (patientContext?.kidneySensitivity === 'high') {
      out.push({
        id: 'insight-kidney-sensitivity',
        type: 'optimization',
        organ: 'Kidney',
        title: 'Higher kidney sensitivity detected',
        description: 'Kidney impact may be higher due to reduced renal tolerance.',
        contributor: undefined,
      });
    } else if (patientContext?.liverSensitivity === 'high') {
      out.push({
        id: 'insight-liver-sensitivity',
        type: 'optimization',
        organ: 'Liver',
        title: 'Higher liver sensitivity detected',
        description: 'Liver processing may be slightly elevated based on patient profile.',
        contributor: undefined,
      });
    }

    // Limit noise to 1-3 insights.
    return out.slice(0, 3);
  }, [safetyAnalysis, organLoad, profile]);
  const patientContextLines = useMemo(() => getPatientContextMessages(patientContext), [patientContext]);
  const timingSuggestion = useMemo(
    () => getTimingSuggestion(timeline, viewingLabel, patientContext),
    [timeline, viewingLabel, patientContext]
  );

  // Close profile dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Auto-generate organ stress alerts
  useEffect(() => {
    try {
      const stressAlerts = generateOrganStressAlerts(organLoad);
      stressAlerts.forEach(alert => {
        pushAlert(alert);
      });
    } catch (e) {
      console.warn('Safety alert generation error:', e);
    }
  }, [organLoad, pushAlert]);

  // Keep the notification bell panel in sync with current active alerts.
  useEffect(() => {
    const activeIds = new Set(activeAlerts.map(a => a.id));
    pruneInactive(activeIds);
  }, [activeAlerts, pruneInactive]);

  useEffect(() => {
    activeAlerts.forEach(alert => pushNotification(alert));
  }, [activeAlerts, pushNotification]);

  // Critical alert UX flow (toasts + browser/device notifications only for NEW alerts).
  // NOTE: We intentionally skip the very first mount to avoid intrusive notifications.
  const hasMountedCriticalRef = useRef(false);
  const prevCriticalAlertIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const currentCriticalIds = new Set(
      activeAlerts.filter(a => a.severity === 'critical').map(a => a.id),
    );

    // First render: only prime the reference set; do not trigger toasts/OS notifications.
    if (!hasMountedCriticalRef.current) {
      hasMountedCriticalRef.current = true;
      prevCriticalAlertIdsRef.current = currentCriticalIds;
      return;
    }

    const newCriticalIds: string[] = [];
    currentCriticalIds.forEach((id) => {
      if (!prevCriticalAlertIdsRef.current.has(id)) newCriticalIds.push(id);
    });

    // Emit only for NEW critical alerts.
    for (const id of newCriticalIds) {
      const alert = activeAlerts.find(a => a.id === id);
      if (!alert) continue;

      sonnerToast(alert.title, {
        description: alert.message,
        duration: 4500,
        position: 'bottom-right',
      });

      sendSafetyNotification(alert);
    }

    prevCriticalAlertIdsRef.current = currentCriticalIds;
  }, [activeAlerts]);

  // Global allergy conflict notifier:
  // if a user adds/edits an allergy that conflicts with an already-added medication,
  // immediately raise an allergy alert + notification (severity driven by allergy tier).
  useEffect(() => {
    if (medications.length === 0 || allergies.length === 0) {
      emittedStackAllergyAlertIdsRef.current.clear();
      return;
    }

    const currentlyValidIds = new Set<string>();
    const activeIds = new Set(activeAlerts.map(a => a.id));

    medications.forEach((med) => {
      const allergyAlert = checkAllergyForDrug(med.drug, allergies);
      if (!allergyAlert) return;

      const id = `stack-${allergyAlert.id}-${med.id}`;
      currentlyValidIds.add(id);
      const emittedAlready = emittedStackAllergyAlertIdsRef.current.has(id);
      const isCurrentlyActive = activeIds.has(id);

      if (!emittedAlready || isCurrentlyActive) {
        emittedStackAllergyAlertIdsRef.current.add(id);

        const recommendation =
          allergyAlert.severity === 'critical'
            ? 'Stop and consult your clinician immediately before taking the next dose.'
            : allergyAlert.severity === 'high'
              ? 'Strong allergy warning. Discuss with your clinician before taking the next dose.'
              : allergyAlert.severity === 'moderate'
                ? 'Allergy match detected. Monitor closely and discuss with your clinician before taking the next dose.'
                : 'Low-priority allergy warning. Consider alternatives and discuss with your clinician if needed.';

        const stackConflictAlert: SafetyAlert = {
          ...allergyAlert,
          id,
          title: `Allergy Conflict: ${med.drug.name}`,
          message: `${med.drug.name} is already in your medication stack. ${allergyAlert.message}`,
          recommendation,
          timestamp: Date.now(),
        };

        pushAlert(stackConflictAlert);
      }
    });

    // prune stale ids when meds/allergies are removed
    emittedStackAllergyAlertIdsRef.current.forEach((id) => {
      if (!currentlyValidIds.has(id)) emittedStackAllergyAlertIdsRef.current.delete(id);
    });
  }, [medications, allergies, pushAlert, activeAlerts]);

  const handleAddMedication = useCallback((med: Parameters<typeof addMedication>[0]) => {
    addMedication(med);
    setShowAddMed(false);
  }, [addMedication]);

  const handleClearNotifications = useCallback(() => {
    // UI-only clear: does not dismiss/remove active alerts from safety state.
    clearAll();
  }, [clearAll]);

  const handleExportReport = useCallback(() => {
    try {
      const report = buildExportReportText({
        profile,
        medications,
        riskScore: safetyAnalysis?.riskScore ?? 0,
        riskLevel: safetyAnalysis?.riskLevel ?? 'safe',
        alerts: (safetyAnalysis?.alerts ?? []).map(a => ({
          severity: a.severity,
          title: a.title,
          message: a.message,
        })),
        timelineSummary: timingSuggestion ?? 'No timeline suggestion available.',
        scenarioSummary: scenarioSummary ?? undefined,
      });

      const blob = new Blob([report], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pmps-report-${new Date().toISOString().slice(0, 10)}.txt`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.warn('Report export unavailable:', e);
      sonnerToast('Export unavailable', {
        description: 'Additional data unavailable. Core safety analysis remains active.',
        duration: 4000,
        position: 'bottom-right',
      });
    }
  }, [profile, medications, safetyAnalysis, timingSuggestion, scenarioSummary]);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* ===== TOP NAV BAR ===== */}
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="max-w-[1600px] mx-auto flex items-center justify-between px-4 lg:px-6 h-14">
          {/* Left: Logo */}
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
              <Activity className="h-4 w-4 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-foreground">PMPS</h1>
              <p className="text-[9px] text-muted-foreground uppercase tracking-widest hidden sm:block">Medication Physiology Simulator</p>
            </div>
          </div>

          {/* Right: Status + Notifications + Profile */}
          <div className="flex items-center gap-2">
            <NotificationBell
              notifications={notifications}
              onMarkRead={markRead}
              onMarkAllRead={markAllRead}
              onClear={handleClearNotifications}
              onDismissAlert={(id) => dismissAlert(id)}
            />

            {/* Profile Icon + Dropdown */}
            <div ref={profileRef} className="relative">
              <button
                onClick={() => setProfileOpen(!profileOpen)}
                className={cn(
                  'h-9 w-9 rounded-full flex items-center justify-center transition-colors border-2',
                  profileOpen
                    ? 'bg-primary/10 border-primary text-primary'
                    : 'bg-secondary border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary/80'
                )}
                aria-label="Patient Profile"
              >
                <User className="h-4 w-4" />
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -4, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.97 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 top-full mt-2 w-80 bg-card border border-border rounded-xl shadow-modal overflow-hidden z-50"
                  >
                    <div className="flex items-center justify-between px-4 py-3 border-b border-border">
                      <span className="text-sm font-semibold text-foreground">Patient Profile</span>
                      <button onClick={() => setProfileOpen(false)} className="p-1 rounded hover:bg-secondary transition-colors">
                        <X className="h-3.5 w-3.5 text-muted-foreground" />
                      </button>
                    </div>
                    <div className="p-4 max-h-[420px] overflow-y-auto">
                      <UserProfilePanel profile={profile} onChange={setProfile} />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      {/* ===== MAIN DASHBOARD ===== */}
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-[1400px] mx-auto p-4 lg:p-6 space-y-5">

          {/* Row 1: Organ Workload Cards */}
          <section>
            <h2 className="label-text mb-3">Organ Workload Overview</h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <OrganBurdenMeter label="Liver" value={organLoad.liver} icon={<Beaker className="h-4 w-4" />} />
              <OrganBurdenMeter label="Kidney" value={organLoad.kidney} icon={<Droplet className="h-4 w-4" />} />
              <OrganBurdenMeter label="CNS" value={organLoad.cns} icon={<Brain className="h-4 w-4" />} />
              <OrganBurdenMeter label="Bleeding" value={organLoad.bleeding} icon={<Activity className="h-4 w-4" />} />
            </div>
          </section>

          {/* Row 2: Main grid — Medications + Analytics + Insights */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Medications + Allergies */}
            <div className="lg:col-span-3 space-y-4">
              {/* Add Medication */}
              <div className="clinical-card">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="label-text">Medications</h2>
                  <button
                    onClick={() => setShowAddMed(!showAddMed)}
                    className={cn(
                      'p-1.5 rounded-lg transition-colors',
                      showAddMed ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary text-muted-foreground'
                    )}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <AnimatePresence>
                  {showAddMed && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }} className="mb-3">
                      <MedicationSearch
                        onAdd={handleAddMedication}
                        medications={medications}
                        allergies={allergies}
                        organLoad={organLoad}
                        onSafetyAlert={handleMedicationSafetyAlert}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                <MedicationStack medications={medications} onRemove={removeMedication} />
              </div>

              {/* Allergy Profile */}
              <AllergyProfile
                allergies={allergies}
                medications={medications}
                onAdd={addAllergy}
                onRemove={removeAllergy}
                onRemoveMedication={removeMedication}
              />
            </div>

            {/* Center: Contribution Analysis */}
            <div className="lg:col-span-5 clinical-card">
              <h2 className="label-text mb-3">Drug Impact Breakdown</h2>
              <ContributionAnalysis
                medications={medications}
                organLoad={organLoad}
                peakDominantOrganKey={timelineViewDrugId === 'all' ? peakTimelineAnalysis.dominantOrganKey : undefined}
                peakPrimaryContributorName={timelineViewDrugId === 'all' ? peakTimelineAnalysis.mainDrivenBy : undefined}
              />
            </div>

            {/* Right: Insights */}
            <div className="lg:col-span-4 clinical-card">
              <InsightsPanel insights={insights} interactions={interactions} />
            </div>
          </div>

          {/* Row 3: Timeline */}
          <section className="clinical-card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="label-text">24-Hour Timeline</h2>
              <div className="flex items-center gap-3 text-[12px]">
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-primary" /> Liver</span>
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-safe" /> Kidney</span>
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-warning" /> CNS</span>
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-critical" /> Bleeding</span>
                <button
                  type="button"
                  onClick={() => setShowTimeline(v => !v)}
                  className="ml-2 text-[10px] px-2 py-1 rounded-lg border border-border bg-secondary/40 hover:bg-secondary transition-colors text-muted-foreground"
                >
                  {showTimeline ? 'Hide Timeline' : 'Show Timeline'}
                </button>
                <button
                  type="button"
                  onClick={handleExportReport}
                  className="text-[10px] px-2 py-1 rounded-lg border border-border bg-card/60 hover:bg-secondary transition-colors text-muted-foreground"
                >
                  Export Report
                </button>
              </div>
            </div>
              <div className="space-y-2 mb-4">
              <div className="flex flex-wrap items-center gap-2 text-[12px]">
                <span className="text-muted-foreground font-medium">Viewing:</span>
                <button
                  type="button"
                  onClick={() => setTimelineViewDrugId('all')}
                  className={cn(
                    'px-2 py-1 rounded-lg border transition-colors',
                    timelineViewDrugId === 'all'
                      ? 'border-primary/60 bg-primary/10 text-primary'
                      : 'border-border bg-card/60 text-muted-foreground hover:text-foreground hover:bg-secondary/40',
                  )}
                >
                  All
                </button>
                {timelineDrugOptions.map(opt => (
                  <button
                    key={opt.drugId}
                    type="button"
                    onClick={() => setTimelineViewDrugId(opt.drugId)}
                    className={cn(
                      'px-2 py-1 rounded-lg border transition-colors',
                      timelineViewDrugId === opt.drugId
                        ? 'border-primary/60 bg-primary/10 text-primary'
                        : 'border-border bg-card/60 text-muted-foreground hover:text-foreground hover:bg-secondary/40',
                    )}
                  >
                    {opt.name}
                  </button>
                ))}
              </div>

              {timingSuggestion && (
                <p className="text-[13px] text-muted-foreground">{timingSuggestion}</p>
              )}
              {patientContextLines.length > 0 && (
                <p className="text-[12px] text-muted-foreground">{patientContextLines[0]}</p>
              )}
            </div>

            {showTimeline && (
              <TimelineChart
                data={timeline}
                peakMainDrivenBy={peakTimelineAnalysis.mainDrivenBy}
                peakContribution={peakTimelineAnalysis.contribution}
              />
            )}
          </section>

          {/* Row 4: Scenario Simulator */}
          <section className="clinical-card">
            <h2 className="label-text mb-3">Scenario Simulation</h2>
            <Suspense fallback={<LoadingSkeleton />}>
              <ScenarioSimulator
                medications={medications}
                allergies={allergies}
                profile={profile}
                selectedDrugId={timelineViewDrugId}
                onScenarioSummaryChange={setScenarioSummary}
              />
            </Suspense>
          </section>
        </div>

        {/* Footer */}
        <footer className="border-t border-border py-6 text-center">
          <p className="text-[10px] text-muted-foreground uppercase tracking-widest max-w-xl mx-auto px-6">
            Educational visualization only. Consult a healthcare professional before changing routines.
          </p>
        </footer>
      </main>
    </div>
  );
};

export default Index;
