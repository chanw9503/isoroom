import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AdminBooking } from '@shared/schemas/admin';
import { fixedClock, slotStartAt } from '@shared/time/kst';

import { createQueryClient } from '../api/query-client';
import { ClockContext } from '../shared/hooks/use-clock';
import { createAppRouter } from '../router';
import { adminBookingOf, problem, TEST_ADMIN_BOOKINGS } from '../test/msw/handlers';
import { server } from '../test/msw/server';

// 지금은 12/7(월) 14:55
const NOW = '2026-12-07 14:55';

/** 기한 16:45 (1시간 50분 남음), 12/9 관현악 A 14~16시 */
const DOYUN = adminBookingOf({
  id: 'bk-9',
  code: '20261299',
  roomId: 'a',
  roomName: '관현악 A',
  date: '2026-12-09',
  startHour: 14,
  endHour: 16,
  customerName: '이도윤',
  payerName: '이도윤5521',
  phone: '01099995521',
  amount: 24000,
  depositDeadlineAt: slotStartAt('2026-12-07', 16) + 45 * 60_000,
});
/** 기본 입금 대기: 김하늘1234, 16,000원, 기한 18:30 (3시간 35분 남음) */
const SKY = adminBookingOf();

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

/** 서버의 입금 대기 목록. 입금 확인·취소가 성공하면 목록에서 빠진다 */
function usePendingServer(initial: AdminBooking[]) {
  let pending = [...initial];
  const calls = { list: 0, confirm: [] as string[], cancel: [] as string[] };
  server.use(
    http.get('/api/admin/bookings/pending', () => {
      calls.list += 1;
      return HttpResponse.json({ bookings: pending });
    }),
    http.post('/api/admin/bookings/:id/confirm', ({ params }) => {
      const id = String(params.id);
      calls.confirm.push(id);
      const booking = pending.find((b) => b.id === id);
      pending = pending.filter((b) => b.id !== id);
      return booking
        ? HttpResponse.json({ ...booking, status: 'confirmed' })
        : problem(404, 'NOT_FOUND');
    }),
  );
  return calls;
}

async function findRow(name: string) {
  const list = await screen.findByRole('list', { name: '입금 대기 목록' });
  return within(list).getByRole('listitem', { name });
}

describe('사장님 입금 대기', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('기한 전 입금 대기가 기한 임박순으로 입금자명·금액·방·일시·남은 시간과 함께 보인다', async () => {
    // 준비
    usePendingServer([DOYUN, SKY]);

    // 실행
    renderAt('/admin/pending');

    // 확인
    const list = await screen.findByRole('list', { name: '입금 대기 목록' });
    const rows = within(list).getAllByRole('listitem');
    expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual(['이도윤5521', '김하늘1234']);
    expect(within(rows[0]!).getByText('24,000원')).toBeInTheDocument();
    expect(within(rows[0]!).getByText('관현악 A · 12월 9일 (수) 14:00~16:00')).toBeInTheDocument();
    expect(within(rows[0]!).getByText('1시간 50분 남음 · 16:45까지')).toBeInTheDocument();
    expect(within(rows[1]!).getByText('3시간 35분 남음 · 18:30까지')).toBeInTheDocument();
    // 제목 옆 건수 (시안 R5)
    expect(screen.getByRole('heading', { name: '입금 대기 2건', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('기한이 가까운 순')).toBeInTheDocument();
    expect(
      screen.getByText('기한이 지나면 자동으로 취소되고 이 목록에서 빠져요'),
    ).toBeInTheDocument();
  });

  it('기한이 이미 지난 건은 서버가 줘도 목록에 없다', async () => {
    // 준비: 지금(14:55)보다 앞선 기한
    const late = adminBookingOf({
      id: 'bk-late',
      payerName: '늦은손님0000',
      depositDeadlineAt: slotStartAt('2026-12-07', 14),
    });
    usePendingServer([late, SKY]);

    // 실행
    renderAt('/admin/pending');

    // 확인
    expect(await findRow('김하늘1234')).toBeInTheDocument();
    expect(screen.queryByText('늦은손님0000')).not.toBeInTheDocument();
  });

  it('검색칸에 연락처 끝 4자리나 이름 일부를 넣으면 맞는 건만 남는다', async () => {
    // 준비
    usePendingServer([DOYUN, SKY]);
    renderAt('/admin/pending');
    await findRow('김하늘1234');
    const search = screen.getByRole('searchbox', { name: '이름 또는 연락처 끝 4자리' });

    // 실행 · 확인: 연락처 끝 4자리
    await userEvent.type(search, '5521');
    expect(screen.queryByRole('listitem', { name: '김하늘1234' })).not.toBeInTheDocument();
    expect(screen.getByRole('listitem', { name: '이도윤5521' })).toBeInTheDocument();

    // 실행 · 확인: 이름 일부
    await userEvent.clear(search);
    await userEvent.type(search, '하늘');
    expect(screen.getByRole('listitem', { name: '김하늘1234' })).toBeInTheDocument();
    expect(screen.queryByRole('listitem', { name: '이도윤5521' })).not.toBeInTheDocument();
  });

  it('검색에 맞는 건이 없으면 "찾는 입금 대기가 없어요"가 보인다', async () => {
    // 준비
    usePendingServer([SKY]);
    renderAt('/admin/pending');
    await findRow('김하늘1234');

    // 실행
    await userEvent.type(
      screen.getByRole('searchbox', { name: '이름 또는 연락처 끝 4자리' }),
      '9999',
    );

    // 확인
    expect(screen.getByText('찾는 입금 대기가 없어요')).toBeInTheDocument();
  });

  it('목록이 비면 빈 화면 안내와 "예약판 보기" 링크가 보이고 검색칸은 없다', async () => {
    // 준비
    usePendingServer([]);

    // 실행
    renderAt('/admin/pending');

    // 확인
    expect(await screen.findByText('입금 기다리는 예약이 없어요')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '예약판 보기' })).toHaveAttribute('href', '/admin');
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  });

  it('"입금 확인"은 확인 창을 거쳐 한 번만 보내고, 성공 응답 뒤에만 목록에서 빠진다', async () => {
    // 준비: 서버 응답을 붙잡아 두었다가 놓는다
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const calls = usePendingServer([DOYUN, SKY]);
    server.use(
      http.post('/api/admin/bookings/:id/confirm', async ({ params }) => {
        calls.confirm.push(String(params.id));
        await held;
        return HttpResponse.json({ ...SKY, status: 'confirmed' });
      }),
    );
    renderAt('/admin/pending');
    const row = await findRow('김하늘1234');

    // 실행: 줄의 버튼 → 확인 창
    await userEvent.click(within(row).getByRole('button', { name: /입금 확인$/ }));
    const dialog = await screen.findByRole('alertdialog', {
      name: '김하늘1234 · 16,000원 입금을 확인했나요?',
    });
    expect(within(dialog).getByText('피아노 1 · 12월 7일 (월) 19:00~21:00')).toBeInTheDocument();
    expect(calls.confirm).toEqual([]);
    const confirm = within(dialog).getByRole('button', { name: '입금 확인' });
    await userEvent.click(confirm);

    // 확인: 응답 전에는 그대로 있고, 두 번 눌러도 한 번만 간다
    await userEvent.click(confirm);
    expect(calls.confirm).toEqual(['bk-1']);
    // 확인 창이 떠 있는 동안 뒤 화면은 보조 기술에서 가려지므로 hidden까지 찾는다
    expect(screen.getByRole('listitem', { name: '김하늘1234', hidden: true })).toBeInTheDocument();

    // 실행: 서버가 성공을 돌려준다 (다시 받은 목록에는 없음)
    server.use(
      http.get('/api/admin/bookings/pending', () => HttpResponse.json({ bookings: [DOYUN] })),
    );
    release();

    // 확인
    await waitFor(() =>
      expect(screen.queryByRole('listitem', { name: '김하늘1234' })).not.toBeInTheDocument(),
    );
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(await screen.findByText('김하늘1234 님 예약을 확정했어요')).toBeInTheDocument();
    expect(calls.confirm).toEqual(['bk-1']);
  });

  it('"아니요"를 누르면 아무것도 보내지 않고 창이 닫힌다', async () => {
    // 준비
    const calls = usePendingServer([SKY]);
    renderAt('/admin/pending');
    const row = await findRow('김하늘1234');
    await userEvent.click(within(row).getByRole('button', { name: /입금 확인$/ }));

    // 실행
    await userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: '아니요' }),
    );

    // 확인
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(calls.confirm).toEqual([]);
    expect(screen.getByRole('listitem', { name: '김하늘1234' })).toBeInTheDocument();
  });

  it('기한이 지나 거절되면(INVALID_STATE) 기한 지남 안내가 뜨고 목록을 새로 받는다', async () => {
    // 준비
    const calls = usePendingServer([SKY]);
    server.use(http.post('/api/admin/bookings/:id/confirm', () => problem(409, 'INVALID_STATE')));
    renderAt('/admin/pending');
    const row = await findRow('김하늘1234');
    const listCallsBefore = calls.list;

    // 실행
    await userEvent.click(within(row).getByRole('button', { name: /입금 확인$/ }));
    await userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: '입금 확인' }),
    );

    // 확인
    expect(
      await screen.findByText(
        '기한이 지나 확정할 수 없어요. 그 시간에 다른 예약이 있을 수 있어요.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('예약 상태가 바뀌었어요. 새로 고침해 주세요.'),
    ).not.toBeInTheDocument();
    await waitFor(() => expect(calls.list).toBeGreaterThan(listCallsBefore));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('줄의 버튼 이름에 누구 것인지가 들어간다', async () => {
    // 준비
    usePendingServer([DOYUN, SKY]);

    // 실행
    renderAt('/admin/pending');

    // 확인
    const list = await screen.findByRole('list', { name: '입금 대기 목록' });
    expect(within(list).getByRole('button', { name: '이도윤5521 입금 확인' })).toBeInTheDocument();
    expect(within(list).getByRole('button', { name: '김하늘1234 입금 확인' })).toBeInTheDocument();
  });

  it('PC 목록에는 보낼 때 이름·방·일시·금액·기한 열 제목이 보인다', async () => {
    // 준비
    useDesktopWidth();
    usePendingServer([SKY]);

    // 실행
    renderAt('/admin/pending');
    await findRow('김하늘1234');

    // 확인
    const header = screen.getByTestId('pending-columns');
    expect(header).toHaveTextContent('보낼 때 이름');
    expect(header).toHaveTextContent('방 · 일시');
    expect(header).toHaveTextContent('금액');
    expect(header).toHaveTextContent('기한');
  });

  it('사장님 메뉴의 "입금 대기"에 기한 전 건수가 보인다', async () => {
    // 준비
    usePendingServer([DOYUN, SKY]);

    // 실행
    renderAt('/admin');

    // 확인
    const menu = await screen.findByRole('navigation', { name: '사장님 메뉴' });
    const link = within(menu).getByRole('link', { name: /^입금 대기/ });
    expect(await within(link).findByText('2')).toBeInTheDocument();
    // 읽기 프로그램에도 건수가 들린다 (이름 뒤에 붙는다)
    expect(within(menu).getByRole('link', { name: '입금 대기 2건' })).toBeInTheDocument();
  });

  it('PC에서도 같은 목록과 확인 창으로 입금을 확인한다', async () => {
    // 준비
    useDesktopWidth();
    const calls = usePendingServer([SKY]);
    renderAt('/admin/pending');
    const row = await findRow('김하늘1234');

    // 실행
    await userEvent.click(within(row).getByRole('button', { name: /입금 확인$/ }));
    await userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: '입금 확인' }),
    );

    // 확인
    await waitFor(() => expect(calls.confirm).toEqual(['bk-1']));
    expect(await screen.findByText('입금 기다리는 예약이 없어요')).toBeInTheDocument();
  });
});

describe('사장님 예약 상세의 입금 확인과 취소', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('입금 대기면 "입금 확인"과 "예약 취소", 확정이면 "예약 취소"만 보인다', async () => {
    // 실행: 입금 대기(bk-1)
    const { router } = renderAt('/admin?date=2026-12-07&selected=bk-1');
    const pendingDetail = await screen.findByRole('region', { name: '예약 상세' });

    // 확인
    expect(
      await within(pendingDetail).findByRole('button', { name: '입금 확인' }),
    ).toBeInTheDocument();
    expect(within(pendingDetail).getByRole('button', { name: '예약 취소' })).toBeInTheDocument();

    // 실행: 확정(bk-2)
    await router.navigate({ to: '/admin', search: { date: '2026-12-07', selected: 'bk-2' } });
    await screen.findByRole('heading', { name: '박서연' });
    const confirmedDetail = screen.getByRole('region', { name: '예약 상세' });

    // 확인
    expect(within(confirmedDetail).getByRole('button', { name: '예약 취소' })).toBeInTheDocument();
    expect(
      within(confirmedDetail).queryByRole('button', { name: '입금 확인' }),
    ).not.toBeInTheDocument();
  });

  it('취소는 위험 확인 창을 거치고, 성공하면 예약판에서 그 막대가 사라진다', async () => {
    // 준비: PC 예약판. 취소가 성공하면 서버 목록에서 그 예약이 빠진다
    useDesktopWidth();
    let bookings = [...TEST_ADMIN_BOOKINGS];
    const cancelled: string[] = [];
    server.use(
      http.get('/api/admin/bookings', () => HttpResponse.json({ bookings })),
      http.post('/api/admin/bookings/:id/cancel', ({ params }) => {
        const id = String(params.id);
        cancelled.push(id);
        const booking = bookings.find((b) => b.id === id);
        bookings = bookings.filter((b) => b.id !== id);
        return HttpResponse.json({ ...booking, status: 'cancelled' });
      }),
    );
    renderAt('/admin?date=2026-12-07&selected=bk-2');
    const barName = /^관현악 A 10:00~12:00 박서연/;
    expect(await screen.findByRole('button', { name: barName })).toBeInTheDocument();
    const detail = await screen.findByRole('region', { name: '예약 상세' });

    // 실행
    await userEvent.click(await within(detail).findByRole('button', { name: '예약 취소' }));
    const dialog = await screen.findByRole('alertdialog', { name: '박서연 님 예약을 취소할까요?' });
    expect(cancelled).toEqual([]);
    await userEvent.click(within(dialog).getByRole('button', { name: '예약 취소' }));

    // 확인
    await waitFor(() => expect(cancelled).toEqual(['bk-2']));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: barName })).not.toBeInTheDocument(),
    );
    expect(await screen.findByText('박서연 님 예약을 취소했어요')).toBeInTheDocument();
  });
});
