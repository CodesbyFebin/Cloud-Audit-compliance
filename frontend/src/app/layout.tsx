import type { Metadata, Viewport } from 'next';
import './globals.css';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL('https://auditcompliance.cloud'),
  title: {
    default: 'AuditCompliance.cloud — Zero-Trust AI Compliance',
    template: '%s | AuditCompliance.cloud',
  },
  description:
    'Continuous, zero-trust AI auditing for SMBs. Automatically map where employees paste proprietary code, customer PII, or trade secrets into public LLMs. Generate audit-ready SOC2, GDPR, and ISO reports in one click.',
  keywords: [
    'SOC2',
    'GDPR',
    'ISO 27001',
    'HIPAA',
    'NIST AI RMF',
    'AI compliance',
    'audit automation',
    'shadow AI',
    'zero-trust',
    'compliance as a service',
  ],
  authors: [{ name: 'AuditCompliance.cloud' }],
  creator: 'AuditCompliance.cloud',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://auditcompliance.cloud',
    siteName: 'AuditCompliance.cloud',
    title: 'AuditCompliance.cloud — Zero-Trust AI Compliance',
    description:
      'Continuous, zero-trust AI auditing for SMBs. Generate audit-ready SOC2, GDPR, and ISO reports in one click.',
    images: [
      {
        url: '/og-cover.png',
        width: 1200,
        height: 630,
        alt: 'AuditCompliance.cloud — Zero-Trust AI Compliance',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AuditCompliance.cloud — Zero-Trust AI Compliance',
    description:
      'Continuous, zero-trust AI auditing for SMBs. Generate audit-ready SOC2, GDPR, and ISO reports in one click.',
    images: ['/og-cover.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  icons: {
    icon: '/favicon.ico',
    shortcut: '/favicon.ico',
    apple: '/apple-touch-icon.png',
  },
  manifest: '/site.webmanifest',
  category: 'technology',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}