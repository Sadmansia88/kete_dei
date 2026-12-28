import type { Salon } from '@ketedei/types';

export type SetupStep = 'services' | 'description' | 'bangla_name';

/** What a salon still needs before its public page is worth visiting. */
export function remainingSetup(salon: Pick<Salon, 'description' | 'name_bn'>, activeServices: number): SetupStep[] {
  const steps: SetupStep[] = [];
  if (activeServices === 0) steps.push('services');
  if (!salon.description) steps.push('description');
  if (!salon.name_bn) steps.push('bangla_name');
  return steps;
}
