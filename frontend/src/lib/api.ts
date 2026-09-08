/**
 * Thin fetch wrapper around the App Router audit route handler.
 * Works identically in both server components and client components.
 */

import type { AuditFormInput, AuditResponse } from './types';

export async function runFreeAudit(
  input: AuditFormInput,
  signal?: AbortSignal,
): Promise<AuditResponse> {
  const res = await fetch('/api/fake-audit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    signal,
    // This endpoint writes audit results — never cache it.
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`Audit request failed with status ${res.status}`);
  }
  return (await res.json()) as AuditResponse;
}

export function formatScore(score: number): string {
  return Math.max(0, Math.min(100, score)).toFixed(0);
}

export function statusColor(status: 'ready' | 'warning' | 'critical'): string {
  switch (status) {
    case 'ready':
      return 'emerald';
    case 'warning':
      return 'amber';
    case 'critical':
      return 'red';
  }
}

export function severityColor(severity: string): string {
  switch (severity) {
    case 'CRITICAL':
      return 'red';
    case 'HIGH':
      return 'orange';
    case 'MEDIUM':
      return 'yellow';
    case 'LOW':
      return 'blue';
    default:
      return 'gray';
  }
}