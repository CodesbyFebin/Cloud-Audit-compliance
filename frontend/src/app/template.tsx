import type { Metadata } from 'next';
import { SITE } from '@/lib/constants';

export function generateMetadata(): Metadata {
  return {
    title: SITE.name,
  };
}

export default function Template({ children }: { children: React.ReactNode }) {
  return children;
}