/**
 * Shared domain types for AuditCompliance.cloud marketing + audit surface.
 * Mirrors the FastAPI contracts in backend/app/models.py.
 */

export type ComplianceFramework = 'SOC2' | 'GDPR' | 'HIPAA' | 'ISO27001' | 'NIST_AI_RMF';

export type FrameworkStatus = 'ready' | 'warning' | 'critical';

export type ViolationSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export type ViolationType =
  | 'PII_LEAK'
  | 'CREDENTIAL_LEAK'
  | 'SHADOW_AI'
  | 'PROPRIETARY_IP'
  | 'SENSITIVE_DATA';

export interface FrameworkStatusEntry {
  framework: ComplianceFramework;
  status: FrameworkStatus;
  score: number;
}

export interface AuditResultData {
  run_id: string;
  compliance_score: number;
  violations_found: number;
  critical_violations: number;
  framework_status: FrameworkStatusEntry[];
  evidence_available: boolean;
  report_url?: string;
}

export interface AuditResponse {
  status: 'success' | 'error';
  message: string;
  data?: AuditResultData;
}

export interface AuditFormInput {
  company_name: string;
  email: string;
  slack_token?: string;
  github_repo?: string;
  aws_role?: string;
}

export interface Violation {
  id: string;
  violation_type: ViolationType;
  severity: ViolationSeverity;
  evidence_snippet: string;
  implicated_framework_clauses: string[];
  recommended_action: string;
  confidence_score?: number;
  timestamp: string;
  is_resolved?: boolean;
}

export interface PricingTier {
  name: string;
  price: number;
  billed: 'monthly' | 'annual';
  description: string;
  highlighted?: boolean;
  frameworks: string[];
  features: string[];
  cta: string;
}

export interface FrameworkCatalogEntry {
  id: ComplianceFramework;
  name: string;
  short: string;
  mandatoryFor: string;
  description: string;
}

export interface EvidenceLedgerEntry {
  id: string;
  framework: ComplianceFramework;
  control: string;
  status: 'pass' | 'fail' | 'warning' | 'pending';
  evidence_hash: string;
  timestamp: string;
  agent: string;
  summary: string;
}