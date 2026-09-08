import type { Metadata } from 'next';
import { Card, Title, Text, Button, TextInput } from '@tremor/react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import LoginForm from '@/components/LoginForm';

export const metadata: Metadata = {
  title: 'Sign in — AuditCompliance.cloud',
  description: 'Sign in to app.auditcompliance.cloud to run continuous compliance missions.',
};

export default function LoginPage() {
  return (
    <div className="min-h-screen">
      <Header />
      <section className="pt-28 pb-24 px-6">
        <div className="max-w-md mx-auto">
          <Card className="glass">
            <div className="text-center mb-6">
              <Title className="text-2xl">Sign in to your account</Title>
              <Text className="text-gray-400 mt-2">Access Mission Control and your evidence ledger.</Text>
            </div>
            <LoginForm />
            <Text className="text-xs text-gray-500 mt-6 text-center">
              SSO (SAML/OIDC) and MFA available for Enterprise plans.
            </Text>
          </Card>
        </div>
      </section>
      <Footer />
    </div>
  );
}