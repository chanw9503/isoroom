import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { fixedClock } from '@shared/time/kst';

import { createQueryClient } from '../api/query-client';
import { ClockContext } from '../hooks/use-clock';
import { createAppRouter } from '../router';
import { problem } from '../test/msw/handlers';
import { server } from '../test/msw/server';

// 지금은 12/7(월) 14:55. 기본 예약(handlers): 12/7 피아노 1 19~21시 입금 대기(김하늘, 기한 18:30),
// 관현악 A 10~12시 확정(네이버 박서연), 피아노 1 13~15시 확정(전화). 12/9 관현악 A 14~16시 확정.

function renderAt(url: string) {
  const queryClient = createQueryClient();
  const router = createAppRouter(queryClient, {
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  render(
    <ClockContext value={fixedClock('2026-12-07 14:55')}>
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

/** 받은 사장님 예약 목록 요청의 조건 */
function captureListQueries() {
  const queries: string[] = [];
  server.events.on('request:start', ({ request }) => {
    const url = new URL(request.url);
    if (url.pathname === '/api/admin/bookings') queries.push(url.search);
  });
  return queries;
}

describe('사장님 화면', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    server.events.removeAllListeners();
  });

  describe('로그인', () => {
    it('관리자 API가 401이면 "로그인이 필요해요"와 사장님 주소 안내가 보인다', async () => {
      // 준비
      server.use(http.get('/api/admin/me', () => problem(401, 'UNAUTHENTICATED')));

      // 실행
      renderAt('/admin');

      // 확인
      expect(await screen.findByRole('heading', { name: '로그인이 필요해요' })).toBeInTheDocument();
      expect(screen.getByText(/사장님 주소에서 열어 주세요/)).toBeInTheDocument();
      expect(screen.queryByRole('navigation', { name: '사장님 메뉴' })).not.toBeInTheDocument();
    });
  });

  describe('폰: 날짜별 목록', () => {
    it('입금 대기가 맨 위 묶음에 남은 시간과 함께 보이고, 나머지는 "예약" 묶음에 있다', async () => {
      // 실행
      renderAt('/admin');

      // 확인
      const pending = await screen.findByRole('region', { name: /입금 대기/ });
      expect(within(pending).getByText('김하늘 · 웹')).toBeInTheDocument();
      expect(within(pending).getByText('3시간 35분 남음')).toBeInTheDocument();
      const rest = screen.getByRole('region', { name: /^예약/ });
      expect(within(rest).getByText('박서연 · 네이버')).toBeInTheDocument();
      expect(within(rest).getByText('이름 없음 · 전화')).toBeInTheDocument();
    });

    it('날짜를 바꾸면 그날 목록을 받는다', async () => {
      // 준비
      const user = userEvent.setup();
      const queries = captureListQueries();
      renderAt('/admin');
      await screen.findByText('김하늘 · 웹');

      // 실행
      await user.click(screen.getByRole('button', { name: /12월 9일/ }));

      // 확인
      expect(await screen.findByText('이도윤 · 웹')).toBeInTheDocument();
      expect(screen.queryByText('김하늘 · 웹')).not.toBeInTheDocument();
      expect(queries).toContain('?date=2026-12-09');
    });

    it('그날 예약이 없으면 "이날은 예약이 없어요"가 보인다', async () => {
      // 실행
      renderAt('/admin?date=2026-12-10');

      // 확인
      expect(await screen.findByText('이날은 예약이 없어요')).toBeInTheDocument();
    });

    it('예약을 누르면 상세가 열리고, 연락처는 전화 링크이고, 상태 이력이 보인다', async () => {
      // 준비
      const user = userEvent.setup();
      renderAt('/admin');

      // 실행
      await user.click(await screen.findByRole('link', { name: /피아노 1.*김하늘/ }));

      // 확인
      const detail = await screen.findByRole('region', { name: '예약 상세' });
      expect(within(detail).getByRole('heading', { name: '김하늘' })).toBeInTheDocument();
      expect(within(detail).getByRole('link', { name: /010-2345-1234/ })).toHaveAttribute(
        'href',
        'tel:01023451234',
      );
      expect(within(detail).getByText('김하늘1234')).toBeInTheDocument();
      expect(within(detail).getByText('손님이 신청')).toBeInTheDocument();
    });

    it('전화 걸기는 44px 버튼으로 따로 있고, 번호는 글자로 보인다', async () => {
      // 준비
      const user = userEvent.setup();
      renderAt('/admin');

      // 실행
      await user.click(await screen.findByRole('link', { name: /피아노 1.*김하늘/ }));

      // 확인
      const detail = await screen.findByRole('region', { name: '예약 상세' });
      const call = within(detail).getByRole('link', { name: '김하늘 님에게 전화 걸기' });
      expect(call).toHaveAttribute('href', 'tel:01023451234');
      expect(call.className).toContain('size-touch-min');
      expect(within(detail).getByText('010-2345-1234')).toBeInTheDocument();
    });

    it('이전·다음 주 화살표는 손가락 기준 44px 이상이다', async () => {
      // 실행
      renderAt('/admin');

      // 확인
      const next = await screen.findByRole('button', { name: '다음 주' });
      expect(next.className).toContain('w-touch-min');
      expect(screen.getByRole('button', { name: '이전 주' }).className).toContain('w-touch-min');
    });
  });

  describe('PC: 주간 표', () => {
    it('이번 주 7일을 한 번에 받고, 예약이 방·날짜 칸에 시간대로 놓인다', async () => {
      // 준비
      useDesktopWidth();
      const queries = captureListQueries();

      // 실행
      renderAt('/admin');

      // 확인
      const cell = await screen.findByRole('cell', { name: /관현악 A 12월 9일/ });
      expect(within(cell).getByText('14–16')).toBeInTheDocument();
      expect(queries).toContain('?from=2026-12-07&to=2026-12-13');
    });

    it('칸의 예약 이름에 방과 날짜가 들어간다', async () => {
      // 준비
      useDesktopWidth();

      // 실행
      renderAt('/admin');

      // 확인
      expect(
        await screen.findByRole('link', { name: '피아노 1 12월 7일 (월) 19–21 김하늘 입금 대기' }),
      ).toBeInTheDocument();
    });

    it('칸의 예약을 누르면 오른쪽에 상세가 열린다', async () => {
      // 준비
      useDesktopWidth();
      const user = userEvent.setup();
      renderAt('/admin');

      // 실행
      const cell = await screen.findByRole('cell', { name: /피아노 1 12월 7일/ });
      await user.click(within(cell).getByRole('link', { name: /19–21/ }));

      // 확인
      const detail = await screen.findByRole('region', { name: '예약 상세' });
      expect(within(detail).getByRole('heading', { name: '김하늘' })).toBeInTheDocument();
      expect(screen.getByRole('navigation', { name: '사장님 메뉴' })).toBeInTheDocument();
    });
  });
});
