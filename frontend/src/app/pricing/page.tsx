import type { Metadata } from 'next';
import { Card, Title, Text } from '@tremor/react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import PricingTierCard from '@/components/PricingTierCard';
import { PRICING } from '@/lib/constants';

export const metadata: Metadata = {
  title: 'Pricing — AuditCompliance.cloud',
  description:
    'Subscription compliance-as-a-service for SMBs. Continuous SOC2, GDPR, HIPAA, ISO 27001, and NIST AI RMF auditing from $499/month.',
};

export default function PricingPage() {
  return (
    <div className="min-h-screen">
      <Header />

      <section className="pt-28 pb-16 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <span className="text-blue-400 text-sm font-semibold mb-4 block">Pricing</span>
          <h1 className="text-4xl md:text-5xl font-bold mb-6">
            Compliance as a Service, monthly.
          </h1>
          <p className="text-lg text-gray-400 max-w-2xl mx-auto">
            Stop paying $20k+ for a one-time audit. Get continuous, automated compliance with
            auditor-ready reports — starting at $499/month.
          </p>
        </div>
      </section>

      <section className="pb-24 px-6">
        <div className="max-w-6xl mx-auto grid md:grid-cols-3 gap-6">
          {PRICING.map((tier) => (
            <PricingTierCard key={tier.name} tier={tier} />
          ))}
        </div>
      </section>

      <section className="pb-24 bg-slate-950">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <Card className="glass">
            <Title className="text-2xl mb-4">Need something custom?</Title>
            <Text className="text-gray-400 mb-6">
              On-prem deployments, custom agent identity, white-label reporting, and dedicated
              auditor coordination. We build around your stack.
            </Text>
            <a
              href="/contact"
              className="inline-block text-sm font-medium bg-blue-600 hover:bg-blue-500 text-white px-6 py-3 rounded-lg transition-colors"
            >
              Contact sales
            </a>
          </Card>
        </div>
      </section>

      <Footer />
    </div>
  );
}