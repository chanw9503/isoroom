import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { fixedClock } from '@shared/time/kst';

import { createQueryClient } from '../api/query-client';
import { ClockContext } from '../shared/hooks/use-clock';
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
  const view = render(
    <ClockContext value={fixedClock('2026-12-07 14:55')}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ClockContext>,
  );
  return { router, unmount: view.unmount };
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

  describe('메뉴와 예약 넣기 버튼', () => {
    it('폰 메뉴에는 예약 · 입금 대기 · 아트홀 · 사진 네 개만 있고 "빠른 입력"은 없다', async () => {
      // 실행
      renderAt('/admin');

      // 확인
      const nav = await screen.findByRole('navigation', { name: '사장님 메뉴' });
      expect(
        within(nav)
          .getAllByRole('link')
          .map((link) => link.textContent),
      ).toEqual(['예약', '입금 대기', '아트홀', '사진']);
      expect(within(nav).queryByRole('button')).not.toBeInTheDocument();
    });

    it('PC 메뉴에도 빠른 입력이 없고, 예약판 머리줄의 "예약 넣기"로 창을 연다', async () => {
      // 준비
      useDesktopWidth();
      renderAt('/admin');

      // 확인
      const nav = await screen.findByRole('navigation', { name: '사장님 메뉴' });
      expect(within(nav).queryByRole('button')).not.toBeInTheDocument();

      // 실행
      const main = screen.getByRole('main');
      await userEvent.click(await within(main).findByRole('button', { name: '예약 넣기' }));

      // 확인
      expect(await screen.findByRole('dialog', { name: /^예약 넣기/ })).toBeInTheDocument();
    });

    it('폰과 PC 예약판에는 "예약 넣기" 버튼이 하나씩만 있다', async () => {
      // 실행: 폰
      const phone = renderAt('/admin');

      // 확인
      const phoneMain = await screen.findByRole('main');
      expect(await within(phoneMain).findAllByRole('button', { name: '예약 넣기' })).toHaveLength(
        1,
      );
      phone.unmount();

      // 실행: PC
      useDesktopWidth();
      renderAt('/admin');

      // 확인
      const pcMain = await screen.findByRole('main');
      expect(await within(pcMain).findAllByRole('button', { name: '예약 넣기' })).toHaveLength(1);
    });

    it('PC 입금 대기 화면에도 "예약 넣기" 버튼이 있고 같은 창을 연다', async () => {
      // 준비
      useDesktopWidth();

      // 실행
      renderAt('/admin/pending');
      const main = await screen.findByRole('main');
      await userEvent.click(await within(main).findByRole('button', { name: '예약 넣기' }));

      // 확인
      expect(await screen.findByRole('dialog', { name: /^예약 넣기/ })).toBeInTheDocument();
    });

    it('폰 입금 대기 화면의 "예약 넣기" 버튼도 같은 창을 연다', async () => {
      // 실행
      renderAt('/admin/pending');
      const main = await screen.findByRole('main');
      await userEvent.click(await within(main).findByRole('button', { name: '예약 넣기' }));

      // 확인
      expect(await screen.findByRole('dialog', { name: /^예약 넣기/ })).toBeInTheDocument();
    });

    it('아트홀 문의 화면에는 "예약 넣기" 버튼이 없다', async () => {
      // 실행
      renderAt('/admin/inquiries');

      // 확인
      await screen.findByRole('heading', { name: '아트홀 문의', level: 1 });
      expect(screen.queryByRole('button', { name: '예약 넣기' })).not.toBeInTheDocument();
    });
  });

  describe('예약판 (폰·PC 같은 판)', () => {
    it('방마다 한 줄, 10시부터 21시까지 시간 머리줄이 있다', async () => {
      // 실행
      renderAt('/admin');

      // 확인
      const board = await screen.findByRole('grid', { name: /방별 시간표/ });
      expect(within(board).getByRole('rowheader', { name: /피아노 1/ })).toBeInTheDocument();
      expect(within(board).getByRole('columnheader', { name: '10:00' })).toBeInTheDocument();
      expect(within(board).getByRole('columnheader', { name: '21:00' })).toBeInTheDocument();
    });

    it('PC 예약 막대에 이름과, 입금 대기면 남은 시간, 확정이면 시간과 출처가 보인다', async () => {
      // 준비
      useDesktopWidth();

      // 실행
      renderAt('/admin');

      // 확인
      const pending = await screen.findByRole('button', { name: /^피아노 1 19:00~21:00 김하늘/ });
      // 막대 색이 입금 대기를 알리므로 글은 남은 시간만
      expect(within(pending).getByText('3시간 35분 남음 · 18:30까지')).toBeInTheDocument();
      const confirmed = screen.getByRole('button', { name: /^관현악 A 10:00~12:00 박서연/ });
      expect(within(confirmed).getByText('10:00~12:00 · 네이버')).toBeInTheDocument();
    });

    it('폰 예약 막대는 칸 위치가 시간을 알리므로 확정이면 출처만 보인다', async () => {
      // 실행
      renderAt('/admin');

      // 확인
      const confirmed = await screen.findByRole('button', { name: /^관현악 A 10:00~12:00 박서연/ });
      expect(within(confirmed).getByText('네이버')).toBeInTheDocument();
      expect(within(confirmed).queryByText(/10:00~12:00/)).not.toBeInTheDocument();
    });

    it('그날 예약 수, 입금 대기 수와 가장 급한 남은 시간, 지금 넣을 수 있는 방 수가 한 줄로 보인다', async () => {
      // 실행
      renderAt('/admin');

      // 확인
      expect(await screen.findByText('오늘 3건')).toBeInTheDocument();
      expect(
        screen.getByRole('link', {
          name: /입금 대기 1건 · 가장 급한 것 3시간 35분 남음 · 18:30까지/,
        }),
      ).toHaveAttribute('href', '/admin/pending');
      expect(screen.getByText(/지금 넣을 수 있는 방/)).toBeInTheDocument();
    });

    it('처음 Tab은 칸 하나에만 들어가고, 오른쪽 화살표로 다음 시간 칸에 간다', async () => {
      // 준비
      const user = userEvent.setup();
      renderAt('/admin');
      const board = await screen.findByRole('grid', { name: /방별 시간표/ });
      const focusable = within(board)
        .getAllByRole('gridcell')
        .filter((cell) => cell.tabIndex === 0);

      // 실행
      focusable[0]?.focus();
      await user.keyboard('{ArrowRight}');

      // 확인
      expect(focusable).toHaveLength(1);
      expect(document.activeElement).toHaveAccessibleName(/^아트홀 15:00/);
    });

    it('찬 칸에서 Enter를 누르면 그 예약 상세가 열린다', async () => {
      // 준비
      const user = userEvent.setup();
      renderAt('/admin');
      const cell = await screen.findByRole('gridcell', {
        name: /^피아노 1 19:00 입금 대기 김하늘/,
      });

      // 실행
      cell.focus();
      await user.keyboard('{Enter}');

      // 확인
      const detail = await screen.findByRole('region', { name: '예약 상세' });
      expect(within(detail).getByRole('heading', { name: '김하늘' })).toBeInTheDocument();
      expect(within(detail).getByText('010-2345-1234')).toBeInTheDocument();
    });

    it('끝난 예약 칸에서 Enter를 누르면 그 예약 상세가 열린다', async () => {
      // 준비
      const user = userEvent.setup();
      renderAt('/admin');
      const cell = await screen.findByRole('gridcell', {
        name: /^관현악 A 10:00 지난 시간, 확정 박서연/,
      });

      // 실행
      cell.focus();
      await user.keyboard('{Enter}');

      // 확인
      const detail = await screen.findByRole('region', { name: '예약 상세' });
      expect(within(detail).getByRole('heading', { name: '박서연' })).toBeInTheDocument();
    });

    it('예약 넣기 기간(오늘부터 60일) 밖 날짜의 빈 칸을 누르면 안내만 보이고 창은 열리지 않는다', async () => {
      // 준비: 12/7부터 60일은 2/4까지
      const user = userEvent.setup();
      renderAt('/admin?date=2027-03-01');

      // 실행
      await user.click(await screen.findByRole('gridcell', { name: /^피아노 1 16:00 비어 있음/ }));

      // 확인
      expect(
        await screen.findByText('예약 넣기는 오늘부터 60일 안에서만 할 수 있어요'),
      ).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('아트홀 빈 칸을 누르면 "아트홀은 문의를 승인해서 받아요"가 보인다', async () => {
      // 준비
      const user = userEvent.setup();
      renderAt('/admin');

      // 실행
      await user.click(
        await screen.findByRole('gridcell', { name: /^아트홀 16:00 문의로 받는 방/ }),
      );

      // 확인
      expect(await screen.findByText('아트홀은 문의를 승인해서 받아요')).toBeInTheDocument();
    });

    it('끝난 칸은 눌러도 아무 창도 열리지 않는다', async () => {
      // 준비
      const user = userEvent.setup();
      renderAt('/admin');

      // 실행
      await user.click(await screen.findByRole('gridcell', { name: /^피아노 1 11:00 지난 시간/ }));

      // 확인
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.queryByRole('region', { name: '예약 상세' })).not.toBeInTheDocument();
    });

    it('다음 날로 가면 그날 예약을 받고, 그날 예약이 없으면 판은 빈 칸뿐이다', async () => {
      // 준비
      const user = userEvent.setup();
      const queries = captureListQueries();
      renderAt('/admin');
      await screen.findByRole('grid', { name: /12월 7일/ });

      // 실행
      await user.click(screen.getByRole('button', { name: '다음 날' }));

      // 확인
      expect(await screen.findByRole('grid', { name: /12월 8일/ })).toBeInTheDocument();
      expect(queries).toContain('?date=2026-12-08');
      expect(screen.queryByRole('button', { name: /김하늘/ })).not.toBeInTheDocument();
    });

    it('폰에서 이전·다음 날 화살표는 손가락 기준 44px 이상이다', async () => {
      // 실행
      renderAt('/admin');

      // 확인
      const next = await screen.findByRole('button', { name: '다음 날' });
      expect(next.className).toContain('size-touch-min');
      expect(screen.getByRole('button', { name: '이전 날' }).className).toContain('size-touch-min');
    });

    it('폰에서 막대를 누르면 상세 화면이 열리고, 연락처와 상태 이력이 보인다', async () => {
      // 준비
      const user = userEvent.setup();
      renderAt('/admin');

      // 실행
      await user.click(await screen.findByRole('button', { name: /^피아노 1 19:00~21:00 김하늘/ }));

      // 확인
      const detail = await screen.findByRole('region', { name: '예약 상세' });
      expect(within(detail).getByText('김하늘1234')).toBeInTheDocument();
      expect(within(detail).getByText('손님이 신청')).toBeInTheDocument();
      expect(within(detail).getByRole('link', { name: '김하늘 님에게 전화 걸기' })).toHaveAttribute(
        'href',
        'tel:01023451234',
      );
    });

    it('PC에서 막대를 누르면 판 옆에 상세가 열리고 메뉴는 그대로 있다', async () => {
      // 준비
      useDesktopWidth();
      const user = userEvent.setup();
      renderAt('/admin');

      // 실행
      await user.click(await screen.findByRole('button', { name: /^피아노 1 19:00~21:00 김하늘/ }));

      // 확인
      const detail = await screen.findByRole('region', { name: '예약 상세' });
      expect(within(detail).getByRole('heading', { name: '김하늘' })).toBeInTheDocument();
      expect(screen.getByRole('grid', { name: /방별 시간표/ })).toBeInTheDocument();
      expect(screen.getByRole('navigation', { name: '사장님 메뉴' })).toBeInTheDocument();
    });
  });
  describe('폰 예약판 머리와 표시 설명', () => {
    it('폰에서는 "예약"과 하루/주 전환이 날짜 이동보다 먼저 온다 (읽는 순서 = 보이는 순서)', async () => {
      // 실행
      renderAt('/admin');

      // 확인
      const toggle = await screen.findByRole('group', { name: '보기' });
      const prev = screen.getByRole('button', { name: '이전 날' });
      expect(screen.getByRole('heading', { name: '예약', level: 1 })).toBeInTheDocument();
      expect(toggle.compareDocumentPosition(prev) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('폰에서도 표시 설명이 보이고, 아트홀 줄은 좁은 칸에 맞게 "문의만"이라고 쓴다', async () => {
      // 실행
      renderAt('/admin');

      // 확인
      expect(await screen.findByRole('list', { name: '표시 설명' })).toBeInTheDocument();
      expect(screen.getByRole('rowheader', { name: '아트홀 문의만' })).toBeInTheDocument();
    });
  });

  describe('주 보기', () => {
    it('PC에서 "주"를 누르면 보는 날부터 7일을 방마다 한 칸씩 "N건 · N시간 · 대기 N"으로 보이고, 주소에 남는다', async () => {
      // 준비
      useDesktopWidth();
      const user = userEvent.setup();
      const queries = captureListQueries();
      const { router } = renderAt('/admin');
      await screen.findByRole('grid', { name: /방별 시간표/ });

      // 실행
      await user.click(screen.getByRole('button', { name: '주' }));

      // 확인
      const week = await screen.findByRole('table', { name: /주간 예약, 12월 7일 \(월\)부터 7일/ });
      expect(
        within(week).getByRole('button', { name: '피아노 1 12월 7일 (월) 2건 · 4시간 · 대기 1' }),
      ).toBeInTheDocument();
      expect(
        within(week).getByRole('button', { name: '관현악 A 12월 13일 (일) 비어 있음' }),
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '주' })).toHaveAttribute('aria-pressed', 'true');
      expect(router.state.location.search).toMatchObject({ view: 'week' });
      expect(queries).toContain('?from=2026-12-07&to=2026-12-13');
    });

    it('PC 주 보기 칸을 누르면 그날 하루 판이 열리고 주소의 날짜가 바뀐다', async () => {
      // 준비
      useDesktopWidth();
      const user = userEvent.setup();
      const { router } = renderAt('/admin?view=week');
      const cell = await screen.findByRole('button', {
        name: /^관현악 A 12월 9일 \(수\) 1건 · 2시간$/,
      });

      // 실행
      await user.click(cell);

      // 확인
      expect(
        await screen.findByRole('grid', { name: '방별 시간표, 12월 9일 (수)' }),
      ).toBeInTheDocument();
      expect(router.state.location.search).toEqual({ date: '2026-12-09' });
    });

    it('PC 주 보기는 7일치를 한 번에 받고 하루치는 받지 않으며, 오늘 열과 문의로 받는 방을 알린다', async () => {
      // 준비
      useDesktopWidth();
      const queries = captureListQueries();

      // 실행
      renderAt('/admin?view=week');
      const week = await screen.findByRole('table', { name: /주간 예약/ });

      // 확인
      expect(queries).toEqual(['?from=2026-12-07&to=2026-12-13']);
      expect(
        within(week).getByRole('columnheader', { name: '오늘 12월 7일 (월)' }),
      ).toBeInTheDocument();
      expect(
        within(week).getByRole('button', { name: '아트홀 12월 8일 (화) 문의로 받음' }),
      ).toBeInTheDocument();
      // 칸마다 되풀이하지 않고 방 이름 아래 한 번 (띄어 읽힌다)
      expect(
        within(week).getByRole('rowheader', { name: '아트홀 문의로 받음' }),
      ).toBeInTheDocument();
    });

    it('"하루"를 누르면 주소에서 주 보기가 빠지고 그날 판이 보인다', async () => {
      // 준비
      useDesktopWidth();
      const user = userEvent.setup();
      const { router } = renderAt('/admin?view=week&date=2026-12-09');
      await screen.findByRole('table', { name: /주간 예약/ });

      // 실행
      await user.click(screen.getByRole('button', { name: '하루' }));

      // 확인
      expect(
        await screen.findByRole('grid', { name: '방별 시간표, 12월 9일 (수)' }),
      ).toBeInTheDocument();
      expect(router.state.location.search).toEqual({ date: '2026-12-09' });
    });

    it('주 보기에서 이전을 누르면 7일 앞으로 간다', async () => {
      // 준비
      useDesktopWidth();
      const user = userEvent.setup();
      renderAt('/admin?view=week&date=2026-12-14');
      await screen.findByRole('table', { name: /주간 예약, 12월 14일/ });

      // 실행
      await user.click(screen.getByRole('button', { name: '이전 주' }));

      // 확인
      expect(
        await screen.findByRole('table', { name: /주간 예약, 12월 7일 \(월\)부터 7일/ }),
      ).toBeInTheDocument();
    });

    it('폰 주 보기는 하루 한 줄씩 7줄이고, 줄마다 건수·시간·대기와 방별 건수가 보인다', async () => {
      // 실행
      renderAt('/admin?view=week');

      // 확인
      const list = await screen.findByRole('list', { name: /주간 예약, 12월 7일 \(월\)부터 7일/ });
      expect(within(list).getAllByRole('button')).toHaveLength(7);
      const first = within(list).getByRole('button', {
        name: /^12월 7일 \(월\) 3건 · 6시간 · 입금 대기 1건/,
      });
      expect(within(first).getByText('관현악 A 1건 · 피아노 1 2건')).toBeInTheDocument();
      expect(
        within(list).getByRole('button', { name: /^12월 8일 \(화\) 예약 없음/ }),
      ).toBeInTheDocument();
    });

    it('폰 주 보기에서 오늘 줄은 오늘이라고 알리고, 목록 위에 7일 건수와 입금 대기가 있다', async () => {
      // 실행
      renderAt('/admin?view=week');

      // 확인
      const list = await screen.findByRole('list', { name: /주간 예약/ });
      expect(within(list).getByRole('button', { name: /^12월 7일 \(월\)/ })).toHaveAttribute(
        'aria-current',
        'date',
      );
      // 날짜 줄이 기간을 알리므로 "이번 주" 없이 건수만 (다음 주로 넘겨도 맞는 말)
      expect(
        screen.getByText(
          (_, el) => el?.tagName === 'P' && el.textContent === '예약 4건 · 입금 대기 1',
        ),
      ).toBeInTheDocument();
    });

    it('폰 주 보기 줄을 누르면 그날 하루 판이 열리고 주소의 날짜가 바뀐다', async () => {
      // 준비
      const user = userEvent.setup();
      const { router } = renderAt('/admin?view=week');
      const day = await screen.findByRole('button', { name: /^12월 9일 \(수\) 1건 · 2시간/ });

      // 실행
      await user.click(day);

      // 확인
      expect(
        await screen.findByRole('grid', { name: '방별 시간표, 12월 9일 (수)' }),
      ).toBeInTheDocument();
      expect(router.state.location.search).toEqual({ date: '2026-12-09' });
    });

    it('주 보기에서 연 상세를 닫아도 주 보기에 남는다 (PC)', async () => {
      // 준비
      useDesktopWidth();
      const user = userEvent.setup();
      const { router } = renderAt('/admin?view=week&selected=bk-1');
      await screen.findByRole('region', { name: '예약 상세' });

      // 실행
      await user.click(screen.getByRole('link', { name: '상세 닫기' }));

      // 확인
      await waitFor(() => expect(router.state.location.search).toMatchObject({ view: 'week' }));
      expect(router.state.location.search).not.toHaveProperty('selected');
    });

    it('주 보기에서도 폰에서는 가장 급한 입금 대기 카드가 보인다', async () => {
      // 실행
      renderAt('/admin?view=week');

      // 확인
      expect(await screen.findByRole('link', { name: /^가장 급한 입금 대기/ })).toBeInTheDocument();
    });

    it('주 보기에서 다음을 누르면 7일 뒤로 간다', async () => {
      // 준비
      useDesktopWidth();
      const user = userEvent.setup();
      renderAt('/admin?view=week');
      await screen.findByRole('table', { name: /주간 예약/ });

      // 실행
      await user.click(screen.getByRole('button', { name: '다음 주' }));

      // 확인
      expect(
        await screen.findByRole('table', { name: /주간 예약, 12월 14일 \(월\)부터 7일/ }),
      ).toBeInTheDocument();
    });
  });

  describe('급한 입금 대기와 막대 요약', () => {
    it('폰에서는 판 위에 가장 급한 입금 대기 카드가 있고, 누르면 그 예약 상세가 열린다', async () => {
      // 준비
      const user = userEvent.setup();
      renderAt('/admin');
      const card = await screen.findByRole('link', { name: /^가장 급한 입금 대기/ });
      // 막대와 같은 이름, 보고 있는 날짜면 날짜는 빼고 두 줄로
      expect(card).toHaveTextContent('김하늘 · 피아노 1 19:00~21:00');
      expect(card).not.toHaveTextContent('김하늘1234');
      expect(card).not.toHaveTextContent('12월');
      expect(card).toHaveTextContent('3시간 35분 남음 · 18:30까지');

      // 실행
      await user.click(card);

      // 확인
      const detail = await screen.findByRole('region', { name: '예약 상세' });
      expect(within(detail).getByRole('heading', { name: '김하늘' })).toBeInTheDocument();
    });

    it('PC에서는 급한 입금 대기 카드가 없다 (요약 줄에 있다)', async () => {
      // 준비
      useDesktopWidth();

      // 실행
      renderAt('/admin');
      await screen.findByRole('grid', { name: /방별 시간표/ });

      // 확인
      expect(screen.queryByRole('link', { name: /^가장 급한 입금 대기/ })).not.toBeInTheDocument();
    });

    it('PC에서 막대 위에 마우스를 올리면 이름·출처·시간·금액·상태 요약이 뜨고, Esc로 사라진다', async () => {
      // 준비
      useDesktopWidth();
      const user = userEvent.setup();
      renderAt('/admin');
      const bar = await screen.findByRole('button', { name: /^피아노 1 19:00~21:00 김하늘/ });

      // 실행
      await user.hover(bar);

      // 확인
      const tip = await screen.findByRole('tooltip');
      expect(tip).toHaveTextContent('김하늘');
      expect(tip).toHaveTextContent('웹');
      expect(tip).toHaveTextContent('19:00~21:00');
      expect(tip).toHaveTextContent('16,000원');
      expect(tip).toHaveTextContent('입금 대기 · 3시간 35분 남음 · 18:30까지');

      // 실행
      await user.keyboard('{Escape}');

      // 확인
      await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument());
    });
  });
});
