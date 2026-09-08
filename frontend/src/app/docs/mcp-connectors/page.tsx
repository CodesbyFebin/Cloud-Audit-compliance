import type { Metadata } from 'next';
import Link from 'next/link';
import { Card, Title, Text } from '@tremor/react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export const metadata: Metadata = { title: 'MCP Connectors — Docs' };

export default function McpConnectorsDoc() {
  return (
    <div className="min-h-screen">
      <Header />
      <section className="pt-28 pb-16 px-6">
        <div className="max-w-3xl mx-auto">
          <Link href="/docs" className="text-sm text-blue-400 hover:text-blue-300">← Back to docs</Link>
          <h1 className="text-4xl font-bold mt-4 mb-6">MCP Connectors</h1>
          <p className="text-gray-400 mb-8">
            Securely connect to Postgres, S3, Slack, GitHub, AWS, and Snowflake with policy-first approvals.
          </p>
          <div className="space-y-6">
            <Card className="glass">
              <Title className="text-lg mb-2">Policy-first execution</Title>
              <Text className="text-sm text-gray-400">
                No tool executes without an explicit approval rule. Every call is logged, hashed, and
                anchored to the Evidence Ledger before it reaches your data.
              </Text>
            </Card>
            <Card className="glass">
              <Title className="text-lg mb-2">Transport security</Title>
              <Text className="text-sm text-gray-400">
                All MCP traffic is TLS-encrypted end-to-end. Credentials are stored encrypted at rest
                and rotated automatically on a 30-day schedule.
              </Text>
            </Card>
            <Card className="glass">
              <Title className="text-lg mb-2">Health checks</Title>
              <Text className="text-sm text-gray-400">
                Every connector runs continuous health checks. A failing connector pauses the mission
                and alerts you — it never silently produces false evidence.
              </Text>
            </Card>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
}