const fs = require('fs');
const path = require('path');

// Execute Feed and Badge generators
try {
  require('./generate-badges.js');
  require('./generate-feed.js');
} catch (err) {
  console.warn('Notice: helper generator error:', err.message);
}

const rawData = JSON.parse(
  fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'devshelf.json'), 'utf8')
);

const competitors = JSON.parse(
  fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'competitors.json'), 'utf8')
);

function toSlug(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const staticRoutes = [
  { path: '', prio: '1.0', change: 'daily' },
  { path: 'alternatives', prio: '0.95', change: 'daily' },
  { path: 'agentshield', prio: '0.9', change: 'weekly' },
  { path: 'ctxguard', prio: '0.9', change: 'weekly' },
  { path: 'packages', prio: '0.95', change: 'weekly' },
  { path: 'compare', prio: '0.9', change: 'weekly' },
  { path: 'compare/gitleaks-trufflehog', prio: '0.9', change: 'weekly' },
  { path: 'compare/docker-devcontainers', prio: '0.9', change: 'weekly' },
  { path: 'compare/saas-guardrails', prio: '0.9', change: 'weekly' },
  { path: 'compare/dbshield-vs-postgres', prio: '0.9', change: 'weekly' },
  { path: 'advisories', prio: '0.95', change: 'weekly' },
  { path: 'playground', prio: '0.9', change: 'weekly' },
  { path: 'playground/mockforge', prio: '0.95', change: 'weekly' },
  { path: 'playground/fineprint', prio: '0.95', change: 'weekly' },
  { path: 'playground/promptshield', prio: '0.95', change: 'weekly' },
  { path: 'mockforge', prio: '0.9', change: 'weekly' },
  { path: 'fineprint', prio: '0.9', change: 'weekly' },
  { path: 'promptshield', prio: '0.9', change: 'weekly' },
  { path: 'docs', prio: '0.9', change: 'weekly' },
  { path: 'trust', prio: '0.9', change: 'weekly' },
  { path: 'dbshield', prio: '0.9', change: 'weekly' },
  { path: 'skillprism', prio: '0.9', change: 'weekly' },
  { path: 'web-sec-auditor', prio: '0.9', change: 'weekly' },
  { path: 'mcp-builder', prio: '0.9', change: 'weekly' },
  { path: 'mcp-starter-kit', prio: '0.9', change: 'weekly' },
  { path: 'audit', prio: '0.9', change: 'weekly' },
  { path: 'benchmarks', prio: '0.9', change: 'weekly' },
  { path: 'finops-calculator', prio: '0.9', change: 'weekly' },
  { path: 'integrations', prio: '0.9', change: 'weekly' },
  { path: 'mcp-security', prio: '0.9', change: 'weekly' },
  { path: 'projects', prio: '0.85', change: 'weekly' },
  { path: 'sla', prio: '0.8', change: 'monthly' },
  { path: 'partners', prio: '0.85', change: 'weekly' },
  { path: 'extension', prio: '0.9', change: 'weekly' },
  { path: 'pricing', prio: '0.9', change: 'weekly' },
  { path: 'enterprise', prio: '0.9', change: 'weekly' },
  { path: 'enterprise/pilot', prio: '0.85', change: 'weekly' },
  { path: 'enterprise/fintech-sdk', prio: '0.85', change: 'weekly' },
  { path: 'integrations/claude-code', prio: '0.85', change: 'weekly' },
  { path: 'integrations/cursor', prio: '0.85', change: 'weekly' },
  { path: 'integrations/langgraph', prio: '0.85', change: 'weekly' },
  { path: 'integrations/mcp', prio: '0.85', change: 'weekly' },
  { path: 'donate', prio: '0.85', change: 'weekly' },
  { path: 'apps', prio: '0.8', change: 'monthly' },
  { path: 'apps/all-in-one-calculator', prio: '0.8', change: 'monthly' },
  { path: 'about', prio: '0.8', change: 'monthly' },
  { path: 'contact', prio: '0.8', change: 'monthly' },
  { path: 'privacy', prio: '0.7', change: 'monthly' },
  { path: 'privacy/dpdp', prio: '0.8', change: 'monthly' },
  { path: 'privacy/devpulse', prio: '0.75', change: 'monthly' },
  { path: 'privacy/dbshield', prio: '0.75', change: 'monthly' },
  { path: 'privacy/devshelf', prio: '0.75', change: 'monthly' },
  { path: 'privacy/fineprint', prio: '0.75', change: 'monthly' },
  { path: 'privacy/promptshield', prio: '0.75', change: 'monthly' },
  { path: 'privacy/mockforge', prio: '0.75', change: 'monthly' },
  { path: 'privacy/all-in-one-calculator', prio: '0.7', change: 'monthly' },
  { path: 'privacy/cyberhub', prio: '0.7', change: 'monthly' },
  { path: 'privacy/lifeos', prio: '0.7', change: 'monthly' },
  { path: 'delete-account', prio: '0.7', change: 'monthly' },
  { path: 'delete-account/all-in-one-calculator', prio: '0.7', change: 'monthly' },
  { path: 'delete-account/cyberhub', prio: '0.7', change: 'monthly' },
  { path: 'delete-account/lifeos', prio: '0.7', change: 'monthly' },
  { path: 'cloud', prio: '0.85', change: 'weekly' },
  { path: 'dpa', prio: '0.75', change: 'monthly' },
  { path: 'whitepaper', prio: '0.85', change: 'monthly' },
  { path: 'terms', prio: '0.7', change: 'monthly' }
];

const now = new Date().toISOString();
let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

// Static pages
staticRoutes.forEach(r => {
  const url = r.path ? `https://ritualdev.in/${r.path}/` : 'https://ritualdev.in/';
  xml += `<url>\n  <loc>${url}</loc>\n  <lastmod>${now}</lastmod>\n  <changefreq>${r.change}</changefreq>\n  <priority>${r.prio}</priority>\n</url>\n`;
});

// Programmatic /alternatives/[competitor] comparison hubs
competitors.forEach(c => {
  xml += `<url>\n  <loc>https://ritualdev.in/alternatives/${c.slug}/</loc>\n  <lastmod>${now}</lastmod>\n  <changefreq>weekly</changefreq>\n  <priority>0.9</priority>\n</url>\n`;
});

xml += '</urlset>\n';

const publicDest = path.join(__dirname, '..', 'public', 'sitemap.xml');
const outDest = path.join(__dirname, '..', 'out', 'sitemap.xml');

fs.writeFileSync(publicDest, xml, 'utf8');
if (fs.existsSync(path.join(__dirname, '..', 'out'))) {
  fs.writeFileSync(outDest, xml, 'utf8');
}

console.log(`sitemap.xml generated with ${staticRoutes.length + competitors.length} total URLs (${staticRoutes.length} core pages + ${competitors.length} comparison hubs).`);
