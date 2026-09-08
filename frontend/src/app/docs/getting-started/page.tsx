import type { Metadata } from 'next';
import Link from 'next/link';
import { Card, Title, Text, Badge } from '@tremor/react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export const metadata: Metadata = {
  title: 'Getting Started — Docs',
};

export default function GettingStartedDoc() {
  return (
    <div className="min-h-screen">
      <Header />
      <section className="pt-28 pb-16 px-6">
        <div className="max-w-3xl mx-auto">
          <Link href="/docs" className="text-sm text-blue-400 hover:text-blue-300">← Back to docs</Link>
          <h1 className="text-4xl font-bold mt-4 mb-6">Getting Started</h1>
          <p className="text-gray-400 mb-8">
            Connect your first source, run your first audit, and generate your first report in
            under 10 minutes.
          </p>
          <div className="space-y-6">
            <Card className="glass">
              <div className="flex items-center gap-3 mb-3">
                <Badge color="blue" size="sm">Step 1</Badge>
                <Title className="text-lg">Create an account</Title>
              </div>
              <Text className="text-sm text-gray-400">
                Sign up at app.auditcompliance.cloud with SSO (SAML/OIDC). MFA is required for
                all auditor accounts.
              </Text>
            </Card>
            <Card className="glass">
              <div className="flex items-center gap-3 mb-3">
                <Badge color="blue" size="sm">Step 2</Badge>
                <Title className="text-lg">Connect a source</Title>
              </div>
              <Text className="text-sm text-gray-400">
                From Mission Control, choose a connector — AWS, GitHub, Slack, Snowflake — and
                approve each tool through the policy-first gateway. No tool executes without approval.
              </Text>
            </Card>
            <Card className="glass">
              <div className="flex items-center gap-3 mb-3">
                <Badge color="blue" size="sm">Step 3</Badge>
                <Title className="text-lg">Run a mission</Title>
              </div>
              <Text className="text-sm text-gray-400">
                Select &ldquo;Run SOC2 Audit&rdquo;. Durable workers gather evidence and write
                hashed entries to the Evidence Ledger.
              </Text>
            </Card>
            <Card className="glass">
              <div className="flex items-center gap-3 mb-3">
                <Badge color="blue" size="sm">Step 4</Badge>
                <Title className="text-lg">Generate the report</Title>
              </div>
              <Text className="text-sm text-gray-400">
                Click &ldquo;Generate Report&rdquo;. The Verification Mesh cross-checks findings
                and emits an auditor-ready PDF in minutes.
              </Text>
            </Card>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
}