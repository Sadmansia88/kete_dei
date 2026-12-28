export function EmptyState({ title, body, children }: { title: string; body?: string; children?: React.ReactNode }) {
  return (
    <div className="grid justify-items-start gap-2 border-y border-line py-10">
      <h2 className="text-lg">{title}</h2>
      {body && <p className="max-w-prose text-muted">{body}</p>}
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}
