import { readFile, writeFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';

// GitHub serves this shell for unknown deep links; React Router reads the original
// pathname directly, preserving the query string and hash without a redirect.
const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
await writeFile(new URL('../dist/404.html', import.meta.url), html);
await writeFile(new URL('../dist/.nojekyll', import.meta.url), '');

// XML sitemap + robots.txt for Google Search Console (static GitHub Pages deploy).
const site = 'https://dilseprogram.org';
const redirectOnly = new Set(['health-sites', 'resources']);
const { load } = createRequire(import.meta.resolve('astro/package.json'))('js-yaml');
const router = await readFile(new URL('../src/components/Router.tsx', import.meta.url), 'utf8');
const routes = [...router.matchAll(/path: "([^"]+)"/g)]
  .map((match) => match[1])
  .filter((path) => !['/', '*'].includes(path) && !path.includes(':') && !redirectOnly.has(path));

const paths = ['/', ...routes.map((route) => `/${route}/`)];
const posts = await readdir(new URL('../src/content/blog/', import.meta.url));
for (const file of posts.filter((name) => name.endsWith('.md'))) {
  const source = await readFile(new URL(`../src/content/blog/${file}`, import.meta.url), 'utf8');
  const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!frontmatter) continue;
  const data = load(frontmatter[1]);
  if (data.draft === true) continue;
  paths.push(`/blog/${file.slice(0, -3)}/`);
}

const today = new Date().toISOString().slice(0, 10);
const urlEntries = paths
  .map((path) => {
    const loc = path === '/' ? `${site}/` : `${site}${path}`;
    const priority = path === '/' ? '1.0' : path.startsWith('/blog/') && path !== '/blog/' ? '0.6' : '0.8';
    return `  <url>
    <loc>${loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${priority}</priority>
  </url>`;
  })
  .join('\n');

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlEntries}
</urlset>
`;

const robots = `User-agent: *
Allow: /

Sitemap: ${site}/sitemap.xml
`;

await writeFile(new URL('../dist/sitemap.xml', import.meta.url), sitemap);
await writeFile(new URL('../dist/robots.txt', import.meta.url), robots);
