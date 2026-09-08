import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Not Found — AuditCompliance.cloud',
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center px-6">
      <div className="text-center max-w-md">
        <h1 className="text-6xl font-bold text-blue-500">404</h1>
        <h2 className="text-2xl font-bold mt-4 mb-2">Page not found</h2>
        <p className="text-gray-400 mb-6">
          The page you requested doesn't exist or has been moved.
        </p>
        <a
          href="/"
          className="inline-block text-sm font-medium bg-blue-600 hover:bg-blue-500 text-white px-6 py-3 rounded-lg transition-colors"
        >
          Back to home
        </a>
      </div>
    </div>
  );
}