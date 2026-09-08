import { Card, Title, Text, Button, Badge } from '@tremor/react';
import type { PricingTier } from '@/lib/types';

interface PricingTierCardProps {
  tier: PricingTier;
}

export default function PricingTierCard({ tier }: PricingTierCardProps) {
  return (
    <Card
      className={`relative flex flex-col h-full ${
        tier.highlighted
          ? 'border-blue-500/60 bg-blue-500/5'
          : 'glass'
      }`}
    >
      {tier.highlighted && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
          <Badge color="blue" size="sm">
            Most popular
          </Badge>
        </div>
      )}

      <div className="mb-4">
        <Title className="text-lg">{tier.name}</Title>
        <Text className="text-sm text-gray-400 mt-1">{tier.description}</Text>
      </div>

      <div className="mb-6">
        <span className="text-4xl font-bold">${tier.price.toLocaleString()}</span>
        <Text className="text-sm text-gray-500">/{tier.billed === 'monthly' ? 'month' : 'year'}</Text>
      </div>

      <div className="mb-5">
        <Text className="text-xs text-gray-400 mb-2">Frameworks covered</Text>
        <div className="flex flex-wrap gap-1">
          {tier.frameworks.map((f) => (
            <Badge key={f} color="gray" size="sm">
              {f}
            </Badge>
          ))}
        </div>
      </div>

      <ul className="space-y-3 mb-6 flex-1">
        {tier.features.map((feature) => (
          <li key={feature} className="flex items-start gap-2 text-sm">
            <svg
              className="w-4 h-4 text-emerald-400 mt-0.5 flex-shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <Text className="text-gray-300">{feature}</Text>
          </li>
        ))}
      </ul>

      <Button
        color={tier.highlighted ? 'blue' : 'gray'}
        variant={tier.highlighted ? 'primary' : 'secondary'}
        className="w-full"
      >
        {tier.cta}
      </Button>
    </Card>
  );
}