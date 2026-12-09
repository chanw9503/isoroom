import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Availability, SlotState } from '@shared/schemas/availability';
import { fixedClock, type KstDate } from '@shared/time/kst';

import { createQueryClient } from '../api/query-client';
import { ClockContext } from '../shared/hooks/use-clock';
import { createAppRouter } from '../router';
import { problem, TEST_ROOMS } from '../test/msw/handlers';
import { server } from '../test/msw/server';

// 지금은 12/6(일) 13:20. 피아노 1(p1)은 시간당 8,000원, 최대 2명. 아트홀(hall)은 문의로 받는다.

function makeDay(date: KstDate, states: Record<number, SlotState> = {}): Availability {
  return {
    date,
    rooms: TEST_ROOMS.map((room) => ({
      roomId: room.id,
      hours: Array.from({ length: 12 }, (_, i) => {
        const hour = 10 + i;
        return { hour, state: (room.id === 'p1' && states[hour]) || 'free' };
      }),
    })),
  };
}

// 12/6: 16시 입금 대기, 17시 예약됨 / 12/7: 13·14시 예약됨, 16시 입금 대기, 20시 예약됨
const DAYS: Record<KstDate, Availability> = {
  '2026-12-06': makeDay('2026-12-06', { 16: 'pending', 17: 'booked' }),
  '2026-12-07': makeDay('2026-12-07', { 13: 'booked', 14: 'booked', 16: 'pending', 20: 'booked' }),
};

function serveAvailability(respond: (date: KstDate) => Promise<Response> | Response) {
  server.use(
    http.get('/api/availability', ({ request }) =>
      respond(new URL(request.url).searchParams.get('date') ?? ''),
    ),
  );
}

function renderAt(url: string) {
  const queryClient = createQueryClient();
  const router = createAppRouter(queryClient, {
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  render(
    <ClockContext value={fixedClock('2026-12-06 13:20')}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ClockContext>,
  );
  return { router };
}

function hourGrid() {
  return screen.findByRole('group', { name: '시간칸' });
}

beforeEach(() => {
  serveAvailability((date) => HttpResponse.json(DAYS[date] ?? makeDay(date)));
});

describe('방 보기', () => {
  it('방 이름, 시간당 요금, 최대 인원이 보인다', async () => {
    // 실행
    renderAt('/rooms/p1?date=2026-12-07&hour=19');
    // 확인
    expect(await screen.findByRole('heading', { name: '피아노 1' })).toBeInTheDocument();
    expect(screen.getByText('8,000원')).toBeInTheDocument();
    expect(screen.getByText('최대 2명')).toBeInTheDocument();
  });

  it('3D를 못 쓰는 기기에서도 사진 자리와 빈 시간, 예약 버튼은 그대로 쓸 수 있다', async () => {
    // 준비: 이 테스트 환경(jsdom)에는 WebGL2가 없다
    // 실행
    renderAt('/rooms/p1?date=2026-12-07&hour=19');
    // 확인
    expect(await screen.findByText('방 사진 준비 중')).toBeInTheDocument();
    expect(
      await screen.findByRole('group', { name: '12월 7일 (월) 비어 있는 시간' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '시간 고르기' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '3D로 보기' })).not.toBeInTheDocument();
  });

  it('고른 시간부터 그날 비어 있는 시간을 알약으로 보여준다', async () => {
    renderAt('/rooms/p1?date=2026-12-07&hour=19');
    const free = await screen.findByRole('group', { name: '12월 7일 (월) 비어 있는 시간' });
    const labels = within(free)
      .getAllByRole('button')
      .map((b) => b.textContent);
    expect(labels).toEqual(['19:00', '21:00']);
  });

  it('빈 시간 알약을 누르면 그 시간이 골라진 채 시간 고르기로 간다', async () => {
    // 준비
    const { router } = renderAt('/rooms/p1?date=2026-12-07&hour=19');
    const free = await screen.findByRole('group', { name: '12월 7일 (월) 비어 있는 시간' });
    // 실행
    await userEvent.click(within(free).getByRole('button', { name: '21:00' }));
    // 확인
    expect(router.state.location.pathname).toBe('/rooms/p1/time');
    expect(router.state.location.search).toEqual({ date: '2026-12-07', from: 21 });
    expect(await screen.findByRole('button', { name: '1시간 예약하기' })).toBeEnabled();
  });

  it('"시간 고르기"를 누르면 층 지도에서 고른 시간으로 시간 고르기를 연다', async () => {
    const { router } = renderAt('/rooms/p1?date=2026-12-07&hour=19');
    await userEvent.click(await screen.findByRole('link', { name: '시간 고르기' }));
    expect(router.state.location.pathname).toBe('/rooms/p1/time');
    expect(router.state.location.search).toEqual({ date: '2026-12-07', from: 19 });
  });

  it('아트홀 방 보기는 "대관 문의하기"를 보여준다', async () => {
    renderAt('/rooms/hall?date=2026-12-07&hour=19');
    expect(await screen.findByRole('link', { name: '대관 문의하기' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '시간 고르기' })).not.toBeInTheDocument();
  });

  it('없는 방 주소면 "찾는 방이 없어요"와 층 지도 링크가 보인다', async () => {
    renderAt('/rooms/nope');
    expect(await screen.findByRole('heading', { name: '찾는 방이 없어요' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '층 지도로 가기' })).toHaveAttribute('href', '/rooms');
  });
});

/** PC 화면 폭(1024px 이상)으로 본다 */
function useDesktopWidth() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(min-width: 1024px)',
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

function hourNoticeBox() {
  return screen.findByRole('complementary', { name: '고른 시간 안내' });
}

describe('고른 시간이 찬 방', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('고른 시간이 예약된 칸이면 그 예약의 시작~끝과 다음 빈 시간이 보인다', async () => {
    // 실행: 12/7 13·14시는 예약됨
    renderAt('/rooms/p1?date=2026-12-07&hour=13');

    // 확인
    const notice = await hourNoticeBox();
    expect(within(notice).getByText('예약됨 · 13:00~15:00')).toBeInTheDocument();
    expect(within(notice).getByRole('link', { name: '다음 빈 시간 15:00' })).toBeInTheDocument();
  });

  it('고른 시간이 비어 있으면 안내가 없다', async () => {
    // 실행
    renderAt('/rooms/p1?date=2026-12-07&hour=19');

    // 확인
    await screen.findByRole('group', { name: '12월 7일 (월) 비어 있는 시간' });
    expect(screen.queryByRole('complementary', { name: '고른 시간 안내' })).not.toBeInTheDocument();
  });

  it('"다음 빈 시간"을 누르면 그 시간이 골라진 채 시간 고르기로 간다', async () => {
    // 준비
    const { router } = renderAt('/rooms/p1?date=2026-12-07&hour=20');
    const notice = await hourNoticeBox();

    // 실행
    await userEvent.click(within(notice).getByRole('link', { name: '다음 빈 시간 21:00' }));

    // 확인
    expect(router.state.location.pathname).toBe('/rooms/p1/time');
    expect(router.state.location.search).toEqual({ date: '2026-12-07', from: 21 });
    expect(await screen.findByRole('button', { name: '1시간 예약하기' })).toBeEnabled();
  });

  it('그날 남은 빈 시간이 없으면 "이날은 더 빈 시간이 없어요"가 보인다', async () => {
    // 준비: 20·21시가 모두 예약됨
    serveAvailability((date) => HttpResponse.json(makeDay(date, { 20: 'booked', 21: 'booked' })));

    // 실행
    renderAt('/rooms/p1?date=2026-12-07&hour=21');

    // 확인
    const notice = await hourNoticeBox();
    expect(within(notice).getByText('예약됨 · 20:00~22:00')).toBeInTheDocument();
    expect(within(notice).getByText('이날은 더 빈 시간이 없어요')).toBeInTheDocument();
  });

  it('PC에서 예약 패널의 시간을 바꾸면 3D 쪽 안내가 바로 바뀐다', async () => {
    // 준비: 층 지도에서 예약된 13시를 골라 들어옴
    useDesktopWidth();
    renderAt('/rooms/p1/time?date=2026-12-07&from=13');
    await hourNoticeBox();

    // 실행
    await userEvent.click(within(await hourGrid()).getByRole('button', { name: '11:00' }));

    // 확인
    expect(screen.queryByRole('complementary', { name: '고른 시간 안내' })).not.toBeInTheDocument();
  });
});

describe('시간 고르기', () => {
  it('층 지도에서 넘어온 시간이 처음 선택이 되고 합계가 보인다', async () => {
    // 실행
    renderAt('/rooms/p1/time?date=2026-12-07&from=19');
    // 확인
    expect(await screen.findByRole('button', { name: '1시간 예약하기' })).toBeEnabled();
    expect(screen.getByText('12월 7일 (월) 19:00~20:00')).toBeInTheDocument();
    expect(screen.getByText('8,000원')).toBeInTheDocument();
  });

  it('이어지는 칸을 누르면 늘어나고 버튼과 합계가 바뀐다', async () => {
    // 준비: 17시를 고른 상태 (20시는 예약됨)
    renderAt('/rooms/p1/time?date=2026-12-07&from=17');
    const grid = await hourGrid();
    // 실행
    await userEvent.click(within(grid).getByRole('button', { name: '19:00' }));
    // 확인
    expect(screen.getByRole('button', { name: '3시간 예약하기' })).toBeEnabled();
    expect(screen.getByText('24,000원')).toBeInTheDocument();
  });

  it('사이에 찬 칸이 있으면 늘어나지 않고 이유를 알린다', async () => {
    renderAt('/rooms/p1/time?date=2026-12-07&from=19');
    const grid = await hourGrid();
    await userEvent.click(within(grid).getByRole('button', { name: '21:00' }));
    expect(screen.getByRole('status')).toHaveTextContent('중간에 예약된 시간이 있어요');
    expect(screen.getByRole('button', { name: '1시간 예약하기' })).toBeEnabled();
  });

  it('찬 칸과 지난 칸은 누를 수 없고 "예약됨"·"예약 중" 글자가 보인다', async () => {
    renderAt('/rooms/p1/time?date=2026-12-06');
    const grid = await hourGrid();
    expect(within(grid).getByRole('button', { name: '14:00 지난 시간' })).toBeDisabled();
    expect(within(grid).getByRole('button', { name: '16:00 예약 중' })).toBeDisabled();
    expect(within(grid).getByRole('button', { name: '17:00 예약됨' })).toBeDisabled();
    expect(within(grid).getByText('예약 중')).toBeInTheDocument();
    expect(within(grid).getByText('예약됨')).toBeInTheDocument();
    expect(within(grid).getByRole('button', { name: '18:00' })).toBeEnabled();
  });

  it('고른 시간 칩은 눌린 상태로 보인다', async () => {
    renderAt('/rooms/p1/time?date=2026-12-07&from=17&to=19');
    const grid = await hourGrid();
    const pressed = within(grid)
      .getAllByRole('button', { pressed: true })
      .map((b) => b.getAttribute('aria-label'));
    expect(pressed).toEqual(['17:00', '18:00']);
  });

  it('아무것도 고르지 않으면 다음 버튼이 막혀 있다', async () => {
    renderAt('/rooms/p1/time?date=2026-12-07');
    expect(await screen.findByRole('button', { name: '시간을 골라 주세요' })).toBeDisabled();
  });

  it('날짜를 바꾸면 고른 시간이 지워지고, 새 시간표를 받는 동안 칸을 누를 수 없다', async () => {
    // 준비: 12/8 시간표는 늦게 온다
    serveAvailability(async (date) => {
      if (date === '2026-12-08') await delay('infinite');
      return HttpResponse.json(DAYS[date] ?? makeDay(date));
    });
    const { router } = renderAt('/rooms/p1/time?date=2026-12-07&from=19');
    const grid = await hourGrid();
    // 실행
    await userEvent.click(screen.getByRole('button', { name: '12월 8일 화요일' }));
    // 확인
    expect(router.state.location.search).toEqual({ date: '2026-12-08' });
    expect(screen.getByRole('button', { name: '시간을 골라 주세요' })).toBeDisabled();
    for (const cell of within(grid).getAllByRole('button')) expect(cell).toBeDisabled();
  });

  it('아트홀은 2시간보다 짧으면 다음 버튼이 막히고 이유가 보인다', async () => {
    renderAt('/rooms/hall/time?date=2026-12-07&from=19');
    expect(await screen.findByRole('button', { name: '1시간 문의하기' })).toBeDisabled();
    expect(screen.getByText('아트홀은 2시간 이상 빌릴 수 있어요')).toBeInTheDocument();
  });

  it('예약하기를 누르면 고른 시간을 가지고 예약자 정보로 간다', async () => {
    const { router } = renderAt('/rooms/p1/time?date=2026-12-07&from=18&to=20');
    await userEvent.click(await screen.findByRole('button', { name: '2시간 예약하기' }));
    expect(router.state.location.pathname).toBe('/rooms/p1/info');
    expect(router.state.location.search).toEqual({ date: '2026-12-07', from: 18, to: 20 });
  });

  it('시간표를 못 불러오면 다시 시도 버튼이 보인다', async () => {
    serveAvailability(() => problem(500, 'INTERNAL'));
    renderAt('/rooms/p1/time?date=2026-12-07');
    expect(
      await screen.findByRole('button', { name: '다시 시도' }, { timeout: 5000 }),
    ).toBeInTheDocument();
  });
});

describe('방 정보를 불러오는 동안', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** 방 정보가 오지 않는 서버 (불러오는 화면을 본다) */
  function useSlowRoom() {
    server.use(http.get('/api/rooms/:roomId', () => delay('infinite')));
  }

  it('폰 방 보기는 사진·방 정보 자리와 층 지도로 돌아가는 버튼을 먼저 보여준다', async () => {
    // 준비
    useSlowRoom();

    // 실행
    renderAt('/rooms/p1?date=2026-12-07&hour=19');

    // 확인: 실제 화면과 같은 틀이라 불러온 뒤 화면이 튀지 않고, 기다리는 동안에도 고른 시간 그대로 방 목록으로 돌아갈 수 있다
    const loading = await screen.findByRole('status', { name: '방 정보를 불러오는 중' });
    expect(within(loading).getByTestId('room-photo-placeholder')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '층 지도로' })).toHaveAttribute(
      'href',
      '/rooms?date=2026-12-07&hour=19',
    );
  });

  it('PC는 머리말과 왼쪽 사진·오른쪽 예약 패널 자리를 먼저 보여준다', async () => {
    // 준비
    useDesktopWidth();
    useSlowRoom();

    // 실행
    renderAt('/rooms/p1/time?date=2026-12-07&from=19');

    // 확인
    const loading = await screen.findByRole('status', { name: '방 정보를 불러오는 중' });
    expect(within(loading).getByTestId('room-photo-placeholder')).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: '예약' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '층 지도' })).toHaveAttribute(
      'href',
      '/rooms?date=2026-12-07&hour=19',
    );
  });

  it('폰 시간 고르기는 방 보기로 돌아가는 버튼을 먼저 보여준다', async () => {
    // 준비
    useSlowRoom();

    // 실행
    renderAt('/rooms/p1/time?date=2026-12-07&from=19');

    // 확인
    expect(
      await screen.findByRole('status', { name: '방 정보를 불러오는 중' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '방 보기로' })).toBeInTheDocument();
  });

  it('폰 예약자 정보는 시간 고르기로 돌아가는 버튼을 먼저 보여준다', async () => {
    // 준비
    useSlowRoom();

    // 실행
    renderAt('/rooms/p1/info?date=2026-12-07&from=19&to=21');

    // 확인
    expect(
      await screen.findByRole('status', { name: '방 정보를 불러오는 중' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '시간 고르기로' })).toBeInTheDocument();
  });

  it('방 정보를 못 불러오면 다시 시도와 함께 층 지도로 돌아가는 버튼을 보여준다', async () => {
    // 준비
    server.use(http.get('/api/rooms/:roomId', () => problem(429, 'RATE_LIMITED')));

    // 실행
    renderAt('/rooms/p1?date=2026-12-07&hour=19');

    // 확인: 인앱 브라우저에서도 막다른 화면이 되지 않는다
    expect(await screen.findByRole('button', { name: '다시 시도' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '층 지도로' })).toBeInTheDocument();
  });
});
