import type { Metadata } from 'next';
import Link from 'next/link';
import { Card, Title, Text } from '@tremor/react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export const metadata: Metadata = { title: 'Auditor-Ready Reports — Docs' };

export default function ReportsDoc() {
  return (
    <div className="min-h-screen">
      <Header />
      <section className="pt-28 pb-16 px-6">
        <div className="max-w-3xl mx-auto">
          <Link href="/docs" className="text-sm text-blue-400 hover:text-blue-300">← Back to docs</Link>
          <h1 className="text-4xl font-bold mt-4 mb-6">Auditor-Ready Reports</h1>
          <p className="text-gray-400 mb-8">
            The structure of a 100/100 compliance report and how to hand it to an external auditor.
          </p>
          <div className="space-y-6">
            <Card className="glass">
              <Title className="text-lg mb-2">1. Executive Summary</Title>
              <Text className="text-sm text-gray-400">
                &ldquo;Your system is compliant with SOC 2 Criteria CC6.1 - CC7.2.&rdquo; — plain language
                for executives and auditors.
              </Text>
            </Card>
            <Card className="glass">
              <Title className="text-lg mb-2">2. Evidence Ledger Snapshot</Title>
              <Text className="text-sm text-gray-400">
                A cryptographic hash of the trailing 30 days of data collection, anchoring the report
                to the immutable ledger.
              </Text>
            </Card>
            <Card className="glass">
              <Title className="text-lg mb-2">3. Remediation Log</Title>
              <Text className="text-sm text-gray-400">
                &ldquo;Fixed 12 critical issues automatically.&rdquo; — every fix is logged with the
                agent that applied it and the timestamp.
              </Text>
            </Card>
            <Card className="glass">
              <Title className="text-lg mb-2">4. Attestation &amp; Validity</Title>
              <Text className="text-sm text-gray-400">
                Attestation ID, report validity window (90 days), and the next scheduled audit cycle.
                The auditor can re-run checks against the ledger hash.
              </Text>
            </Card>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
}