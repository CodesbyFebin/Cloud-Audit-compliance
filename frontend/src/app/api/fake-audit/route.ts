/**
 * Free 24-Hour Compliance Audit endpoint (App Router).
 *
 * Migrated from the Pages Router (`src/pages/api/fake-audit.ts`).
 * Simulates the backend FastAPI audit pipeline for the marketing site.
 */

import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';

import type {
  AuditResponse,
  AuditFormInput,
  ComplianceFramework,
  FrameworkStatusEntry,
} from '@/lib/types';

type FrameworkStatus = 'ready' | 'warning' | 'critical';

function simulateAudit(input: AuditFormInput): AuditResponse {
  const runId = uuidv4();

  // Simulate realistic findings based on input
  let violations = 0;
  let critical = 0;

  if (input.slack_token) violations += 3;
  if (input.github_repo) violations += 5;
  if (input.aws_role) violations += 2;

  violations += Math.floor(Math.random() * 10);
  critical = Math.floor(violations * 0.3);

  const score = Math.max(0, 100 - violations * 2 - critical * 5);

  const frameworks: FrameworkStatusEntry[] = [
    { framework: 'SOC2', status: score > 80 ? 'ready' : score > 60 ? 'warning' : 'critical', score },
    { framework: 'GDPR', status: 'warning', score: score - 5 },
    { framework: 'HIPAA', status: 'ready', score: score + 5 },
    { framework: 'ISO27001', status: 'ready', score: score + 2 },
    { framework: 'NIST_AI_RMF', status: score > 75 ? 'ready' : 'warning', score: score + 3 },
  ];

  return {
    status: 'success',
    message: 'Free 24-hour audit completed successfully',
    data: {
      run_id: runId,
      compliance_score: score,
      violations_found: violations,
      critical_violations: critical,
      framework_status: frameworks,
      evidence_available: true,
      report_url: `/reports/${runId}.pdf`,
    },
  };
}

export async function POST(req: NextRequest) {
  let input: AuditFormInput;
  try {
    input = (await req.json()) as AuditFormInput;
  } catch {
    return NextResponse.json(
      { status: 'error', message: 'Invalid JSON body' } satisfies AuditResponse,
      { status: 400 },
    );
  }

  const { company_name, email } = input ?? {};
  if (!company_name || !email) {
    return NextResponse.json(
      { status: 'error', message: 'Company name and email are required' } satisfies AuditResponse,
      { status: 400 },
    );
  }

  // Simulate API delay for realism
  await new Promise((resolve) => setTimeout(resolve, 1500 + Math.random() * 1000));

  const result = simulateAudit(input);

  return NextResponse.json(result, {
    status: 200,
    headers: {
      'Cache-Control': 'no-store, max-age=0',
      'X-Generated-By': 'AuditCompliance.ai',
    },
  });
}

export async function GET() {
  return NextResponse.json(
    { status: 'error', message: 'Method not allowed. Use POST.' } satisfies AuditResponse,
    { status: 405, headers: { Allow: 'POST' } },
  );
}