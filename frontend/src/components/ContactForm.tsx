'use client';

import { useState } from 'react';
import { Button, Text } from '@tremor/react';

export default function ContactForm() {
  const [sent, setSent] = useState(false);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSent(true);
  };

  if (sent) {
    return (
      <div className="text-center py-8">
        <div className="text-4xl mb-3">✓</div>
        <Text className="text-lg font-medium">Thanks! We'll be in touch within one business day.</Text>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm text-gray-400 mb-1">Company Name</label>
          <input
            required
            type="text"
            className="w-full bg-slate-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm text-gray-400 mb-1">Work Email</label>
          <input
            required
            type="email"
            className="w-full bg-slate-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>
      <div>
        <label className="block text-sm text-gray-400 mb-1">Message</label>
        <textarea
          rows={4}
          placeholder="Tell us about your compliance goals..."
          className="w-full bg-slate-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>
      <Button type="submit" color="blue" size="lg" className="w-full">
        Send message
      </Button>
    </form>
  );
}