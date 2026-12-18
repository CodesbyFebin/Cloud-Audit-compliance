/* AuditCompliance Console - vanilla ES module, no build step, no inline script. */

const TOKEN_KEY = 'ac.admin.token';
const PAGE_SIZE = 25;

const state = {
  token: sessionStorage.getItem(TOKEN_KEY) || '',
  section: 'overview',
  frameworks: [],
  controls: [],
  list: {}, // per-section query state
  env: null,
};

/* ------------------------------------------------------------------ utils */

const $ = (sel, root = document) => root.querySelector(sel);
const el = (tag, props = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
};

const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function toast(message, kind = 'info', ms = 4200) {
  const node = el('div', { class: `toast ${kind}`, role: kind === 'error' ? 'alert' : 'status' }, message);
  $('#toasts').append(node);
  setTimeout(() => node.remove(), ms);
}

function fmtDate(value, withTime = false) {
  if (!value) return '—';
  const d = new Date(value.length <= 10 ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(d.getTime())) return String(value);
  const opts = { year: 'numeric', month: 'short', day: '2-digit' };
  if (withTime) Object.assign(opts, { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleDateString('en-IN', opts);
}

const pill = (value) => el('span', { class: `pill ${String(value || '').replace(/[^a-z_]/gi, '')}` }, String(value ?? '—').replace(/_/g, ' '));

/* -------------------------------------------------------------------- api */

async function api(path, { method = 'GET', body, raw = false } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(state.token ? { 'x-admin-token': state.token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });

  if (res.status === 401) {
    lockConsole('Your admin token was rejected. Unlock again.');
    throw new Error('Unauthorised');
  }
  if (raw) {
    if (!res.ok) throw new Error(`Export failed (${res.status})`);
    return res.blob();
  }
  const text = await res.text();
  let payload = null;
  try { payload = text ? JSON.parse(text) : null; } catch { /* non-JSON */ }
  if (!res.ok) {
    const detail = payload?.details?.map((d) => `${d.field}: ${d.message}`).join('; ');
    throw new Error(detail || payload?.message || `Request failed (${res.status})`);
  }
  return payload;
}

/* ------------------------------------------------------------------ login */

function showLogin() {
  $('#login-view').hidden = false;
  $('#app-view').hidden = true;
  $('#token').value = state.token || '';
  $('#token').focus();
}

function lockConsole(message) {
  state.token = '';
  sessionStorage.removeItem(TOKEN_KEY);
  showLogin();
  if (message) {
    const box = $('#login-error');
    box.textContent = message;
    box.hidden = false;
  }
}

async function unlock(token) {
  const res = await fetch('/api/admin/token/verify', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-admin-token': token },
    body: '{}',
  });
  if (!res.ok) throw new Error('That admin token was not accepted.');
  const data = await res.json();
  state.token = token;
  sessionStorage.setItem(TOKEN_KEY, token);
  $('#login-error').hidden = true;
  await startApp(data);
}

/* ------------------------------------------------------------------- nav */

const SECTIONS = [
  { key: 'overview', label: 'Overview' },
  { key: 'controls', label: 'Controls' },
  { key: 'evidence', label: 'Evidence vault' },
  { key: 'agents', label: 'AI agents & MCP' },
  { key: 'leads', label: 'Leads' },
  { key: 'ugc', label: 'UGC moderation' },
  { key: 'incidents', label: 'Status & incidents' },
  { key: 'frameworks', label: 'Frameworks' },
  { key: 'seo', label: 'SEO / AEO / GEO' },
  { key: 'audit', label: 'Audit log' },
  { key: 'settings', label: 'Settings' },
];

function renderNav() {
  const nav = $('#nav');
  nav.replaceChildren(...SECTIONS.map((s) =>
    el('button', {
      class: 'navbtn',
      type: 'button',
      role: 'tab',
      'aria-current': state.section === s.key ? 'page' : null,
      'data-section': s.key,
      onclick: () => go(s.key),
    }, s.label)));
}

function go(section) {
  state.section = section;
  renderNav();
  const meta = SECTIONS.find((s) => s.key === section);
  $('#page-title').textContent = meta?.label || section;
  $('#page-sub').textContent = '';
  render().catch((err) => toast(err.message, 'error'));
}

/* ---------------------------------------------------------------- helpers */

function pager(page, onChange) {
  const from = page.total === 0 ? 0 : page.offset + 1;
  const to = Math.min(page.offset + page.limit, page.total);
  return el('div', { class: 'pager' },
    el('span', {}, `${from}–${to} of ${page.total}`),
    el('button', {
      class: 'btn sm', type: 'button', disabled: page.offset === 0,
      onclick: () => onChange(Math.max(0, page.offset - page.limit)),
    }, 'Previous'),
    el('button', {
      class: 'btn sm', type: 'button', disabled: to >= page.total,
      onclick: () => onChange(page.offset + page.limit),
    }, 'Next'));
}

function table(columns, rows, rowKey = (r) => r.id) {
  if (!rows.length) return el('div', { class: 'empty' }, 'No records yet.');
  const head = el('tr', {}, ...columns.map((c) => el('th', { scope: 'col' }, c.label)));
  const body = rows.map((r) => el('tr', {},
    ...columns.map((c) => {
      const cell = el('td', { class: c.class || null });
      const v = c.render ? c.render(r) : r[c.key];
      if (v instanceof Node) cell.append(v);
      else cell.innerHTML = escapeHtml(v ?? '—');
      return cell;
    })));
  return el('div', { class: 'table-scroll' },
    el('table', {}, el('thead', {}, head), el('tbody', {}, ...body)));
}

function listState(key) {
  state.list[key] ||= { q: '', offset: 0, sort: '', filters: {} };
  return state.list[key];
}

/* --------------------------------------------------------------- overview */

async function renderOverview() {
  const { data } = await api('/overview');
  const c = data.counts;
  $('#page-sub').textContent = `${data.environment.env} · v${data.environment.version} · ${data.environment.authMode}`;
  $('#env-line').textContent = `${data.environment.env} · v${data.environment.version}`;

  const kpi = (label, value, foot, tone = '') =>
    el('div', { class: `kpi-card ${tone}` },
      el('div', { class: 'label' }, label),
      el('div', { class: 'value' }, String(value)),
      foot ? el('div', { class: 'foot' }, foot) : null);

  const frameworkRows = data.frameworks.map((f) => el('div', { style: 'margin-bottom:14px' },
    el('div', { style: 'display:flex;justify-content:space-between;gap:10px;margin-bottom:5px' },
      el('strong', {}, f.name),
      el('span', { class: 'muted' }, `${f.passing}/${f.controls} passing · ${f.readiness}%`)),
    el('div', { class: 'progress', role: 'progressbar', 'aria-valuenow': f.readiness, 'aria-valuemin': '0', 'aria-valuemax': '100' },
      el('span', { style: `width:${f.readiness}%` }))));

  const auditRows = data.recent_audit.map((a) => ({
    ...a,
    when: fmtDate(a.ts, true),
    who: a.actor,
  }));

  const content = el('div', {},
    el('div', { class: 'grid kpi' },
      kpi('Controls', c.controls, `${c.controls_passing} passing · ${c.controls_failing} failing`, c.controls_failing ? 'warn' : 'good'),
      kpi('Evidence', c.evidence, `${c.evidence_verified} verified · ${c.evidence_expired} expired`, c.evidence_expired ? 'warn' : ''),
      kpi('AI agents & MCP', c.agents, `${c.mcp_servers} MCP · ${c.agents_high_risk} high risk`, c.agents_high_risk ? 'warn' : ''),
      kpi('Open incidents', c.incidents_open, c.incidents_open ? 'Needs attention' : 'All clear', c.incidents_open ? 'bad' : 'good'),
      kpi('New leads', c.leads_new, `${c.leads} total`, ''),
      kpi('UGC pending', c.ugc_pending, `${c.ugc} total`, c.ugc_pending ? 'warn' : '')),

    el('div', { class: 'grid two', style: 'margin-top:16px' },
      el('section', { class: 'card' },
        el('h2', {}, 'Framework readiness ', el('span', { class: 'hint' }, '(controls passing / total)')),
        frameworkRows.length ? frameworkRows : el('div', { class: 'empty' }, 'No controls yet. Load demo data below or add a control.')),
      el('section', { class: 'card' },
        el('h2', {}, 'Failing controls'),
        data.failing_controls.length
          ? el('ul', { style: 'margin:0;padding-left:18px' }, ...data.failing_controls.map((r) =>
            el('li', { style: 'margin-bottom:8px' }, el('strong', {}, r.name),
              el('div', { class: 'muted', style: 'font-size:12px' }, `${r.framework}${r.ref ? ` · ${r.ref}` : ''}${r.owner ? ` · ${r.owner}` : ''}${r.due_date ? ` · due ${fmtDate(r.due_date)}` : ''}`))))
          : el('div', { class: 'empty' }, 'No failing controls.'))),

    el('div', { class: 'grid two' },
      el('section', { class: 'card' },
        el('h2', {}, 'Evidence expiring in 30 days'),
        data.evidence_expiring.length
          ? el('ul', { style: 'margin:0;padding-left:18px' }, ...data.evidence_expiring.map((e) =>
            el('li', { style: 'margin-bottom:6px' }, `${e.name} — ${fmtDate(e.expires_at)}`)))
          : el('div', { class: 'empty' }, 'Nothing expiring.')),
      el('section', { class: 'card' },
        el('h2', {}, 'Recent activity'),
        auditRows.length
          ? table([
            { label: 'When', render: (r) => r.when, class: 'nowrap' },
            { label: 'Actor', render: (r) => r.who },
            { label: 'Action', render: (r) => r.action },
            { label: 'Entity', render: (r) => r.entity || '—' },
          ], auditRows)
          : el('div', { class: 'empty' }, 'No activity recorded yet.'))),

    el('section', { class: 'card' },
      el('h2', {}, 'Demo data'),
      el('p', { class: 'muted' }, 'Seeds 10 controls across 7 frameworks, 4 evidence records, 4 agents and 2 incidents, all tagged so they can be removed cleanly.'),
      el('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' },
        el('button', {
          class: 'btn primary', type: 'button',
          onclick: async (ev) => {
            ev.target.disabled = true;
            try {
              const r = await api('/demo/seed', { method: 'POST', body: {} });
              toast(`Seeded ${r.seeded.controls} controls, ${r.seeded.evidence} evidence, ${r.seeded.agents} agents`, 'success');
              render();
            } catch (e) { toast(e.message, 'error'); } finally { ev.target.disabled = false; }
          },
        }, 'Load demo data'),
        el('button', {
          class: 'btn danger', type: 'button',
          onclick: async (ev) => {
            if (!confirm('Delete every record tagged as demo data?')) return;
            ev.target.disabled = true;
            try {
              await api('/demo', { method: 'DELETE' });
              toast('Demo data removed', 'success');
              render();
            } catch (e) { toast(e.message, 'error'); } finally { ev.target.disabled = false; }
          },
        }, 'Clear demo data'))));

  $('#content').replaceChildren(content);
}

/* ----------------------------------------------------------- generic list */

const FORM_FIELDS = {
  controls: [
    { name: 'name', label: 'Control name', type: 'text', required: true, span: 2 },
    { name: 'ref', label: 'Reference (e.g. CC6.1)', type: 'text' },
    { name: 'framework', label: 'Framework', type: 'select', options: () => state.frameworks.map((f) => [f.code, f.name]), required: true },
    { name: 'owner', label: 'Owner', type: 'text' },
    { name: 'status', label: 'Status', type: 'select', options: () => [['not_started', 'Not started'], ['in_progress', 'In progress'], ['passing', 'Passing'], ['failing', 'Failing']] },
    { name: 'due_date', label: 'Due date', type: 'date' },
    { name: 'description', label: 'Description', type: 'textarea', span: 2 },
  ],
  evidence: [
    { name: 'name', label: 'Evidence name', type: 'text', required: true, span: 2 },
    { name: 'control_id', label: 'Linked control', type: 'select', options: () => [['', '— none —'], ...state.controls.map((c) => [c.id, `${c.framework}${c.ref ? ` · ${c.ref}` : ''} · ${c.name}`.slice(0, 70)])] },
    { name: 'type', label: 'Type', type: 'select', options: () => [['config', 'Config'], ['report', 'Report'], ['screenshot', 'Screenshot'], ['document', 'Document'], ['log', 'Log'], ['policy', 'Policy'], ['other', 'Other']] },
    { name: 'source', label: 'Source system', type: 'text' },
    { name: 'status', label: 'Status', type: 'select', options: () => [['pending', 'Pending'], ['verified', 'Verified'], ['expired', 'Expired'], ['rejected', 'Rejected']] },
    { name: 'collected_at', label: 'Collected at', type: 'datetime-local' },
    { name: 'expires_at', label: 'Expires at', type: 'datetime-local' },
    { name: 'url', label: 'Evidence URL', type: 'url', span: 2 },
    { name: 'sha256', label: 'SHA-256 of the artefact', type: 'text', span: 2 },
    { name: 'notes', label: 'Notes', type: 'textarea', span: 2 },
  ],
  agents: [
    { name: 'name', label: 'Agent or MCP server', type: 'text', required: true, span: 2 },
    { name: 'kind', label: 'Kind', type: 'select', options: () => [['ai_agent', 'AI agent'], ['mcp_server', 'MCP server'], ['integration', 'Integration']] },
    { name: 'vendor', label: 'Vendor', type: 'text' },
    { name: 'owner', label: 'Owner', type: 'text' },
    { name: 'risk', label: 'Risk', type: 'select', options: () => [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['critical', 'Critical']] },
    { name: 'status', label: 'Status', type: 'select', options: () => [['active', 'Active'], ['suspended', 'Suspended'], ['retired', 'Retired']] },
    { name: 'last_seen_at', label: 'Last seen', type: 'datetime-local' },
    { name: 'scopes', label: 'Scopes (comma separated)', type: 'text', span: 2 },
    { name: 'notes', label: 'Notes', type: 'textarea', span: 2 },
  ],
  leads: [
    { name: 'name', label: 'Name', type: 'text' },
    { name: 'company', label: 'Company', type: 'text' },
    { name: 'status', label: 'Status', type: 'select', options: () => [['new', 'New'], ['contacted', 'Contacted'], ['qualified', 'Qualified'], ['closed', 'Closed'], ['spam', 'Spam']] },
    { name: 'message', label: 'Message', type: 'textarea', span: 2 },
  ],
  ugc: [
    { name: 'name', label: 'Name', type: 'text' },
    { name: 'type', label: 'Type', type: 'select', options: () => [['review', 'Review'], ['question', 'Question'], ['case_study', 'Case study']] },
    { name: 'title', label: 'Title', type: 'text', span: 2 },
    { name: 'body', label: 'Body', type: 'textarea', span: 2 },
    { name: 'rating', label: 'Rating (1–5)', type: 'number' },
    { name: 'status', label: 'Status', type: 'select', options: () => [['pending', 'Pending'], ['approved', 'Approved'], ['rejected', 'Rejected']] },
  ],
  incidents: [
    { name: 'title', label: 'Incident title', type: 'text', required: true, span: 2 },
    { name: 'service', label: 'Service', type: 'text' },
    { name: 'severity', label: 'Severity', type: 'select', options: () => [['minor', 'Minor'], ['major', 'Major'], ['critical', 'Critical'], ['maintenance', 'Maintenance']] },
    { name: 'status', label: 'Status', type: 'select', options: () => [['investigating', 'Investigating'], ['identified', 'Identified'], ['monitoring', 'Monitoring'], ['resolved', 'Resolved']] },
    { name: 'started_at', label: 'Started at', type: 'datetime-local' },
    { name: 'resolved_at', label: 'Resolved at', type: 'datetime-local' },
    { name: 'summary', label: 'Summary', type: 'textarea', span: 2 },
  ],
};

const FILTERS = {
  controls: [{ name: 'framework', label: 'Framework', options: () => state.frameworks.map((f) => [f.code, f.name]) },
    { name: 'status', label: 'Status', options: () => [['passing', 'Passing'], ['failing', 'Failing'], ['in_progress', 'In progress'], ['not_started', 'Not started']] }],
  evidence: [{ name: 'status', label: 'Status', options: () => [['verified', 'Verified'], ['pending', 'Pending'], ['expired', 'Expired'], ['rejected', 'Rejected']] }],
  agents: [{ name: 'kind', label: 'Kind', options: () => [['ai_agent', 'AI agent'], ['mcp_server', 'MCP server'], ['integration', 'Integration']] },
    { name: 'risk', label: 'Risk', options: () => [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['critical', 'Critical']] }],
  leads: [{ name: 'status', label: 'Status', options: () => [['new', 'New'], ['contacted', 'Contacted'], ['qualified', 'Qualified'], ['closed', 'Closed'], ['spam', 'Spam']] }],
  ugc: [{ name: 'status', label: 'Status', options: () => [['pending', 'Pending'], ['approved', 'Approved'], ['rejected', 'Rejected']] },
    { name: 'type', label: 'Type', options: () => [['review', 'Review'], ['question', 'Question'], ['case_study', 'Case study']] }],
  incidents: [{ name: 'status', label: 'Status', options: () => [['investigating', 'Investigating'], ['identified', 'Identified'], ['monitoring', 'Monitoring'], ['resolved', 'Resolved']] }],
};

const COLUMNS = {
  controls: [
    { label: 'Control', render: (r) => el('div', {}, el('strong', {}, r.name), el('div', { class: 'muted', style: 'font-size:12px' }, r.ref || '—')) },
    { label: 'Framework', render: (r) => r.framework },
    { label: 'Owner', render: (r) => r.owner || '—' },
    { label: 'Status', render: (r) => pill(r.status) },
    { label: 'Evidence', render: (r) => String(r.evidence_count ?? 0) },
    { label: 'Due', render: (r) => fmtDate(r.due_date), class: 'nowrap' },
    { label: 'Updated', render: (r) => fmtDate(r.updated_at, true), class: 'nowrap' },
  ],
  evidence: [
    { label: 'Evidence', render: (r) => el('div', {}, el('strong', {}, r.name), el('div', { class: 'muted', style: 'font-size:12px' }, [r.type, r.source].filter(Boolean).join(' · ') || '—')) },
    { label: 'Control', render: (r) => (r.control_name ? `${r.control_ref ? `${r.control_ref} · ` : ''}${r.control_name}` : '—') },
    { label: 'Status', render: (r) => pill(r.status) },
    { label: 'Collected', render: (r) => fmtDate(r.collected_at), class: 'nowrap' },
    { label: 'Expires', render: (r) => fmtDate(r.expires_at), class: 'nowrap' },
  ],
  agents: [
    { label: 'Name', render: (r) => el('div', {}, el('strong', {}, r.name), el('div', { class: 'muted', style: 'font-size:12px' }, [r.vendor, r.kind?.replace('_', ' ')].filter(Boolean).join(' · '))) },
    { label: 'Owner', render: (r) => r.owner || '—' },
    { label: 'Risk', render: (r) => pill(r.risk) },
    { label: 'Status', render: (r) => pill(r.status) },
    { label: 'Scopes', render: (r) => el('span', { class: 'mono' }, r.scopes || '—') },
    { label: 'Last seen', render: (r) => fmtDate(r.last_seen_at, true), class: 'nowrap' },
  ],
  leads: [
    { label: 'Name', render: (r) => el('div', {}, el('strong', {}, r.name || '—'), el('div', { class: 'muted', style: 'font-size:12px' }, r.company || '')) },
    { label: 'Email', render: (r) => el('a', { href: `mailto:${r.email}` }, r.email) },
    { label: 'Message', render: (r) => el('span', { title: r.message || '' }, (r.message || '—').slice(0, 90) + ((r.message || '').length > 90 ? '…' : '')) },
    { label: 'Source', render: (r) => r.source || '—' },
    { label: 'Status', render: (r) => pill(r.status) },
    { label: 'Received', render: (r) => fmtDate(r.created_at, true), class: 'nowrap' },
  ],
  ugc: [
    { label: 'Title', render: (r) => el('div', {}, el('strong', {}, r.title), el('div', { class: 'muted', style: 'font-size:12px' }, `${r.name || 'Anonymous'} · ${r.type}`)) },
    { label: 'Body', render: (r) => el('span', { title: r.body || '' }, (r.body || '').slice(0, 110) + ((r.body || '').length > 110 ? '…' : '')) },
    { label: 'Rating', render: (r) => (r.rating ? `${r.rating}/5` : '—') },
    { label: 'Status', render: (r) => pill(r.status) },
    { label: 'Submitted', render: (r) => fmtDate(r.created_at, true), class: 'nowrap' },
  ],
  incidents: [
    { label: 'Incident', render: (r) => el('div', {}, el('strong', {}, r.title), el('div', { class: 'muted', style: 'font-size:12px' }, r.service || '—')) },
    { label: 'Severity', render: (r) => pill(r.severity) },
    { label: 'Status', render: (r) => pill(r.status) },
    { label: 'Started', render: (r) => fmtDate(r.started_at, true), class: 'nowrap' },
    { label: 'Resolved', render: (r) => fmtDate(r.resolved_at, true), class: 'nowrap' },
  ],
};

function fieldInput(field, value) {
  const id = `f_${field.name}`;
  const common = { id, name: field.name, 'aria-required': field.required ? 'true' : null };
  if (field.type === 'select') {
    const options = field.options();
    return el('select', common, ...options.map(([v, label]) =>
      el('option', { value: v, selected: String(value ?? '') === String(v) ? true : null }, label)));
  }
  if (field.type === 'textarea') return el('textarea', common, value ?? '');
  if (field.type === 'datetime-local') {
    let local = '';
    if (value) {
      const d = new Date(value);
      if (!Number.isNaN(d.getTime())) {
        const pad = (n) => String(n).padStart(2, '0');
        local = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
      }
    }
    return el('input', { ...common, type: 'datetime-local', value: local });
  }
  return el('input', { ...common, type: field.type || 'text', value: value ?? '', placeholder: field.placeholder || null });
}

function openForm(section, record = null) {
  const fields = FORM_FIELDS[section] || [];
  const dialog = $('#form-dialog');
  const NOUNS = { controls: 'control', evidence: 'evidence record', agents: 'agent', leads: 'lead', ugc: 'submission', incidents: 'incident' };
  const noun = NOUNS[section] || section;
  $('#dialog-title').textContent = record ? `Edit ${noun}` : `New ${noun}`;
  $('#dialog-error').hidden = true;
  $('#dialog-fields').replaceChildren(
    ...fields.map((f) => el('label', { class: 'field', style: f.span === 2 ? 'grid-column:1/-1' : null },
      el('span', {}, f.label + (f.required ? ' *' : '')),
      fieldInput(f, record?.[f.name]))),
  );
  $('#dialog-fields').style.display = 'grid';
  $('#dialog-fields').style.gridTemplateColumns = 'repeat(auto-fit,minmax(220px,1fr))';
  $('#dialog-fields').style.gap = '0 14px';

  dialog.dataset.section = section;
  dialog.dataset.id = record?.id || '';
  dialog.showModal();
  setTimeout(() => $('#dialog-fields input, #dialog-fields select, #dialog-fields textarea')?.focus(), 30);
}

async function submitForm(event) {
  event.preventDefault();
  const dialog = $('#form-dialog');
  const section = dialog.dataset.section;
  const id = dialog.dataset.id;
  const fields = FORM_FIELDS[section] || [];
  const body = {};
  for (const f of fields) {
    const node = $(`#f_${f.name}`);
    if (!node) continue;
    let value = node.value;
    if (f.type === 'datetime-local') value = value ? new Date(value).toISOString() : null;
    if (f.name === 'rating') value = value === '' ? null : Number(value);
    body[f.name] = value === '' ? null : value;
  }
  try {
    if (id) await api(`/${section === 'ugc' ? 'ugc_submissions' : section}/${id}`, { method: 'PATCH', body });
    else await api(`/${section === 'ugc' ? 'ugc_submissions' : section}`, { method: 'POST', body });
    dialog.close();
    toast(id ? 'Saved' : 'Created', 'success');
    await render();
  } catch (err) {
    const box = $('#dialog-error');
    box.textContent = err.message;
    box.hidden = false;
  }
}

async function renderList(section, endpoint) {
  const s = listState(section);
  const params = new URLSearchParams({ limit: PAGE_SIZE, offset: s.offset });
  if (s.q) params.set('q', s.q);
  if (s.sort) params.set('sort', s.sort);
  for (const [k, v] of Object.entries(s.filters)) if (v) params.set(k, v);

  const res = await api(`/${endpoint}?${params}`);
  const columns = COLUMNS[section] || [];

  const filterControls = (FILTERS[section] || []).map((f) =>
    el('select', {
      'aria-label': f.label,
      onchange: (e) => { s.filters[f.name] = e.target.value; s.offset = 0; render(); },
    }, el('option', { value: '' }, `All ${f.label.toLowerCase()}`),
    ...f.options().map(([v, label]) => el('option', { value: v, selected: s.filters[f.name] === v ? true : null }, label))));

  const actions = (r) => el('td', { class: 'actions' },
    section === 'ugc'
      ? [
        el('button', { class: 'btn sm', type: 'button', onclick: () => moderate(r.id, 'approved') }, 'Approve'),
        el('button', { class: 'btn sm danger', type: 'button', onclick: () => moderate(r.id, 'rejected') }, 'Reject'),
      ]
      : null,
    el('button', { class: 'btn sm ghost', type: 'button', onclick: () => openForm(section, r) }, 'Edit'),
    el('button', {
      class: 'btn sm danger', type: 'button',
      onclick: async () => {
        if (!confirm(`Delete this record permanently?\n\n${r.name || r.title || r.id}`)) return;
        try { await api(`/${endpoint}/${r.id}`, { method: 'DELETE' }); toast('Deleted', 'success'); render(); }
        catch (e) { toast(e.message, 'error'); }
      },
    }, 'Delete'));

  const rows = res.data.map((r) => {
    const row = {};
    for (const c of columns) row[c.label] = c;
    return r;
  });

  const head = el('tr', {}, ...columns.map((c) => el('th', { scope: 'col' }, c.label)), el('th', { scope: 'col' }, el('span', { class: 'sr-only' }, 'Actions')));
  const body = rows.map((r) => el('tr', {},
    ...columns.map((c) => {
      const cell = el('td', { class: c.class || null });
      const v = c.render ? c.render(r) : r[c.key];
      if (v instanceof Node) cell.append(v);
      else cell.innerHTML = escapeHtml(v ?? '—');
      return cell;
    }),
    actions(r)));

  const content = el('div', {},
    el('div', { class: 'toolbar' },
      el('input', {
        type: 'search', placeholder: 'Search…', 'aria-label': 'Search records', value: s.q,
        oninput: debounce((e) => { s.q = e.target.value; s.offset = 0; render(); }, 320),
      }),
      ...filterControls,
      el('div', { class: 'spacer' }),
      el('button', { class: 'btn', type: 'button', onclick: () => exportCsv(endpoint, params) }, 'Export CSV'),
      section !== 'leads'
        ? el('button', { class: 'btn primary', type: 'button', onclick: () => openForm(section) }, 'New')
        : null),
    el('div', { class: 'table-scroll' },
      el('table', {}, el('thead', {}, head), el('tbody', {},
        body.length ? body : el('tr', {}, el('td', { colspan: String(columns.length + 1), class: 'empty' }, 'No records match.'))))),
    pager(res.page, (offset) => { s.offset = offset; render(); }));

  $('#content').replaceChildren(content);
  $('#page-sub').textContent = `${res.page.total} record${res.page.total === 1 ? '' : 's'}`;
}

function debounce(fn, ms) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

async function moderate(id, status) {
  try {
    await api(`/ugc_submissions/${id}/moderate`, { method: 'POST', body: { status } });
    toast(`Submission ${status}`, 'success');
    render();
  } catch (e) { toast(e.message, 'error'); }
}

async function exportCsv(endpoint, params) {
  try {
    const blob = await api(`/${endpoint}/export.csv?${params}`, { raw: true });
    const url = URL.createObjectURL(blob);
    const a = el('a', { href: url, download: `${endpoint}-${new Date().toISOString().slice(0, 10)}.csv` });
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (e) { toast(e.message, 'error'); }
}

/* ------------------------------------------------------------- frameworks */

async function renderFrameworks() {
  const { data } = await api('/frameworks');
  const rows = data.map((f) => el('div', { class: 'card' },
    el('div', { style: 'display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap' },
      el('div', {}, el('strong', {}, f.name), el('div', { class: 'muted', style: 'font-size:12px' }, `${f.code} · ${f.region || '—'}`)),
      el('div', { class: 'muted' }, `${f.passing}/${f.controls} passing · ${f.readiness}%`)),
    el('div', { class: 'progress', style: 'margin-top:10px', role: 'progressbar', 'aria-valuenow': f.readiness, 'aria-valuemin': '0', 'aria-valuemax': '100' },
      el('span', { style: `width:${f.readiness}%` })),
    el('div', { class: 'muted', style: 'font-size:12px;margin-top:8px' },
      `${f.failing} failing · ${f.in_progress} in progress · ${f.not_started} not started`)));
  $('#content').replaceChildren(el('div', {}, ...rows));
}

/* -------------------------------------------------------------------- seo */

async function renderSeo() {
  const { data, summary } = await api('/seo-checklist');
  const items = data.map((item) => el('label', {
    style: 'display:flex;gap:12px;align-items:flex-start;padding:12px;border:1px solid var(--line);border-radius:10px;margin-bottom:10px;cursor:pointer',
  },
  el('input', {
    type: 'checkbox', checked: item.done ? true : null, style: 'width:auto;min-height:auto;margin-top:3px',
    onchange: async (e) => {
      try { await api(`/seo-checklist/${item.key}`, { method: 'PATCH', body: { done: e.target.checked } }); toast('Saved', 'success'); render(); }
      catch (err) { toast(err.message, 'error'); }
    },
  }),
  el('span', {}, el('strong', {}, item.label),
    el('div', { class: 'muted', style: 'font-size:12px' }, `Updated ${fmtDate(item.updated_at, true)}${item.note ? ` · ${item.note}` : ''}`))));

  $('#content').replaceChildren(el('div', {},
    el('div', { class: 'card' },
      el('h2', {}, 'Publishing checklist ', el('span', { class: 'hint' }, `${summary.done}/${summary.total} complete`)),
      el('div', { class: 'progress', role: 'progressbar', 'aria-valuenow': summary.percent, 'aria-valuemin': '0', 'aria-valuemax': '100' },
        el('span', { style: `width:${summary.percent}%` }))),
    el('div', { class: 'card' }, items)));
}

/* ------------------------------------------------------------------ audit */

async function renderAudit() {
  const s = listState('audit');
  const res = await api(`/audit-log?limit=${PAGE_SIZE}&offset=${s.offset}`);
  const rows = res.data.map((r) => ({
    ...r,
    when: fmtDate(r.ts, true),
    detail: r.detail ? (r.detail.length > 120 ? `${r.detail.slice(0, 120)}…` : r.detail) : '—',
  }));
  $('#content').replaceChildren(el('div', {},
    el('div', { class: 'card' },
      el('h2', {}, 'Audit log ', el('span', { class: 'hint' }, 'append-only; database triggers block UPDATE and DELETE')),
      el('div', { class: 'table-scroll' }, el('table', {},
        el('thead', {}, el('tr', {},
          el('th', { scope: 'col' }, 'When'), el('th', { scope: 'col' }, 'Actor'),
          el('th', { scope: 'col' }, 'Action'), el('th', { scope: 'col' }, 'Entity'),
          el('th', { scope: 'col' }, 'Status'), el('th', { scope: 'col' }, 'Detail'))),
        el('tbody', {}, ...(rows.length ? rows.map((r) => el('tr', {},
          el('td', { class: 'nowrap' }, r.when),
          el('td', {}, el('span', { class: 'mono' }, r.actor)),
          el('td', {}, r.action),
          el('td', {}, r.entity ? `${r.entity}${r.entityId ? ` · ${String(r.entityId).slice(0, 8)}` : ''}` : '—'),
          el('td', {}, r.status ? String(r.status) : '—'),
          el('td', { class: 'mono' }, r.detail))) : el('tr', {}, el('td', { colspan: '6', class: 'empty' }, 'No entries.')))))),
      pager(res.page, (offset) => { s.offset = offset; render(); }))));
}

/* --------------------------------------------------------------- settings */

async function renderSettings() {
  const { data } = await api('/settings');
  const fields = [
    { key: 'workspace_name', label: 'Workspace name', value: data.workspace_name || 'AuditCompliance.cloud' },
    { key: 'primary_domain', label: 'Primary domain', value: data.primary_domain || 'auditcompliance.cloud' },
    { key: 'support_email', label: 'Support email', value: data.support_email || '' },
    { key: 'ga4_measurement_id', label: 'GA4 measurement ID (public)', value: data.ga4_measurement_id || '' },
    { key: 'status_page_url', label: 'Status page URL', value: data.status_page_url || '/status' },
  ];

  $('#content').replaceChildren(el('div', {},
    el('div', { class: 'card' },
      el('h2', {}, 'Workspace settings'),
      el('p', { class: 'muted' }, 'Only non-secret values live here. The admin token, API keys and integration secrets belong in environment variables, never in this form.'),
      el('form', {
        onsubmit: async (e) => {
          e.preventDefault();
          const body = Object.fromEntries(new FormData(e.target).entries());
          try { await api('/settings', { method: 'PATCH', body }); toast('Settings saved', 'success'); }
          catch (err) { toast(err.message, 'error'); }
        },
      },
      el('div', { class: 'grid two' }, ...fields.map((f) =>
        el('label', { class: 'field' }, el('span', {}, f.label),
          el('input', { name: f.key, value: f.value, type: f.key.includes('email') ? 'email' : 'text' })))),
      el('button', { class: 'btn primary', type: 'submit' }, 'Save settings'))),
    el('div', { class: 'card' },
      el('h2', {}, 'Session'),
      el('p', { class: 'muted' }, 'The token is held in sessionStorage for this tab only and sent as the x-admin-token header. Lock the console when you are done.'),
      el('button', { class: 'btn', type: 'button', onclick: () => lockConsole() }, 'Lock console'))));
}

/* ---------------------------------------------------------------- render */

const ENDPOINTS = { controls: 'controls', evidence: 'evidence', agents: 'agents', leads: 'leads', ugc: 'ugc_submissions', incidents: 'incidents' };

async function render() {
  const main = $('#main');
  const section = state.section;
  if (section === 'overview') return renderOverview();
  if (section === 'frameworks') return renderFrameworks();
  if (section === 'seo') return renderSeo();
  if (section === 'audit') return renderAudit();
  if (section === 'settings') return renderSettings();
  return renderList(section, ENDPOINTS[section]);
}

async function startApp(verify) {
  $('#login-view').hidden = true;
  $('#app-view').hidden = false;
  renderNav();

  try {
    const [{ data: frameworks }, { data: controls }] = await Promise.all([
      api('/frameworks'),
      api('/controls?limit=200&sort=name'),
    ]);
    state.frameworks = frameworks;
    state.controls = controls;
  } catch { /* non-fatal: forms fall back to free text */ }

  $('#env-line').textContent = `${verify?.demoMode ? 'demo mode · ' : ''}token verified`;
  go('overview');
  main.focus();
}

/* ------------------------------------------------------------------ boot */

$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const token = $('#token').value.trim();
  if (!token) return;
  const btn = e.target.querySelector('button[type="submit"]');
  btn.disabled = true;
  try { await unlock(token); } catch (err) { $('#login-error').textContent = err.message; $('#login-error').hidden = false; }
  finally { btn.disabled = false; }
});

$('#logout').addEventListener('click', () => lockConsole());
$('#dialog-cancel').addEventListener('click', () => $('#form-dialog').close());
$('#dialog-form').addEventListener('submit', submitForm);
$('#form-dialog').addEventListener('close', () => { $('#dialog-error').hidden = true; });

(async function boot() {
  if (!state.token) return showLogin();
  try { await unlock(state.token); } catch { lockConsole('Your saved token is no longer valid.'); }
})();
