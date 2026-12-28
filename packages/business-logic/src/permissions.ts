import type { SalonRole } from '@ketedei/types';

// Mirrors the database's RLS policies so screens can hide what would be refused. The database is what enforces them.
const RULES = {
  'salon.edit': ['owner', 'manager'],
  'services.edit': ['owner', 'manager'],
  'barbers.edit': ['owner', 'manager'],
  'bookings.desk': ['owner', 'manager', 'receptionist'],
  'money.view': ['owner', 'manager'],
  'team.edit': ['owner'],
  'verification.view': ['owner'],
} as const satisfies Record<string, readonly SalonRole[]>;

export type SalonAction = keyof typeof RULES;

export const can = (role: SalonRole, action: SalonAction) => (RULES[action] as readonly SalonRole[]).includes(role);
