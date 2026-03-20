import { useState, useRef, useEffect, useMemo } from 'react';
import { Bell, Check, Trash2, AlertTriangle, ShieldAlert, Heart, X } from 'lucide-react';
import { SafetyAlert } from '@/types';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

export interface NotificationItem {
  id: string;
  alert: SafetyAlert;
  read: boolean;
  timestamp: number;
}

interface NotificationBellProps {
  notifications: NotificationItem[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onClear: () => void;
  onDismissAlert: (id: string) => void;
}

const typeIcon: Record<SafetyAlert['type'], typeof AlertTriangle> = {
  allergy: ShieldAlert,
  interaction: AlertTriangle,
  'organ-stress': Heart,
};

const typeBg: Record<SafetyAlert['type'], string> = {
  interaction: 'bg-warning/10',
  'organ-stress': 'bg-primary/10',
  allergy: 'bg-critical/10',
};

const allergySeverityBg: Record<SafetyAlert['severity'], string> = {
  critical: 'bg-critical/10',
  high: 'bg-critical/10',
  moderate: 'bg-warning/10',
  low: 'bg-secondary/50',
};

const severityRank: Record<SafetyAlert['severity'], number> = {
  low: 0,
  moderate: 1,
  high: 2,
  critical: 3,
};

export function NotificationBell({ notifications, onMarkRead, onMarkAllRead, onClear, onDismissAlert }: NotificationBellProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [showLow, setShowLow] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const sortedNotifications = useMemo(() => {
    const typePriority: Record<SafetyAlert['type'], number> = {
      allergy: 0, // allergy conflicts first
      interaction: 1,
      'organ-stress': 2,
    };

    const stableKey = (n: NotificationItem) =>
      `${n.alert.severity}|${n.alert.type}|${n.alert.title}|${n.alert.message}|${n.id}`;

    return [...notifications].sort((a, b) => {
      const sevDiff = severityRank[b.alert.severity] - severityRank[a.alert.severity];
      if (sevDiff !== 0) return sevDiff;

      const typeDiff = typePriority[a.alert.type] - typePriority[b.alert.type];
      if (typeDiff !== 0) return typeDiff;

      return stableKey(a).localeCompare(stableKey(b));
    });
  }, [notifications]);

  const visibleNotifications = useMemo(() => {
    return showLow ? sortedNotifications : sortedNotifications.filter(n => n.alert.severity !== 'low');
  }, [sortedNotifications, showLow]);

  const allergyItems = useMemo(() => {
    return visibleNotifications.filter(n => n.alert.type === 'allergy');
  }, [visibleNotifications]);

  const nonAllergyNotifications = useMemo(() => {
    return visibleNotifications.filter(n => n.alert.type !== 'allergy');
  }, [visibleNotifications]);

  const unreadCount = visibleNotifications.filter(n => !n.read).length;
  const activeCount = visibleNotifications.length;

  const groupedBySeverity = useMemo(() => {
    const critical = nonAllergyNotifications.filter(n => n.alert.severity === 'critical');
    const high = nonAllergyNotifications.filter(n => n.alert.severity === 'high');
    const moderate = nonAllergyNotifications.filter(n => n.alert.severity === 'moderate');
    const low = nonAllergyNotifications.filter(n => n.alert.severity === 'low');
    return { critical, high, moderate, low };
  }, [nonAllergyNotifications]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const formatTime = (ts: number) => {
    const diff = Math.floor((Date.now() - ts) / 60000);
    if (diff < 1) return 'Just now';
    if (diff < 60) return `${diff}m ago`;
    if (diff < 1440) return `${Math.floor(diff / 60)}h ago`;
    return `${Math.floor(diff / 1440)}d ago`;
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-lg hover:bg-secondary transition-colors"
        aria-label="Notifications"
      >
        <Bell className="h-5 w-5 text-muted-foreground" />
        {activeCount > 0 && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="absolute -top-0.5 -right-0.5 h-4.5 min-w-[18px] px-1 flex items-center justify-center rounded-full bg-critical text-critical-foreground text-[10px] font-bold tabular-nums"
          >
            {activeCount > 99 ? '99+' : activeCount}
          </motion.span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full mt-2 w-80 max-h-[420px] bg-card border border-border rounded-xl shadow-modal overflow-hidden z-50"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <span className="text-[15px] font-semibold text-foreground">Notifications</span>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    onClick={onMarkAllRead}
                    className="text-[10px] text-primary hover:text-primary/80 font-medium transition-colors"
                  >
                    Mark all read
                  </button>
                )}
                {activeCount > 0 && (
                  <button onClick={onClear} className="p-1 rounded hover:bg-secondary transition-colors">
                    <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                  </button>
                )}
              </div>
            </div>

            <div className="px-4 py-2 border-b border-border/50">
              <label className="flex items-center gap-2 text-[12px] text-muted-foreground cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showLow}
                  onChange={(e) => setShowLow(e.target.checked)}
                />
                Show low priority alerts
              </label>
            </div>

            {/* List */}
            <div className="overflow-y-auto max-h-[360px]">
              {activeCount === 0 ? (
                <div className="py-10 text-center">
                  <Bell className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No notifications</p>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {allergyItems.length > 0 && (
                    <div className="px-2 py-2">
                      <div className="px-3 pb-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-critical">Allergy</p>
                      </div>
                      <div className="space-y-1">
                        {allergyItems
                          .slice()
                          .sort((a, b) => severityRank[b.alert.severity] - severityRank[a.alert.severity])
                          .map(item => {
                            const Icon = typeIcon[item.alert.type];
                            const bg =
                              item.alert.type === 'allergy'
                                ? allergySeverityBg[item.alert.severity]
                                : typeBg[item.alert.type];
                            return (
                              <div
                                key={item.id}
                                role="button"
                                tabIndex={0}
                                onClick={() => onMarkRead(item.id)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') onMarkRead(item.id);
                                }}
                                className={cn(
                                  'w-full text-left px-3 py-2 border border-border/60 rounded-lg hover:bg-secondary/40 transition-colors',
                                  !item.read && 'bg-primary/[0.03]',
                                )}
                              >
                                <div className="flex items-start gap-3">
                                  <div className={cn('p-1.5 rounded-lg mt-0.5', bg)}>
                                    <Icon className="h-3.5 w-3.5 text-foreground/70" />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                      <span className="text-[13px] font-semibold text-foreground truncate">{item.alert.title}</span>
                                      {!item.read && <span className="h-1.5 w-1.5 rounded-full bg-primary flex-shrink-0" />}
                                    </div>
                                    <p className="text-[13px] text-muted-foreground mt-0.5 line-clamp-2">{item.alert.message}</p>
                                    <p className="text-[12px] text-muted-foreground/60 mt-1">{formatTime(item.timestamp)}</p>
                                  </div>
                                  <div className="flex items-start gap-2 mt-1 flex-shrink-0">
                                    {item.read && <Check className="h-3 w-3 text-safe" />}
                                    <button
                                      type="button"
                                      aria-label="Dismiss alert"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onDismissAlert(item.id);
                                      }}
                                      className="p-1 rounded hover:bg-secondary/50 transition-colors"
                                    >
                                      <X className="h-3.5 w-3.5 text-muted-foreground" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  )}
                  {(
                    [
                      { key: 'critical', label: 'Critical', items: groupedBySeverity.critical },
                      { key: 'high', label: 'High', items: groupedBySeverity.high },
                      { key: 'moderate', label: 'Moderate', items: groupedBySeverity.moderate },
                      { key: 'low', label: 'Low', items: groupedBySeverity.low },
                    ] as const
                  ).map(section => {
                    if (section.items.length === 0) return null;

                    return (
                      <div key={section.key} className="px-2 py-2">
                        <div className="px-3 pb-2">
                          <p
                            className={cn(
                              'text-[11px] font-semibold uppercase tracking-wider',
                              section.key === 'critical'
                                ? 'text-critical'
                                : section.key === 'high'
                                  ? 'text-warning'
                                  : section.key === 'moderate'
                                    ? 'text-muted-foreground'
                                    : 'text-muted-foreground/70',
                            )}
                          >
                            {section.label}
                          </p>
                        </div>

                        <div className="space-y-1">
                          {section.items.map(item => {
                            const Icon = typeIcon[item.alert.type];
                              const bg =
                                item.alert.type === 'allergy'
                                  ? allergySeverityBg[item.alert.severity]
                                  : typeBg[item.alert.type];
                            return (
                              <div
                                key={item.id}
                                role="button"
                                tabIndex={0}
                                onClick={() => onMarkRead(item.id)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') onMarkRead(item.id);
                                }}
                                className={cn(
                                  'w-full text-left px-3 py-2 border border-border/60 rounded-lg hover:bg-secondary/40 transition-colors',
                                  !item.read && 'bg-primary/[0.03]',
                                )}
                              >
                                <div className="flex items-start gap-3">
                                  <div className={cn('p-1.5 rounded-lg mt-0.5', bg)}>
                                    <Icon className="h-3.5 w-3.5 text-foreground/70" />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                      <span className="text-[13px] font-semibold text-foreground truncate">{item.alert.title}</span>
                                      {!item.read && <span className="h-1.5 w-1.5 rounded-full bg-primary flex-shrink-0" />}
                                    </div>
                                    <p className="text-[13px] text-muted-foreground mt-0.5 line-clamp-2">{item.alert.message}</p>
                                    <p className="text-[12px] text-muted-foreground/60 mt-1">{formatTime(item.timestamp)}</p>
                                  </div>
                                  <div className="flex items-start gap-2 mt-1 flex-shrink-0">
                                    {item.read && <Check className="h-3 w-3 text-safe" />}
                                    <button
                                      type="button"
                                      aria-label="Dismiss alert"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onDismissAlert(item.id);
                                      }}
                                      className="p-1 rounded hover:bg-secondary/50 transition-colors"
                                    >
                                      <X className="h-3.5 w-3.5 text-muted-foreground" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
