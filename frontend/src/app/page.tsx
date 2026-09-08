import type { Metadata } from 'next';
import { Card, Title, Text } from '@tremor/react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import AuditForm from '@/components/AuditForm';
import StatCard from '@/components/StatCard';
import FrameworkCard from '@/components/FrameworkCard';
import { FRAMEWORKS, STATS } from '@/lib/constants';

export const metadata: Metadata = {
  title: 'AuditCompliance.cloud — Zero-Trust AI Compliance',
};

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <Header />

      {/* Hero */}
      <section className="pt-24 pb-16 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-500/10 border border-blue-500/20 text-sm mb-6">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
            <span className="text-gray-300">Enterprise AI Compliance Platform</span>
          </div>

          <h1 className="text-4xl md:text-5xl font-bold mb-6">
            Stop Shadow AI Before It Triggers a Compliance Fine
          </h1>

          <p className="text-lg text-gray-400 mb-8 max-w-2xl mx-auto">
            Continuous, zero-trust AI auditing for SMBs. Automatically map where employees paste
            proprietary code, customer PII, or trade secrets into public LLMs. Generate audit-ready
            SOC2, GDPR, and ISO reports in one click.
          </p>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl mx-auto mb-12">
            {STATS.map((s) => (
              <StatCard key={s.label} value={s.value} label={s.label} tint="blue" />
            ))}
          </div>
        </div>
      </section>

      {/* Audit Form */}
      <section className="pb-16 px-6">
        <AuditForm
          eyebrow="Free 24-hour audit"
          title="Run a Free 24-Hour Compliance Audit"
          subtitle="Enter your details to get a risk assessment report across SOC2, GDPR, HIPAA, ISO 27001, and NIST AI RMF."
        />
      </section>

      {/* Frameworks */}
      <section id="frameworks" className="py-24 bg-slate-950">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-16">
            <span className="text-blue-400 text-sm font-semibold mb-4 block">Mandatory Frameworks</span>
            <h2 className="text-3xl font-bold mb-4">Compliance standards your team needs</h2>
            <p className="text-gray-400 max-w-2xl mx-auto">
              Every framework is legally or contractually mandatory for SMBs to operate and sell into enterprise.
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {FRAMEWORKS.map((f) => (
              <FrameworkCard key={f.id} framework={f} />
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="py-24">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-16">
            <span className="text-blue-400 text-sm font-semibold mb-4 block">How It Works</span>
            <h2 className="text-3xl font-bold mb-4">From evidence to auditor-ready report</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                title: '1. Connect Sources',
                body: 'Link Slack, GitHub, AWS, Google Workspace, and Snowflake via our policy-first tool gateway.',
              },
              {
                title: '2. Agents Collect Evidence',
                body: 'Durable workers run 24/7, hashing every finding into an immutable evidence ledger.',
              },
              {
                title: '3. Generate the Report',
                body: 'A verification mesh cross-checks findings. Produce an auditor-ready PDF in minutes.',
              },
            ].map((step) => (
              <Card key={step.title} className="glass">
                <Title className="text-lg mb-2">{step.title}</Title>
                <Text className="text-sm text-gray-400">{step.body}</Text>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 bg-gradient-to-r from-blue-600 to-purple-600">
        <div className="max-w-2xl mx-auto text-center px-6">
          <h2 className="text-3xl font-bold mb-6 text-white">
            Ready to Secure Your AI Data?
          </h2>
          <p className="text-lg mb-8 text-blue-100">
            Start your free 24-hour compliance audit today. No credit card required.
          </p>
          <a
            href="#audit"
            className="inline-block text-sm font-medium bg-white text-blue-700 px-6 py-3 rounded-lg hover:bg-blue-50 transition-colors"
          >
            Start Free Audit
          </a>
        </div>
      </section>

      <Footer />
    </div>
  );
}