import { memo } from 'react';
import { Insight, Interaction } from '@/types';
import { AlertTriangle, Info, Zap, ShieldAlert, Lightbulb, TrendingDown } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { EmptyState } from './EmptyState';
import { explainInteraction } from '@/lib/intelligence';

interface InsightsPanelProps {
  insights: Insight[];
  interactions: Interaction[];
}

const severityBadge: Record<string, string> = {
  high: 'bg-critical/10 text-critical',
  moderate: 'bg-warning/10 text-warning',
  low: 'bg-safe/10 text-safe',
};

export const InsightsPanel = memo(function InsightsPanel({ insights, interactions }: InsightsPanelProps) {
  return (
    <div className="space-y-4">
      {/* Interactions */}
      {interactions.length > 0 && (
        <div className="space-y-2">
          <h3 className="label-text flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5" />
            Drug Interactions
            <span className={cn('ml-auto text-[10px] px-1.5 py-0.5 rounded-full font-medium',
              interactions.some(i => i.severity === 'high') ? severityBadge.high : severityBadge.moderate
            )}>
              {interactions.length}
            </span>
          </h3>
          <AnimatePresence mode="popLayout">
            {interactions.map((inter, idx) => (
              <motion.div
                key={`${inter.drug1}-${inter.drug2}`}
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                className={cn(
                  'inner-card border-l-2',
                  inter.severity === 'high' ? 'border-l-critical' : 'border-l-warning'
                )}
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className={cn(
                    'h-3.5 w-3.5 mt-0.5 flex-shrink-0',
                    inter.severity === 'high' ? 'text-critical' : 'text-warning'
                  )} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-[13px] font-semibold text-foreground">
                        {inter.drug1} + {inter.drug2}
                      </p>
                      <span className={cn('text-[9px] px-1.5 py-0.5 rounded-full font-medium uppercase', severityBadge[inter.severity])}>
                        {inter.severity}
                      </span>
                    </div>
                    <p className="text-[13px] text-muted-foreground mt-0.5 leading-relaxed">
                      {explainInteraction(inter)}
                    </p>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Insights */}
      <div className="space-y-2">
        <h3 className="label-text flex items-center gap-1.5">
          <Lightbulb className="h-3.5 w-3.5" />
          Insights
          {insights.length > 0 && (
            <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded-full font-medium bg-primary/10 text-primary">
              {insights.length}
            </span>
          )}
        </h3>
        <AnimatePresence mode="popLayout">
          {insights.length === 0 ? (
            <EmptyState
              icon={TrendingDown}
              title="No insights yet"
              description="Start by adding medications to see personalized organ impact analysis and optimization suggestions."
              action="Add a medication to get started →"
            />
          ) : (
            insights.map((insight, idx) => (
              <motion.div
                key={insight.id}
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                className={cn(
                  'inner-card border-l-2',
                  insight.type === 'warning' ? 'border-l-warning' :
                  insight.type === 'optimization' ? 'border-l-primary' :
                  'border-l-safe'
                )}
              >
                <div className="flex items-start gap-2">
                  {insight.type === 'warning' ? (
                    <AlertTriangle className="h-3.5 w-3.5 text-warning mt-0.5 flex-shrink-0" />
                  ) : insight.type === 'optimization' ? (
                    <Zap className="h-3.5 w-3.5 text-primary mt-0.5 flex-shrink-0" />
                  ) : (
                    <Info className="h-3.5 w-3.5 text-safe mt-0.5 flex-shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                    <p className="text-[13px] font-semibold text-foreground">{insight.title}</p>
                      {insight.organ && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full font-medium bg-muted text-muted-foreground">
                          {insight.organ}
                        </span>
                      )}
                    </div>
                  <p className="text-[13px] text-muted-foreground mt-0.5 leading-relaxed">
                      {insight.description}
                    </p>
                    {insight.contributor && (
                    <p className="text-[12px] text-primary mt-1 font-medium">
                        Primary: {insight.contributor}
                      </p>
                    )}
                  </div>
                </div>
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </div>
    </div>
  );
});
