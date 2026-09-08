'use client';

import { useState } from 'react';
import { Button, Card, Title, Text, Badge, Metric } from '@tremor/react';
import { runFreeAudit, formatScore, statusColor } from '@/lib/api';
import type { AuditFormInput, AuditResponse, FrameworkStatusEntry } from '@/lib/types';

interface AuditFormProps {
  eyebrow?: string;
  title: string;
  subtitle: string;
  submitLabel?: string;
}

export default function AuditForm({ eyebrow, title, subtitle, submitLabel }: AuditFormProps) {
  const [formData, setFormData] = useState<AuditFormInput>({
    company_name: '',
    email: '',
  });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AuditResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const data = await runFreeAudit(formData);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to run audit. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="glass max-w-2xl mx-auto">
      <div className="mb-4">
        {eyebrow && (
          <span className="text-blue-400 text-sm font-semibold mb-2 block">{eyebrow}</span>
        )}
        <Title className="text-lg">{title}</Title>
        <Text className="text-gray-400 mt-2">{subtitle}</Text>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <Text className="text-sm text-gray-400 mb-1">Company Name</Text>
            <input
              required
              type="text"
              placeholder="Acme Corp"
              value={formData.company_name}
              onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
              className="w-full bg-slate-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <Text className="text-sm text-gray-400 mb-1">Work Email</Text>
            <input
              required
              type="email"
              placeholder="you@company.com"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full bg-slate-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div>
          <Text className="text-sm text-gray-400 mb-1">Slack Workspace (optional)</Text>
          <input
            type="text"
            placeholder="slack.com/company"
            value={formData.slack_token ?? ''}
            onChange={(e) => setFormData({ ...formData, slack_token: e.target.value })}
            className="w-full bg-slate-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <Text className="text-xs text-gray-500 mt-1">We scan only the channels you select (read-only)</Text>
        </div>

        <div>
          <Text className="text-sm text-gray-400 mb-1">GitHub Repo (optional)</Text>
          <input
            type="text"
            placeholder="github.com/company/repo"
            value={formData.github_repo ?? ''}
            onChange={(e) => setFormData({ ...formData, github_repo: e.target.value })}
            className="w-full bg-slate-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <Button
          type="submit"
          color="blue"
          size="lg"
          loading={loading}
          className="w-full"
        >
          {loading ? 'Running Free Audit...' : (submitLabel ?? 'Start Free 24-Hour Audit')}
        </Button>
      </form>

      {error && (
        <div className="mt-6 p-4 bg-red-500/10 border border-red-500/20 rounded-lg">
          <Text className="text-sm text-red-300">{error}</Text>
        </div>
      )}

      {result && result.data && (
        <div className="mt-6 p-4 bg-gray-800/50 rounded-lg space-y-5">
          <div className="flex items-center gap-2">
            <Badge color="emerald" size="sm">Completed</Badge>
            <Text className="text-xs text-gray-500">Run ID: {result.data.run_id}</Text>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="text-center">
              <Metric className="text-emerald-400">{formatScore(result.data.compliance_score)}</Metric>
              <Text className="text-xs text-gray-500">Compliance Score</Text>
            </div>
            <div className="text-center">
              <Metric className="text-red-400">{result.data.violations_found}</Metric>
              <Text className="text-xs text-gray-500">Violations Found</Text>
            </div>
          </div>

          <div>
            <Text className="text-xs text-gray-400 mb-2">Framework Status</Text>
            <div className="flex flex-wrap gap-2">
              {result.data.framework_status.map((f: FrameworkStatusEntry) => (
                <Badge key={f.framework} color={statusColor(f.status)} size="sm">
                  {f.framework}: {f.score}
                </Badge>
              ))}
            </div>
          </div>

          {result.data.report_url && (
            <a
              href={result.data.report_url}
              className="inline-block text-sm font-medium text-blue-400 hover:text-blue-300"
            >
              Download auditor-ready report (PDF) →
            </a>
          )}
        </div>
      )}

      <Text className="text-xs text-gray-600 mt-6">
        By submitting, you agree to our Terms of Service. We never store your data.
      </Text>
    </Card>
  );
}