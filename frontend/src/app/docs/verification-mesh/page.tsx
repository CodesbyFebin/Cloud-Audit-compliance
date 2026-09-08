import type { Metadata } from 'next';
import Link from 'next/link';
import { Card, Title, Text } from '@tremor/react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export const metadata: Metadata = { title: 'Verification Mesh — Docs' };

export default function VerificationMeshDoc() {
  return (
    <div className="min-h-screen">
      <Header />
      <section className="pt-28 pb-16 px-6">
        <div className="max-w-3xl mx-auto">
          <Link href="/docs" className="text-sm text-blue-400 hover:text-blue-300">← Back to docs</Link>
          <h1 className="text-4xl font-bold mt-4 mb-6">Verification Mesh</h1>
          <p className="text-gray-400 mb-8">
            Independent agents cross-check findings before any report is emitted.
          </p>
          <div className="space-y-6">
            <Card className="glass">
              <Title className="text-lg mb-2">Independent verification</Title>
              <Text className="text-sm text-gray-400">
                The Auditor Agent proposes findings; separate verifier agents re-check each claim
                against the raw source. Disagreements are escalated, never silently resolved.
              </Text>
            </Card>
            <Card className="glass">
              <Title className="text-lg mb-2">Consensus threshold</Title>
              <Text className="text-sm text-gray-400">
                A finding only enters the report once it meets the consensus threshold across
                independent checks. Below threshold, it is flagged for human review.
              </Text>
            </Card>
            <Card className="glass">
              <Title className="text-lg mb-2">Attestation output</Title>
              <Text className="text-sm text-gray-400">
                The mesh emits an attestation ID and ledger hash with every report, so an auditor
                can reproduce the checks end-to-end.
              </Text>
            </Card>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
}