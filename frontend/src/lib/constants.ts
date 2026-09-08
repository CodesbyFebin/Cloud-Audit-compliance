/**
 * Brand constants, pricing, and framework catalog.
 * Single source of truth for the marketing site.
 */

import type { ComplianceFramework, PricingTier } from './types';

export const SITE = {
  name: 'AuditCompliance.cloud',
  tagline: 'Zero-Trust AI Compliance',
  domain: 'auditcompliance.cloud',
  docsDomain: 'agentswarm.in',
  year: 2026,
} as const;

export const NAV = [
  { label: 'Home', href: '/' },
  { label: 'Frameworks', href: '/#frameworks' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'Evidence Gallery', href: '/evidence-gallery' },
  { label: 'Status', href: '/status' },
  { label: 'Docs', href: '/docs' },
  { label: 'Contact', href: '/contact' },
] as const;

export const FRAMEWORKS: {
  id: ComplianceFramework;
  name: string;
  short: string;
  mandatoryFor: string;
  description: string;
}[] = [
  {
    id: 'SOC2',
    name: 'SOC 2 Type II',
    short: 'SOC2',
    mandatoryFor: 'B2B SaaS sales',
    description:
      'Trust Services Criteria coverage for security, availability, processing integrity, and confidentiality.',
  },
  {
    id: 'GDPR',
    name: 'GDPR / CCPA',
    short: 'GDPR',
    mandatoryFor: 'Any data handling of EU/CA residents',
    description:
      'Data subject rights, lawful basis, DPO reviews, and cross-border transfer controls.',
  },
  {
    id: 'HIPAA',
    name: 'HIPAA',
    short: 'HIPAA',
    mandatoryFor: 'Healthcare & healthtech',
    description:
      'Protected Health Information safeguards, BAAs, and risk analysis under the Security Rule.',
  },
  {
    id: 'ISO27001',
    name: 'ISO 27001',
    short: 'ISO27001',
    mandatoryFor: 'Enterprise vendor contracts',
    description:
      'Information security management system (ISMS) with continuous improvement cycles.',
  },
  {
    id: 'NIST_AI_RMF',
    name: 'NIST AI RMF',
    short: 'NIST_AI_RMF',
    mandatoryFor: 'AI / LLM deployments',
    description:
      'Govern, measure, and manage AI risk with the NIST AI Risk Management Framework 1.0.',
  },
];

export const PRICING: PricingTier[] = [
  {
    name: 'Compliance Starter',
    price: 499,
    billed: 'monthly',
    description: 'For startups and small SaaS companies ($50k - $500k ARR).',
    frameworks: ['SOC2', 'GDPR'],
    features: [
      'One mandatory framework (SOC 2 Type II or GDPR)',
      'Continuous 24/7 evidence collection',
      'Automated auditor-ready PDF report',
      'Basic AI cybersecurity scan of public assets',
      'Basic LLM prompt-injection testing',
      'Email support',
    ],
    cta: 'Start Free Trial',
  },
  {
    name: 'Enterprise Guardian',
    price: 1499,
    billed: 'monthly',
    highlighted: true,
    description: 'For scaling SaaS, Fintech, and Healthtech ($500k - $5M ARR).',
    frameworks: ['SOC2', 'ISO27001', 'HIPAA'],
    features: [
      'Everything in Starter',
      'Multi-standard compliance coverage',
      'Agent identity management & authorization checks',
      'Deep LLM endpoint scanning + model-drift detection',
      'Automated 3rd-party vendor risk monitoring',
      'One human expert review before report delivery',
      'Priority Slack support',
    ],
    cta: 'Start Free Trial',
  },
  {
    name: 'AI Sovereign',
    price: 4999,
    billed: 'monthly',
    description: 'For large organizations and AI-native companies.',
    frameworks: ['SOC2', 'ISO27001', 'HIPAA', 'NIST_AI_RMF'],
    features: [
      'Everything in Enterprise Guardian',
      'Full NIST AI RMF automation & governance reporting',
      'Fine-grained custom agent identity & permissions',
      'On-prem / private-VPC audit engine option',
      'Dedicated account manager',
      'White-glove external auditor prep & coordination',
    ],
    cta: 'Contact Sales',
  },
];

export const STATS = [
  { value: '24/7', label: 'Continuous monitoring' },
  { value: '< 5 min', label: 'Report generation time' },
  { value: '5', label: 'Compliance frameworks' },
  { value: 'SHA-256', label: 'Immutable evidence ledger' },
] as const;

export const AUDIT_API_PATH = '/api/fake-audit';