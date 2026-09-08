'use client';

import { useState } from 'react';
import { Button, TextInput, Text } from '@tremor/react';

export default function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    // Demo-only: no real auth wired yet. Replace with real provider.
    window.setTimeout(() => setLoading(false), 1200);
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <Text className="text-sm text-gray-400 mb-1">Work Email</Text>
        <TextInput
          type="email"
          required
          placeholder="you@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="bg-slate-800 border-gray-700"
        />
      </div>
      <div>
        <Text className="text-sm text-gray-400 mb-1">Password</Text>
        <TextInput
          type="password"
          required
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="bg-slate-800 border-gray-700"
        />
      </div>
      <Button type="submit" color="blue" size="lg" loading={loading} className="w-full">
        {loading ? 'Signing in...' : 'Sign in'}
      </Button>
      <div className="flex items-center justify-between text-xs">
        <a href="/forgot-password" className="text-blue-400 hover:text-blue-300">Forgot password?</a>
        <a href="/pricing" className="text-gray-400 hover:text-white">Create account</a>
      </div>
    </form>
  );
}