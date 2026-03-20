import { memo, useMemo } from 'react';
import { TimelinePoint } from '@/types';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceDot } from 'recharts';
import { EmptyState } from './EmptyState';
import { Clock } from 'lucide-react';

const EMPTY_TIMELINE: TimelinePoint[] = [];

interface TimelineChartProps {
  data: TimelinePoint[];
  peakMainDrivenBy?: string;
  peakContribution?: Array<{ drugName: string; pct: number }>;
  compact?: boolean;
  compare?: boolean;
  currentData?: TimelinePoint[];
  scenarioData?: TimelinePoint[];
}

export const TimelineChart = memo(function TimelineChart({
  data,
  peakMainDrivenBy,
  peakContribution,
  compact = false,
  compare = false,
  currentData,
  scenarioData,
}: TimelineChartProps) {
  const scenarioSeries = scenarioData ?? data;
  const currentSeries = currentData ?? EMPTY_TIMELINE;

  const hasData =
    scenarioSeries.length > 0 &&
    scenarioSeries.some(p => p.liver > 0 || p.kidney > 0 || p.cns > 0 || p.bleeding > 0);
  type PeakInfo = {
    peakLabel: string;
    peakVal: number;
    dominant: 'liver' | 'kidney' | 'cns' | 'bleeding';
    dominantVal: number;
    organLabel: string;
    recoveryLabel: string;
  };

  const { peakInfo, peakIdx, displayData } = useMemo((): { peakInfo: PeakInfo | null; peakIdx: number; displayData: TimelinePoint[] } => {
    if (scenarioSeries.length === 0) return { peakInfo: null, peakIdx: 0, displayData: scenarioSeries };

    const getOverall = (p: TimelinePoint) => Math.max(p.liver, p.kidney, p.cns, p.bleeding);

    let pIdx = 0;
    let peakVal = getOverall(scenarioSeries[0]);
    for (let i = 1; i < scenarioSeries.length; i++) {
      const v = getOverall(scenarioSeries[i]);
      if (v > peakVal) {
        peakVal = v;
        pIdx = i;
      }
    }

    const peakPoint = scenarioSeries[pIdx];
    const dominant = (() => {
      if (peakPoint.liver >= peakPoint.kidney && peakPoint.liver >= peakPoint.cns && peakPoint.liver >= peakPoint.bleeding) return 'liver';
      if (peakPoint.kidney >= peakPoint.liver && peakPoint.kidney >= peakPoint.cns && peakPoint.kidney >= peakPoint.bleeding) return 'kidney';
      if (peakPoint.cns >= peakPoint.liver && peakPoint.cns >= peakPoint.kidney && peakPoint.cns >= peakPoint.bleeding) return 'cns';
      return 'bleeding';
    })();

    const dominantVal = (() => {
      if (dominant === 'liver') return peakPoint.liver;
      if (dominant === 'kidney') return peakPoint.kidney;
      if (dominant === 'cns') return peakPoint.cns;
      return peakPoint.bleeding;
    })();

    const recoveryThreshold = peakVal * 0.5;
    let recoveryIdx: number | null = null;
    for (let i = pIdx + 1; i < scenarioSeries.length; i++) {
      if (getOverall(scenarioSeries[i]) <= recoveryThreshold) {
        recoveryIdx = i;
        break;
      }
    }
    const recoveryLabel =
      (recoveryIdx !== null ? scenarioSeries[recoveryIdx].label : scenarioSeries[scenarioSeries.length - 1].label) as string;

    const organLabel = dominant === 'liver' ? 'Liver' : dominant === 'kidney' ? 'Kidney' : dominant === 'cns' ? 'CNS' : 'Bleeding';

    // Downsample for display: keep peak label so markers remain correct.
    const step = 2; // data is hourly; show every 2 hours (~12 points)
    const baseIdxs = scenarioSeries
      .map((_, idx) => idx)
      .filter(idx => idx % step === 0);
    if (!baseIdxs.includes(pIdx)) baseIdxs.push(pIdx);
    baseIdxs.sort((a, b) => a - b);
    if (!compare) {
      const sampled = baseIdxs.map(i => scenarioSeries[i]);
      return {
        peakInfo: {
          peakLabel: peakPoint.label,
          peakVal,
          dominant,
          dominantVal,
          organLabel,
          recoveryLabel,
        },
        peakIdx: pIdx,
        displayData: sampled,
      };
    }

    // Compare mode: keep scenario keys as-is, and attach current values as extra series fields.
    // Recharts uses these keys directly for the dashed "current" overlays.
    const sampled = baseIdxs.map(i => {
      const s = scenarioSeries[i];
      const c = currentSeries[i];
      return {
        ...s,
        currentLiver: c?.liver ?? 0,
        currentKidney: c?.kidney ?? 0,
        currentCns: c?.cns ?? 0,
        currentBleeding: c?.bleeding ?? 0,
      } as TimelinePoint & {
        currentLiver: number;
        currentKidney: number;
        currentCns: number;
        currentBleeding: number;
      };
    });

    return {
      peakInfo: {
        peakLabel: peakPoint.label,
        peakVal,
        dominant,
        dominantVal,
        organLabel,
        recoveryLabel,
      },
      peakIdx: pIdx,
      displayData: sampled,
    };
  }, [scenarioSeries, currentSeries, compare]);

  if (!hasData) {
    return (
      <EmptyState
        icon={Clock}
        title="No timeline data"
        description="Add medications to see a 24-hour simulation of organ workload over time."
      />
    );
  }

  const peakColor = (() => {
    if (!peakInfo) return 'hsl(215, 14%, 46%)';
    if (peakInfo.dominant === 'liver') return 'hsl(221.2, 83.2%, 53.3%)';
    if (peakInfo.dominant === 'kidney') return 'hsl(142.1, 76.2%, 36.3%)';
    if (peakInfo.dominant === 'cns') return 'hsl(37.7, 92.1%, 50.2%)';
    return 'hsl(0, 84.2%, 60.2%)';
  })();

  return (
    <div className="space-y-2">
      {!compact && peakInfo && (
        <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted-foreground">
            <span>Peak impact at <span className="font-medium text-foreground">{peakInfo.peakLabel}</span></span>
            <span>Highest impact: <span className="font-medium text-foreground">{peakInfo.organLabel}</span></span>
            <span>Impact decreases after <span className="font-medium text-foreground">{peakInfo.recoveryLabel}</span></span>
            {peakMainDrivenBy && (
              <span>Peak mainly driven by: <span className="font-medium text-foreground">{peakMainDrivenBy}</span></span>
            )}
          </div>

          {peakContribution && peakContribution.length > 0 && (
            <div className="space-y-1">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Peak contribution</p>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[13px]">
                {peakContribution.slice(0, 4).map(c => (
                  <span key={c.drugName} className="font-medium text-foreground">
                    {c.drugName}: {c.pct}%
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {compare && (
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-2">
            <span className="h-1.5 w-3 rounded bg-muted" style={{ backgroundColor: 'hsl(215, 14%, 46%)', opacity: 0.6 }} />
            Dashed = Current
          </span>
          <span className="flex items-center gap-2">
            <span className="h-1.5 w-3 rounded bg-primary" style={{ backgroundColor: 'hsl(221.2, 83.2%, 53.3%)' }} />
            Solid = Scenario
          </span>
        </div>
      )}

      <ResponsiveContainer width="100%" height={compact ? 150 : 280}>
        <AreaChart
          data={displayData}
          isAnimationActive={false}
          margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
        >
          <defs>
            <filter id="peakGlow" x="-50%" y="-50%" width="200%" height="200%">
              <feDropShadow dx="0" dy="0" stdDeviation="2.5" floodColor="#ffffff" floodOpacity="0.75" />
              <feDropShadow dx="0" dy="0" stdDeviation="6" floodColor="#ffffff" floodOpacity="0.25" />
            </filter>
            <linearGradient id="gradLiver" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="hsl(221.2, 83.2%, 53.3%)" stopOpacity={0.15} />
              <stop offset="100%" stopColor="hsl(221.2, 83.2%, 53.3%)" stopOpacity={0.01} />
            </linearGradient>
            <linearGradient id="gradKidney" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="hsl(142.1, 76.2%, 36.3%)" stopOpacity={0.15} />
              <stop offset="100%" stopColor="hsl(142.1, 76.2%, 36.3%)" stopOpacity={0.01} />
            </linearGradient>
            <linearGradient id="gradCNS" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="hsl(37.7, 92.1%, 50.2%)" stopOpacity={0.15} />
              <stop offset="100%" stopColor="hsl(37.7, 92.1%, 50.2%)" stopOpacity={0.01} />
            </linearGradient>
            <linearGradient id="gradBleeding" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="hsl(0, 84.2%, 60.2%)" stopOpacity={0.15} />
              <stop offset="100%" stopColor="hsl(0, 84.2%, 60.2%)" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          {!compact && <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 13%, 91%)" vertical={false} />}
          <XAxis
            dataKey="label"
            tick={compact ? false : { fontSize: 10, fill: 'hsl(215, 14%, 46%)' }}
            tickLine={false}
            axisLine={false}
            interval={1}
          />
          <YAxis
            tick={compact ? false : { fontSize: 10, fill: 'hsl(215, 14%, 46%)' }}
            tickLine={false}
            axisLine={false}
            domain={[0, 100]}
            tickFormatter={(v) => `${v}%`}
          />
          {!compact && (
            <Tooltip
              contentStyle={{
                backgroundColor: 'hsl(0, 0%, 100%)', border: '1px solid hsl(220, 13%, 91%)',
                borderRadius: '8px', fontSize: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
              }}
              formatter={(value: number, name: string) => [`${Math.round(value)}%`, name.charAt(0).toUpperCase() + name.slice(1)]}
              labelFormatter={(label) => `Time: ${label}`}
            />
          )}
          {/* Solid scenario curves */}
          <Area type="monotone" dataKey="liver" stroke="hsl(221.2, 83.2%, 53.3%)" strokeWidth={2} fill="url(#gradLiver)" activeDot={{ r: 4, strokeWidth: 0 }} name="Liver" />
          <Area type="monotone" dataKey="kidney" stroke="hsl(142.1, 76.2%, 36.3%)" strokeWidth={2} fill="url(#gradKidney)" activeDot={{ r: 4, strokeWidth: 0 }} name="Kidney" />
          <Area type="monotone" dataKey="cns" stroke="hsl(37.7, 92.1%, 50.2%)" strokeWidth={2} fill="url(#gradCNS)" activeDot={{ r: 4, strokeWidth: 0 }} name="CNS" />
          <Area type="monotone" dataKey="bleeding" stroke="hsl(0, 84.2%, 60.2%)" strokeWidth={2} fill="url(#gradBleeding)" activeDot={{ r: 4, strokeWidth: 0 }} name="Bleeding" />

          {/* Dashed current curves (lower opacity) */}
          {compare && (
            <>
              <Area
                type="monotone"
                dataKey="currentLiver"
                stroke="hsl(221.2, 83.2%, 53.3%)"
                strokeWidth={2}
                fill="url(#gradLiver)"
                strokeDasharray="6 4"
                strokeOpacity={0.55}
                fillOpacity={0.03}
                activeDot={false}
                name="Current Liver"
              />
              <Area
                type="monotone"
                dataKey="currentKidney"
                stroke="hsl(142.1, 76.2%, 36.3%)"
                strokeWidth={2}
                fill="url(#gradKidney)"
                strokeDasharray="6 4"
                strokeOpacity={0.55}
                fillOpacity={0.03}
                activeDot={false}
                name="Current Kidney"
              />
              <Area
                type="monotone"
                dataKey="currentCns"
                stroke="hsl(37.7, 92.1%, 50.2%)"
                strokeWidth={2}
                fill="url(#gradCNS)"
                strokeDasharray="6 4"
                strokeOpacity={0.55}
                fillOpacity={0.03}
                activeDot={false}
                name="Current CNS"
              />
              <Area
                type="monotone"
                dataKey="currentBleeding"
                stroke="hsl(0, 84.2%, 60.2%)"
                strokeWidth={2}
                fill="url(#gradBleeding)"
                strokeDasharray="6 4"
                strokeOpacity={0.55}
                fillOpacity={0.03}
                activeDot={false}
                name="Current Bleeding"
              />
            </>
          )}

          {peakInfo && (
            <>
              {!compact ? (
                <>
                  {/* Outer glow for peak prominence */}
                  <ReferenceDot
                    x={peakInfo.peakLabel}
                    y={peakInfo.dominantVal}
                    r={10}
                    fill={peakColor}
                    stroke="#ffffff"
                    strokeWidth={1}
                    fillOpacity={0.14}
                  />
                  <ReferenceDot
                    x={peakInfo.peakLabel}
                    y={peakInfo.dominantVal}
                    r={8}
                    fill={peakColor}
                    stroke="#ffffff"
                    strokeWidth={2}
                    style={{ filter: 'url(#peakGlow)' }}
                  />
                </>
              ) : (
                <ReferenceDot
                  x={peakInfo.peakLabel}
                  y={peakInfo.dominantVal}
                  r={8}
                  fill={peakColor}
                  stroke="#ffffff"
                  strokeWidth={2}
                />
              )}
            </>
          )}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
});
