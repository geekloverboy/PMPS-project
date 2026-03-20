import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, waitFor } from '@testing-library/react';

const defaultProfile = {
  age: 30,
  weight: 70,
  height: 170,
  sex: 'male' as const,
  sleepHours: 7,
  hydration: 'normal' as const,
  renalFunction: 'normal' as const,
  hepaticFunction: 'normal' as const,
  pregnant: false,
  smoker: false,
  alcoholUse: 'none' as const,
};

let activeAlerts: Array<{
  id: string;
  type: 'allergy' | 'interaction' | 'organ-stress';
  severity: 'low' | 'moderate' | 'high' | 'critical';
  title: string;
  message: string;
  recommendation: string;
  timestamp: number;
  drugName?: string;
}> = [];

const sonnerToastMock = vi.fn();
const sendSafetyNotificationMock = vi.fn();

vi.mock('@/hooks/useMedications', () => ({
  useMedications: () => ({
    medications: [],
    profile: defaultProfile,
    setProfile: vi.fn(),
    addMedication: vi.fn(),
    removeMedication: vi.fn(),
    allergies: [],
    addAllergy: vi.fn(),
    removeAllergy: vi.fn(),
    activeAlerts,
    pushAlert: vi.fn(),
    dismissAlert: vi.fn(),
  }),
}));

vi.mock('@/hooks/useNotifications', () => ({
  useNotifications: () => ({
    notifications: [],
    pushNotification: vi.fn(),
    pruneInactive: vi.fn(),
    markRead: vi.fn(),
    markAllRead: vi.fn(),
    clearAll: vi.fn(),
  }),
}));

vi.mock('@/components/ui/sonner', () => ({
  toast: sonnerToastMock,
  Toaster: () => null,
}));

vi.mock('@/services/notificationService', () => ({
  sendSafetyNotification: sendSafetyNotificationMock,
  requestNotificationPermission: vi.fn(),
  getNotificationPermission: vi.fn(),
}));

vi.mock('@/engines/simulation', () => ({
  calculateOrganLoad: vi.fn(() => ({ liver: 0, kidney: 0, cns: 0, bleeding: 0 })),
  generateTimeline: vi.fn(() => []),
  detectInteractions: vi.fn(() => []),
}));

vi.mock('@/engines/safetyEngine', () => ({
  generateOrganStressAlerts: vi.fn(() => []),
  analyzeMedications: vi.fn(() => null),
}));

vi.mock('@/engines/allergyEngine', () => ({
  checkAllergyForDrug: vi.fn(() => null),
}));

vi.mock('@/components/MedicationSearch', () => ({ MedicationSearch: () => null }));
vi.mock('@/components/MedicationStack', () => ({ MedicationStack: () => null }));
vi.mock('@/components/OrganBurdenMeter', () => ({ OrganBurdenMeter: () => null }));
vi.mock('@/components/TimelineChart', () => ({ TimelineChart: () => null }));
vi.mock('@/components/InsightsPanel', () => ({ InsightsPanel: () => null }));
vi.mock('@/components/UserProfilePanel', () => ({ UserProfilePanel: () => null }));
vi.mock('@/components/ContributionAnalysis', () => ({ ContributionAnalysis: () => null }));
vi.mock('@/components/AllergyProfile', () => ({ AllergyProfile: () => null }));
vi.mock('@/components/NotificationBell', () => ({ NotificationBell: () => null }));
vi.mock('@/components/ui/skeleton', () => ({ Skeleton: () => null }));

vi.mock('@/components/ScenarioSimulator', () => ({
  ScenarioSimulator: () => null,
}));

describe('notification toasts', () => {
  let IndexComponent: React.ComponentType;

  beforeEach(() => {
    sonnerToastMock.mockClear();
    sendSafetyNotificationMock.mockClear();
    activeAlerts = [];
  });

  const makeCritical = (id: string) => ({
    id,
    type: 'allergy' as const,
    severity: 'critical' as const,
    title: `Critical ${id}`,
    message: `Message ${id}`,
    recommendation: 'Stop and consult your clinician.',
    timestamp: Date.now(),
  });

  it('does not trigger a toast on first render', async () => {
    activeAlerts = [makeCritical('a1')];
    const mod = await import('@/pages/Index');
    IndexComponent = mod.default;
    const { rerender } = render(<IndexComponent />);

    expect(sonnerToastMock).not.toHaveBeenCalled();
    expect(sendSafetyNotificationMock).not.toHaveBeenCalled();

    // Rerender with the same alert set should still not trigger anything.
    activeAlerts = [makeCritical('a1')];
    rerender(<IndexComponent />);

    await waitFor(() => {
      expect(sonnerToastMock).not.toHaveBeenCalled();
      expect(sendSafetyNotificationMock).not.toHaveBeenCalled();
    });
  });

  it('only triggers toasts for NEW critical alerts', async () => {
    activeAlerts = [makeCritical('a1')];
    const mod = await import('@/pages/Index');
    IndexComponent = mod.default;
    const { rerender } = render(<IndexComponent />);

    expect(sonnerToastMock).not.toHaveBeenCalled();
    expect(sendSafetyNotificationMock).not.toHaveBeenCalled();

    // Add a new critical alert id: should toast once.
    activeAlerts = [makeCritical('a1'), makeCritical('a2')];
    rerender(<IndexComponent />);

    await waitFor(() => {
      expect(sonnerToastMock).toHaveBeenCalledTimes(1);
      expect(sonnerToastMock).toHaveBeenCalledWith('Critical a2', expect.any(Object));
      expect(sendSafetyNotificationMock).toHaveBeenCalledTimes(1);
    });

    // Add no new ids: should not toast again.
    activeAlerts = [makeCritical('a1'), makeCritical('a2')];
    rerender(<IndexComponent />);

    await waitFor(() => {
      expect(sonnerToastMock).toHaveBeenCalledTimes(1);
      expect(sendSafetyNotificationMock).toHaveBeenCalledTimes(1);
    });
  });
});

