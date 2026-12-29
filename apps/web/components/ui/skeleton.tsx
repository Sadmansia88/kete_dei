import { cn } from '@/lib/utils';

export const Skeleton = ({ className }: { className?: string }) => (
  <div className={cn('animate-pulse rounded-md bg-sunken', className)} aria-hidden />
);

export const PageSkeleton = () => (
  <div className="grid gap-4" role="status" aria-label="Loading">
    <span aria-hidden className="pole pole-turning h-1.5 w-56 rounded-full" />
    <Skeleton className="h-9 w-56" />
    <Skeleton className="h-5 w-80 max-w-full" />
    <Skeleton className="mt-4 h-56 w-full" />
  </div>
);
