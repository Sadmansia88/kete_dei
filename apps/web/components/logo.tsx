/** K for Kete: the stem is a barber's pole, the arms are open scissors. Page changes close them once (see page-motion). */
export function LogoMark({ className = 'size-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={`logo shrink-0 ${className}`}>
      <defs><clipPath id="logo-pole"><rect x="10" y="8" width="13" height="48" rx="6.500" /></clipPath></defs>
      <path data-blade="a" className="blade" d="M22 37 49.500 7.500c4 6 3.200 12.500-1.500 17.500L30 42.500z" fill="currentColor" />
      <path data-blade="b" className="blade" d="M22 27 49.500 56.500c4-6 3.200-12.500-1.500-17.500L30 21.500z" fill="currentColor" />
      <g clipPath="url(#logo-pole)">
        <path d="M10 8h13v48H10z" fill="#f5f1e9" />
        <path d="M8 20l18-10v7L8 27zM8 48l18-10v7L8 55z" fill="var(--pole-red)" /><path d="M8 34l18-10v7L8 41zM8 62l18-10v7L8 69z" fill="var(--gold)" />
      </g>
      <rect x="10" y="8" width="13" height="48" rx="6.500" fill="none" stroke="currentColor" strokeWidth="2.500" />
      <circle cx="31.500" cy="32" r="3" fill="var(--gold)" />
    </svg>
  );
}
