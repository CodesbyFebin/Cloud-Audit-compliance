'use client';

import { useEffect } from 'react';
import { Button, Title, Text } from '@tremor/react';

interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function Error({ error, reset }: ErrorProps) {
  useEffect(() => {
    // Log to your error tracker in production
    console.error('Boundary error:', error);
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center px-6">
      <div className="text-center max-w-md">
        <Title className="text-3xl mb-2">Something went wrong</Title>
        <Text className="text-gray-400 mb-6">
          {error.message || 'An unexpected error occurred. Please try again.'}
        </Text>
        <Button color="blue" size="lg" onClick={() => reset()}>
          Try again
        </Button>
      </div>
    </div>
  );
}