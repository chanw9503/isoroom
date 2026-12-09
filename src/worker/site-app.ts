import { pageMetaFor, roomIdOf } from '@shared/seo/page-meta';
import { Hono } from 'hono';

import { getDb } from './db/client';
import type { AppEnv } from './env';
import { robotsTxt, sitemapXml } from './seo/crawler-files';
import { escapeHtml } from './seo/escape';
import { headTags } from './seo/head-tags';
import { findRoomName, listRoomIds } from './services/rooms';

type SiteBindings = AppEnv['Bindings'];

/** 정식 주소(SITE_ORIGIN)가 있으면 그것, 없으면 지금 들어온 주소 (workers.dev, 미리보기) */
function originOf(env: SiteBindings, url: string): string {
  return env.SITE_ORIGIN?.replace(/\/+$/, '') || new URL(url).origin;
}

/** 사장님 Worker(ADR 31)는 검색에 올리지 않는다 */
const isAdminWorker = (env: SiteBindings) => env.ADMIN_ENABLED === '1';

const normalizePath = (pathname: string) =>
  pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;

async function roomNameFor(env: SiteBindings, pathname: string): Promise<string | undefined> {
  const roomId = roomIdOf(pathname);
  if (!roomId) return undefined;
  try {
    return await findRoomName(getDb(env), env.STUDIO_ID, roomId);
  } catch {
    // 장부를 못 읽어도 페이지는 열려야 한다. 이번 응답만 검색에서 빼고 화면은 그대로 준다
    return undefined;
  }
}

/**
 * API·사진이 아닌 주소 (ADR 41): 빌드된 페이지(SPA 껍데기)를 받아 주소에 맞는 제목·설명·미리보기·
 * 구조화 데이터를 <head>에 끼워 넣는다. 검색 로봇이 JS를 돌리지 않아도 읽을 수 있게 하려는 것.
 */
export const siteApp = new Hono<AppEnv>()
  .get('/robots.txt', (c) => {
    const body = robotsTxt(originOf(c.env, c.req.url), { blockAll: isAdminWorker(c.env) });
    return c.text(body);
  })
  .get('/sitemap.xml', async (c) => {
    if (isAdminWorker(c.env)) return c.notFound();
    const roomIds = await listRoomIds(getDb(c.env), c.env.STUDIO_ID);
    return c.body(sitemapXml(originOf(c.env, c.req.url), roomIds), 200, {
      'content-type': 'application/xml; charset=utf-8',
    });
  })
  .get('*', async (c) => {
    const page = await c.env.ASSETS.fetch(c.req.raw);
    if (!page.headers.get('content-type')?.includes('text/html')) return page;

    const pathname = normalizePath(new URL(c.req.url).pathname);
    const admin = isAdminWorker(c.env);
    const roomName = admin ? undefined : await roomNameFor(c.env, pathname);
    const found = pageMetaFor(pathname, { roomName });
    const meta = admin ? { ...found, indexable: false } : found;
    const tags = headTags({
      meta,
      origin: originOf(c.env, c.req.url),
      pathname,
      withBusiness: meta.indexable && pathname === '/',
    });

    return new HTMLRewriter()
      .on('title', {
        element(el) {
          el.setInnerContent(escapeHtml(meta.title), { html: true });
        },
      })
      .on('head', {
        element(el) {
          el.append(tags, { html: true });
        },
      })
      .transform(page);
  })
  .all('*', (c) => c.env.ASSETS.fetch(c.req.raw));
