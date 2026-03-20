import { useMemo, memo } from 'react';
import { UserMedication, OrganLoad } from '@/types';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { EmptyState } from './EmptyState';
import { BarChart3 } from 'lucide-react';

interface ContributionAnalysisProps {
  medications: UserMedication[];
  organLoad: OrganLoad;
  peakDominantOrganKey?: keyof OrganLoad;
  peakPrimaryContributorName?: string;
}

interface DrugContribution {
  id: string;
  name: string;
  dose: number;
  actualImpactPct: number;
  relativeSharePct: number;
  impactLevel: 'low' | 'moderate' | 'high';
}

type OrganKey = keyof OrganLoad;

const organLabels: Record<OrganKey, string> = {
  liver: 'Liver', kidney: 'Kidney', cns: 'CNS', bleeding: 'Bleeding',
};

export const ContributionAnalysis = memo(function ContributionAnalysis({ medications, organLoad, peakDominantOrganKey, peakPrimaryContributorName }: ContributionAnalysisProps) {
  const contributions = useMemo(() => {
    if (medications.length === 0) return {};
    const result: Record<OrganKey, DrugContribution[]> = { liver: [], kidney: [], cns: [], bleeding: [] };
    const organs: OrganKey[] = ['liver', 'kidney', 'cns', 'bleeding'];
    const nowHour = new Date().getHours();
    const timeToHour: Record<UserMedication['timeOfDay'], number> = {
      morning: 8,
      afternoon: 14,
      night: 22,
    };

    organs.forEach(organ => {
      const rawScores = medications.map(med => ({
        id: med.id,
        name: med.drug.name,
        dose: med.dose,
        halfLife: med.drug.halfLife,
        bioavailability: med.drug.bioavailability,
        impact: med.drug.organImpact[organ],
        doseHour: timeToHour[med.timeOfDay],
      }));

      const weightedScores = rawScores.map((item) => {
        let hoursElapsed = nowHour - item.doseHour;
        if (hoursElapsed < 0) hoursElapsed += 24;

        const elimination = Math.exp(-(Math.LN2 / Math.max(item.halfLife, 0.1)) * hoursElapsed);
        const persistenceFactor = 0.6 + (0.4 * elimination); // preserve baseline + emphasize current activity
        const halfLifeFactor = Math.min(1.5, item.halfLife / 12); // long-acting meds stay more influential
        const weightedScore = item.dose * item.bioavailability * item.impact * persistenceFactor * (1 + halfLifeFactor * 0.25);

        return {
          ...item,
          weightedScore,
          currentActivity: Math.round(elimination * 100),
        };
      });

      const total = weightedScores.reduce((sum, s) => sum + s.weightedScore, 0);
      if (total === 0) return;

      result[organ] = rawScores
        .map((s, idx) => ({
          id: s.id,
          name: s.name,
          dose: s.dose,
          // Actual impact is approximated as the fraction of current organ load attributable to this drug.
          actualImpactPct: Math.max(
            0,
            Math.min(100, Math.round((weightedScores[idx].weightedScore / total) * organLoad[organ]))
          ),
          relativeSharePct: Math.max(
            0,
            Math.min(100, Math.round((weightedScores[idx].weightedScore / total) * 100)),
          ),
          impactLevel: 'low' as const,
        }))
        .map(item => {
          const impactSourcePct = item.actualImpactPct;
          const impactLevel: DrugContribution['impactLevel'] =
            impactSourcePct > 40 ? 'high' : impactSourcePct > 10 ? 'moderate' : 'low';
          return { ...item, impactLevel };
        })
        // Keep all drugs so multi-med stacks don't collapse to a single visible entry.
        .sort((a, b) => b.actualImpactPct - a.actualImpactPct || a.name.localeCompare(b.name));
    });
    return result;
  }, [medications, organLoad]);

  const drugTotals = useMemo(() => {
    const map = new Map<string, { id: string; name: string; totalPct: number }>();
    const organs: OrganKey[] = ['liver', 'kidney', 'cns', 'bleeding'];
    for (const organ of organs) {
      const items = contributions[organ] ?? [];
      for (const it of items) {
        const existing = map.get(it.id);
        if (existing) {
          existing.totalPct += it.actualImpactPct;
        } else {
          map.set(it.id, { id: it.id, name: it.name, totalPct: it.actualImpactPct });
        }
      }
    }
    return map;
  }, [contributions]);

  const computedStackPrimaryContributor = useMemo(() => {
    return Array.from(drugTotals.values()).sort((a, b) => b.totalPct - a.totalPct)[0]?.name ?? '';
  }, [drugTotals]);

  // Show contribution data whenever medications produce non-zero contribution,
  // even if current real-time organ load is temporarily low.
  const activeOrgans = (Object.keys(contributions) as OrganKey[]).filter(
    organ => contributions[organ]?.length > 0
  );

  if (activeOrgans.length === 0) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No contribution data"
        description="Add medications to visualize how each drug contributes to your organ workload."
        action="Search and add a medication →"
      />
    );
  }

  const organStatusColor = (val: number) =>
    val > 80 ? 'text-critical' : val > 50 ? 'text-warning' : 'text-safe';
  const impactColor = (level: DrugContribution['impactLevel']) =>
    level === 'high' ? 'bg-critical' : level === 'moderate' ? 'bg-warning' : 'bg-safe';
  const impactTextColor = (level: DrugContribution['impactLevel']) =>
    level === 'high' ? 'text-critical' : level === 'moderate' ? 'text-warning' : 'text-safe';
  const impactLabel = (level: DrugContribution['impactLevel']) =>
    level === 'high' ? 'high impact' : level === 'moderate' ? 'moderate impact' : 'low impact';

  const totalImpactPct = (organ: OrganKey) => {
    const items = contributions[organ] ?? [];
    return Math.round(items.reduce((sum, i) => sum + i.actualImpactPct, 0));
  };

  return (
    <div className="space-y-3">
      {/* Removed duplicate module title; keep lightweight stack summary below. */}
      {medications.length > 0 && (
        <p className="text-[11px] text-muted-foreground">
          Stack primary contributor:{' '}
          <span className="text-foreground font-medium">
            {peakPrimaryContributorName ?? computedStackPrimaryContributor}
          </span>
        </p>
      )}

      {activeOrgans.map(organ => (
        <div key={organ} className="inner-card">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-foreground">{organLabels[organ]}</span>
            <span className={cn('text-xs font-bold tabular-nums', organStatusColor(organLoad[organ]))}>
              {Math.round(organLoad[organ])}%
            </span>
          </div>

          {contributions[organ]?.length > 0 && contributions[organ]?.[0] && (
            <div className="space-y-0.5 mb-2">
              <p className="text-[11px] text-muted-foreground">
                Primary contributor:{' '}
                <span className="text-foreground font-medium">
                  {peakDominantOrganKey === organ && peakPrimaryContributorName
                    ? peakPrimaryContributorName
                    : contributions[organ][0].name}
                </span>
              </p>
              <p className="text-[11px] text-muted-foreground">
                Total {organLabels[organ]} impact: <span className="text-foreground font-medium tabular-nums">{totalImpactPct(organ)}%</span>
              </p>
            </div>
          )}

          <div className="space-y-1.5">
            {contributions[organ]?.map((item, idx) => (
              <motion.div key={item.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.03 }} className="flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-[11px] gap-2">
                    {(() => {
                      const pct = item.actualImpactPct;
                      const level: DrugContribution['impactLevel'] = pct > 40 ? 'high' : pct > 10 ? 'moderate' : 'low';
                      const label = impactLabel(level);
                      return (
                        <span className={cn('font-medium', impactTextColor(level))}>
                          {pct}% ({label})
                        </span>
                      );
                    })()}
                    <span className="text-foreground truncate">{item.name}</span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground/80 mt-0.5">
                    <span>Dose: {item.dose} mg</span>
                  </div>
                  <div className="h-1.5 bg-muted rounded-full mt-0.5 overflow-hidden">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${item.actualImpactPct}%` }}
                      transition={{ duration: 0.5, delay: idx * 0.05 }}
                      className={cn('h-full rounded-full', impactColor(item.impactLevel))} />
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
});
