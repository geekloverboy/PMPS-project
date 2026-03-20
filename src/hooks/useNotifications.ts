import { useState, useCallback } from 'react';
import { SafetyAlert } from '@/types';
import { NotificationItem } from '@/components/NotificationBell';

export function useNotifications() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const pushNotification = useCallback((alert: SafetyAlert) => {
    setNotifications(prev => {
      const idx = prev.findIndex(n => n.id === alert.id);
      if (idx === -1) {
        return [
          { id: alert.id, alert, read: false, timestamp: Date.now() },
          ...prev,
        ].slice(0, 100); // cap at 100
      }
      // Update existing notification content while keeping read state.
      const existing = prev[idx];
      const isSame =
        existing.alert.severity === alert.severity &&
        existing.alert.title === alert.title &&
        existing.alert.message === alert.message &&
        existing.alert.recommendation === alert.recommendation &&
        existing.alert.drugName === alert.drugName;
      if (isSame) return prev;

      const next = prev.slice();
      next[idx] = { ...existing, alert };
      return next;
    });
  }, []);

  const pruneInactive = useCallback((activeIds: Set<string>) => {
    setNotifications(prev => prev.filter(n => activeIds.has(n.id)));
  }, []);

  const markRead = useCallback((id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  }, []);

  const markAllRead = useCallback(() => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  }, []);

  const clearAll = useCallback(() => {
    setNotifications([]);
  }, []);

  return { notifications, pushNotification, pruneInactive, markRead, markAllRead, clearAll };
}
