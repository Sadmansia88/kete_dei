import type { Salon } from '@ketedei/types';

export type SetupStep = 'services' | 'barbers' | 'photo' | 'location' | 'description' | 'bangla_name';

/** What a salon still needs. Customers cannot book until services and barbers are in place. */
export function remainingSetup(
  salon: Pick<Salon, 'description' | 'name_bn' | 'cover_path' | 'latitude'>, activeServices: number, activeBarbers: number,
): SetupStep[] {
  const missing: Record<SetupStep, boolean> = {
    services: activeServices === 0,
    barbers: activeBarbers === 0,
    photo: !salon.cover_path,
    location: salon.latitude === null,
    description: !salon.description,
    bangla_name: !salon.name_bn,
  };
  return (Object.keys(missing) as SetupStep[]).filter((step) => missing[step]);
}
