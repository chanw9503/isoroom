import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Availability, SlotState } from '@shared/schemas/availability';
import type { BookingView } from '@shared/schemas/booking';
import { fixedClock, minutes, type Clock, type KstDate } from '@shared/time/kst';

import { createQueryClient } from '../api/query-client';
import { resetBookingFlow } from '../features/booking-flow/stores/booking-flow-store';
import { ClockContext } from '../shared/hooks/use-clock';
import type { TurnstileApi } from '../shared/hooks/use-turnstile';
import { listRecentBookings, saveRecentBooking } from '../shared/lib/recent-bookings';
import { createAppRouter } from '../router';
import { bookingPublicOf, problem, TEST_BOOKING_VIEW, TEST_ROOMS } from '../test/msw/handlers';
import { server } from '../test/msw/server';

// 지금은 12/6(일) 13:20. 피아노 1(p1)은 시간당 8,000원, 최대 2명.
// 12/7 피아노 1: 13·14·20시 예약됨, 16시 입금 대기. 19~21시를 고른 채로 예약자 정보를 연다.

const INFO_URL = '/rooms/p1/info?date=2026-12-07&from=19&to=21';
const TIME_URL = '/rooms/p1/time?date=2026-12-07&from=19&to=21';
const BOOKING_URL = `/b/${TEST_BOOKING_VIEW.code}#t=tok`;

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

const DEC_7 = { 13: 'booked', 14: 'booked', 16: 'pending', 20: 'booked' } as const;

function serveDay(states: Record<number, SlotState>) {
  server.use(
    http.get('/api/availability', ({ request }) => {
      const date = new URL(request.url).searchParams.get('date') ?? '';
      return HttpResponse.json(makeDay(date, date === '2026-12-07' ? states : {}));
    }),
  );
}

/** 보낸 예약 신청을 모아 둔다. respond로 응답을 바꾼다. */
function captureBookings(respond?: (count: number) => Response | Promise<Response>) {
  const requests: { body: Record<string, unknown>; key: string | null }[] = [];
  server.use(
    http.post('/api/bookings', async ({ request }) => {
      requests.push({
        body: (await request.json()) as Record<string, unknown>,
        key: request.headers.get('Idempotency-Key'),
      });
      if (respond) return respond(requests.length);
      return HttpResponse.json(
        { booking: bookingPublicOf(TEST_BOOKING_VIEW), token: 'tok' },
        { status: 201 },
      );
    }),
  );
  return requests;
}

function installFakeTurnstile() {
  let issued = 0;
  const callbacks = new Map<string, (token: string) => void>();
  const fake: TurnstileApi = {
    render: (_container, options) => {
      const id = `w${callbacks.size + 1}`;
      callbacks.set(id, options.callback);
      return id;
    },
    execute: (id) => {
      issued += 1;
      const token = `tt-${issued}`;
      queueMicrotask(() => callbacks.get(String(id))?.(token));
    },
    reset: () => {},
    remove: (id) => void callbacks.delete(String(id)),
  };
  window.turnstile = fake;
}

function renderAt(urls: string | string[], clock: Clock = fixedClock('2026-12-06 13:20')) {
  const entries = Array.isArray(urls) ? urls : [urls];
  const queryClient = createQueryClient();
  const router = createAppRouter(queryClient, {
    history: createMemoryHistory({ initialEntries: entries, initialIndex: entries.length - 1 }),
  });
  render(
    <ClockContext value={clock}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ClockContext>,
  );
  return { router };
}

async function fillGuestFields(user: ReturnType<typeof userEvent.setup>, name = '김하늘') {
  await user.type(await screen.findByLabelText('입금자명'), name);
  await user.type(screen.getByLabelText('연락처'), '010-1234-5678');
  // 이메일은 로그인한 계정 주소로 미리 채워져 있다
  await user.clear(screen.getByLabelText('이메일'));
  await user.type(screen.getByLabelText('이메일'), 'sky@example.com');
}

/** 입력칸을 채우고 필수 동의까지 한다 (신청을 보낼 수 있는 상태) */
async function fillGuest(user: ReturnType<typeof userEvent.setup>, name = '김하늘') {
  await fillGuestFields(user, name);
  await user.click(screen.getByRole('checkbox', { name: '전체 동의' }));
}

function submitButton() {
  return screen.getByRole('button', { name: '예약 신청하기' });
}

beforeEach(() => {
  serveDay(DEC_7);
  installFakeTurnstile();
  resetBookingFlow();
});

afterEach(() => {
  localStorage.clear();
  delete window.turnstile;
});

describe('예약자 정보', () => {
  it('방, 날짜·시간, 금액 요약이 보인다', async () => {
    // 실행
    renderAt(INFO_URL);
    // 확인
    const summary = await screen.findByRole('region', { name: '고른 시간' });
    expect(within(summary).getByText('피아노 1 · 2시간')).toBeInTheDocument();
    expect(within(summary).getByText('12월 7일 (월) 19:00~21:00')).toBeInTheDocument();
    expect(within(summary).getByText('16,000원')).toBeInTheDocument();
  });

  it('비었거나 형식이 틀린 칸 아래에 문구가 뜨고 요청을 보내지 않는다', async () => {
    // 준비
    const user = userEvent.setup();
    const requests = captureBookings();
    renderAt(INFO_URL);
    await user.type(await screen.findByLabelText('연락처'), '010-12');
    await user.clear(screen.getByLabelText('이메일'));
    await user.type(screen.getByLabelText('이메일'), 'sky@');
    // 실행
    await user.click(submitButton());
    // 확인
    expect(await screen.findByText('이름을 적어 주세요')).toBeInTheDocument();
    expect(screen.getByText('휴대폰 번호를 확인해 주세요')).toBeInTheDocument();
    expect(screen.getByText('메일 주소를 확인해 주세요')).toBeInTheDocument();
    expect(requests).toHaveLength(0);
  });

  it('인원은 1부터 방 정원까지만 고를 수 있다', async () => {
    // 준비
    const user = userEvent.setup();
    renderAt(INFO_URL);
    const fewer = await screen.findByRole('button', { name: '한 명 줄이기' });
    const more = screen.getByRole('button', { name: '한 명 늘리기' });
    expect(screen.getByText('1명')).toBeInTheDocument();
    expect(fewer).toBeDisabled();
    // 실행
    await user.click(more);
    // 확인
    expect(screen.getByText('2명')).toBeInTheDocument();
    expect(more).toBeDisabled();
  });

  it('고를 수 없는 시간으로 열면 시간 고르기로 돌려보낸다', async () => {
    // 실행
    const { router } = renderAt('/rooms/p1/info?date=2026-12-06&from=14&to=15');
    // 확인
    await waitFor(() => expect(router.state.location.pathname).toBe('/rooms/p1/time'));
  });
});

describe('예약 동의', () => {
  it('필수 동의를 하나라도 안 하면 신청을 보내지 않고 "필수 항목에 모두 동의해 주세요"를 보여 준다', async () => {
    // 준비
    const user = userEvent.setup();
    const requests = captureBookings();
    renderAt(INFO_URL);
    await fillGuestFields(user);
    await user.click(screen.getByRole('checkbox', { name: /만 14세 이상/ }));
    await user.click(screen.getByRole('checkbox', { name: /개인정보 수집·이용/ }));
    // 실행
    await user.click(submitButton());
    // 확인
    expect(await screen.findByText('필수 항목에 모두 동의해 주세요')).toBeInTheDocument();
    expect(requests).toHaveLength(0);
  });

  it('빠진 동의가 있으면 첫 빈 항목으로 포커스가 가고 오류를 알림으로 읽어 준다', async () => {
    // 준비
    const user = userEvent.setup();
    captureBookings();
    renderAt(INFO_URL);
    await fillGuestFields(user);
    await user.click(screen.getByRole('checkbox', { name: /만 14세 이상/ }));
    // 실행
    await user.click(submitButton());
    // 확인
    expect(await screen.findByRole('alert')).toHaveTextContent('필수 항목에 모두 동의해 주세요');
    const privacy = screen.getByRole('checkbox', { name: /개인정보 수집·이용/ });
    expect(privacy).toHaveFocus();
    expect(privacy).toHaveAttribute('aria-invalid', 'true');
  });

  it('입력칸이 틀려도 빠진 동의 오류를 함께 보여 준다', async () => {
    // 준비
    const user = userEvent.setup();
    const requests = captureBookings();
    renderAt(INFO_URL);
    await screen.findByLabelText('입금자명');
    // 실행
    await user.click(submitButton());
    // 확인
    expect(await screen.findByText('이름을 적어 주세요')).toBeInTheDocument();
    expect(screen.getByText('필수 항목에 모두 동의해 주세요')).toBeInTheDocument();
    expect(requests).toHaveLength(0);
  });

  it('필수 동의를 모두 하면 신청을 보낸다', async () => {
    // 준비
    const user = userEvent.setup();
    const requests = captureBookings();
    renderAt(INFO_URL);
    await fillGuestFields(user);
    await user.click(screen.getByRole('checkbox', { name: /만 14세 이상/ }));
    await user.click(screen.getByRole('checkbox', { name: /개인정보 수집·이용/ }));
    await user.click(screen.getByRole('checkbox', { name: /취소·환불 규정/ }));
    // 실행
    await user.click(submitButton());
    // 확인
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0]?.body).not.toHaveProperty('agreements');
  });

  it('전체 동의를 누르면 모든 항목이 체크되고, 다시 누르면 모두 풀린다', async () => {
    // 준비
    const user = userEvent.setup();
    renderAt(INFO_URL);
    const all = await screen.findByRole('checkbox', { name: '전체 동의' });
    const items = () => [
      screen.getByRole('checkbox', { name: /만 14세 이상/ }),
      screen.getByRole('checkbox', { name: /개인정보 수집·이용/ }),
      screen.getByRole('checkbox', { name: /취소·환불 규정/ }),
    ];
    // 실행
    await user.click(all);
    // 확인
    for (const item of items()) expect(item).toBeChecked();
    await user.click(all);
    for (const item of items()) expect(item).not.toBeChecked();
  });

  it('항목을 모두 체크하면 전체 동의도 체크된다', async () => {
    // 준비
    const user = userEvent.setup();
    renderAt(INFO_URL);
    await screen.findByRole('checkbox', { name: '전체 동의' });
    // 실행
    await user.click(screen.getByRole('checkbox', { name: /만 14세 이상/ }));
    await user.click(screen.getByRole('checkbox', { name: /개인정보 수집·이용/ }));
    await user.click(screen.getByRole('checkbox', { name: /취소·환불 규정/ }));
    // 확인
    expect(screen.getByRole('checkbox', { name: '전체 동의' })).toBeChecked();
  });

  it('보기 링크는 정책 페이지를 새 탭으로 연다', async () => {
    // 실행
    renderAt(INFO_URL);
    // 확인
    const privacy = await screen.findByRole('link', { name: '개인정보 수집·이용 보기' });
    const refund = screen.getByRole('link', { name: '취소·환불 규정 보기' });
    expect(privacy).toHaveAttribute('href', '/policy/privacy');
    expect(refund).toHaveAttribute('href', '/policy/refund');
    expect(privacy).toHaveAttribute('target', '_blank');
    expect(refund).toHaveAttribute('target', '_blank');
  });
});

describe('예약 신청', () => {
  it('고른 시간과 입력값만 보내고 금액·기한은 보내지 않는다', async () => {
    // 준비
    const user = userEvent.setup();
    const requests = captureBookings();
    renderAt(INFO_URL);
    await fillGuest(user);
    // 실행
    await user.click(submitButton());
    // 확인
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0]?.body).toEqual({
      roomId: 'p1',
      date: '2026-12-07',
      hours: [19, 20],
      name: '김하늘',
      phone: '010-1234-5678',
      email: 'sky@example.com',
      headcount: 1,
      turnstileToken: 'tt-1',
    });
    expect(requests[0]?.key).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('신청 버튼을 두 번 눌러도 요청은 한 번 간다', async () => {
    // 준비
    const user = userEvent.setup();
    const requests = captureBookings(async () => {
      await delay(50);
      return HttpResponse.json(
        { booking: bookingPublicOf(TEST_BOOKING_VIEW), token: 'tok' },
        { status: 201 },
      );
    });
    renderAt(INFO_URL);
    await fillGuest(user);
    // 실행
    await user.dblClick(submitButton());
    // 확인
    await screen.findByRole('heading', { name: '16,000원을 입금해 주세요' });
    expect(requests).toHaveLength(1);
  });

  it('성공하면 내 예약 확인 주소로 가고 뒤로 가기로 폼에 돌아오지 않는다', async () => {
    // 준비
    const user = userEvent.setup();
    captureBookings();
    const { router } = renderAt([TIME_URL, INFO_URL]);
    await fillGuest(user);
    // 실행
    await user.click(submitButton());
    // 확인
    await waitFor(() => expect(router.state.location.pathname).toBe('/b/20261234'));
    expect(router.state.location.hash).toBe('t=tok');
    act(() => router.history.back());
    await waitFor(() => expect(router.state.location.pathname).toBe('/rooms/p1/time'));
  });

  it('성공하면 이 기기의 예약 목록에 남긴다 (이름·연락처는 빼고)', async () => {
    // 준비
    const user = userEvent.setup();
    captureBookings();
    const { router } = renderAt(INFO_URL);
    await fillGuest(user);
    // 실행
    await user.click(submitButton());
    // 확인
    await waitFor(() => expect(router.state.location.pathname).toBe('/b/20261234'));
    expect(listRecentBookings(localStorage)).toEqual([
      {
        code: '20261234',
        token: 'tok',
        roomName: '피아노 1',
        date: '2026-12-07',
        startHour: 19,
        endHour: 21,
      },
    ]);
  });

  it('실패 뒤 "다시 시도"는 같은 키로, 입력을 바꾼 뒤 신청은 새 키로 보낸다', async () => {
    // 준비
    const user = userEvent.setup();
    const requests = captureBookings(() => problem(500, 'INTERNAL'));
    renderAt(INFO_URL);
    await fillGuest(user);
    await user.click(submitButton());
    // 실행
    await user.click(await screen.findByRole('button', { name: '다시 시도' }));
    await waitFor(() => expect(requests).toHaveLength(2));
    await user.type(screen.getByLabelText('입금자명'), '별');
    await user.click(submitButton());
    // 확인
    await waitFor(() => expect(requests).toHaveLength(3));
    expect(requests[1]?.key).toBe(requests[0]?.key);
    expect(requests[2]?.key).not.toBe(requests[0]?.key);
  });

  it('SLOT_TAKEN이면 시간 고르기로 돌아가 안내와 가까운 빈 시간·다른 빈 방을 보여준다', async () => {
    // 준비
    const user = userEvent.setup();
    captureBookings(() => {
      serveDay({ ...DEC_7, 19: 'pending' });
      return problem(409, 'SLOT_TAKEN');
    });
    const { router } = renderAt(INFO_URL);
    await fillGuest(user);
    // 실행
    await user.click(submitButton());
    // 확인
    expect(await screen.findByText('방금 다른 분이 이 시간을 예약했어요')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/rooms/p1/time');
    const near = await screen.findByRole('group', { name: '피아노 1, 비슷한 시간' });
    expect(
      within(near)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual(['17:00~19:00', '11:00~13:00', '10:00~12:00']);
    expect(screen.getByRole('button', { name: '관현악 A' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '아트홀' })).not.toBeInTheDocument();
  });

  it('SLOT_TAKEN 뒤 비슷한 시간을 골라 다시 오면 입력한 이름·연락처가 남아 있다', async () => {
    // 준비
    const user = userEvent.setup();
    captureBookings(() => {
      serveDay({ ...DEC_7, 19: 'pending' });
      return problem(409, 'SLOT_TAKEN');
    });
    const { router } = renderAt(INFO_URL);
    await fillGuest(user);
    await user.click(submitButton());
    // 실행
    await user.click(await screen.findByRole('button', { name: '17:00~19:00' }));
    await user.click(await screen.findByRole('button', { name: '2시간 예약하기' }));
    // 확인
    await waitFor(() => expect(router.state.location.pathname).toBe('/rooms/p1/info'));
    expect(router.state.location.search).toMatchObject({ date: '2026-12-07', from: 17, to: 19 });
    expect(await screen.findByLabelText('입금자명')).toHaveValue('김하늘');
    expect(screen.getByLabelText('연락처')).toHaveValue('010-1234-5678');
  });

  it('SLOT_TAKEN 뒤 다른 빈 방을 누르면 그 방의 같은 시간으로 간다', async () => {
    // 준비
    const user = userEvent.setup();
    captureBookings(() => problem(409, 'SLOT_TAKEN'));
    const { router } = renderAt(INFO_URL);
    await fillGuest(user);
    await user.click(submitButton());
    // 실행
    await user.click(await screen.findByRole('button', { name: '관현악 A' }));
    // 확인
    await waitFor(() => expect(router.state.location.pathname).toBe('/rooms/a/time'));
    expect(router.state.location.search).toMatchObject({ date: '2026-12-07', from: 19, to: 21 });
  });

  it('PENDING_LIMIT이면 이 기기에 저장된 예약 링크를 보여준다', async () => {
    // 준비
    const user = userEvent.setup();
    saveRecentBooking(
      {
        code: '20260001',
        token: 'old',
        roomName: '피아노 1',
        date: '2026-12-08',
        startHour: 10,
        endHour: 11,
      },
      localStorage,
    );
    captureBookings(() => problem(409, 'PENDING_LIMIT'));
    renderAt(INFO_URL);
    await fillGuest(user);
    // 실행
    await user.click(submitButton());
    // 확인
    expect(await screen.findByText('입금을 기다리는 예약이 이미 있어요')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '내 예약 보기' })).toHaveAttribute(
      'href',
      '/b/20260001#t=old',
    );
  });

  it('PENDING_LIMIT인데 이 기기에 저장된 예약이 없으면 입금이나 기한을 기다려 달라고 알린다', async () => {
    // 준비
    const user = userEvent.setup();
    captureBookings(() => problem(409, 'PENDING_LIMIT'));
    renderAt(INFO_URL);
    await fillGuest(user);
    // 실행
    await user.click(submitButton());
    // 확인
    expect(
      await screen.findByText('그 예약을 입금하거나 기한이 지나면 다시 신청할 수 있어요.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '내 예약 보기' })).not.toBeInTheDocument();
  });

  it('BOT_CHECK_FAILED면 봇 검사를 새로 받고 같은 키로 다시 시도할 수 있다', async () => {
    // 준비
    const user = userEvent.setup();
    const requests = captureBookings((count) =>
      count === 1
        ? problem(403, 'BOT_CHECK_FAILED')
        : HttpResponse.json(
            { booking: bookingPublicOf(TEST_BOOKING_VIEW), token: 'tok' },
            { status: 201 },
          ),
    );
    const { router } = renderAt(INFO_URL);
    await fillGuest(user);
    await user.click(submitButton());
    // 실행
    await user.click(await screen.findByRole('button', { name: '다시 시도' }));
    // 확인
    await waitFor(() => expect(router.state.location.pathname).toBe('/b/20261234'));
    expect(requests[1]?.key).toBe(requests[0]?.key);
    expect(requests[0]?.body.turnstileToken).toBe('tt-1');
    expect(requests[1]?.body.turnstileToken).toBe('tt-2');
  });

  it('500이면 "잠시 후 다시 시도해 주세요"와 문의 코드를 보여준다', async () => {
    // 준비
    const user = userEvent.setup();
    captureBookings(() => problem(500, 'INTERNAL'));
    renderAt(INFO_URL);
    await fillGuest(user);
    // 실행
    await user.click(submitButton());
    // 확인
    expect(await screen.findByText('잠시 후 다시 시도해 주세요.')).toBeInTheDocument();
    expect(screen.getByText('문의 코드 req-test')).toBeInTheDocument();
  });

  it('서버가 fields로 칸 오류를 주면 그 칸 아래에 문구가 뜬다', async () => {
    // 준비
    const user = userEvent.setup();
    captureBookings(() =>
      HttpResponse.json(
        {
          type: 'about:blank',
          title: 'VALIDATION',
          status: 400,
          code: 'VALIDATION',
          requestId: 'req-test',
          fields: { phone: 'VALIDATION' },
        },
        { status: 400 },
      ),
    );
    renderAt(INFO_URL);
    await fillGuest(user);
    // 실행
    await user.click(submitButton());
    // 확인
    expect(await screen.findByText('휴대폰 번호를 확인해 주세요')).toBeInTheDocument();
  });

  it('BOOKING_CLOSED면 안내와 시간 다시 고르기 링크를 보여준다', async () => {
    // 준비
    const user = userEvent.setup();
    captureBookings(() => problem(422, 'BOOKING_CLOSED'));
    renderAt(INFO_URL);
    await fillGuest(user);
    // 실행
    await user.click(submitButton());
    // 확인
    expect(await screen.findByText('지금은 예약할 수 없는 시간이에요.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '시간 다시 고르기' })).toBeInTheDocument();
  });
});

describe('내 예약 확인', () => {
  function serveView(view: Partial<BookingView>) {
    server.use(
      http.get('/api/bookings/:code', () => HttpResponse.json({ ...TEST_BOOKING_VIEW, ...view })),
    );
  }

  it('입금 대기면 금액, 기한과 남은 시간, 계좌, 보낼 때 이름이 보인다', async () => {
    // 실행
    renderAt(BOOKING_URL);
    // 확인
    expect(
      await screen.findByRole('heading', { name: '16,000원을 입금해 주세요' }),
    ).toBeInTheDocument();
    expect(screen.getByText('오늘 15:00까지 · 1시간 40분 남음')).toBeInTheDocument();
    const payment = screen.getByRole('region', { name: '입금 정보' });
    expect(within(payment).getByText('테스트은행')).toBeInTheDocument();
    expect(within(payment).getByText('000-00-000000')).toBeInTheDocument();
    expect(within(payment).getByText('테스트 예금주')).toBeInTheDocument();
    expect(within(payment).getAllByText('김하늘1234').length).toBeGreaterThan(0);
  });

  it('예약 카드에 상태, 방 이름, 날짜·시간, 인원, 금액, 예약번호가 보이고 방 그림은 읽지 않는다', async () => {
    // 실행
    renderAt(BOOKING_URL);
    // 확인
    const card = await screen.findByRole('region', { name: '예약 정보' });
    expect(within(card).getByText('입금 대기')).toBeInTheDocument();
    expect(within(card).getByText('피아노 1')).toBeInTheDocument();
    expect(within(card).getByText('12월 7일 (월) · 19:00~21:00')).toBeInTheDocument();
    expect(within(card).getByText('2명')).toBeInTheDocument();
    expect(within(card).getByText('16,000원')).toBeInTheDocument();
    expect(within(card).getByText('20261234')).toBeInTheDocument();
    expect(within(card).queryByRole('img')).not.toBeInTheDocument();
  });

  it('토큰은 주소의 # 뒤에서 읽어 X-Booking-Token 머리글로만 보낸다', async () => {
    // 준비
    const seen: { url: string; token: string | null }[] = [];
    server.use(
      http.get('/api/bookings/:code', ({ request }) => {
        seen.push({ url: request.url, token: request.headers.get('X-Booking-Token') });
        return HttpResponse.json(TEST_BOOKING_VIEW);
      }),
    );
    // 실행
    renderAt(BOOKING_URL);
    // 확인
    await screen.findByRole('heading', { name: '16,000원을 입금해 주세요' });
    expect(seen[0]?.token).toBe('tok');
    expect(seen[0]?.url).not.toContain('tok');
  });

  it('남은 시간은 1분마다 줄고, 기한이 지나면 "기한이 지났어요"로 바뀐 뒤 상태를 다시 물어 취소 화면으로 바뀐다', async () => {
    // 준비: 기한(15:00)이 지난 뒤에 물으면 서버는 기한 지남으로 답한다
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const deadline = TEST_BOOKING_VIEW.depositDeadlineAt ?? 0;
    let now = fixedClock('2026-12-06 13:20').now();
    const clock: Clock = { now: () => now };
    server.use(
      http.get('/api/bookings/:code', () =>
        HttpResponse.json(
          now > deadline
            ? { ...TEST_BOOKING_VIEW, status: 'expired', payment: null, depositDeadlineAt: null }
            : TEST_BOOKING_VIEW,
        ),
      ),
    );
    renderAt(BOOKING_URL, clock);
    await screen.findByText('오늘 15:00까지 · 1시간 40분 남음');
    // 실행
    now += minutes(1);
    act(() => vi.advanceTimersByTime(minutes(1)));
    // 확인
    expect(screen.getByText('오늘 15:00까지 · 1시간 39분 남음')).toBeInTheDocument();
    // 실행
    now += minutes(100);
    act(() => vi.advanceTimersByTime(minutes(1)));
    // 확인
    expect(screen.getByText('기한이 지났어요')).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: '입금 기한이 지나 예약이 취소됐어요' }),
    ).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('확정이면 출입 안내가 보이고 계좌는 보이지 않는다', async () => {
    // 준비
    serveView({
      status: 'confirmed',
      payment: null,
      depositDeadlineAt: null,
      doorGuide: '현관 비밀번호는 0000*',
    });
    // 실행
    renderAt(BOOKING_URL);
    // 확인
    expect(await screen.findByRole('heading', { name: '예약이 확정됐어요' })).toBeInTheDocument();
    expect(screen.getByText('12월 7일 (월) 19:00, 피아노 1에서 만나요.')).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: '예약 정보' })).getByText('예약 확정'),
    ).toBeInTheDocument();
    expect(screen.getByText('현관 비밀번호는 0000*')).toBeInTheDocument();
    expect(screen.queryByText(/000-00-000000/)).not.toBeInTheDocument();
  });

  it.each([
    ['expired', '입금 기한이 지나 예약이 취소됐어요'],
    ['cancelled', '예약이 취소됐어요'],
  ] as const)('%s면 "%s" 문장이 보인다', async (status, sentence) => {
    // 준비
    serveView({ status, payment: null, depositDeadlineAt: null });
    // 실행
    renderAt(BOOKING_URL);
    // 확인
    expect(await screen.findByRole('heading', { name: sentence })).toBeInTheDocument();
    expect(screen.queryByText(/000-00-000000/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: '같은 방 다시 예약하기' })).toHaveAttribute(
      'href',
      '/rooms/p1/time?date=2026-12-07',
    );
  });

  it('토큰이 틀리면 "예약을 찾을 수 없어요"가 보인다', async () => {
    // 실행
    renderAt(`/b/${TEST_BOOKING_VIEW.code}#t=wrong`);
    // 확인
    expect(
      await screen.findByRole('heading', { name: '예약을 찾을 수 없어요' }),
    ).toBeInTheDocument();
  });

  it('토큰이 없으면 서버에 묻지 않고 "예약을 찾을 수 없어요"가 보인다', async () => {
    // 준비
    let asked = 0;
    server.use(
      http.get('/api/bookings/:code', () => {
        asked += 1;
        return HttpResponse.json(TEST_BOOKING_VIEW);
      }),
    );
    // 실행
    renderAt(`/b/${TEST_BOOKING_VIEW.code}`);
    // 확인
    expect(
      await screen.findByRole('heading', { name: '예약을 찾을 수 없어요' }),
    ).toBeInTheDocument();
    expect(asked).toBe(0);
  });

  it('복사 버튼을 누르면 복사하고 "복사했어요"가 뜬다', async () => {
    // 준비
    const user = userEvent.setup();
    renderAt(BOOKING_URL);
    // 실행
    await user.click(await screen.findByRole('button', { name: '보낼 때 이름 복사' }));
    // 확인
    expect(await navigator.clipboard.readText()).toBe('김하늘1234');
    expect(screen.getByText('복사했어요')).toBeInTheDocument();
  });

  it('복사가 막히면 글자를 선택해 두고 길게 눌러 복사하라고 알린다', async () => {
    // 준비
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('막힘'));
    renderAt(BOOKING_URL);
    // 실행
    await user.click(await screen.findByRole('button', { name: '보낼 때 이름 복사' }));
    // 확인
    expect(await screen.findByText('글자를 길게 눌러 복사해 주세요')).toBeInTheDocument();
    expect(window.getSelection()?.toString()).toBe('김하늘1234');
  });
});
