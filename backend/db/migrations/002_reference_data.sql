-- 002_reference_data.sql - frameworks and the SEO checklist seed
INSERT INTO frameworks (code, name, region, description, sort_order) VALUES
  ('SOC2',     'SOC 2',      'US',    'AICPA Trust Services Criteria: security, availability, confidentiality, processing integrity, privacy.', 1),
  ('ISO27001', 'ISO 27001',  'Global','Information security management system requirements (ISO/IEC 27001:2022).', 2),
  ('ISO42001', 'ISO 42001',  'Global','Artificial intelligence management system requirements.', 3),
  ('HIPAA',    'HIPAA',      'US',    'HIPAA Security and Privacy Rules for protected health information.', 4),
  ('GDPR',     'GDPR',       'EU',    'EU General Data Protection Regulation 2016/679.', 5),
  ('DPDP',     'DPDP Act',   'India', 'India Digital Personal Data Protection Act 2023 and DPDP Rules.', 6),
  ('EUAIA',    'EU AI Act',  'EU',    'Regulation (EU) 2024/1689 on artificial intelligence.', 7)
ON CONFLICT(code) DO NOTHING;

INSERT INTO seo_checklist (key, label, done, updated_at) VALUES
  ('llms_txt',        'llms.txt published and current',                     0, '2026-12-19T00:00:00.000Z'),
  ('sitemap',         'Sitemap index submitted to Google and Bing',          0, '2026-12-19T00:00:00.000Z'),
  ('schema',          'JSON-LD validated on all pages',                      0, '2026-12-19T00:00:00.000Z'),
  ('cwv',             'Core Web Vitals inside budget',                       0, '2026-12-19T00:00:00.000Z'),
  ('hreflang',        'hreflang and canonical audit',                        0, '2026-12-19T00:00:00.000Z'),
  ('internal_links',  'Internal link graph checked, no 404s',                0, '2026-12-19T00:00:00.000Z'),
  ('indexnow',        'IndexNow ping on publish',                            0, '2026-12-19T00:00:00.000Z'),
  ('freshness',       'Blog freshness review (100 posts, 180-day cycle)',    0, '2026-12-19T00:00:00.000Z'),
  ('markdown_twins',  'Markdown twin present for every HTML page',           0, '2026-12-19T00:00:00.000Z'),
  ('og_image',        'og.png present and referenced everywhere',            0, '2026-12-19T00:00:00.000Z')
ON CONFLICT(key) DO NOTHING;
