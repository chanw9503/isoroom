import { INDEXABLE_PATHS } from '@shared/seo/page-meta';

/** 예약 단계·예약 확인·내 정보·사장님 화면·API는 검색 로봇이 들어오지 않게 막는다 */
const BLOCKED_PATHS = [
  '/api/',
  '/admin',
  '/b/',
  '/my',
  '/rooms/*/time',
  '/rooms/*/info',
  '/rooms/*/inquiry',
];

export function robotsTxt(origin: string, { blockAll }: { blockAll: boolean }): string {
  if (blockAll) return 'User-agent: *\nDisallow: /\n';
  const disallow = BLOCKED_PATHS.map((path) => `Disallow: ${path}`).join('\n');
  return `User-agent: *\n${disallow}\n\nSitemap: ${origin}/sitemap.xml\n`;
}

export function sitemapXml(origin: string, roomIds: readonly string[]): string {
  const paths = [...INDEXABLE_PATHS, ...roomIds.map((id) => `/rooms/${encodeURIComponent(id)}`)];
  const urls = paths.map((path) => `  <url><loc>${origin}${path}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
