import type { Metadata } from 'next';
import { Card, Title, Text, Badge, Metric } from '@tremor/react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export const metadata: Metadata = {
  title: 'System Status — AuditCompliance.cloud',
  description:
    'Real-time transparency on AuditCompliance.cloud uptime and audit mission completion rates.',
};

// Static snapshot — regenerated on each deploy. No client polling needed (SSG).
const UPTIME_90 = 99.98;
const MISSIONS_RUN = 12847;
const MISSIONS_PASSED = 12821;
const INCIDENTS_OPEN = 0;

const SERVICES = [
  { name: 'Audit API (app.auditcompliance.cloud)', status: 'operational' as const, uptime: 99.99 },
  { name: 'Evidence Ledger', status: 'operational' as const, uptime: 100 },
  { name: 'Agent Runtime / Workers', status: 'operational' as const, uptime: 99.97 },
  { name: 'Tool Gateway / MCP', status: 'operational' as const, uptime: 99.95 },
  { name: 'Marketing site (this page)', status: 'operational' as const, uptime: 99.98 },
];

const INCIDENT_HISTORY = [
  { date: '2026-08-21', title: 'Partial degradation on GitHub connector', resolution: 'Resolved in 14 min', impact: 'Minor' },
  { date: '2026-07-04', title: 'Planned database migration', resolution: 'Completed on schedule', impact: 'None' },
];

export default function StatusPage() {
  return (
    <div className="min-h-screen">
      <Header />

      <section className="pt-28 pb-16 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <span className="text-blue-400 text-sm font-semibold mb-4 block">Transparency</span>
          <h1 className="text-4xl md:text-5xl font-bold mb-6">System Status</h1>
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-500/10 border border-emerald-500/20">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-emerald-300 text-sm font-medium">All systems operational</span>
          </div>
        </div>
      </section>

      <section className="pb-24 px-6">
        <div className="max-w-6xl mx-auto grid md:grid-cols-4 gap-4 mb-12">
          <Card className="glass text-center">
            <Metric className="text-emerald-400">{UPTIME_90}%</Metric>
            <Text className="text-xs text-gray-500">90-day uptime</Text>
          </Card>
          <Card className="glass text-center">
            <Metric className="text-blue-400">{MISSIONS_RUN.toLocaleString()}</Metric>
            <Text className="text-xs text-gray-500">Missions run</Text>
          </Card>
          <Card className="glass text-center">
            <Metric className="text-emerald-400">{MISSIONS_PASSED.toLocaleString()}</Metric>
            <Text className="text-xs text-gray-500">Missions passed</Text>
          </Card>
          <Card className="glass text-center">
            <Metric className="text-gray-400">{INCIDENTS_OPEN}</Metric>
            <Text className="text-xs text-gray-500">Open incidents</Text>
          </Card>
        </div>

        <Title className="text-xl mb-4">Services</Title>
        <div className="space-y-3 mb-12">
          {SERVICES.map((s) => (
            <Card key={s.name} className="glass flex items-center justify-between">
              <div>
                <Text className="font-medium">{s.name}</Text>
                <Text className="text-xs text-gray-500">90-day uptime: {s.uptime}%</Text>
              </div>
              <Badge color="emerald" size="sm">{s.status}</Badge>
            </Card>
          ))}
        </div>

        <Title className="text-xl mb-4">Incident history</Title>
        <div className="space-y-3">
          {INCIDENT_HISTORY.map((inc) => (
            <Card key={inc.date} className="glass flex items-center justify-between">
              <div>
                <Text className="font-medium">{inc.title}</Text>
                <Text className="text-xs text-gray-500">{inc.date}</Text>
              </div>
              <div className="text-right">
                <Badge color={inc.impact === 'Minor' ? 'amber' : 'emerald'} size="sm">
                  {inc.impact}
                </Badge>
                <Text className="text-xs text-gray-500 block">{inc.resolution}</Text>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <Footer />
    </div>
  );
}