import type { Metadata } from 'next';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export const metadata: Metadata = {
  title: 'Privacy Policy — AuditCompliance.cloud',
  robots: { index: false, follow: false },
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen">
      <Header />
      <main className="max-w-3xl mx-auto px-6 py-24">
        <h1 className="text-4xl font-bold mb-4">Privacy Policy</h1>
        <p className="text-gray-400 mb-8">Last updated: 2026-09-08</p>

        <div className="space-y-6 text-gray-300 leading-relaxed">
          <p>
            <strong>AuditCompliance.cloud</strong> (&ldquo;we&rdquo;, &ldquo;our&rdquo;) operates the
            compliance-as-a-service platform at auditcompliance.cloud. This Privacy Policy describes
            how we handle information when you use our website, our API, and our audit platform.
          </p>

          <div>
            <h2 className="text-xl font-bold text-white mt-6 mb-2">2. Zero-Data-Retention Architecture</h2>
            <p>
              Our ingestion pipeline is designed for zero data retention:
            </p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>Raw payloads are hashed for deduplication, then discarded.</li>
              <li>We store only structured findings (violation type, severity, framework clauses, confidence).</li>
              <li>We never store raw customer text, credentials, or secrets.</li>
            </ul>
          </div>

          <div>
            <h2 className="text-xl font-bold text-white mt-6 mb-2">3. Information We Collect</h2>
            <ul className="list-disc pl-6 space-y-1">
              <li><strong>Audit submissions</strong>: company name, work email, optional Slack/GitHub/AWS identifiers.</li>
              <li><strong>Automated data</strong>: IP address, browser type, pages visited, and error logs.</li>
              <li><strong>Account data</strong>: when you create an account, we store the credentials and organization metadata needed to run your compliance missions.</li>
            </ul>
          </div>

          <div>
            <h2 className="text-xl font-bold text-white mt-6 mb-2">4. How We Use Information</h2>
            <ul className="list-disc pl-6 space-y-1">
              <li>To run your compliance audits and deliver auditor-ready reports.</li>
              <li>To provide customer support and status updates.</li>
              <li>To improve the platform, fix bugs, and detect abuse.</li>
              <li>To send marketing communications only with your consent (you can opt out anytime).</li>
            </ul>
          </div>

          <div>
            <h2 className="text-xl font-bold text-white mt-6 mb-2">5. Sharing and Security</h2>
            <p>
              We do not sell your personal information. We share data only with subprocessors bound by
              confidentiality agreements, and only to the extent necessary to operate the service.
              All data in transit is TLS-encrypted; data at rest is AES-256 encrypted.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-bold text-white mt-6 mb-2">6. Your Rights</h2>
            <p>
              You have the right to access, correct, delete, or port your personal data. To exercise
              these rights, email privacy@auditcompliance.cloud.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-bold text-white mt-6 mb-2">7. Contact</h2>
            <p>For privacy questions, contact privacy@auditcompliance.cloud.</p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}