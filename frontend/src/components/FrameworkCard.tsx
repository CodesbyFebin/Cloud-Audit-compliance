import { Card, Title, Text, Badge } from '@tremor/react';
import type { FrameworkCatalogEntry } from '@/lib/types';

interface FrameworkCardProps {
  framework: FrameworkCatalogEntry;
}

export default function FrameworkCard({ framework }: FrameworkCardProps) {
  return (
    <Card className="glass hover:border-blue-500/40 transition-colors">
      <div className="flex items-start justify-between mb-3">
        <Badge color="blue" size="sm">
          {framework.short}
        </Badge>
        <Text className="text-xs text-gray-500">{framework.mandatoryFor}</Text>
      </div>
      <Title className="text-lg mb-2">{framework.name}</Title>
      <Text className="text-sm text-gray-400">{framework.description}</Text>
    </Card>
  );
}