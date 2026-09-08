import type { Metadata } from 'next';
import Link from 'next/link';
import { Card, Title, Text } from '@tremor/react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export const metadata: Metadata = { title: 'Evidence Ledger — Docs' };

export default function EvidenceLedgerDoc() {
  return (
    <div className="min-h-screen">
      <Header />
      <section className="pt-28 pb-16 px-6">
        <div className="max-w-3xl mx-auto">
          <Link href="/docs" className="text-sm text-blue-400 hover:text-blue-300">← Back to docs</Link>
          <h1 className="text-4xl font-bold mt-4 mb-6">Evidence Ledger</h1>
          <p className="text-gray-400 mb-8">
            Every claim is hashed and anchored. Learn how to verify a report against the ledger.
          </p>
          <div className="space-y-6">
            <Card className="glass">
              <Title className="text-lg mb-2">Write-once, read-many (WORM)</Title>
              <Text className="text-sm text-gray-400">
                Entries are append-only. No entry can be edited or deleted after creation. Each entry
                references the previous entry, forming a tamper-evident chain.
              </Text>
            </Card>
            <Card className="glass">
              <Title className="text-lg mb-2">Cryptographic hashing</Title>
              <Text className="text-sm text-gray-400">
                Every finding is hashed with SHA-256. The hash is stored alongside the claim, so an
                auditor can re-derive the evidence independently.
              </Text>
            </Card>
            <Card className="glass">
              <Title className="text-lg mb-2">Quarterly public anchors</Title>
              <Text className="text-sm text-gray-400">
                A summary hash is published on agentswarm.in each quarter, letting any third party
                verify that a report matches a real audit run.
              </Text>
            </Card>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
}