import type { Metadata } from 'next';
import { Card, Title, Text } from '@tremor/react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ContactForm from '@/components/ContactForm';

export const metadata: Metadata = {
  title: 'Contact — AuditCompliance.cloud',
  description:
    'Talk to the AuditCompliance.cloud team. Get a demo, start a free audit, or discuss on-prem and white-label deployments.',
};

export default function ContactPage() {
  return (
    <div className="min-h-screen">
      <Header />

      <section className="pt-28 pb-16 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <span className="text-blue-400 text-sm font-semibold mb-4 block">Contact</span>
          <h1 className="text-4xl md:text-5xl font-bold mb-6">
            Start your free audit today
          </h1>
          <p className="text-lg text-gray-400 max-w-2xl mx-auto">
            No credit card required. We respond within one business day.
          </p>
        </div>
      </section>

      <section className="pb-24 px-6">
        <div className="max-w-2xl mx-auto">
          <Card className="glass">
            <ContactForm />
          </Card>
        </div>
      </section>

      <Footer />
    </div>
  );
}