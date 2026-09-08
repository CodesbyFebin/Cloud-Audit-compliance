import { Card, Title, Text, Badge } from '@tremor/react';
import type { EvidenceLedgerEntry } from '@/lib/types';

interface EvidenceCardProps {
  entry: EvidenceLedgerEntry;
}

const statusConfig: Record<EvidenceLedgerEntry['status'], { color: any; label: string }> = {
  pass: { color: 'emerald', label: 'PASS' },
  warning: { color: 'amber', label: 'WARNING' },
  fail: { color: 'red', label: 'FAIL' },
  pending: { color: 'amber', label: 'PENDING' },
};

export default function EvidenceCard({ entry }: EvidenceCardProps) {
  const cfg = statusConfig[entry.status];
  return (
    <Card className="glass hover:border-blue-500/30 transition-colors">
      <div className="flex items-start justify-between mb-3">
        <div>
          <Badge color="blue" size="sm">{entry.framework}</Badge>
          <Text className="text-xs text-gray-500 mt-1">Control {entry.control}</Text>
        </div>
        <Badge color={cfg.color} size="sm">
          {cfg.label}
        </Badge>
      </div>
      <Title className="text-base mb-2">{entry.agent}</Title>
      <Text className="text-sm text-gray-300 mb-3 line-clamp-2">{entry.summary}</Text>
      <div className="flex items-center justify-between text-xs">
        <Text className="text-gray-500 font-mono">hash: {entry.evidence_hash}</Text>
        <Text className="text-gray-600">{new Date(entry.timestamp).toLocaleDateString()}</Text>
      </div>
    </Card>
  );
}