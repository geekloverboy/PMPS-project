import { TimelinePoint } from '@/types';

export type OrganKey = 'liver' | 'kidney' | 'cns' | 'bleeding';

export interface PeakTimelinePointInfo {
  peakIdx: number;
  dominantKey: OrganKey;
  dominantVal: number;
  peakLabel: string;
  peakVal: number;
}

function getOverall(p: TimelinePoint) {
  return Math.max(p.liver, p.kidney, p.cns, p.bleeding);
}

export function findPeakTimelinePoint(data: TimelinePoint[]): PeakTimelinePointInfo | null {
  if (data.length === 0) return null;

  let peakIdx = 0;
  let peakVal = getOverall(data[0]);

  for (let i = 1; i < data.length; i++) {
    const v = getOverall(data[i]);
    if (v > peakVal) {
      peakVal = v;
      peakIdx = i;
    }
  }

  const peakPoint = data[peakIdx];

  let dominantKey: OrganKey = 'liver';
  if (peakPoint.kidney >= peakPoint.liver && peakPoint.kidney >= peakPoint.cns && peakPoint.kidney >= peakPoint.bleeding) dominantKey = 'kidney';
  else if (peakPoint.cns >= peakPoint.liver && peakPoint.cns >= peakPoint.kidney && peakPoint.cns >= peakPoint.bleeding) dominantKey = 'cns';
  else if (peakPoint.bleeding >= peakPoint.liver && peakPoint.bleeding >= peakPoint.kidney && peakPoint.bleeding >= peakPoint.cns) dominantKey = 'bleeding';

  const dominantVal =
    dominantKey === 'liver' ? peakPoint.liver
    : dominantKey === 'kidney' ? peakPoint.kidney
    : dominantKey === 'cns' ? peakPoint.cns
    : peakPoint.bleeding;

  return {
    peakIdx,
    dominantKey,
    dominantVal,
    peakLabel: peakPoint.label,
    peakVal,
  };
}

export function computePeakContributionAtPeak(params: {
  peakIdx: number;
  dominantKey: OrganKey;
  timelineDrugOptions: Array<{ drugId: string; name: string }>;
  timelineByDrugId: Map<string, TimelinePoint[]>;
}) {
  const { peakIdx, dominantKey, timelineDrugOptions, timelineByDrugId } = params;

  const valuesByDrug = timelineDrugOptions.map(opt => {
    const tl = timelineByDrugId.get(opt.drugId) ?? [];
    const point = tl[peakIdx];
    const v = point ? point[dominantKey] : 0;
    return { drugId: opt.drugId, drugName: opt.name, value: v };
  });

  const sum = valuesByDrug.reduce((s, x) => s + (Number.isFinite(x.value) ? x.value : 0), 0);
  const sorted = [...valuesByDrug].sort((a, b) => b.value - a.value);
  const mainDrivenBy = sorted[0]?.drugName;

  if (sum <= 0) {
    return {
      mainDrivenBy,
      contribution: sorted.slice(0, 4).map(x => ({ drugName: x.drugName, pct: 0 })),
    };
  }

  const raw = sorted.map(x => ({ drugName: x.drugName, pct: (x.value / sum) * 100 }));

  // Integer rounding with stable adjustment so totals stay close to 100%.
  const rounded = raw.slice(0, 4);
  const roundedPcts = rounded.map(r => Math.round(r.pct));
  const roundedSum = roundedPcts.reduce((s, n) => s + n, 0);
  if (roundedPcts.length > 0) {
    roundedPcts[roundedPcts.length - 1] = Math.max(0, roundedPcts[roundedPcts.length - 1] + (100 - roundedSum));
  }

  return {
    mainDrivenBy,
    contribution: rounded.map((r, idx) => ({ drugName: r.drugName, pct: roundedPcts[idx] })),
  };
}

