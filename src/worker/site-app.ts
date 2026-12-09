import { normalizePath, pageMetaFor, roomIdOf } from '@shared/seo/page-meta';
import { createBaseApp } from './app';
import { getDb } from './db/client';
import type { AppEnv } from './env';
import { robotsTxt, sitemapXml } from './seo/crawler-files';
import { escapeHtml } from './seo/escape';
import { headTags } from './seo/head-tags';
import { errorNameOf, logFailure } from './lib/logger';
import { PRIVATE_PAGE_HEADERS } from './lib/private-page';
import { findRoomName, listRoomIds } from './services/rooms';

type Bindings = AppEnv['Bindings'];

/** 정식 주소(SITE_ORIGIN)가 있으면 그것, 없으면 지금 들어온 주소 (workers.dev, 미리보기) */
function originOf(env: Bindings, url: string): string {
  return env.SITE_ORIGIN?.replace(/\/+$/, '') || new URL(url).origin;
}

/** 사장님 Worker(ADR 31)는 검색에 올리지 않는다 */
const isAdminWorker = (env: Bindings) => env.ADMIN_ENABLED === '1';

async function roomNameFor(
  env: Bindings,
  pathname: string,
  requestId: string,
): Promise<string | undefined> {
  const roomId = roomIdOf(pathname);
  if (!roomId) return undefined;
  try {
    return await findRoomName(getDb(env), env.STUDIO_ID, roomId);
  } catch (error) {
    // 장부를 못 읽어도 페이지는 열려야 한다. 기록만 남기고 이번 응답은 검색에서 뺀다
    logFailure({
      requestId,
      code: 'INTERNAL',
      route: '/rooms/:roomId',
      errorName: errorNameOf(error),
    });
    return undefined;
  }
}

/** 빌드 때 미리 그린 랜딩 (ADR 42, scripts/prerender-landing.ts가 dist/client/prerendered/home.html로 만든다) */
const PRERENDERED_HOME_PATH = '/prerendered/home';

/**
 * 빌드된 페이지. 첫 주소는 미리 그린 랜딩을 쓴다. 다시 온 손님이 같은 판을 갖고 있으면 그 304를 그대로 준다.
 * 파일이 없을 때(개발 서버)는 정적 파일 설정(SPA)이 보통 페이지를 200으로 주므로 그대로 쓰면 된다.
 * 404 같은 다른 실패만 보통 페이지로 대신한다.
 */
async function fetchPage(assets: Fetcher, request: Request, pathname: string): Promise<Response> {
  if (pathname === '/') {
    const prerendered = await assets.fetch(
      new Request(new URL(PRERENDERED_HOME_PATH, request.url), request),
    );
    if (prerendered.ok || prerendered.status === 304) return prerendered;
  }
  return assets.fetch(request);
}

/** 검색에서 뺄 페이지는 헤더로도 알린다. 예약 확인(/b/)은 주소가 다른 곳으로 새지 않게 리퍼러도 막는다 */
function withPageHeaders(res: Response, pathname: string, indexable: boolean): Response {
  if (indexable) return res;
  const page = new Response(res.body, res);
  if (pathname.startsWith('/b/')) {
    for (const [name, value] of Object.entries(PRIVATE_PAGE_HEADERS)) page.headers.set(name, value);
  } else {
    page.headers.set('X-Robots-Tag', PRIVATE_PAGE_HEADERS['X-Robots-Tag']);
  }
  return page;
}

/**
 * API·사진이 아닌 주소 (ADR 41): 빌드된 페이지(SPA 껍데기)를 받아 주소에 맞는 제목·설명·미리보기·
 * 구조화 데이터를 <head>에 끼워 넣는다. 검색 로봇이 JS를 돌리지 않아도 읽을 수 있게 하려는 것.
 */
export const siteApp = createBaseApp()
  .get('/robots.txt', (c) => {
    const body = robotsTxt(originOf(c.env, c.req.url), { blockAll: isAdminWorker(c.env) });
    return c.text(body);
  })
  .get('/sitemap.xml', async (c) => {
    if (isAdminWorker(c.env)) return c.notFound();
    const roomIds = await listRoomIds(getDb(c.env), c.env.STUDIO_ID);
    return c.body(sitemapXml(originOf(c.env, c.req.url), roomIds), 200, {
      'content-type': 'application/xml; charset=utf-8',
      // 방 목록은 자주 바뀌지 않는다. 로봇이 여러 번 와도 한 시간은 장부를 다시 읽지 않게
      'cache-control': 'public, max-age=3600',
    });
  })
  // 미리 그린 파일은 첫 주소로만 내준다. 바로 열면 JS가 다른 페이지로 바꿔 버리는 랜딩 복사본이 된다
  .get(`${PRERENDERED_HOME_PATH}*`, (c) => c.notFound())
  .get('*', async (c) => {
    const pathname = normalizePath(c.req.path);
    const admin = isAdminWorker(c.env);
    // 페이지 파일과 방 이름(장부)은 서로 기다릴 필요가 없어 함께 받는다
    const [page, roomName] = await Promise.all([
      fetchPage(c.env.ASSETS, c.req.raw, pathname),
      admin ? undefined : roomNameFor(c.env, pathname, c.get('requestId')),
    ]);
    if (!page.headers.get('content-type')?.includes('text/html')) return page;

    const found = pageMetaFor(pathname, { roomName });
    const meta = admin ? { ...found, indexable: false } : found;
    const tags = headTags({ meta, origin: originOf(c.env, c.req.url), pathname });

    const html = new HTMLRewriter()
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
    return withPageHeaders(html, pathname, meta.indexable);
  })
  .all('*', (c) => c.env.ASSETS.fetch(c.req.raw));
