import { z } from 'zod';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');
const isoDateTime = z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Expected an ISO 8601 timestamp');
const shortText = (max) => z.string().trim().max(max);
const uuid = z.string().uuid();

const optionalText = (max) =>
  z.union([shortText(max), z.literal(''), z.null()]).optional()
    .transform((v) => (v === '' || v === undefined ? null : v));

export const controlStatuses = ['passing', 'failing', 'in_progress', 'not_started'];
export const evidenceStatuses = ['verified', 'pending', 'expired', 'rejected'];
export const agentKinds = ['ai_agent', 'mcp_server', 'integration'];
export const riskLevels = ['low', 'medium', 'high', 'critical'];
export const agentStatuses = ['active', 'suspended', 'retired'];
export const leadStatuses = ['new', 'contacted', 'qualified', 'closed', 'spam'];
export const ugcTypes = ['review', 'question', 'case_study'];
export const ugcStatuses = ['pending', 'approved', 'rejected'];
export const incidentSeverities = ['minor', 'major', 'critical', 'maintenance'];
export const incidentStatuses = ['investigating', 'identified', 'monitoring', 'resolved'];

export const controlCreate = z.object({
  ref: optionalText(32),
  name: shortText(200).min(1, 'Control name is required'),
  description: optionalText(2000),
  framework: shortText(32).min(1, 'Framework is required'),
  owner: optionalText(120),
  status: z.enum(controlStatuses).default('not_started'),
  due_date: z.union([isoDate, z.literal(''), z.null()]).optional().transform((v) => (v ? v : null)),
});

export const evidenceCreate = z.object({
  control_id: z.union([uuid, z.literal(''), z.null()]).optional().transform((v) => (v ? v : null)),
  name: shortText(200).min(1, 'Evidence name is required'),
  type: optionalText(60),
  source: optionalText(200),
  status: z.enum(evidenceStatuses).default('pending'),
  collected_at: z.union([isoDateTime, z.literal(''), z.null()]).optional().transform((v) => (v ? v : null)),
  expires_at: z.union([isoDateTime, z.literal(''), z.null()]).optional().transform((v) => (v ? v : null)),
  url: z.union([z.string().url().max(500), z.literal(''), z.null()]).optional().transform((v) => (v ? v : null)),
  sha256: z.union([z.string().regex(/^[a-f0-9]{64}$/i), z.literal(''), z.null()]).optional().transform((v) => (v ? v : null)),
  notes: optionalText(2000),
});

export const agentCreate = z.object({
  name: shortText(200).min(1, 'Agent name is required'),
  kind: z.enum(agentKinds).default('ai_agent'),
  vendor: optionalText(120),
  owner: optionalText(120),
  risk: z.enum(riskLevels).default('medium'),
  status: z.enum(agentStatuses).default('active'),
  scopes: z.union([shortText(1000), z.array(shortText(80)).max(40), z.null()]).optional()
    .transform((v) => (Array.isArray(v) ? v.join(', ') : v || null)),
  last_seen_at: z.union([isoDateTime, z.literal(''), z.null()]).optional().transform((v) => (v ? v : null)),
  notes: optionalText(2000),
});

export const leadCreate = z.object({
  name: optionalText(120),
  email: z.string().trim().toLowerCase().email('A valid email address is required').max(200),
  company: optionalText(160),
  message: optionalText(4000),
  source: optionalText(60),
  // Honeypot: real users never fill this. Accepted here so the route can reject it politely.
  website: optionalText(200),
});

export const leadAdminPatch = z.object({
  name: optionalText(120),
  company: optionalText(160),
  message: optionalText(4000),
  status: z.enum(leadStatuses).optional(),
});

export const ugcCreate = z.object({
  name: optionalText(120),
  email: z.union([z.string().trim().toLowerCase().email(), z.literal(''), z.null()]).optional()
    .transform((v) => (v ? v : null)),
  type: z.enum(ugcTypes).default('review'),
  title: shortText(200).min(3, 'Title is required'),
  body: shortText(8000).min(20, 'Please write at least 20 characters'),
  rating: z.union([z.coerce.number().int().min(1).max(5), z.literal(''), z.null()]).optional()
    .transform((v) => (v === '' || v === null || v === undefined ? null : v)),
  website: optionalText(200),
});

export const ugcModerate = z.object({
  status: z.enum(ugcStatuses),
  moderated_by: optionalText(120),
});

export const incidentCreate = z.object({
  title: shortText(200).min(1, 'Incident title is required'),
  service: optionalText(120),
  severity: z.enum(incidentSeverities).default('minor'),
  status: z.enum(incidentStatuses).default('investigating'),
  summary: optionalText(4000),
  started_at: z.union([isoDateTime, z.literal(''), z.null()]).optional().transform((v) => (v ? v : null)),
  resolved_at: z.union([isoDateTime, z.literal(''), z.null()]).optional().transform((v) => (v ? v : null)),
});

export const settingsPatch = z.record(z.string().max(64), z.union([z.string().max(2000), z.number(), z.boolean(), z.null()]));

export const seoPatch = z.object({
  done: z.coerce.boolean().optional(),
  note: optionalText(500),
});

export const schemas = {
  controls: controlCreate,
  evidence: evidenceCreate,
  agents: agentCreate,
  leads: leadCreate,
  ugc_submissions: ugcCreate,
  incidents: incidentCreate,
};

export const patchSchemas = {
  controls: controlCreate.partial(),
  evidence: evidenceCreate.partial(),
  agents: agentCreate.partial(),
  leads: leadAdminPatch,
  ugc_submissions: ugcCreate.partial(),
  incidents: incidentCreate.partial(),
};

/** Turn a ZodError into a flat list of field problems. */
export function zodDetails(err) {
  return err.issues.map((i) => ({ field: i.path.join('.') || '(body)', message: i.message }));
}
