import { can } from '@ketedei/business-logic';
import { must } from '@/lib/api/errors';
import { getMySalon } from '@/services/salons';
import { TeamManager } from './manager';

export default async function TeamPage({ params }: { params: Promise<{ salonId: string }> }) {
  const { db, salon, role, memberId } = await getMySalon((await params).salonId);
  const [members, invitations] = await Promise.all([
    db.from('salon_members').select('id, role, profile:profiles(full_name)').eq('salon_id', salon.id).order('created_at').then(must),
    db.from('salon_invitations').select('id, email, role').eq('salon_id', salon.id).is('accepted_at', null)
      .gt('expires_at', new Date().toISOString()).order('created_at').then(must),
  ]);
  return <TeamManager salonId={salon.id} selfId={memberId} members={members} invitations={invitations} editable={can(role, 'team.edit')} />;
}
