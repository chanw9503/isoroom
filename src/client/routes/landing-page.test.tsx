import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import type { Availability, SlotState } from '@shared/schemas/availability';
import { fixedClock, type KstDate } from '@shared/time/kst';

import { createQueryClient } from '../api/query-client';
import { ClockContext } from '../shared/hooks/use-clock';
import { createAppRouter } from '../router';
import { problem, TEST_ROOMS } from '../test/msw/handlers';
import { server } from '../test/msw/server';

// 방 목록은 기본 응답(TEST_ROOMS: 아트홀, 관현악 A, 피아노 1)을 쓴다.

/** 10~21시 중 적은 시간만 비우고 나머지는 찬 방 */
function onlyFree(...hours: number[]): Record<number, SlotState> {
  return Object.fromEntries(
    Array.from({ length: 12 }, (_, i) => [10 + i, hours.includes(10 + i) ? 'free' : 'booked']),
  );
}

function makeDay(date: KstDate, states: Record<string, Record<number, SlotState>>): Availability {
  return {
    date,
    rooms: TEST_ROOMS.map((room) => ({
      roomId: room.id,
      hours: Array.from({ length: 12 }, (_, i) => ({
        hour: 10 + i,
        state: states[room.id]?.[10 + i] ?? 'free',
      })),
    })),
  };
}

// 12/6 13:20 기준: 관현악 A는 19시부터, 피아노 1은 15시부터 빈다
const DEC_6 = makeDay('2026-12-06', { a: onlyFree(19, 20), p1: onlyFree(15) });
// 12/7: 피아노 1만 빈다
const DEC_7 = makeDay('2026-12-07', { a: onlyFree(), p1: onlyFree(10) });

function renderLanding(now = '2026-12-06 13:20', url = '/') {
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

beforeEach(() => {
  server.use(
    http.get('/api/availability', ({ request }) => {
      const date = new URL(request.url).searchParams.get('date');
      return HttpResponse.json(date === '2026-12-07' ? DEC_7 : DEC_6);
    }),
  );
});

describe('랜딩 페이지', () => {
  it('첫 주소로 들어오면 제목과 빈 시간 보기 링크가 보인다', async () => {
    // 실행
    renderLanding();

    // 확인
    expect(await screen.findByRole('heading', { level: 1, name: '연습도 무대처럼' })).toBeVisible();
    const links = screen.getAllByRole('link', { name: '빈 시간 보기' });
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) expect(link).toHaveAttribute('href', '/rooms');
  });

  it('아래 바에 오늘 빈 방 수를 보여준다', async () => {
    // 실행
    renderLanding();

    // 확인
    expect(await screen.findByText('오늘 12월 6일 · 빈 방 2개')).toBeVisible();
  });

  it('오늘 칸이 모두 마감된 저녁에는 내일 빈 방 수를 보여준다', async () => {
    // 실행
    renderLanding('2026-12-06 21:10');

    // 확인
    expect(await screen.findByText('내일 12월 7일 · 빈 방 1개')).toBeVisible();
  });

  it('방마다 가장 이른 빈 시간을 보여주고, 누르면 그 방의 그 시간으로 간다', async () => {
    // 준비
    const { router } = renderLanding();
    const piano = await screen.findByRole('link', { name: '피아노 1, 15:00부터 비어 있어요' });
    expect(screen.getByRole('link', { name: '관현악 A, 19:00부터 비어 있어요' })).toHaveAttribute(
      'href',
      '/rooms/a?date=2026-12-06&hour=19',
    );

    // 실행
    await userEvent.click(piano);

    // 확인
    expect(router.state.location.pathname).toBe('/rooms/p1');
    expect(router.state.location.search).toEqual({ date: '2026-12-06', hour: 15 });
  });

  it('빈 시간표를 못 불러오면 다시 시도할 수 있다', async () => {
    // 준비
    server.use(http.get('/api/availability', () => problem(404, 'NOT_FOUND'), { once: true }));
    renderLanding();
    const retry = await screen.findByRole('button', { name: '다시 시도' });
    expect(screen.getByText('빈 방을 불러오지 못했어요')).toBeVisible();

    // 실행
    await userEvent.click(retry);

    // 확인
    expect(
      await screen.findByRole('link', { name: '피아노 1, 15:00부터 비어 있어요' }),
    ).toBeVisible();
  });

  it('아트홀 대관 문의 버튼은 아트홀 문의 화면으로 간다', async () => {
    // 실행
    renderLanding();

    // 확인
    expect(await screen.findByRole('link', { name: '아트홀 대관 문의하기' })).toHaveAttribute(
      'href',
      '/rooms/hall/inquiry',
    );
  });
});

describe('옛 주소', () => {
  it('예전 랜딩 주소로 들어오면 첫 주소의 랜딩으로 넘어간다', async () => {
    // 실행
    const { router } = renderLanding('2026-12-06 13:20', '/landing');

    // 확인
    expect(await screen.findByRole('heading', { level: 1, name: '연습도 무대처럼' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/');
  });

  it('날짜·시간이 붙은 예전 예약 목록 링크는 같은 조건으로 방 목록으로 넘어간다', async () => {
    // 실행
    const { router } = renderLanding('2026-12-06 13:20', '/?date=2026-12-07&hour=19&view=map');

    // 확인
    await waitFor(() => expect(router.state.location.pathname).toBe('/rooms'));
    expect(router.state.location.search).toEqual({ date: '2026-12-07', hour: 19, view: 'map' });
    expect(router.history.length).toBe(1);
  });

  it('고른 방만 붙은 예전 링크도 방 목록으로 넘어간다', async () => {
    // 실행
    const { router } = renderLanding('2026-12-06 13:20', '/?room=a');

    // 확인
    await waitFor(() => expect(router.state.location.pathname).toBe('/rooms'));
    expect(router.state.location.search).toEqual({ room: 'a' });
  });
});

describe('없는 주소', () => {
  it('"처음으로"는 첫 주소의 랜딩으로 간다', async () => {
    // 실행
    renderLanding('2026-12-06 13:20', '/no-such-page');

    // 확인
    expect(await screen.findByRole('link', { name: '처음으로' })).toHaveAttribute('href', '/');
  });
});
