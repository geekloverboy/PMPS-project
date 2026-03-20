import { UserMedication } from '@/types';

export function filterStackByDrugId(stack: UserMedication[], selectedDrugId: string): UserMedication[] {
  if (!Array.isArray(stack) || stack.length === 0) return [];
  if (!selectedDrugId || selectedDrugId === 'all') return stack;
  return stack.filter(med => med?.drug?.id === selectedDrugId);
}

