import type { ServiceCategory } from '@ketedei/types';

/** Every kind of service, in the order customers see them. "Other" stays last and is not offered as a filter. */
export const SERVICE_CATEGORIES = ['haircut', 'shave', 'beard', 'kids', 'styling', 'hair_color', 'hair_treatment', 'massage', 'facial', 'threading', 'nails', 'makeup', 'other'] as const satisfies readonly ServiceCategory[];
export const MAIN_CATEGORIES = SERVICE_CATEGORIES.filter((c) => c !== 'other');

/** A starting point for a new price list. The salon types its own prices. */
export const COMMON_SERVICES: readonly { category: ServiceCategory; name: string; name_bn: string; minutes: number }[] = [
  { category: 'haircut', name: 'Haircut', name_bn: 'চুল কাটা', minutes: 30 },
  { category: 'haircut', name: 'Haircut and wash', name_bn: 'চুল কাটা ও শ্যাম্পু', minutes: 40 },
  { category: 'shave', name: 'Shave', name_bn: 'শেভ', minutes: 15 },
  { category: 'beard', name: 'Beard trim', name_bn: 'দাড়ি ছাঁটা', minutes: 15 },
  { category: 'kids', name: 'Kids haircut', name_bn: 'বাচ্চাদের চুল কাটা', minutes: 25 },
  { category: 'styling', name: 'Hair styling', name_bn: 'হেয়ার স্টাইলিং', minutes: 30 },
  { category: 'hair_color', name: 'Hair colour', name_bn: 'চুল রং করা', minutes: 60 },
  { category: 'hair_treatment', name: 'Hair spa', name_bn: 'হেয়ার স্পা', minutes: 45 },
  { category: 'hair_treatment', name: 'Rebonding', name_bn: 'রিবন্ডিং', minutes: 180 },
  { category: 'massage', name: 'Head massage', name_bn: 'মাথা ম্যাসাজ', minutes: 15 },
  { category: 'facial', name: 'Facial', name_bn: 'ফেসিয়াল', minutes: 45 },
  { category: 'threading', name: 'Threading', name_bn: 'থ্রেডিং', minutes: 15 },
  { category: 'nails', name: 'Manicure and pedicure', name_bn: 'ম্যানিকিউর ও পেডিকিউর', minutes: 60 },
  { category: 'makeup', name: 'Party makeup', name_bn: 'পার্টি মেকআপ', minutes: 60 },
];

/** Groups in display order, without empty ones. */
export function byCategory<S extends { category: ServiceCategory }>(services: readonly S[]): { category: ServiceCategory; services: S[] }[] {
  return SERVICE_CATEGORIES.map((category) => ({ category, services: services.filter((s) => s.category === category) })).filter((g) => g.services.length > 0);
}
