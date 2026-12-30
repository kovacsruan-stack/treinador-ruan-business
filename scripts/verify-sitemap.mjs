// Sitemap must list only real, canonical (clean-URL) pages: no redirect
// stubs, no trailing-slash/.html URLs that Vercel redirects, no noindex pages.
import { readFileSync, existsSync, statSync } from 'node:fs';
const xml = readFileSync('public/sitemap.xml', 'utf8');
const urls = [...xml.matchAll(/<loc>https:\/\/treinador-ruan-business\.vercel\.app([^<]*)<\/loc>/g)].map(m => m[1]);
const problems = [];
if (new Set(urls).size !== urls.length) problems.push('duplicate URLs');
for (const u of urls) {
  if (u !== '/' && u.endsWith('/')) problems.push(`trailing slash (redirects): ${u}`);
  if (u.endsWith('.html')) problems.push(`.html URL (redirects): ${u}`);
  const rel = u.replace(/^\//, '');
  const file = rel === '' ? 'public/index.html'
    : existsSync(`public/${rel}/index.html`) ? `public/${rel}/index.html`
    : existsSync(`public/${rel}.html`) ? `public/${rel}.html` : null;
  if (!file) { problems.push(`missing page (404): ${u}`); continue; }
  if (statSync(file).size < 1000) problems.push(`redirect stub in sitemap: ${u}`);
  if (/noindex/.test(readFileSync(file, 'utf8'))) problems.push(`noindex page in sitemap: ${u}`);
}
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`sitemap OK: ${urls.length} canonical URLs, all real pages`);
