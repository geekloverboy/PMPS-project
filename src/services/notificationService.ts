import { SafetyAlert } from '@/types';

let notifiedIds = new Set<string>();

export async function requestNotificationPermission(): Promise<boolean> {
  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  const result = await Notification.requestPermission();
  return result === 'granted';
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export function sendSafetyNotification(alert: SafetyAlert): boolean {
  // Only trigger for critical alerts (per UX requirement).
  if (!('Notification' in window)) return false;
  if (alert.severity !== 'critical') return false;
  if (notifiedIds.has(alert.id)) return false; // no duplicates

  const icon = alert.type === 'allergy' ? '⚠️' : alert.type === 'interaction' ? '💊' : '🫀';

  const notify = () => {
    if (notifiedIds.has(alert.id)) return;
    notifiedIds.add(alert.id);
    new Notification(`${icon} PMPS: ${alert.title}`, {
      body: alert.message,
      tag: alert.id, // prevents OS-level duplicates
      requireInteraction: true,
    });
  };

  if (Notification.permission === 'granted') {
    notify();
    return true;
  }

  // Request permission on first use when not denied.
  if (Notification.permission !== 'denied') {
    void requestNotificationPermission().then(granted => {
      if (granted) notify();
    });
  }

  return false;
}

export function sendMedicationReminder(drugName: string, timeOfDay: string): boolean {
  if (!('Notification' in window) || Notification.permission !== 'granted') return false;
  
  const id = `reminder-${drugName}-${timeOfDay}-${new Date().toDateString()}`;
  if (notifiedIds.has(id)) return false;
  notifiedIds.add(id);

  new Notification(`💊 Medication Reminder`, {
    body: `Time to take ${drugName} (${timeOfDay}).`,
    tag: id,
  });
  return true;
}

export function clearNotificationHistory() {
  notifiedIds = new Set();
}
