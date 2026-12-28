import { requireSuperAdmin } from '@/services/session';
import { AdminNav } from './nav';

// Checked here, above every loading state, so an outsider gets a real 404 before anything is streamed.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireSuperAdmin();
  return <><AdminNav />{children}</>;
}
