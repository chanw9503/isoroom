import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory } from '@tanstack/react-router';
import { RouterProvider } from '@tanstack/react-router';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fixedClock, type KstDate } from '@shared/time/kst';

import { createQueryClient } from '../api/query-client';
import { fetchSampleFloorView } from '../features/floor-view/api/sample-floor-data';
import type { FloorDay, FloorRoom, FloorView, HourState } from '../features/floor-view/types';
import { ClockContext } from '../hooks/use-clock';
import { createAppRouter } from '../router';

// 실제 빈 시간 API가 붙기 전까지 화면은 샘플 데이터를 받는다. 테스트는 그 자리를 바꿔 끼운다.
vi.mock('../features/floor-view/api/sample-floor-data', () => ({
  fetchSampleFloorView: vi.fn<(date: KstDate) => Promise<FloorView>>(),
}));
const fetchFloorView = vi.mocked(fetchSampleFloorView);

function makeRoom(id: string, overrides: Partial<FloorRoom>): FloorRoom {
  return {
    id,
    name: id,
    kind: 'practice',
    bookingMode: 'instant',
    capacity: 2,
    hourlyRate: 8000,
    equipment: [],
    layout3d: { x: 0, z: 0, width: 3, depth: 3 },
    ...overrides,
  };
}

const ROOMS: FloorRoom[] = [
  makeRoom('hall', {
    name: '아트홀',
    kind: 'hall',
    bookingMode: 'inquiry',
    capacity: 40,
    layout3d: { x: 0, z: 0, width: 10, depth: 12 },
  }),
  makeRoom('a', {
    name: '관현악 A',
    capacity: 6,
    equipment: ['업라이트 피아노', '보면대 6개'],
    layout3d: { x: 10, z: 0, width: 5, depth: 4 },
  }),
  makeRoom('p1', {
    name: '피아노 1',
    equipment: ['업라이트 피아노'],
    layout3d: { x: 10, z: 4, width: 3, depth: 3 },
  }),
];

/** 적지 않은 칸은 모두 빈 칸 */
function makeDay(date: KstDate, states: Record<string, Record<number, HourState>> = {}): FloorDay {
  return {
    date,
    rooms: ROOMS.map((room) => ({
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
const DAYS: Record<KstDate, FloorDay> = {
  '2026-12-06': makeDay('2026-12-06', { a: { 16: 'pending', 17: 'booked' }, p1: { 17: 'booked' } }),
  '2026-12-07': makeDay('2026-12-07', { a: { 10: 'booked' }, p1: { 10: 'booked' } }),
};

function viewOf(date: KstDate): FloorView {
  return { rooms: ROOMS, day: DAYS[date] ?? makeDay(date) };
}

function renderHome(url = '/') {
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

async function openWhenSheet() {
  await userEvent.click(await screen.findByRole('button', { name: /날짜와 시간 바꾸기/ }));
  return screen.findByRole('dialog', { name: '언제 연습할까요?' });
}

beforeEach(() => {
  fetchFloorView.mockReset();
  fetchFloorView.mockImplementation((date) => Promise.resolve(viewOf(date)));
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
      renderHome();
      expect(await screen.findByRole('link', { name: /^관현악 A, 예약 가능/ })).toBeVisible();
      expect(screen.getByRole('link', { name: /^아트홀, 문의 후 예약/ })).toBeVisible();
    });

    it('방 버튼은 악기와 인원을 글자로 읽힌다', async () => {
      renderHome();
      expect(
        await screen.findByRole('link', {
          name: '관현악 A, 예약 가능, 업라이트 피아노, 보면대 6개, 최대 6명',
        }),
      ).toBeVisible();
    });

    it('바로 예약할 수 있는 빈 방 수를 보여준다 (아트홀 제외)', async () => {
      renderHome();
      expect(await screen.findByText('빈 방 2개')).toBeVisible();
    });

    it('주소에 고를 수 없는 날짜·시간이 오면 기본값으로 연다', async () => {
      renderHome('/?date=2026-12-30&hour=19');
      expect(
        await screen.findByRole('button', { name: '12월 6일 (일) · 15:00, 날짜와 시간 바꾸기' }),
      ).toBeVisible();
    });

    it('주소의 날짜·시간을 그대로 연다 (새로고침해도 그대로)', async () => {
      renderHome('/?date=2026-12-06&hour=16');
      expect(
        await screen.findByRole('button', { name: '12월 6일 (일) · 16:00, 날짜와 시간 바꾸기' }),
      ).toBeVisible();
      expect(await screen.findByRole('link', { name: /^관현악 A, 예약 중/ })).toBeVisible();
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
      const { router } = renderHome();
      const sheet = await openWhenSheet();
      // 실행
      await userEvent.click(await within(sheet).findByRole('button', { name: '16:00' }));
      // 확인
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(router.state.location.search).toEqual({ date: '2026-12-06', hour: 16 });
      expect(await screen.findByRole('link', { name: /^관현악 A, 예약 중/ })).toBeVisible();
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

  describe('방을 누르면', () => {
    it('방 보기 주소로 가고, 고른 날짜·시간이 주소에 그대로 있다', async () => {
      renderHome();
      const room = await screen.findByRole('link', { name: /^관현악 A/ });
      expect(room).toHaveAttribute('href', '/rooms/a?date=2026-12-06&hour=15');
    });

    it('새 날짜를 불러오는 동안 이전 상태로 방을 누를 수 없다', async () => {
      // 준비: 12/8은 아직 응답이 오지 않는다
      const { router } = renderHome();
      await screen.findByRole('link', { name: /^관현악 A/ });
      fetchFloorView.mockImplementation((date) =>
        date === '2026-12-08' ? new Promise(() => {}) : Promise.resolve(viewOf(date)),
      );
      // 실행
      await router.navigate({ to: '/', search: { date: '2026-12-08', hour: 19 } });
      // 확인
      expect(await screen.findByRole('button', { name: /^관현악 A/ })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      expect(screen.queryByRole('link', { name: /^관현악 A/ })).not.toBeInTheDocument();
    });
  });

  describe('불러오기', () => {
    it('불러오는 중에는 자리 모양을 보여준다', async () => {
      fetchFloorView.mockImplementation(() => new Promise(() => {}));
      renderHome();
      expect(await screen.findByRole('status', { name: '층 지도를 불러오는 중' })).toBeVisible();
    });

    it('못 불러오면 "다시 시도"가 보이고, 누르면 다시 불러온다', async () => {
      // 준비
      fetchFloorView.mockRejectedValueOnce(new Error('연결 끊김'));
      renderHome();
      // 실행
      await userEvent.click(await screen.findByRole('button', { name: '다시 시도' }));
      // 확인
      expect(await screen.findByRole('link', { name: /^관현악 A/ })).toBeVisible();
    });
  });
});
