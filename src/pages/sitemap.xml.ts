import { readContent } from '../lib/content.mjs';
import { visibleArchive } from '../lib/design.mjs';

export function GET() {
  const paths=['/','/privacy/'];
  if(visibleArchive(readContent()))paths.push('/past-reads/');
  const urls=paths.map(path=>`<url><loc>https://www.ruslitiki.com${path}</loc></url>`).join('');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`, {headers:{'Content-Type':'application/xml; charset=utf-8'}});
}
