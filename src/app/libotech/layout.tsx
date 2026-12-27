export default function Platform({ children }: { children: React.ReactNode }) {
  return <div data-theme="platform" className="min-h-dvh bg-page font-body text-ink">{children}</div>;
}
