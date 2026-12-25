import { PageMotion } from '@/components/motion';

/** Next.js remounts a template on every page change, which is what starts the transition. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <PageMotion>{children}</PageMotion>;
}
