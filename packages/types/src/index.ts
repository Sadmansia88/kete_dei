import type { Database } from './database';

export type { Database } from './database';

type Tables = Database['public']['Tables'];
type Enums = Database['public']['Enums'];

export type Profile = Tables['profiles']['Row'];
export type Salon = Tables['salons']['Row'];
export type SalonVerification = Tables['salon_verifications']['Row'];
export type SalonMember = Tables['salon_members']['Row'];
export type SalonInvitation = Tables['salon_invitations']['Row'];
export type Service = Tables['services']['Row'];
export type BusinessHour = Tables['business_hours']['Row'];
export type District = Tables['districts']['Row'];
export type Division = Tables['divisions']['Row'];

export type Barber = Tables['barbers']['Row'];
export type BarberShift = Tables['barber_shifts']['Row'];
export type BookingMode = Enums['booking_mode'];
export type BookingStatus = Enums['booking_status'];

export type ServiceCategory = Enums['service_category'];
export type PaymentMethod = Enums['payment_method'];
export type ReviewStatus = Enums['review_status'];
export type ComplaintStatus = Enums['complaint_status'];
export type SubscriptionPlan = Tables['subscription_plans']['Row'];
export type PlatformSettings = Tables['platform_settings']['Row'];

export type PlatformRole = Enums['platform_role'];
export type SalonRole = Enums['salon_role'];
export type SalonStatus = Enums['salon_status'];
export type SalonAudience = Enums['salon_audience'];
export type Locale = Enums['app_locale'];

export type ApiError = { code: string; fields?: Record<string, string> };
export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError };
