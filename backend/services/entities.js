/**
 * Entity registry: one declarative definition per collection.
 * Everything (list, filter, sort, paginate, create, patch, delete, CSV export)
 * is derived from these definitions so behaviour stays consistent.
 */
export const entities = {
  controls: {
    table: 'controls',
    alias: 'c',
    from: 'controls c',
    label: 'Controls',
    idColumn: 'id',
    columns: ['ref', 'name', 'description', 'framework', 'owner', 'status', 'due_date'],
    select: `c.*, (
      SELECT COUNT(*) FROM evidence e WHERE e.control_id = c.id
    ) AS evidence_count`,
    search: ['name', 'ref', 'owner', 'description'],
    filters: { framework: 'framework', status: 'status', owner: 'owner', due_date: 'due_date' },
    sortable: {
      created_at: 'created_at', updated_at: 'updated_at', name: 'name', status: 'status',
      framework: 'framework', due_date: 'due_date', ref: 'ref', evidence_count: 'evidence_count',
    },
    defaultSort: '-updated_at',
    textSort: ['name', 'ref', 'owner', 'status', 'framework'],
    adminRead: true,
  },

  evidence: {
    table: 'evidence',
    alias: 'e',
    from: 'evidence e LEFT JOIN controls c ON c.id = e.control_id',
    label: 'Evidence',
    idColumn: 'id',
    columns: ['control_id', 'name', 'type', 'source', 'status', 'collected_at', 'expires_at', 'url', 'sha256', 'notes'],
    select: 'e.*, c.ref AS control_ref, c.name AS control_name, c.framework AS control_framework',
    search: ['name', 'source', 'type', 'notes'],
    filters: { status: 'status', control_id: 'control_id', type: 'type', source: 'source' },
    sortable: {
      created_at: 'created_at', updated_at: 'updated_at', name: 'name', status: 'status',
      collected_at: 'collected_at', expires_at: 'expires_at',
    },
    defaultSort: '-created_at',
    textSort: ['name', 'status', 'type', 'source'],
    adminRead: true,
  },

  agents: {
    table: 'agents',
    alias: 'a',
    from: 'agents a',
    label: 'AI Agents & MCP',
    idColumn: 'id',
    columns: ['name', 'kind', 'vendor', 'owner', 'risk', 'status', 'scopes', 'last_seen_at', 'notes'],
    select: 'a.*',
    search: ['name', 'vendor', 'owner', 'scopes'],
    filters: { kind: 'kind', risk: 'risk', status: 'status', owner: 'owner' },
    sortable: {
      created_at: 'created_at', updated_at: 'updated_at', name: 'name', risk: 'risk',
      status: 'status', kind: 'kind', last_seen_at: 'last_seen_at',
    },
    defaultSort: '-updated_at',
    textSort: ['name', 'status', 'kind', 'risk', 'owner'],
    adminRead: true,
  },

  leads: {
    table: 'leads',
    alias: 'l',
    from: 'leads l',
    label: 'Leads',
    idColumn: 'id',
    columns: ['name', 'email', 'company', 'message', 'source', 'status', 'ip_hash', 'user_agent'],
    select: 'l.*',
    search: ['name', 'email', 'company', 'message'],
    filters: { status: 'status', source: 'source' },
    sortable: { created_at: 'created_at', updated_at: 'updated_at', name: 'name', status: 'status', email: 'email' },
    defaultSort: '-created_at',
    textSort: ['name', 'status', 'email'],
    adminRead: true,
    publicCreate: true,
  },

  ugc_submissions: {
    table: 'ugc_submissions',
    alias: 'u',
    from: 'ugc_submissions u',
    label: 'UGC Submissions',
    idColumn: 'id',
    columns: ['name', 'email', 'type', 'title', 'body', 'rating', 'status', 'ip_hash', 'user_agent'],
    select: 'u.*',
    search: ['title', 'body', 'name'],
    filters: { status: 'status', type: 'type' },
    sortable: { created_at: 'created_at', updated_at: 'updated_at', status: 'status', type: 'type', rating: 'rating' },
    defaultSort: '-created_at',
    textSort: ['status', 'type'],
    adminRead: true,
    publicCreate: true,
  },

  incidents: {
    table: 'incidents',
    alias: 'i',
    from: 'incidents i',
    label: 'Status & Incidents',
    idColumn: 'id',
    columns: ['title', 'service', 'severity', 'status', 'summary', 'started_at', 'resolved_at'],
    select: 'i.*',
    search: ['title', 'service', 'summary'],
    filters: { status: 'status', severity: 'severity', service: 'service' },
    sortable: {
      created_at: 'created_at', updated_at: 'updated_at', status: 'status',
      severity: 'severity', started_at: 'started_at',
    },
    defaultSort: '-created_at',
    textSort: ['status', 'severity', 'service'],
    adminRead: true,
  },
};

export const entityNames = Object.keys(entities);

export function getEntity(name) {
  return entities[name] || null;
}
