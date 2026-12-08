INSERT INTO "Category" ("id", "slug", "name") VALUES
    ('frontend', 'frontend', '前端开发'),
    ('backend', 'backend', '后端开发'),
    ('algorithm', 'algorithm', '算法竞赛'),
    ('tools', 'tools', '开发工具'),
    ('community', 'community', '协会动态')
ON CONFLICT DO NOTHING;
