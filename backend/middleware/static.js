import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';

const ROOT = config.frontendDir;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jsonld': 'application/ld+json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.csv': 'text/csv; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

/** Parse the Netlify-style _redirects file once at boot. */
function loadRedirects() {
  const file = path.join(ROOT, '_redirects');
  const rules = [];
  if (!fs.existsSync(file)) return rules;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const clean = line.trim();
    if (!clean || clean.startsWith('#')) continue;
    const [from, to, status] = clean.split(/\s+/);
    if (!from || !to) continue;
    rules.push({ from, to, status: Number(status) || 301 });
  }
  return rules;
}

const REDIRECTS = loadRedirects();

function safeJoin(root, urlPath) {
  // Normalise, then confirm the resolved path is still inside the web root.
  const decoded = decodeURIComponent(urlPath.split('\0')[0]);
  const joined = path.join(root, decoded);
  const resolved = path.resolve(joined);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) return null;
  return resolved;
}

function statFile(p) {
  try {
    const s = fs.statSync(p);
    return s.isFile() ? s : null;
  } catch {
    return null;
  }
}

/**
 * Resolve a URL path to a file on disk:
 *   /                -> /index.html
 *   /about           -> /about/index.html
 *   /about/          -> /about/index.html
 *   /about.md        -> /about.md
 *   /blog/post       -> /blog/post/index.html
 */
function resolveTarget(urlPath) {
  const clean = urlPath.replace(/\/+$/, '') || '/';
  const candidates = [];

  if (clean === '/') candidates.push('/index.html');
  else {
    candidates.push(clean); // exact file, e.g. /about.md or /og.png
    candidates.push(`${clean}/index.html`);
    candidates.push(`${clean}.html`);
  }

  for (const candidate of candidates) {
    const full = safeJoin(ROOT, candidate);
    if (!full) return null;
    const st = statFile(full);
    if (st) return { file: full, stat: st, url: candidate };
  }
  return null;
}

function markdownTwin(urlPath) {
  const clean = urlPath.replace(/\/+$/, '') || '/';
  const twin = clean === '/' ? '/index.md' : `${clean}.md`;
  const full = safeJoin(ROOT, twin);
  if (!full) return null;
  const st = statFile(full);
  return st ? { file: full, stat: st } : null;
}

function matchRedirect(urlPath) {
  const clean = urlPath.replace(/\/+$/, '') || '/';
  for (const rule of REDIRECTS) {
    if (rule.from.endsWith('/*')) {
      const prefix = rule.from.slice(0, -2);
      if (clean === prefix || clean.startsWith(`${prefix}/`)) {
        const rest = clean.slice(prefix.length).replace(/^\//, '');
        return { location: rule.to.replace(':splat', rest) || '/', status: rule.status };
      }
      continue;
    }
    if (rule.from === clean) return { location: rule.to, status: rule.status };
  }
  return null;
}

function wantsMarkdown(req) {
  const accept = req.get('accept') || '';
  return /\btext\/markdown\b/.test(accept) && !/\btext\/html\b/.test(accept.split(',')[0] || '');
}

function injectWidget(html, req) {
  if (!config.widgetInject) return html;
  if (req.path.startsWith('/console')) return html;
  const target = req.path.replace(/\/+$/, '') || '/';
  const enabled = config.widgetPaths.some((p) => target === p || target.startsWith(`${p}/`));
  if (!enabled) return html;
  const tag = '<script src="/assets/site-widgets.js" defer></script>\n</body>';
  if (html.includes('/assets/site-widgets.js')) return html;
  return html.includes('</body>') ? html.replace('</body>', tag) : html + tag;
}

function setCacheHeaders(res, file, isHtml) {
  if (isHtml || file.endsWith('.md')) {
    res.setHeader('cache-control', 'public, max-age=0, must-revalidate');
    res.setHeader('etag', `W/"${fs.statSync(file).size.toString(16)}-${fs.statSync(file).mtimeMs.toString(16)}"`);
    return;
  }
  if (file.includes(`${path.sep}assets${path.sep}`) || file.endsWith('.png') || file.endsWith('.woff2')) {
    res.setHeader('cache-control', 'public, max-age=604800, immutable');
    return;
  }
  res.setHeader('cache-control', 'public, max-age=3600');
}

/**
 * Content negotiation must run before express.static, because a directory
 * request (/about/) would otherwise be answered with index.html first.
 */
export function negotiateMarkdown(req, res, next) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  if (!wantsMarkdown(req) || path.extname(req.path)) return next();
  const twin = markdownTwin(req.path);
  if (!twin) return next();
  res.setHeader('content-type', MIME['.md']);
  res.setHeader('vary', 'Accept');
  res.setHeader('x-markdown-twin', 'true');
  res.setHeader('cache-control', 'public, max-age=300');
  if (req.method === 'HEAD') return res.end();
  res.send(fs.readFileSync(twin.file));
}

export function staticMiddleware(req, res, next) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();

  const urlPath = req.path;

  // Redirects first, so /privacy never 404s.
  const redirect = matchRedirect(urlPath);
  if (redirect) {
    const qs = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
    res.redirect(redirect.status, redirect.location + qs);
    return;
  }

  const target = resolveTarget(urlPath);
  if (!target) return next();

  const ext = path.extname(target.file).toLowerCase();
  const isHtml = ext === '.html';
  const type = MIME[ext] || 'application/octet-stream';

  setCacheHeaders(res, target.file, isHtml);
  res.setHeader('content-type', type);
  if (isHtml) res.setHeader('vary', 'Accept');

  if (req.method === 'HEAD') {
    res.setHeader('content-length', String(target.stat.size));
    res.end();
    return;
  }

  if (isHtml) {
    const raw = fs.readFileSync(target.file, 'utf8');
    res.send(injectWidget(raw, req));
    return;
  }

  // Stream binaries rather than buffering them.
  res.setHeader('content-length', String(target.stat.size));
  fs.createReadStream(target.file).pipe(res);
}

export function notFoundPage(req, res) {
  const file = path.join(ROOT, '404.html');
  res.status(404);
  res.setHeader('content-type', 'text/html; charset=utf-8');
  if (fs.existsSync(file)) {
    res.send(fs.readFileSync(file, 'utf8'));
  } else {
    res.send('<!doctype html><title>Not found</title><h1>404</h1>');
  }
}

export function robotsAndSitemaps(req, res, next) {
  // /sitemap.xml is an index; /sitemap-core.xml and /sitemap-blog.xml are the members.
  if (req.path === '/sitemap.xml' || req.path === '/sitemap-core.xml' || req.path === '/sitemap-blog.xml') {
    res.setHeader('cache-control', 'public, max-age=600');
  }
  next();
}

export { MIME, resolveTarget, REDIRECTS };
