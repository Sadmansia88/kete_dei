export type Stat = { label: string; value: string; note?: string; href?: string };

export function Stats({ items }: { items: Stat[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 border-t border-line sm:grid-cols-3 lg:grid-cols-4">
      {items.map((s) => (
        <div key={s.label} className="grid content-start gap-1 border-b border-line py-4">
          <dt className="text-sm text-muted">{s.href ? <a href={s.href} className="underline">{s.label}</a> : s.label}</dt>
          <dd className="font-heading text-2xl font-bold tabular-nums">{s.value}</dd>
          {s.note && <dd className="text-sm text-muted">{s.note}</dd>}
        </div>
      ))}
    </dl>
  );
}
