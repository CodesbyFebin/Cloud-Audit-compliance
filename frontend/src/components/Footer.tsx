import Link from 'next/link';
import { SITE } from '@/lib/constants';

const FOOTER_LINKS = [
  { label: 'Pricing', href: '/pricing' },
  { label: 'Evidence Gallery', href: '/evidence-gallery' },
  { label: 'Status', href: '/status' },
  { label: 'Docs', href: '/docs' },
  { label: 'Contact', href: '/contact' },
  { label: 'Privacy', href: '/privacy' },
  { label: 'Terms', href: '/terms' },
];

export default function Footer() {
  return (
    <footer className="bg-slate-900 border-t border-gray-800">
      <div className="max-w-6xl mx-auto px-6 py-12">
        <div className="grid md:grid-cols-4 gap-8 mb-8">
          <div className="col-span-1">
            <Link href="/" className="text-lg font-bold tracking-tight">
              <span className="text-blue-500">AuditCompliance</span>.cloud
            </Link>
            <p className="text-sm text-gray-400 mt-3 max-w-xs">
              {SITE.tagline} for SMBs. Continuous evidence collection, immutable audit trails, auditor-ready reports.
            </p>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white mb-3">Product</h4>
            <ul className="space-y-2">
              {FOOTER_LINKS.slice(0, 4).map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-gray-400 hover:text-white transition-colors">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white mb-3">Company</h4>
            <ul className="space-y-2">
              {FOOTER_LINKS.slice(4).map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-gray-400 hover:text-white transition-colors">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white mb-3">Trust</h4>
            <ul className="space-y-2">
              <li>
                <a href="https://agentswarm.in" target="_blank" rel="noopener" className="text-sm text-gray-400 hover:text-white transition-colors">
                  agentswarm.in (research hub)
                </a>
              </li>
              <li>
                <Link href="/status" className="text-sm text-gray-400 hover:text-white transition-colors">
                  System status
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-gray-800 pt-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-xs text-gray-500">
            © {SITE.year} {SITE.name}. Built for enterprise security.
          </p>
          <p className="text-xs text-gray-600">
            Zero-data-retention architecture. We never store your raw data.
          </p>
        </div>
      </div>
    </footer>
  );
}