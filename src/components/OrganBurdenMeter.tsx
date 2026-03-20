import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';
import { memo } from 'react';

interface OrganBurdenMeterProps {
  label: string;
  value: number;
  icon: React.ReactNode;
}

export const OrganBurdenMeter = memo(function OrganBurdenMeter({ label, value, icon }: OrganBurdenMeterProps) {
  const safeValue = Math.max(0, Math.min(100, value || 0));
  const status = safeValue > 80 ? 'critical' : safeValue > 50 ? 'warning' : 'safe';

  const statusColor = {
    safe: 'bg-safe',
    warning: 'bg-warning',
    critical: 'bg-critical',
  }[status];

  const statusText = {
    safe: 'text-safe',
    warning: 'text-warning',
    critical: 'text-critical',
  }[status];

  const statusGlow = {
    safe: 'shadow-[0_0_12px_hsl(var(--safe)/0.15)]',
    warning: 'shadow-[0_0_12px_hsl(var(--warning)/0.15)]',
    critical: 'shadow-[0_0_16px_hsl(var(--critical)/0.2)]',
  }[status];

  return (
    <motion.div
      layout
      className={cn('clinical-card relative overflow-hidden transition-shadow duration-500', statusGlow)}
      whileHover={{ scale: 1.02 }}
      transition={{ type: 'spring', stiffness: 400, damping: 25 }}
    >
      {/* Background glow */}
      {safeValue > 50 && (
        <div
          className={cn(
            'absolute inset-0 opacity-[0.03] rounded-xl',
            status === 'critical' ? 'bg-critical' : 'bg-warning'
          )}
        />
      )}

      <div className="relative">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2.5">
            <div className={cn(
              'h-8 w-8 rounded-lg flex items-center justify-center transition-colors duration-500',
              status === 'safe' ? 'bg-safe/10' : status === 'warning' ? 'bg-warning/10' : 'bg-critical/10'
            )}>
              <span className={cn('transition-colors duration-500', statusText)}>{icon}</span>
            </div>
            <span className="text-xs font-semibold text-foreground">{label}</span>
          </div>
          <motion.span
            key={Math.round(safeValue)}
            initial={{ opacity: 0.6, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn('text-lg font-bold tabular-nums', statusText)}
          >
            {Math.round(safeValue)}%
          </motion.span>
        </div>

        {/* Progress bar */}
        <div className="h-2.5 bg-muted rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${safeValue}%` }}
            transition={{ duration: 0.8, ease: [0.25, 0.1, 0.25, 1] }}
            className={cn('h-full rounded-full transition-colors duration-500', statusColor)}
          />
        </div>

        {/* Status label */}
        <div className="flex items-center justify-between mt-2">
          <span className={cn('text-[10px] font-medium uppercase tracking-wider', statusText)}>
            {status === 'safe' ? 'Normal' : status === 'warning' ? 'Elevated' : 'Critical'}
          </span>
          <span className="text-[10px] text-muted-foreground tabular-nums">
            {safeValue > 80 ? 'Action needed' : safeValue > 50 ? 'Monitor' : 'Healthy'}
          </span>
        </div>
      </div>
    </motion.div>
  );
});
