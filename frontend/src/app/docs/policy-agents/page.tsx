import type { Metadata } from 'next';
import Link from 'next/link';
import { Card, Title, Text } from '@tremor/react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export const metadata: Metadata = { title: 'Policy Agents — Docs' };

export default function PolicyAgentsDoc() {
  return (
    <div className="min-h-screen">
      <Header />
      <section className="pt-28 pb-16 px-6">
        <div className="max-w-3xl mx-auto">
          <Link href="/docs" className="text-sm text-blue-400 hover:text-blue-300">← Back to docs</Link>
          <h1 className="text-4xl font-bold mt-4 mb-6">Policy Agents</h1>
          <p className="text-gray-400 mb-8">
            How the Auditor, Policy, and Remediation agents collaborate to produce verifiable findings.
          </p>
          <div className="space-y-6">
            <Card className="glass">
              <Title className="text-lg mb-2">Auditor Agent</Title>
              <Text className="text-sm text-gray-400">
                Queries sources, gathers evidence, and proposes findings. Every claim includes the
                source file, hash, and timestamp.
              </Text>
            </Card>
            <Card className="glass">
              <Title className="text-lg mb-2">Policy Agent</Title>
              <Text className="text-sm text-gray-400">
                Evaluates findings against your compliance framework rules. Maps each violation to
                specific control clauses (e.g. CC6.1, Art. 32).
              </Text>
            </Card>
            <Card className="glass">
              <Title className="text-lg mb-2">Remediation Agent</Title>
              <Text className="text-sm text-gray-400">
                Suggests fixes and, for low-risk actions, auto-remediates. High-risk actions always
                require human approval.
              </Text>
            </Card>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
}