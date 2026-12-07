import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fixedClock } from '@shared/time/kst';

import { createQueryClient } from '../api/query-client';
import { ClockContext } from '../hooks/use-clock';
import { createAppRouter } from '../router';
import { adminBookingOf, problem, TEST_ADMIN_BOOKINGS } from '../test/msw/handlers';
import { server } from '../test/msw/server';

// 지금은 12/7(월) 12:20. 기본 예약: 피아노 1 13~15시 전화 확정·19~21시 웹 입금 대기, 관현악 A 10~12시 네이버 확정
const NOW = '2026-12-07 12:20';
const RECENT_ROOM_KEY = 'isoroom.admin.recent-room';

function renderAt(url: string) {
  const queryClient = createQueryClient();
  const router = createAppRouter(queryClient, {
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  render(
    <ClockContext value={fixedClock(NOW)}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ClockContext>,
  );
  return { router };
}

function useDesktopWidth() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(min-width: 1024px)',
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

/** 빠른 입력 저장 요청을 모아 둔다. 기본은 확정으로 저장 성공 */
function useQuickServer() {
  const calls = { bodies: [] as unknown[], lists: 0 };
  server.use(
    http.get('/api/admin/bookings', ({ request }) => {
      calls.lists += 1;
      const date = new URL(request.url).searchParams.get('date');
      return HttpResponse.json({
        bookings: TEST_ADMIN_BOOKINGS.filter((b) => !date || b.date === date),
      });
    }),
    http.post('/api/admin/bookings', async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      calls.bodies.push(body);
      return HttpResponse.json(
        adminBookingOf({ id: 'quick-1', status: 'confirmed', source: 'naver' }),
        { status: 201 },
      );
    }),
  );
  return calls;
}

/** 폰 아래 탭의 "빠른 입력"으로 창을 연다 */
async function openFromTab() {
  renderAt('/admin');
  const nav = await screen.findByRole('navigation', { name: '사장님 메뉴' });
  await userEvent.click(within(nav).getByRole('button', { name: '빠른 입력' }));
  const dialog = await screen.findByRole('dialog', { name: '빠른 입력' });
  // 그날 예약을 받아 시간칸이 그려질 때까지 (12시 칸은 두 연습실 모두 비어 있다)
  await within(dialog).findByRole('button', { name: '12:00' });
  return dialog;
}

function radio(dialog: HTMLElement, group: string, name: string | RegExp) {
  return within(within(dialog).getByRole('radiogroup', { name: group })).getByRole('radio', {
    name,
  });
}

async function pickRoom(dialog: HTMLElement, name: string) {
  await userEvent.click(radio(dialog, '방', name));
}

async function pickHours(dialog: HTMLElement, ...labels: string[]) {
  for (const label of labels) {
    await userEvent.click(within(dialog).getByRole('button', { name: label }));
  }
}

describe('사장님 빠른 입력', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('창을 열면', () => {
    it('오늘, 첫 연습실, 네이버가 골라져 있다', async () => {
      // 준비
      useQuickServer();

      // 실행
      const dialog = await openFromTab();

      // 확인
      expect(radio(dialog, '날짜', /^오늘/)).toBeChecked();
      expect(radio(dialog, '방', '관현악 A')).toBeChecked();
      expect(radio(dialog, '어디서 받은 예약인가요?', '네이버')).toBeChecked();
    });

    it('최근에 쓴 방이 있으면 그 방이 골라져 있다', async () => {
      // 준비
      useQuickServer();
      window.localStorage.setItem(RECENT_ROOM_KEY, 'p1');

      // 실행
      const dialog = await openFromTab();

      // 확인
      expect(radio(dialog, '방', /^피아노 1/)).toBeChecked();
    });

    it('방 목록에 아트홀이 없다', async () => {
      // 준비
      useQuickServer();

      // 실행
      const dialog = await openFromTab();

      // 확인
      const rooms = within(within(dialog).getByRole('radiogroup', { name: '방' })).getAllByRole(
        'radio',
      );
      expect(rooms.map((r) => r.textContent)).toEqual(['관현악 A', '피아노 1']);
    });

    it('지금 시각이 든 칸(12시)부터 고를 수 있고, 그 전 칸은 지난 시간이다', async () => {
      // 준비
      useQuickServer();

      // 실행
      const dialog = await openFromTab();

      // 확인
      expect(within(dialog).getByRole('button', { name: '11:00 지난 시간' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      expect(within(dialog).getByRole('button', { name: '12:00' })).toHaveAttribute(
        'aria-pressed',
        'false',
      );
    });
  });

  describe('다른 날', () => {
    it('달력이 열린 동안에는 "날짜를 골라 주세요"가 보이고 저장이 막힌다', async () => {
      // 준비
      useQuickServer();
      const dialog = await openFromTab();
      await pickHours(dialog, '15:00');

      // 실행
      await userEvent.click(radio(dialog, '날짜', '다른 날'));

      // 확인
      expect(within(dialog).getByText(/날짜를 골라 주세요/)).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: '확정으로 저장' })).toBeDisabled();
    });

    it('달력에서 고른 날짜의 알약을 다시 누르면 달력이 다시 열린다', async () => {
      // 준비
      useQuickServer();
      const dialog = await openFromTab();
      await userEvent.click(radio(dialog, '날짜', '다른 날'));
      await userEvent.click(within(dialog).getByRole('button', { name: '12월 20일 일요일' }));
      expect(
        within(dialog).queryByRole('button', { name: '12월 21일 월요일' }),
      ).not.toBeInTheDocument();

      // 실행
      await userEvent.click(radio(dialog, '날짜', /^20일/));

      // 확인
      expect(within(dialog).getByRole('button', { name: '12월 21일 월요일' })).toBeInTheDocument();
    });
  });

  describe('찬 칸', () => {
    it('누를 수 없고, 누르면 누구 예약인지 출처·이름·상태가 보인다', async () => {
      // 준비
      useQuickServer();
      const dialog = await openFromTab();
      await pickRoom(dialog, '피아노 1');
      const taken = within(dialog).getByRole('button', { name: '13:00 이미 있음, 확정' });

      // 실행
      await userEvent.click(taken);

      // 확인
      expect(taken).toHaveAttribute('aria-disabled', 'true');
      expect(within(dialog).getByRole('status')).toHaveTextContent(
        '13:00~15:00 이미 있음 · 전화 · 이름 없음 · 확정',
      );
      expect(within(dialog).getByRole('button', { name: '확정으로 저장' })).toBeDisabled();
    });

    it('입금 대기 칸은 "입금 대기"로 읽힌다', async () => {
      // 준비
      useQuickServer();
      const dialog = await openFromTab();

      // 실행
      await pickRoom(dialog, '피아노 1');

      // 확인
      expect(
        within(dialog).getByRole('button', { name: '19:00 이미 있음, 입금 대기' }),
      ).toBeInTheDocument();
    });
  });

  describe('저장', () => {
    it('시간을 고르지 않으면 저장이 막히고 "시간을 골라 주세요"가 보인다', async () => {
      // 준비 · 실행
      useQuickServer();
      const dialog = await openFromTab();

      // 확인
      expect(within(dialog).getByRole('button', { name: '확정으로 저장' })).toBeDisabled();
      expect(within(dialog).getByText(/시간을 골라 주세요/)).toBeInTheDocument();
    });

    it('요약에 방·날짜·시간·출처·금액이 보이고, 요청 본문에는 금액이 없다', async () => {
      // 준비
      const calls = useQuickServer();
      const dialog = await openFromTab();

      // 실행: 관현악 A 15~17시
      await pickHours(dialog, '15:00', '16:00');

      // 확인: 요약
      expect(
        within(dialog).getByText('관현악 A · 7일 (월) 15:00~17:00 · 2시간'),
      ).toBeInTheDocument();
      expect(within(dialog).getByText('네이버 · 이름 없음 · 24,000원')).toBeInTheDocument();

      // 실행: 저장
      await userEvent.click(within(dialog).getByRole('button', { name: '확정으로 저장' }));

      // 확인: 금액·이름·메모 없이 보낸다
      await waitFor(() => expect(calls.bodies).toHaveLength(1));
      expect(calls.bodies[0]).toEqual({
        roomId: 'a',
        date: '2026-12-07',
        hours: [15, 16],
        source: 'naver',
      });
    });

    it('저장되면 창이 닫히고 "저장했어요" 알림이 뜨며, 그 방을 최근에 쓴 방으로 기억한다', async () => {
      // 준비
      useQuickServer();
      const dialog = await openFromTab();
      await pickRoom(dialog, '피아노 1');
      await pickHours(dialog, '16:00');

      // 실행
      await userEvent.click(within(dialog).getByRole('button', { name: '확정으로 저장' }));

      // 확인
      expect(await screen.findByText('피아노 1 · 7일 16:00~17:00 저장했어요')).toBeInTheDocument();
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: '빠른 입력' })).not.toBeInTheDocument(),
      );
      expect(window.localStorage.getItem(RECENT_ROOM_KEY)).toBe('p1');
    });

    it('출처·이름·메모를 넣으면 함께 보낸다', async () => {
      // 준비
      const calls = useQuickServer();
      const dialog = await openFromTab();
      await pickHours(dialog, '18:00');

      // 실행
      await userEvent.click(radio(dialog, '어디서 받은 예약인가요?', '전화'));
      await userEvent.type(within(dialog).getByRole('textbox', { name: '이름 (선택)' }), '한지우');
      await userEvent.type(within(dialog).getByRole('textbox', { name: '메모 (선택)' }), '첼로');
      await userEvent.click(within(dialog).getByRole('button', { name: '확정으로 저장' }));

      // 확인
      await waitFor(() => expect(calls.bodies).toHaveLength(1));
      expect(calls.bodies[0]).toEqual({
        roomId: 'a',
        date: '2026-12-07',
        hours: [18],
        source: 'phone',
        name: '한지우',
        memo: '첼로',
      });
    });

    it('저장을 두 번 눌러도 요청은 한 번이다', async () => {
      // 준비: 서버 응답을 붙잡아 둔다
      let release = () => {};
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      const calls = useQuickServer();
      server.use(
        http.post('/api/admin/bookings', async ({ request }) => {
          calls.bodies.push(await request.json());
          await held;
          return HttpResponse.json(adminBookingOf({ status: 'confirmed' }), { status: 201 });
        }),
      );
      const dialog = await openFromTab();
      await pickHours(dialog, '15:00');
      const save = within(dialog).getByRole('button', { name: '확정으로 저장' });

      // 실행
      await userEvent.click(save);
      await userEvent.click(save);

      // 확인
      release();
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: '빠른 입력' })).not.toBeInTheDocument(),
      );
      expect(calls.bodies).toHaveLength(1);
    });

    it('SLOT_TAKEN이면 "방금 웹 예약이 들어왔어요"가 뜨고, 창은 열린 채 고른 시간만 비우고 칸을 새로 받는다', async () => {
      // 준비
      const calls = useQuickServer();
      server.use(http.post('/api/admin/bookings', () => problem(409, 'SLOT_TAKEN')));
      const dialog = await openFromTab();
      await userEvent.click(radio(dialog, '어디서 받은 예약인가요?', '전화'));
      await pickHours(dialog, '15:00', '16:00');
      const listsBefore = calls.lists;

      // 실행
      await userEvent.click(within(dialog).getByRole('button', { name: '확정으로 저장' }));

      // 확인
      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        '15:00~17:00에 방금 웹 예약이 들어왔어요',
      );
      expect(screen.getByRole('dialog', { name: '빠른 입력' })).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: '15:00' })).toHaveAttribute(
        'aria-pressed',
        'false',
      );
      expect(within(dialog).getByRole('button', { name: '확정으로 저장' })).toBeDisabled();
      expect(radio(dialog, '어디서 받은 예약인가요?', '전화')).toBeChecked();
      await waitFor(() => expect(calls.lists).toBeGreaterThan(listsBefore));
    });

    it('SLOT_TAKEN 안내가 뜨면 키보드 포커스가 그 안내로 옮겨 간다', async () => {
      // 준비
      useQuickServer();
      server.use(http.post('/api/admin/bookings', () => problem(409, 'SLOT_TAKEN')));
      const dialog = await openFromTab();
      await pickHours(dialog, '15:00');

      // 실행
      await userEvent.click(within(dialog).getByRole('button', { name: '확정으로 저장' }));

      // 확인
      const alert = await within(dialog).findByRole('alert');
      await waitFor(() => expect(alert).toHaveFocus());
    });
  });

  describe('예약판에서', () => {
    it('빈 칸을 누르면 그 방·날짜·시간이 골라진 채로 열린다', async () => {
      // 준비
      useQuickServer();
      renderAt('/admin?date=2026-12-08');

      // 실행
      await userEvent.click(
        await screen.findByRole('gridcell', { name: /^피아노 1 16:00 비어 있음/ }),
      );

      // 확인
      const dialog = await screen.findByRole('dialog', { name: '빠른 입력' });
      expect(radio(dialog, '날짜', /^내일/)).toBeChecked();
      expect(radio(dialog, '방', /^피아노 1/)).toBeChecked();
      expect(await within(dialog).findByRole('button', { name: '16:00' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });

    it('PC에서도 빈 칸을 누르면 같은 창이 열린다', async () => {
      // 준비
      useDesktopWidth();
      useQuickServer();
      renderAt('/admin');

      // 실행
      await userEvent.click(
        await screen.findByRole('gridcell', { name: /^관현악 A 17:00 비어 있음/ }),
      );

      // 확인
      const dialog = await screen.findByRole('dialog', { name: '빠른 입력' });
      expect(radio(dialog, '날짜', /^오늘/)).toBeChecked();
      expect(radio(dialog, '방', /^관현악 A/)).toBeChecked();
    });
  });
});
