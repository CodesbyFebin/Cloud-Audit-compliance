import type { Metadata } from 'next';
import Link from 'next/link';
import { Card, Title, Text } from '@tremor/react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export const metadata: Metadata = {
  title: 'Docs — AuditCompliance.cloud',
  description:
    'Developer documentation for AuditCompliance.cloud: MCP connectors, policy agents, evidence ledger, and the verification mesh.',
};

const DOCS = [
  {
    slug: 'getting-started',
    title: 'Getting Started',
    body: 'Connect your first source, run your first audit, and generate your first report in under 10 minutes.',
  },
  {
    slug: 'mcp-connectors',
    title: 'MCP Connectors',
    body: 'Securely connect to Postgres, S3, Slack, GitHub, AWS, and Snowflake with policy-first approvals.',
  },
  {
    slug: 'policy-agents',
    title: 'Policy Agents',
    body: 'How the Auditor, Policy, and Remediation agents collaborate to produce verifiable findings.',
  },
  {
    slug: 'evidence-ledger',
    title: 'Evidence Ledger',
    body: 'Every claim is hashed and anchored. Learn how to verify a report against the ledger.',
  },
  {
    slug: 'verification-mesh',
    title: 'Verification Mesh',
    body: 'Independent agents cross-check findings before any report is emitted.',
  },
  {
    slug: 'reports',
    title: 'Auditor-Ready Reports',
    body: 'The structure of a 100/100 compliance report and how to hand it to an external auditor.',
  },
];

export default function DocsPage() {
  return (
    <div className="min-h-screen">
      <Header />

      <section className="pt-28 pb-16 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <span className="text-blue-400 text-sm font-semibold mb-4 block">Documentation</span>
          <h1 className="text-4xl md:text-5xl font-bold mb-6">Developer Docs</h1>
          <p className="text-lg text-gray-400 max-w-2xl mx-auto">
            Build on the 100/100 architecture. Connect sources, author policies, and emit
            verifiable compliance evidence.
          </p>
        </div>
      </section>

      <section className="pb-24 px-6">
        <div className="max-w-6xl mx-auto grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {DOCS.map((doc) => (
            <Link key={doc.slug} href={`/docs/${doc.slug}`} className="group">
              <Card className="glass h-full group-hover:border-blue-500/40 transition-colors">
                <Title className="text-lg mb-2 group-hover:text-blue-400 transition-colors">
                  {doc.title}
                </Title>
                <Text className="text-sm text-gray-400">{doc.body}</Text>
                <Text className="text-xs text-blue-400 mt-3">Read →</Text>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <Footer />
    </div>
  );
}