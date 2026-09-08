import { Card, Text } from '@tremor/react';

interface StatCardProps {
  value: string;
  label: string;
  tint?: 'blue' | 'emerald' | 'amber' | 'red' | 'gray';
}

const tintMap: Record<NonNullable<StatCardProps['tint']>, string> = {
  blue: 'text-blue-400',
  emerald: 'text-emerald-400',
  amber: 'text-amber-400',
  red: 'text-red-400',
  gray: 'text-gray-400',
};

export default function StatCard({ value, label, tint = 'gray' }: StatCardProps) {
  return (
    <Card className="glass text-center">
      <Text className={`text-2xl font-bold ${tintMap[tint]}`}>{value}</Text>
      <Text className="text-xs text-gray-500 mt-1">{label}</Text>
    </Card>
  );
}