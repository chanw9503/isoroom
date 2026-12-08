import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AdminInquiry } from '@shared/schemas/admin';
import { fixedClock, slotStartAt } from '@shared/time/kst';

import { createQueryClient } from '../api/query-client';
import { ClockContext } from '../shared/hooks/use-clock';
import { createAppRouter } from '../router';
import {
  adminBookingOf,
  adminInquiryOf,
  approvedInquiryOf,
  problem,
  TEST_ADMIN_INQUIRIES,
} from '../test/msw/handlers';
import { server } from '../test/msw/server';

// 지금은 12/7(월) 12:20. 접수: 정유나(12/12(토) 15~17시, 12명), 오세훈(12/19 13~16시). 아트홀 시간당 50,000원
const NOW = '2026-12-07 12:20';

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

/**
 * 문의 서버. 승인·거절하면 그 문의는 접수 목록에서 빠진다.
 * 요청 본문과 목록·시간표를 몇 번 받았는지 모아 둔다.
 */
function useInquiryServer(options: { hallBookings?: ReturnType<typeof adminBookingOf>[] } = {}) {
  const decided = new Set<string>();
  const calls = {
    approves: [] as unknown[],
    rejects: [] as unknown[],
    statuses: [] as (string | null)[],
    bookingLists: 0,
  };
  server.use(
    http.get('/api/admin/inquiries', ({ request }) => {
      const status = new URL(request.url).searchParams.get('status');
      calls.statuses.push(status);
      const inquiries: AdminInquiry[] =
        status === 'open' ? TEST_ADMIN_INQUIRIES.filter((i) => !decided.has(i.id)) : [];
      return HttpResponse.json({ inquiries });
    }),
    http.get('/api/admin/bookings', ({ request }) => {
      calls.bookingLists += 1;
      const date = new URL(request.url).searchParams.get('date');
      return HttpResponse.json({
        bookings: (options.hallBookings ?? []).filter((b) => b.date === date),
      });
    }),
    http.post('/api/admin/inquiries/:id/approve', async ({ params, request }) => {
      const body = (await request.json()) as { date: string; hours: number[]; amount: number };
      calls.approves.push(body);
      const inquiry = TEST_ADMIN_INQUIRIES.find((i) => i.id === params.id) ?? adminInquiryOf();
      decided.add(inquiry.id);
      return HttpResponse.json(approvedInquiryOf(inquiry, body));
    }),
    http.post('/api/admin/inquiries/:id/reject', async ({ params, request }) => {
      calls.rejects.push(await request.json());
      decided.add(String(params.id));
      return HttpResponse.json({ inquiryId: params.id, status: 'rejected' });
    }),
  );
  return calls;
}

/** 정유나 문의를 열고 승인 폼(시간칸)이 그려질 때까지 기다린다 */
async function openYuna() {
  const rendered = renderAt('/admin/inquiries');
  await userEvent.click(await screen.findByRole('link', { name: /정유나/ }));
  await screen.findByRole('button', { name: '17:00 정리 시간' });
  return rendered;
}

function approveButton() {
  return screen.getByRole('button', { name: /^승인/ });
}

function amountInput() {
  return screen.getByRole('textbox', { name: '금액 (사장님이 정해요)' });
}

async function tap(...labels: string[]) {
  for (const label of labels) {
    await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${label}`) }));
  }
}

describe('사장님 아트홀 문의', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('목록', () => {
    it('접수가 기본으로 골라져 건수와 함께 보이고, 문의마다 링크 하나다', async () => {
      // 준비
      const calls = useInquiryServer();

      // 실행
      renderAt('/admin/inquiries');

      // 확인
      const list = await screen.findByRole('list', { name: '아트홀 문의 목록' });
      expect(within(list).getAllByRole('link')).toHaveLength(2);
      expect(screen.getByRole('radio', { name: '접수 2건' })).toBeChecked();
      expect(within(list).getByRole('link', { name: /정유나/ })).toHaveTextContent(
        // 이름 옆 "N일 뒤" 배지, 맨 아래 접수 시각 (시안 R6)
        /^정유나.*5일 뒤.*12월 12일 \(토\) 15:00~17:00 · 2시간.*피아노 트리오 연주회 리허설 · 12명.*어제 21:10 접수$/,
      );
      expect(
        screen.getByText('문의를 열면 날짜·시간·금액이 채워진 승인 화면이 나와요'),
      ).toBeInTheDocument();
      expect(calls.statuses).toContain('open');
    });

    it('승인을 고르면 승인한 문의를 받고, 없으면 비었다는 안내가 보인다', async () => {
      // 준비
      const calls = useInquiryServer();
      renderAt('/admin/inquiries');
      await screen.findByRole('link', { name: /정유나/ });

      // 실행
      await userEvent.click(screen.getByRole('radio', { name: '승인' }));

      // 확인
      expect(await screen.findByText('승인한 문의가 없어요')).toBeInTheDocument();
      expect(calls.statuses).toContain('approved');
    });

    it('메뉴의 아트홀 옆에 접수 건수가 들린다', async () => {
      // 준비
      useInquiryServer();

      // 실행
      renderAt('/admin');

      // 확인
      const nav = await screen.findByRole('navigation', { name: '사장님 메뉴' });
      expect(await within(nav).findByRole('link', { name: '아트홀 2건' })).toBeInTheDocument();
    });
  });

  describe('상세를 열면', () => {
    it('문의 내용과 전화 버튼이 보이고, 날짜·시간은 희망값, 금액은 요금 × 시간으로 채워진다', async () => {
      // 준비
      useInquiryServer();

      // 실행
      await openYuna();

      // 확인
      expect(screen.getByRole('heading', { name: '정유나' })).toBeInTheDocument();
      expect(screen.getByText(/그랜드 피아노, 보면대 3개/)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: '정유나 님에게 전화' })).toHaveAttribute(
        'href',
        'tel:01034560917',
      );
      expect(screen.getByRole('button', { name: /12월 12일 \(토\)/ })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '15:00' })).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByRole('button', { name: '16:00' })).toHaveAttribute('aria-pressed', 'true');
      expect(amountInput()).toHaveValue('100,000');
      expect(approveButton()).toHaveAccessibleName('승인 · 100,000원');
      expect(approveButton()).toBeEnabled();
    });

    it('맨 위에 승인할 날짜·시간·금액·정리 시간이, 승인 버튼 위에 입금 기한 미리보기가 보인다', async () => {
      // 준비
      useInquiryServer();

      // 실행
      await openYuna();

      // 확인 (시안 L7: 무엇을 승인하는지가 맨 위에)
      const summary = screen.getByRole('region', { name: '승인할 내용' });
      expect(summary).toHaveTextContent('12월 12일 (토)');
      expect(summary).toHaveTextContent('15:00~17:00');
      expect(within(summary).getByText('2시간 · 100,000원 · 정리 17:00~18:00')).toBeInTheDocument();
      expect(screen.getByText('승인하면 입금 기한 오늘 14:20까지')).toBeInTheDocument();
    });

    it('시간 줄은 처음부터 펼쳐 있고 희망과 같은지 알려 주며, 바꾸면 "희망과 달라요"가 된다', async () => {
      // 준비
      useInquiryServer();
      await openYuna();

      // 확인
      const row = screen.getByRole('button', { name: /^시간 15:00~17:00 · 희망과 같아요/ });
      expect(row).toHaveAttribute('aria-expanded', 'true');

      // 실행: 15~18시로 바꾼다
      await tap('15:00', '15:00', '17:00');

      // 확인
      expect(
        screen.getByRole('button', { name: /^시간 15:00~18:00 · 희망과 달라요/ }),
      ).toBeInTheDocument();
    });

    it('달력에서 날짜를 고르면 달력이 닫히고 포커스가 날짜 줄로 돌아온다', async () => {
      // 준비
      useInquiryServer();
      await openYuna();
      await userEvent.click(screen.getByRole('button', { name: /^날짜 / }));

      // 실행
      await userEvent.click(screen.getByRole('button', { name: '12월 13일 일요일' }));

      // 확인
      expect(screen.getByRole('button', { name: /^날짜 12월 13일 \(일\)/ })).toHaveFocus();
    });

    it('금액 칸은 아래 안내 문장으로 어떻게 채웠는지 설명된다', async () => {
      // 준비
      useInquiryServer();

      // 실행
      await openYuna();

      // 확인
      expect(amountInput()).toHaveAccessibleDescription(
        '시간당 50,000원 × 2시간으로 채웠어요. 고치면 그 금액으로 승인해요.',
      );
    });
  });

  describe('시간과 금액', () => {
    it('고른 시간이 다른 예약과 겹치면 그 칸에 겹침이 보이고 승인 버튼이 막힌다', async () => {
      // 준비: 12/12 아트홀 16~17시 전화 확정 (정리 17~18시)
      useInquiryServer({
        hallBookings: [
          adminBookingOf({
            id: 'hall-phone',
            roomId: 'hall',
            roomName: '아트홀',
            date: '2026-12-12',
            startHour: 16,
            endHour: 17,
            status: 'confirmed',
            source: 'phone',
          }),
        ],
      });

      // 실행
      renderAt('/admin/inquiries');
      await userEvent.click(await screen.findByRole('link', { name: /정유나/ }));

      // 확인
      expect(
        await screen.findByRole('button', { name: '16:00 선택됨, 확정 예약과 겹침' }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          '16:00~17:00에 확정 예약(전화)이 있고, 18:00까지 정리 시간이에요. 다른 시간을 골라 주세요.',
        ),
      ).toBeInTheDocument();
      expect(screen.getByText('16:00~18:00이 겹쳐서 승인할 수 없어요')).toBeInTheDocument();
      expect(approveButton()).toBeDisabled();
    });

    it('금액은 고치기 전까지 시간을 따라 바뀌고, 고친 뒤 시간을 바꾸면 확인 안내가 뜬다', async () => {
      // 준비
      useInquiryServer();
      await openYuna();

      // 실행: 15~18시(3시간)로 바꾼다
      await tap('15:00', '15:00', '17:00');
      const followed = amountInput();

      // 확인
      expect(followed).toHaveValue('150,000');

      // 실행: 금액을 고친 뒤 15~17시로 되돌린다
      await userEvent.clear(followed);
      await userEvent.type(followed, '120000');
      await tap('15:00', '15:00', '16:00');

      // 확인
      expect(amountInput()).toHaveValue('120,000');
      expect(screen.getByText('시간이 바뀌었어요. 금액을 확인해 주세요')).toBeInTheDocument();
    });

    it('금액이 비었으면 승인 요청을 보내지 않고, 빼기 기호는 들어가지 않는다', async () => {
      // 준비
      const calls = useInquiryServer();
      await openYuna();

      // 실행
      await userEvent.clear(amountInput());

      // 확인
      expect(screen.getByText('금액을 넣어 주세요')).toBeInTheDocument();
      expect(approveButton()).toBeDisabled();
      await userEvent.click(approveButton());
      expect(calls.approves).toEqual([]);

      // 실행
      await userEvent.type(amountInput(), '-5000');

      // 확인
      expect(amountInput()).toHaveValue('5,000');
    });
  });

  describe('승인', () => {
    it('승인하면 날짜·시간·금액을 한 번만 보내고, 손님 안내 문장과 복사·문자 버튼이 보인다', async () => {
      // 준비
      const user = userEvent.setup();
      const calls = useInquiryServer();
      await openYuna();

      // 실행
      await user.click(approveButton());

      // 확인
      expect(await screen.findByRole('heading', { name: '승인했어요' })).toBeInTheDocument();
      expect(calls.approves).toEqual([{ date: '2026-12-12', hours: [15, 16], amount: 100000 }]);
      const message = screen.getByText(/예약번호 #20261290/);
      expect(message).toHaveTextContent(/입금자명 정유나1290으로 오늘 14:20까지 입금해 주세요/);
      expect(screen.getByRole('link', { name: '문자로 보내기' })).toHaveAttribute(
        'href',
        expect.stringMatching(/^sms:01034560917\?&body=.*20261290/),
      );

      // 실행
      await user.click(screen.getByRole('button', { name: '안내 복사' }));

      // 확인
      expect(await navigator.clipboard.readText()).toContain('예약번호 #20261290');
    });

    it('승인한 문의는 접수 목록에서 빠진다', async () => {
      // 준비
      useInquiryServer();
      await openYuna();
      await userEvent.click(approveButton());
      await screen.findByRole('heading', { name: '승인했어요' });

      // 실행
      await userEvent.click(screen.getByRole('link', { name: '문의 목록으로' }));

      // 확인
      const list = await screen.findByRole('list', { name: '아트홀 문의 목록' });
      await waitFor(() => expect(within(list).getAllByRole('link')).toHaveLength(1));
      expect(within(list).getByRole('link', { name: /오세훈/ })).toBeInTheDocument();
    });

    it('BOOKING_CLOSED면 시작 1시간 전 안내가 뜬다', async () => {
      // 준비
      useInquiryServer();
      server.use(
        http.post('/api/admin/inquiries/:id/approve', () => problem(422, 'BOOKING_CLOSED')),
      );
      await openYuna();

      // 실행
      await userEvent.click(approveButton());

      // 확인
      expect(await screen.findByRole('alert')).toHaveTextContent(
        '시작이 1시간도 안 남아 승인할 수 없어요',
      );
    });

    it('PENDING_LIMIT면 이 손님에게 입금 대기 예약이 이미 있다는 안내가 뜬다', async () => {
      // 준비
      useInquiryServer();
      server.use(
        http.post('/api/admin/inquiries/:id/approve', () => problem(409, 'PENDING_LIMIT')),
      );
      await openYuna();

      // 실행
      await userEvent.click(approveButton());

      // 확인
      expect(await screen.findByRole('alert')).toHaveTextContent(
        '이 손님은 입금 대기 중인 예약이 이미 있어요',
      );
    });

    it('INVALID_STATE면 이미 처리된 문의라는 안내가 뜨고 목록을 새로 받는다', async () => {
      // 준비
      const calls = useInquiryServer();
      server.use(
        http.post('/api/admin/inquiries/:id/approve', () => problem(409, 'INVALID_STATE')),
      );
      await openYuna();
      const before = calls.statuses.length;

      // 실행
      await userEvent.click(approveButton());

      // 확인
      expect(await screen.findByRole('alert')).toHaveTextContent(
        '이미 처리됐거나 개인정보가 지워진 문의예요',
      );
      await waitFor(() => expect(calls.statuses.length).toBeGreaterThan(before));
    });

    it('SLOT_TAKEN이면 방금 찬 시간 안내가 뜨고 시간칸을 새로 받는다', async () => {
      // 준비
      const calls = useInquiryServer();
      server.use(http.post('/api/admin/inquiries/:id/approve', () => problem(409, 'SLOT_TAKEN')));
      await openYuna();
      const before = calls.bookingLists;

      // 실행
      await userEvent.click(approveButton());

      // 확인
      expect(await screen.findByRole('alert')).toHaveTextContent('방금 다른 예약이 들어왔어요');
      await waitFor(() => expect(calls.bookingLists).toBeGreaterThan(before));
    });
  });

  describe('거절', () => {
    it('자동으로 가지 않는다는 안내가 먼저 보이고, 이유가 있어야 보낼 수 있다', async () => {
      // 준비
      const calls = useInquiryServer();
      const { router } = await openYuna();

      // 실행
      await userEvent.click(screen.getByRole('button', { name: '거절' }));

      // 확인
      const dialog = await screen.findByRole('dialog', { name: '정유나 님 문의를 거절할까요?' });
      expect(dialog).toHaveTextContent('지금은 손님에게 자동으로 가지 않아요. 직접 연락해 주세요.');
      const send = within(dialog).getByRole('button', { name: '거절' });
      expect(send).toBeDisabled();

      // 실행
      await userEvent.click(within(dialog).getByRole('button', { name: '인원이 너무 많아요' }));
      await userEvent.click(send);

      // 확인
      await waitFor(() => expect(calls.rejects).toEqual([{ reason: '인원이 너무 많아요' }]));
      await waitFor(() => expect(router.state.location.search).not.toHaveProperty('selected'));
    });
  });

  describe('결정한 문의', () => {
    it('거절한 문의는 거절 이유를 보여 주고 승인 폼이 없다', async () => {
      // 준비
      server.use(
        http.get('/api/admin/inquiries', () =>
          HttpResponse.json({
            inquiries: [
              adminInquiryOf({
                status: 'rejected',
                rejectReason: '그날 이미 예약이 있어요',
                decidedAt: slotStartAt('2026-12-07', 9),
              }),
            ],
          }),
        ),
      );

      // 실행
      renderAt('/admin/inquiries?status=rejected&selected=inq-1');

      // 확인
      expect(await screen.findByText('그날 이미 예약이 있어요')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^승인/ })).not.toBeInTheDocument();
    });
  });

  describe('PC', () => {
    it('문의 화면을 열면 첫 문의가 바로 열린다', async () => {
      // 준비
      useDesktopWidth();
      useInquiryServer();

      // 실행
      const { router } = renderAt('/admin/inquiries');

      // 확인
      expect(await screen.findByRole('heading', { name: '정유나' })).toBeInTheDocument();
      const list = screen.getByRole('list', { name: '아트홀 문의 목록' });
      expect(within(list).getByRole('link', { name: /정유나/ })).toHaveAttribute(
        'aria-current',
        'page',
      );
      expect(router.state.location.search).toMatchObject({ selected: expect.any(String) });
    });

    it('열린 첫 문의를 거절하면 다음 문의가 열리고, 뒤로 가기로 거절한 문의에 돌아가지 않는다', async () => {
      // 준비
      useDesktopWidth();
      useInquiryServer();
      const { router } = renderAt('/admin/inquiries');
      await screen.findByRole('heading', { name: '정유나' });
      await screen.findByRole('button', { name: '17:00 정리 시간' });

      // 실행
      await userEvent.click(screen.getByRole('button', { name: '거절' }));
      const dialog = await screen.findByRole('dialog', { name: '정유나 님 문의를 거절할까요?' });
      await userEvent.click(within(dialog).getByRole('button', { name: '인원이 너무 많아요' }));
      await userEvent.click(within(dialog).getByRole('button', { name: '거절' }));

      // 확인
      expect(await screen.findByRole('heading', { name: '오세훈' })).toBeInTheDocument();
      expect(screen.queryByText(/이미 처리됐거나 지워진 문의/)).not.toBeInTheDocument();
      expect(router.history.length).toBe(1);
    });

    it('문의 줄의 남은 날 배지는 무엇까지 남았는지 함께 읽힌다', async () => {
      // 준비
      useDesktopWidth();
      useInquiryServer();

      // 실행
      renderAt('/admin/inquiries');

      // 확인
      const list = await screen.findByRole('list', { name: '아트홀 문의 목록' });
      expect(within(list).getByRole('link', { name: /정유나/ })).toHaveTextContent(/5일 뒤 이용/);
    });

    it('목록과 상세가 함께 보인다', async () => {
      // 준비
      useDesktopWidth();
      useInquiryServer();
      renderAt('/admin/inquiries');

      // 실행
      await userEvent.click(await screen.findByRole('link', { name: /정유나/ }));

      // 확인
      expect(await screen.findByRole('heading', { name: '정유나' })).toBeInTheDocument();
      const list = screen.getByRole('list', { name: '아트홀 문의 목록' });
      expect(within(list).getByRole('link', { name: /정유나/ })).toHaveAttribute(
        'aria-current',
        'page',
      );
    });
  });
});
