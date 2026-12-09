import worker from '@worker/index';
import { siteApp } from '@worker/site-app';
import { getDb } from '@worker/db/client';
import { createExecutionContext } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';

import { insertRoom, insertStudio } from '../../support/builders';

/** 읽으려 하면 실패하는 장부 (D1 장애 흉내) */
const BROKEN_DB = {
  prepare() {
    throw new Error('D1 down');
  },
} as unknown as D1Database;

const SHELL = `<!doctype html><html lang="ko"><head><meta charset="UTF-8" /><title>리앙 스튜디오 · LIEN STUDIO</title></head><body><div id="root"></div></body></html>`;

/** 빌드된 정적 파일 대신: HTML 껍데기 하나와 그 밖의 파일 */
function fakeAssets(body = SHELL, contentType = 'text/html; charset=utf-8') {
  return {
    fetch: async () => new Response(body, { headers: { 'content-type': contentType } }),
  } as unknown as Fetcher;
}

function request(path: string, bindings: Partial<Env> & Record<string, unknown> = {}) {
  return siteApp.request(
    `https://isoroom.example.workers.dev${path}`,
    {},
    {
      ...env,
      ASSETS: fakeAssets(),
      ...bindings,
    },
  );
}

describe('검색 엔진용 페이지 정보', () => {
  beforeAll(async () => {
    const db = getDb(env);
    await insertStudio(db, { id: env.STUDIO_ID });
    await insertRoom(db, {
      studioId: env.STUDIO_ID,
      id: 'piano-1',
      name: '피아노 1',
      sortOrder: 1,
    });
    await insertRoom(db, { studioId: env.STUDIO_ID, id: 'hall', name: '아트홀', sortOrder: 2 });
    await insertRoom(db, { studioId: env.STUDIO_ID, id: 'closed', isActive: false });
  });

  describe('HTML에 끼워 넣는 정보', () => {
    it('첫 주소(/)에 제목·설명·링크 미리보기·대표 주소를 넣는다', async () => {
      const res = await request('/');
      const html = await res.text();

      expect(res.status).toBe(200);
      expect(html).toMatch(/<title>리앙 스튜디오 · [^<]*연습실[^<]*<\/title>/);
      expect(html).toContain('<meta name="description"');
      expect(html).toContain('<meta property="og:title"');
      expect(html).toContain(
        '<meta property="og:image" content="https://isoroom.example.workers.dev/images/og/default.jpg"',
      );
      expect(html).toContain('<link rel="canonical" href="https://isoroom.example.workers.dev/"');
      expect(html).not.toContain('noindex');
    });

    it('첫 주소(/)에만 업체 구조화 데이터(JSON-LD)를 넣는다', async () => {
      const home = await (await request('/')).text();
      const rooms = await (await request('/rooms')).text();

      const json = home.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)?.[1];
      expect(JSON.parse(json ?? 'null')).toMatchObject({
        '@context': 'https://schema.org',
        '@type': 'LocalBusiness',
        name: '리앙 스튜디오',
        url: 'https://isoroom.example.workers.dev/',
      });
      expect(rooms).not.toContain('application/ld+json');
    });

    it('방 상세는 장부의 방 이름을 제목에 넣는다', async () => {
      const html = await (await request('/rooms/piano-1')).text();

      expect(html).toContain('<title>피아노 1 · 리앙 스튜디오</title>');
      expect(html).not.toContain('noindex');
    });

    it('예약을 받지 않는 방이나 없는 방은 검색에서 뺀다', async () => {
      for (const path of ['/rooms/closed', '/rooms/nope']) {
        const html = await (await request(path)).text();
        expect(html).toContain('<meta name="robots" content="noindex"');
        expect(html).not.toContain('rel="canonical"');
      }
    });

    it('예약 확인 페이지는 검색에서 뺀다', async () => {
      const html = await (await request('/b/AB12CD')).text();

      expect(html).toContain('<meta name="robots" content="noindex"');
    });

    it('정식 주소(SITE_ORIGIN)가 있으면 대표 주소와 미리보기 그림을 그 주소로 쓴다', async () => {
      const html = await (
        await request('/rooms', { SITE_ORIGIN: 'https://lien.example.com' })
      ).text();

      expect(html).toContain('<link rel="canonical" href="https://lien.example.com/rooms"');
      expect(html).toContain('content="https://lien.example.com/images/og/default.jpg"');
    });

    it('방 이름에 따옴표·꺾쇠가 있어도 태그가 깨지지 않게 이스케이프한다', async () => {
      const db = getDb(env);
      await insertRoom(db, { studioId: env.STUDIO_ID, id: 'quote', name: '"방" <b>&' });

      const html = await (await request('/rooms/quote')).text();

      expect(html).toContain('<title>&quot;방&quot; &lt;b&gt;&amp; · 리앙 스튜디오</title>');
      expect(html).not.toContain('<b>&');
    });

    it('HTML이 아닌 파일은 그대로 돌려준다', async () => {
      const res = await request('/favicon.ico', { ASSETS: fakeAssets('ICO', 'image/x-icon') });

      expect(res.headers.get('content-type')).toBe('image/x-icon');
      expect(await res.text()).toBe('ICO');
    });

    it('사장님 Worker에서는 모든 페이지를 검색에서 뺀다', async () => {
      const html = await (await request('/', { ADMIN_ENABLED: '1' })).text();

      expect(html).toContain('<meta name="robots" content="noindex"');
      expect(html).not.toContain('application/ld+json');
    });
  });

  describe('GET /robots.txt', () => {
    it('예약 단계·예약 확인·사장님 화면은 막고 사이트맵 주소를 알려 준다', async () => {
      const res = await request('/robots.txt');
      const text = await res.text();

      expect(res.headers.get('content-type')).toContain('text/plain');
      expect(text).toContain('User-agent: *');
      for (const path of ['/api/', '/admin', '/b/', '/my']) {
        expect(text).toContain(`Disallow: ${path}`);
      }
      expect(text).toContain('Sitemap: https://isoroom.example.workers.dev/sitemap.xml');
    });

    it('사장님 Worker는 전부 막는다', async () => {
      const text = await (await request('/robots.txt', { ADMIN_ENABLED: '1' })).text();

      expect(text).toContain('Disallow: /\n');
      expect(text).not.toContain('Sitemap:');
    });
  });

  describe('GET /sitemap.xml', () => {
    it('첫 주소, 예약 목록, 예약 받는 방, 안내 페이지를 싣는다', async () => {
      const res = await request('/sitemap.xml');
      const xml = await res.text();

      expect(res.headers.get('content-type')).toContain('application/xml');
      const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
      const origin = 'https://isoroom.example.workers.dev';
      expect(locs).toEqual(
        expect.arrayContaining([
          `${origin}/`,
          `${origin}/rooms`,
          `${origin}/rooms/piano-1`,
          `${origin}/rooms/hall`,
          `${origin}/policy/refund`,
        ]),
      );
      expect(locs).not.toContain(`${origin}/rooms/closed`);
    });

    it('사장님 Worker에는 사이트맵이 없다', async () => {
      const res = await request('/sitemap.xml', { ADMIN_ENABLED: '1' });

      expect(res.status).toBe(404);
    });
  });

  describe('응답 헤더', () => {
    it('예약 확인 페이지는 리퍼러를 보내지 않고 검색 제외 헤더를 붙인다', async () => {
      const res = await request('/b/AB12CD');

      expect(res.headers.get('referrer-policy')).toBe('no-referrer');
      expect(res.headers.get('x-robots-tag')).toBe('noindex');
    });

    it('검색에 올리는 페이지에는 검색 제외 헤더가 없다', async () => {
      const res = await request('/');

      expect(res.headers.get('x-robots-tag')).toBeNull();
    });

    it('사장님 Worker 페이지에는 검색 제외 헤더를 붙인다', async () => {
      const res = await request('/', { ADMIN_ENABLED: '1' });

      expect(res.headers.get('x-robots-tag')).toBe('noindex');
    });
  });

  describe('장부를 못 읽을 때', () => {
    it('방 상세는 그래도 페이지를 내주고 이번 응답만 검색에서 뺀다', async () => {
      const res = await request('/rooms/piano-1', { DB: BROKEN_DB });
      const html = await res.text();

      expect(res.status).toBe(200);
      expect(html).toContain('<div id="root">');
      expect(html).toContain('<meta name="robots" content="noindex"');
    });

    it('사이트맵은 500 INTERNAL을 Problem Details로 준다', async () => {
      const res = await request('/sitemap.xml', { DB: BROKEN_DB });

      expect(res.status).toBe(500);
      expect(await res.json()).toMatchObject({ code: 'INTERNAL' });
    });
  });

  describe('미리 그린 랜딩 (첫 주소)', () => {
    const PRERENDERED = SHELL.replace(
      '<div id="root"></div>',
      '<div id="root" data-prerendered="landing"><main>연습실을 만들었어요</main></div>',
    );

    /** 주소별로 다른 파일을 주는 정적 파일 (없으면 404) */
    function assetsWith(files: Record<string, string>) {
      return {
        fetch: async (input: Request | string) => {
          const { pathname } = new URL(typeof input === 'string' ? input : input.url);
          const body = files[pathname];
          return body === undefined
            ? new Response('not found', { status: 404 })
            : new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8' } });
        },
      } as unknown as Fetcher;
    }

    it('첫 주소는 미리 그린 페이지에 검색 정보를 넣어 준다', async () => {
      // 준비
      const ASSETS = assetsWith({ '/': SHELL, '/prerendered/home': PRERENDERED });

      // 실행
      const res = await request('/', { ASSETS });
      const html = await res.text();

      // 확인
      expect(res.status).toBe(200);
      expect(html).toContain('연습실을 만들었어요');
      expect(html).toContain('<meta property="og:title"');
    });

    it('미리 그린 페이지가 없으면 기본 페이지를 준다', async () => {
      // 준비
      const ASSETS = assetsWith({ '/': SHELL });

      // 실행
      const res = await request('/', { ASSETS });
      const html = await res.text();

      // 확인
      expect(res.status).toBe(200);
      expect(html).toContain('<div id="root"></div>');
    });

    it('다시 온 손님이 같은 판을 가지고 있으면 미리 그린 페이지의 304를 그대로 준다', async () => {
      // 준비: 미리 그린 페이지만 ETag가 맞아 304를 주는 정적 파일
      const ASSETS = {
        fetch: async (input: Request) => {
          const { pathname } = new URL(input.url);
          if (
            pathname === '/prerendered/home' &&
            input.headers.get('if-none-match') === '"home-v1"'
          ) {
            return new Response(null, { status: 304, headers: { etag: '"home-v1"' } });
          }
          return new Response(SHELL, { headers: { 'content-type': 'text/html; charset=utf-8' } });
        },
      } as unknown as Fetcher;

      // 실행
      const res = await siteApp.request(
        'https://isoroom.example.workers.dev/',
        { headers: { 'If-None-Match': '"home-v1"' } },
        { ...env, ASSETS },
      );

      // 확인
      expect(res.status).toBe(304);
    });

    it('미리 그린 파일 주소를 바로 열면 404를 준다', async () => {
      // 준비
      const ASSETS = assetsWith({ '/prerendered/home': PRERENDERED });

      // 실행
      const res = await request('/prerendered/home', { ASSETS });

      // 확인
      expect(res.status).toBe(404);
    });

    it('다른 주소는 미리 그린 페이지를 쓰지 않는다', async () => {
      // 준비
      const ASSETS = assetsWith({ '/rooms': SHELL, '/prerendered/home': PRERENDERED });

      // 실행
      const html = await (await request('/rooms', { ASSETS })).text();

      // 확인
      expect(html).not.toContain('data-prerendered');
    });
  });

  describe('주소 나누기 (Worker 입구)', () => {
    function enter(path: string) {
      return worker.fetch(
        new Request(`https://isoroom.example.workers.dev${path}`),
        { ...env, ASSETS: fakeAssets() },
        createExecutionContext(),
      );
    }

    it('/api/ 주소는 API가 받는다', async () => {
      const res = await enter('/api/health');

      expect(await res.json()).toEqual({ status: 'ok' });
    });

    it('그 밖의 페이지 주소는 검색 정보를 넣은 페이지를 준다', async () => {
      const html = await (await enter('/rooms')).text();

      expect(html).toContain('<title>연습실 예약 · 리앙 스튜디오</title>');
    });
  });
});
