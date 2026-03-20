import { SafetyAlert } from '@/types';
import { AlertTriangle, ShieldAlert, Heart, X, Bell } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { requestNotificationPermission, getNotificationPermission } from '@/services/notificationService';
import { useMemo, useState } from 'react';

interface SafetyAlertsProps {
  alerts: SafetyAlert[];
  onDismiss: (id: string) => void;
}

const alertConfig: Record<SafetyAlert['type'], { icon: typeof AlertTriangle; className: string }> = {
  allergy: { icon: ShieldAlert, className: 'border-critical/30 bg-critical/5' },
  interaction: { icon: AlertTriangle, className: 'border-warning/30 bg-warning/5' },
  'organ-stress': { icon: Heart, className: 'border-primary/30 bg-primary/5' },
};

const severityBadge: Record<string, string> = {
  low: 'bg-safe/10 text-safe',
  moderate: 'bg-warning/10 text-warning',
  high: 'bg-critical/10 text-critical',
  critical: 'bg-critical/10 text-critical',
};

export function SafetyAlerts({ alerts, onDismiss }: SafetyAlertsProps) {
  const [permissionState, setPermissionState] = useState(getNotificationPermission);

  const handleEnableNotifications = async () => {
    const granted = await requestNotificationPermission();
    setPermissionState(granted ? 'granted' : 'denied');
  };

  const severityRank: Record<SafetyAlert['severity'], number> = {
    low: 0,
    moderate: 1,
    high: 2,
    critical: 3,
  };

  const causeKey = (a: SafetyAlert) => `${a.type}:${a.title}`;

  const groupedAlerts = useMemo(() => {
    const map = new Map<string, SafetyAlert[]>();
    for (const a of alerts) {
      const key = causeKey(a);
      const arr = map.get(key);
      if (arr) arr.push(a);
      else map.set(key, [a]);
    }
    return [...map.entries()].map(([key, items]) => ({ key, items }));
  }, [alerts]);

  const sortedGroups = groupedAlerts
    .map(g => {
      const rep = [...g.items].sort((a, b) => {
        const rDiff = severityRank[b.severity] - severityRank[a.severity];
        if (rDiff !== 0) return rDiff;
        return (a.id).localeCompare(b.id);
      })[0];
      const maxSeverity = rep ? severityRank[rep.severity] : 0;
      const title = rep?.title ?? '';
      const type = rep?.type ?? 'organ-stress';
      const message = rep?.message ?? '';
      const recommendation = rep?.recommendation ?? '';
      return { key: g.key, items: g.items, rep, maxSeverity, title, type, message, recommendation };
    })
    .sort((a, b) => {
      if (a.maxSeverity !== b.maxSeverity) return b.maxSeverity - a.maxSeverity;
      return (a.type + a.title + a.message).localeCompare(b.type + b.title + b.message);
    });

  if (alerts.length === 0 && permissionState === 'granted') return null;

  return (
    <div className="space-y-2">
      {permissionState !== 'granted' && permissionState !== 'unsupported' && (
        <button
          onClick={handleEnableNotifications}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg border border-border bg-secondary/50 text-xs text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
        >
          <Bell className="h-3.5 w-3.5" />
          Enable browser notifications
        </button>
      )}
      <AnimatePresence>
        {sortedGroups.map(group => {
          const alert = group.rep!;
          const config = alertConfig[group.type];
          const Icon = config.icon;
          const count = group.items.length;
          return (
            <motion.div
              key={group.key}
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              className={`relative rounded-lg border p-3 ${config.className}`}
            >
              <button
                onClick={() => group.items.forEach(a => onDismiss(a.id))}
                className="absolute top-2 right-2 opacity-50 hover:opacity-100 transition-opacity"
              >
                <X className="h-3.5 w-3.5" />
              </button>
              <div className="flex items-start gap-2.5 pr-6">
                <Icon className="h-4 w-4 mt-0.5 shrink-0 text-foreground/70" />
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-semibold text-foreground">
                      {group.title}
                      {count > 1 && <span className="text-muted-foreground/80 font-medium text-xs ml-2">(+{count - 1})</span>}
                    </span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium uppercase ${severityBadge[alert.severity]}`}>
                      {alert.severity}
                    </span>
                  </div>
                  <p className="text-[13px] text-muted-foreground leading-relaxed">{group.message}</p>
                  <p className="text-[13px] text-foreground/60 italic">{group.recommendation}</p>
                </div>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
