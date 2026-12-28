export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto grid max-w-md gap-6 py-14">{children}</div>;
}
