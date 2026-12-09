import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory } from '@tanstack/react-router';
import { RouterProvider } from '@tanstack/react-router';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Availability, SlotState } from '@shared/schemas/availability';
import { fixedClock, type KstDate } from '@shared/time/kst';

import { createQueryClient } from '../api/query-client';
import { ClockContext } from '../shared/hooks/use-clock';
import { createAppRouter } from '../router';
import { problem, TEST_FLOOR, TEST_ROOMS } from '../test/msw/handlers';
import { server } from '../test/msw/server';

// 방 목록은 기본 응답(TEST_ROOMS: 아트홀, 관현악 A, 피아노 1)을 쓰고, 빈 시간표만 날짜마다 정한다.

/** 적지 않은 칸은 모두 빈 칸 */
function makeDay(
  date: KstDate,
  states: Record<string, Record<number, SlotState>> = {},
): Availability {
  return {
    date,
    rooms: TEST_ROOMS.map((room) => ({
      roomId: room.id,
      hours: Array.from({ length: 12 }, (_, i) => {
        const hour = 10 + i;
        return { hour, state: states[room.id]?.[hour] ?? 'free' };
      }),
    })),
  };
}

// 12/6: 16시 관현악 A는 입금 대기, 17시는 두 방 모두 차서 마감
// 12/7: 10시 마감
const DAYS: Record<KstDate, Availability> = {
  '2026-12-06': makeDay('2026-12-06', { a: { 16: 'pending', 17: 'booked' }, p1: { 17: 'booked' } }),
  '2026-12-07': makeDay('2026-12-07', { a: { 10: 'booked' }, p1: { 10: 'booked' } }),
};

function dayOf(date: KstDate): Availability {
  return DAYS[date] ?? makeDay(date);
}

/** GET /api/availability?date= 응답을 날짜별로 정한다 */
function serveAvailability(respond: (date: KstDate) => Promise<Response> | Response) {
  server.use(
    http.get('/api/availability', ({ request }) =>
      respond(new URL(request.url).searchParams.get('date') ?? ''),
    ),
  );
}

/** 배치(층 지도) 보기로 연다 */
const MAP = '/rooms?view=map';

function renderHome(url = '/rooms', now = '2026-12-06 13:20') {
  const queryClient = createQueryClient();
  const router = createAppRouter(queryClient, {
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  render(
    <ClockContext value={fixedClock(now)}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ClockContext>,
  );
  return { router };
}

/** PC 화면 폭(1024px 이상)으로 본다 */
function useDesktopWidth() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(min-width: 1024px)',
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

/** 폰 화면 아래에 늘 떠 있는 예약 바 */
function bookingBar() {
  return screen.findByRole('region', { name: '고른 방 예약' });
}

/** 사진 목록에서 방 하나의 항목 */
async function photoItem(name: string) {
  const list = await screen.findByRole('list', { name: '방 목록' });
  const heading = await within(list).findByRole('heading', { name });
  const item = heading.closest('li');
  if (!item) throw new Error(`${name} 항목이 없다`);
  return within(item);
}

async function openWhenSheet() {
  await userEvent.click(await screen.findByRole('button', { name: /날짜와 시간 바꾸기/ }));
  return screen.findByRole('dialog', { name: '언제 연습할까요?' });
}

beforeEach(() => {
  serveAvailability((date) => HttpResponse.json(dayOf(date)));
});

describe('홈 (층 지도)', () => {
  describe('처음 열면', () => {
    it('오늘과 지금 예약할 수 있는 가장 빠른 시간이 골라져 있다', async () => {
      // 실행
      renderHome();
      // 확인
      expect(
        await screen.findByRole('button', { name: '12월 6일 (일) · 15:00, 날짜와 시간 바꾸기' }),
      ).toBeVisible();
    });

    it('지도의 방 버튼 이름에 상태 글자가 있다 (색 없이도 읽힘)', async () => {
      renderHome(MAP);
      expect(await screen.findByRole('button', { name: /^관현악 A, 예약 가능/ })).toBeVisible();
      expect(screen.getByRole('button', { name: /^아트홀, 문의 후 예약/ })).toBeVisible();
    });

    it('방 버튼은 악기와 인원, 1시간 가격을 글자로 읽힌다', async () => {
      renderHome(MAP);
      expect(
        await screen.findByRole('button', {
          name: '관현악 A, 예약 가능, 업라이트 피아노, 보면대 6개, 최대 6명, 1시간 12,000원',
        }),
      ).toBeVisible();
    });

    it('층 지도 위에 "어느 방에서 연습할까요?" 제목이 보인다', async () => {
      renderHome();
      expect(
        await screen.findByRole('heading', { level: 2, name: '어느 방에서 연습할까요?' }),
      ).toBeVisible();
    });

    it('바로 예약할 수 있는 빈 방 수를 보여준다 (아트홀 제외)', async () => {
      renderHome();
      expect(await screen.findByText('빈 방 2개')).toBeVisible();
    });

    it('주소에 고를 수 없는 날짜·시간이 오면 기본값으로 연다', async () => {
      renderHome('/rooms?date=2026-12-30&hour=19');
      expect(
        await screen.findByRole('button', { name: '12월 6일 (일) · 15:00, 날짜와 시간 바꾸기' }),
      ).toBeVisible();
    });

    it('주소의 날짜·시간을 그대로 연다 (새로고침해도 그대로)', async () => {
      renderHome('/rooms?date=2026-12-06&hour=16&view=map');
      expect(
        await screen.findByRole('button', { name: '12월 6일 (일) · 16:00, 날짜와 시간 바꾸기' }),
      ).toBeVisible();
      expect(await screen.findByRole('button', { name: /^관현악 A, 예약 중/ })).toBeVisible();
    });
  });

  describe('사진 목록 (처음 보기)', () => {
    it('처음 열면 사진 목록이 보이고 보기 방식은 "사진"이 골라져 있다', async () => {
      // 실행
      renderHome();
      // 확인
      expect(await screen.findByRole('list', { name: '방 목록' })).toBeVisible();
      expect(screen.getByRole('button', { name: '사진', pressed: true })).toBeVisible();
      expect(screen.getByRole('button', { name: '배치', pressed: false })).toBeVisible();
    });

    it('빈 방은 고른 시간 상태, 장비·인원, 이어서 빈 시간, 1시간 가격을 글자로 보여준다', async () => {
      // 실행
      renderHome();
      // 확인: 12/6 15시 관현악 A는 비어 있고 16시는 입금 대기다
      const item = await photoItem('관현악 A');
      expect(item.getByText('15시 비어 있음')).toBeVisible();
      expect(item.getByText('업라이트 피아노 · 보면대 6개 · 최대 6명')).toBeVisible();
      expect(item.getByText('16:00까지 비어 있어요')).toBeVisible();
      expect(item.getByText('12,000원')).toBeVisible();
    });

    it('빈 방의 예약 버튼은 고른 날짜·시간으로 그 방 시간 고르기 주소로 간다', async () => {
      renderHome();
      const item = await photoItem('관현악 A');
      expect(item.getByRole('link', { name: '관현악 A 15:00부터 예약하기' })).toHaveAttribute(
        'href',
        '/rooms/a/time?date=2026-12-06&from=15',
      );
    });

    it('방 사진과 이름을 누르면 고른 날짜·시간으로 방 보기 주소로 간다', async () => {
      renderHome();
      const item = await photoItem('관현악 A');
      expect(item.getByRole('link', { name: '관현악 A, 15시 비어 있음, 방 보기' })).toHaveAttribute(
        'href',
        '/rooms/a?date=2026-12-06&hour=15',
      );
    });

    it('문의로 받는 방은 "문의 후 예약"이고 문의하기 버튼이 그 시간으로 간다', async () => {
      renderHome();
      const item = await photoItem('아트홀');
      expect(item.getByText('문의 후 예약')).toBeVisible();
      expect(item.getByRole('link', { name: '아트홀 대관 문의하기' })).toHaveAttribute(
        'href',
        '/rooms/hall/time?date=2026-12-06&from=15',
      );
    });

    it('고른 시간이 찬 방은 "예약됨"이고 다른 시간 고르기로 간다', async () => {
      renderHome('/rooms?date=2026-12-06&hour=17');
      const item = await photoItem('관현악 A');
      expect(item.getByText('예약됨')).toBeVisible();
      expect(item.getByRole('link', { name: '관현악 A 다른 시간 고르기' })).toHaveAttribute(
        'href',
        '/rooms/a/time?date=2026-12-06',
      );
    });

    it('방 보기 링크 이름에 상태 글자가 있다 (화면 낭독기도 찬 이유를 읽음)', async () => {
      renderHome('/rooms?date=2026-12-06&hour=17');
      const item = await photoItem('관현악 A');
      expect(item.getByRole('link', { name: '관현악 A, 예약됨, 방 보기' })).toBeVisible();
    });

    it('바로 예약할 수 있는 방이 먼저, 문의로 받는 방은 맨 뒤에 나온다', async () => {
      renderHome();
      const list = await screen.findByRole('list', { name: '방 목록' });
      const names = (await within(list).findAllByRole('heading')).map((h) => h.textContent);
      expect(names).toEqual(['관현악 A', '피아노 1', '아트홀']);
    });

    it('문의로 받는 방에는 사장님 확인 안내 한 줄이 있다', async () => {
      renderHome();
      const item = await photoItem('아트홀');
      expect(item.getByText('날짜·인원을 남기면 사장님이 확인해 드려요')).toBeVisible();
    });

    it('불러오는 중에도 사진·배치 바꾸기가 보인다', async () => {
      serveAvailability(async () => {
        await delay('infinite');
        return HttpResponse.json({});
      });
      renderHome();
      expect(await screen.findByRole('button', { name: '배치', pressed: false })).toBeVisible();
    });

    it('입금을 기다리는 시간은 "예약 중"이다', async () => {
      renderHome('/rooms?date=2026-12-06&hour=16');
      const item = await photoItem('관현악 A');
      expect(item.getByText('예약 중')).toBeVisible();
    });

    it('대표 사진이 있으면 그 사진을, 없으면 사진 없이 글자만 보여준다', async () => {
      // 준비: 관현악 A만 대표 사진이 있다
      const cover = { src: '/media/rooms/a/x-1280.webp', alt: '관현악 A 방 전체', isSample: false };
      server.use(
        http.get('/api/rooms', () =>
          HttpResponse.json({
            rooms: TEST_ROOMS.map((room) =>
              room.id === 'a' ? { ...room, coverPhoto: cover } : room,
            ),
            floorLayout: TEST_FLOOR,
          }),
        ),
      );
      // 실행
      renderHome();
      // 확인
      expect(
        (await photoItem('관현악 A')).getByRole('img', { name: '관현악 A 방 전체' }),
      ).toBeVisible();
      expect((await photoItem('피아노 1')).queryByRole('img')).not.toBeInTheDocument();
    });

    it('"배치"를 누르면 주소에 남고 층 지도가 보인다', async () => {
      // 준비
      const { router } = renderHome();
      // 실행
      await userEvent.click(await screen.findByRole('button', { name: '배치' }));
      // 확인
      expect(router.state.location.search).toMatchObject({ view: 'map' });
      expect(await screen.findByRole('button', { name: /^관현악 A, 예약 가능/ })).toBeVisible();
      expect(screen.queryByRole('list', { name: '방 목록' })).not.toBeInTheDocument();
    });

    it('배치 보기에서 날짜·시간을 바꿔도 배치 보기 그대로다', async () => {
      // 준비
      renderHome(MAP);
      const sheet = await openWhenSheet();
      // 실행
      await userEvent.click(await within(sheet).findByRole('button', { name: '16:00' }));
      // 확인
      expect(await screen.findByRole('button', { name: /^관현악 A, 예약 중/ })).toBeVisible();
    });

    it('사진 목록에서는 폰 아래 예약 바가 없다 (항목마다 예약 버튼이 있어서)', async () => {
      renderHome();
      await screen.findByRole('list', { name: '방 목록' });
      expect(screen.queryByRole('region', { name: '고른 방 예약' })).not.toBeInTheDocument();
    });

    it('불러오는 중에는 목록 자리 모양을 보여준다', async () => {
      serveAvailability(async () => {
        await delay('infinite');
        return HttpResponse.json({});
      });
      renderHome();
      expect(await screen.findByRole('status', { name: '방 목록을 불러오는 중' })).toBeVisible();
    });

    it('새 날짜를 불러오는 동안 이전 상태의 예약 버튼은 누를 수 없다', async () => {
      // 준비: 12/8은 아직 응답이 오지 않는다
      const { router } = renderHome();
      await photoItem('관현악 A');
      serveAvailability(async (date) => {
        if (date === '2026-12-08') await delay('infinite');
        return HttpResponse.json(dayOf(date));
      });
      // 실행
      await router.navigate({ to: '/rooms', search: { date: '2026-12-08', hour: 19 } });
      // 확인
      const item = await photoItem('관현악 A');
      expect(await item.findByRole('link', { name: /^관현악 A .*예약하기$/ })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
    });
  });

  describe('PC 사진 목록', () => {
    beforeEach(() => useDesktopWidth());
    afterEach(() => vi.unstubAllGlobals());

    it('PC도 처음에는 사진 목록이고 예약 버튼이 시간 고르기로 간다', async () => {
      renderHome();
      const item = await photoItem('관현악 A');
      expect(item.getByRole('link', { name: '관현악 A 15:00부터 예약하기' })).toHaveAttribute(
        'href',
        '/rooms/a/time?date=2026-12-06&from=15',
      );
    });
  });

  describe('날짜·시간 창', () => {
    it('버튼을 누르면 날짜 줄과 시작 시간 칸이 한 창에 열린다', async () => {
      // 준비
      renderHome();
      // 실행
      const sheet = await openWhenSheet();
      // 확인
      expect(
        within(sheet).getByRole('button', { name: '12월 6일 일요일', pressed: true }),
      ).toBeVisible();
      expect(within(sheet).getByRole('button', { name: '15:00', pressed: true })).toBeEnabled();
    });

    it('빈 방이 없는 시간은 "마감"이고 누를 수 없다', async () => {
      renderHome();
      const sheet = await openWhenSheet();
      expect(await within(sheet).findByRole('button', { name: '17:00 마감' })).toBeDisabled();
    });

    it('지난 시간은 누를 수 없다', async () => {
      renderHome();
      const sheet = await openWhenSheet();
      expect(within(sheet).getByRole('button', { name: '14:00 지난 시간' })).toBeDisabled();
    });

    it('다른 날을 누르면 "마감" 시간이 그날 것으로 바뀐다', async () => {
      renderHome();
      const sheet = await openWhenSheet();
      await userEvent.click(within(sheet).getByRole('button', { name: '12월 7일 월요일' }));
      expect(await within(sheet).findByRole('button', { name: '10:00 마감' })).toBeDisabled();
      expect(within(sheet).getByRole('button', { name: '17:00' })).toBeEnabled();
    });

    it('다음 주로 넘겨도 14일 밖 날짜는 없다', async () => {
      renderHome();
      const sheet = await openWhenSheet();
      await userEvent.click(within(sheet).getByRole('button', { name: '다음 주' }));
      expect(within(sheet).getByRole('button', { name: '12월 19일 토요일' })).toBeVisible();
      expect(within(sheet).queryByRole('button', { name: /12월 20일/ })).not.toBeInTheDocument();
      expect(within(sheet).getByRole('button', { name: '다음 주' })).toBeDisabled();
    });

    it('시간을 누르면 창이 닫히고 주소와 지도가 바뀐다', async () => {
      // 준비
      const { router } = renderHome(MAP);
      const sheet = await openWhenSheet();
      // 실행
      await userEvent.click(await within(sheet).findByRole('button', { name: '16:00' }));
      // 확인
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(router.state.location.search).toEqual({ date: '2026-12-06', hour: 16, view: 'map' });
      expect(await screen.findByRole('button', { name: /^관현악 A, 예약 중/ })).toBeVisible();
    });

    it('"달력으로 보기"에서 날짜를 누르면 날짜 줄로 돌아와 그 날짜가 골라져 있다', async () => {
      // 준비
      renderHome();
      const sheet = await openWhenSheet();
      // 실행
      await userEvent.click(within(sheet).getByRole('button', { name: '달력으로 보기' }));
      expect(within(sheet).getByRole('button', { name: '12월 25일 금요일' })).toBeDisabled();
      await userEvent.click(within(sheet).getByRole('button', { name: '12월 8일 화요일' }));
      // 확인
      expect(
        within(sheet).getByRole('button', { name: '12월 8일 화요일', pressed: true }),
      ).toBeVisible();
      expect(within(sheet).queryByRole('button', { name: '달력으로 보기' })).toBeVisible();
    });
  });

  describe('폰에서 방을 누르면', () => {
    it('아무 방도 고르지 않았을 때 예약 바에 "방을 골라 주세요"가 보이고 예약 버튼은 누를 수 없다', async () => {
      // 실행
      renderHome(MAP);
      // 확인
      const bar = await bookingBar();
      expect(within(bar).getByText('방을 골라 주세요')).toBeVisible();
      expect(within(bar).getByRole('button', { name: '예약하기' })).toBeDisabled();
    });

    it('누른 방이 골라지고 다른 화면으로 넘어가지 않는다', async () => {
      // 준비
      const { router } = renderHome(MAP);
      // 실행
      await userEvent.click(await screen.findByRole('button', { name: /^관현악 A/ }));
      // 확인
      expect(screen.getByRole('button', { name: /^관현악 A/, pressed: true })).toBeVisible();
      expect(router.state.location.pathname).toBe('/rooms');
    });

    it('예약 바에 고른 방 이름, 인원·가격, 이어서 빈 시간이 보인다', async () => {
      // 준비
      renderHome(MAP);
      // 실행
      await userEvent.click(await screen.findByRole('button', { name: /^관현악 A/ }));
      // 확인: 12/6 관현악 A는 16시부터 차므로 15:00~16:00만 비어 있다
      const bar = await bookingBar();
      expect(within(bar).getByText('관현악 A')).toBeVisible();
      expect(within(bar).getByText('최대 6명 · 1시간 12,000원')).toBeVisible();
      expect(within(bar).getByText('15:00~16:00 비어 있어요')).toBeVisible();
    });

    it('예약 바의 예약하기는 고른 날짜·시간으로 그 방 시간 고르기 주소로 간다', async () => {
      renderHome(MAP);
      await userEvent.click(await screen.findByRole('button', { name: /^관현악 A/ }));
      const bar = await bookingBar();
      expect(within(bar).getByRole('link', { name: '15:00부터 예약하기' })).toHaveAttribute(
        'href',
        '/rooms/a/time?date=2026-12-06&from=15',
      );
    });

    it('예약 바의 방 보기는 고른 날짜·시간으로 방 보기 주소로 간다', async () => {
      renderHome(MAP);
      await userEvent.click(await screen.findByRole('button', { name: /^관현악 A/ }));
      const bar = await bookingBar();
      expect(within(bar).getByRole('link', { name: '방 보기' })).toHaveAttribute(
        'href',
        '/rooms/a?date=2026-12-06&hour=15',
      );
    });

    it('문의로 받는 방을 고르면 예약 바에 "대관 문의하기"가 보인다', async () => {
      renderHome(MAP);
      await userEvent.click(await screen.findByRole('button', { name: /^아트홀/ }));
      const bar = await bookingBar();
      expect(within(bar).getByText('사장님께 문의한 뒤 예약해요')).toBeVisible();
      expect(within(bar).getByRole('link', { name: '대관 문의하기' })).toHaveAttribute(
        'href',
        '/rooms/hall/time?date=2026-12-06&from=15',
      );
    });

    it('고른 시간이 찬 방을 고르면 그 이유와 "다른 시간 고르기"가 보인다', async () => {
      // 준비: 12/6 17시는 관현악 A가 예약됨
      renderHome('/rooms?date=2026-12-06&hour=17&view=map');
      // 실행
      await userEvent.click(await screen.findByRole('button', { name: /^관현악 A, 예약됨/ }));
      // 확인
      const bar = await bookingBar();
      expect(within(bar).getByText('이 시간은 예약됐어요')).toBeVisible();
      expect(within(bar).getByRole('link', { name: '다른 시간 고르기' })).toHaveAttribute(
        'href',
        '/rooms/a/time?date=2026-12-06',
      );
    });

    it('날짜·시간을 바꾸면 고른 방이 풀린다', async () => {
      // 준비
      const { router } = renderHome(MAP);
      await userEvent.click(await screen.findByRole('button', { name: /^관현악 A/ }));
      // 실행
      await router.navigate({
        to: '/rooms',
        search: { date: '2026-12-07', hour: 15, view: 'map' },
      });
      // 확인
      const bar = await bookingBar();
      expect(await within(bar).findByText('방을 골라 주세요')).toBeVisible();
      expect(screen.getByRole('button', { name: /^관현악 A/ })).toHaveAttribute(
        'aria-pressed',
        'false',
      );
    });

    it('새 날짜를 불러오는 동안 이전 상태로 방을 누를 수 없다', async () => {
      // 준비: 12/8은 아직 응답이 오지 않는다
      const { router } = renderHome(MAP);
      await screen.findByRole('button', { name: /^관현악 A/ });
      serveAvailability(async (date) => {
        if (date === '2026-12-08') await delay('infinite');
        return HttpResponse.json(dayOf(date));
      });
      // 실행
      await router.navigate({
        to: '/rooms',
        search: { date: '2026-12-08', hour: 19, view: 'map' },
      });
      // 확인
      expect(await screen.findByRole('button', { name: /^관현악 A/ })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
    });
  });

  describe('PC에서 방을 누르면', () => {
    beforeEach(() => useDesktopWidth());
    afterEach(() => vi.unstubAllGlobals());

    it('방 보기 주소로 가고, 고른 날짜·시간이 주소에 그대로 있다', async () => {
      renderHome(MAP);
      const room = await screen.findByRole('link', { name: /^관현악 A/ });
      expect(room).toHaveAttribute('href', '/rooms/a?date=2026-12-06&hour=15');
    });

    it('아래 예약 바는 없다 (방을 누르면 바로 넘어가므로)', async () => {
      renderHome(MAP);
      await screen.findByRole('link', { name: /^관현악 A/ });
      expect(screen.queryByRole('region', { name: '고른 방 예약' })).not.toBeInTheDocument();
    });
  });

  describe('불러오기', () => {
    it('불러오는 중에는 자리 모양을 보여준다', async () => {
      serveAvailability(async () => {
        await delay('infinite');
        return HttpResponse.json({});
      });
      renderHome(MAP);
      expect(await screen.findByRole('status', { name: '층 지도를 불러오는 중' })).toBeVisible();
    });

    it('못 불러오면 "다시 시도"가 보이고, 누르면 다시 불러온다', async () => {
      // 준비
      server.use(http.get('/api/availability', () => problem(404, 'NOT_FOUND'), { once: true }));
      renderHome(MAP);
      // 실행
      await userEvent.click(await screen.findByRole('button', { name: '다시 시도' }));
      // 확인
      expect(await screen.findByRole('button', { name: /^관현악 A/ })).toBeVisible();
    });
  });

  describe('업체 소개', () => {
    it('업체 이름과 한 줄 소개가 보인다', async () => {
      // 실행
      renderHome();
      // 확인
      expect(await screen.findByRole('heading', { level: 1, name: '리앙 스튜디오' })).toBeVisible();
      expect(screen.getByText('피아노·관현악 연습실과 작은 아트홀')).toBeVisible();
    });

    it('영업시간이 "10:00~22:00"으로 보인다', async () => {
      renderHome();
      expect(await screen.findByText('10:00~22:00')).toBeVisible();
    });

    it('방 목록을 받으면 "1시간 8,000원부터"가 보인다', async () => {
      renderHome();
      expect(await screen.findByText('1시간 8,000원부터')).toBeVisible();
    });

    it('방 목록을 못 받아도 소개 글은 보이고 최저 가격 줄만 빠진다', async () => {
      // 준비
      server.use(http.get('/api/rooms', () => problem(404, 'NOT_FOUND')));
      // 실행
      renderHome();
      // 확인
      await screen.findByRole('button', { name: '다시 시도' });
      expect(screen.getByText('피아노·관현악 연습실과 작은 아트홀')).toBeVisible();
      expect(screen.queryByText(/원부터/)).not.toBeInTheDocument();
    });
  });

  describe('영업이 끝난 뒤', () => {
    const CLOSED_NOTE = '오늘 예약은 마감돼서 내일 기준으로 보여 드려요';

    it('밤에 날짜 없이 들어오면 "내일 기준" 안내가 보이고 날짜 버튼은 내일 10:00이다', async () => {
      // 실행
      renderHome('/rooms', '2026-12-06 21:30');
      // 확인
      expect(
        await screen.findByRole('button', { name: '12월 7일 (월) · 10:00, 날짜와 시간 바꾸기' }),
      ).toBeVisible();
      expect(screen.getByText(CLOSED_NOTE)).toBeVisible();
    });

    it('밤이라도 주소에 날짜가 있으면 안내가 보이지 않는다', async () => {
      renderHome('/rooms?date=2026-12-08&hour=19', '2026-12-06 21:30');
      await screen.findByRole('button', { name: '12월 8일 (화) · 19:00, 날짜와 시간 바꾸기' });
      expect(screen.queryByText(CLOSED_NOTE)).not.toBeInTheDocument();
    });

    it('밤에 날짜 없이 들어와 배치 보기에서 방을 골라도 안내가 그대로 있다', async () => {
      // 준비
      renderHome(MAP, '2026-12-06 21:30');
      // 실행
      await userEvent.click(await screen.findByRole('button', { name: /^관현악 A/ }));
      // 확인
      expect(screen.getByRole('button', { name: /^관현악 A/, pressed: true })).toBeVisible();
      expect(screen.getByText(CLOSED_NOTE)).toBeVisible();
    });

    it('낮에 들어오면 안내가 보이지 않는다', async () => {
      renderHome();
      await screen.findByRole('button', { name: /날짜와 시간 바꾸기/ });
      expect(screen.queryByText(CLOSED_NOTE)).not.toBeInTheDocument();
    });
  });

  describe('지도 아래 정보', () => {
    it('이렇게 예약해요 3단계가 순서대로 읽힌다', async () => {
      // 실행
      renderHome();
      // 확인
      const section = await screen.findByRole('region', { name: '이렇게 예약해요' });
      const steps = within(section).getAllByRole('listitem');
      expect(steps.map((step) => within(step).getByRole('heading').textContent)).toEqual([
        '방 고르기',
        '시간 고르고 신청',
        '계좌로 입금',
      ]);
    });

    it('주소 복사를 누르면 주소가 복사되고 "주소를 복사했어요"가 보인다', async () => {
      // 준비
      const user = userEvent.setup();
      renderHome();
      // 실행
      await user.click(await screen.findByRole('button', { name: '주소 복사' }));
      // 확인
      expect(await navigator.clipboard.readText()).toBe('샘플시 샘플구 샘플로 12, 지하 1층');
      expect(await screen.findByText('주소를 복사했어요')).toBeVisible();
    });

    it('복사가 막히면 주소를 길게 눌러 복사하라고 알린다', async () => {
      // 준비
      const user = userEvent.setup();
      renderHome();
      const copyButton = await screen.findByRole('button', { name: '주소 복사' });
      vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('막힘'));
      // 실행
      await user.click(copyButton);
      // 확인
      expect(
        await screen.findByText('복사하지 못했어요. 주소를 길게 눌러 복사해 주세요'),
      ).toBeVisible();
    });
  });
});
