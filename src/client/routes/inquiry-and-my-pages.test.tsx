import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fixedClock } from '@shared/time/kst';

import { createQueryClient } from '../api/query-client';
import { resetBookingFlow } from '../features/booking-flow/stores/booking-flow-store';
import { ClockContext } from '../shared/hooks/use-clock';
import type { TurnstileApi } from '../shared/hooks/use-turnstile';
import { saveRecentBooking } from '../shared/lib/recent-bookings';
import { createAppRouter } from '../router';
import { problem } from '../test/msw/handlers';
import { server } from '../test/msw/server';

// 지금은 12/6(일) 13:20. 아트홀(hall)은 문의로 받는 방이고 최대 40명. 피아노 1(p1)은 바로 예약하는 방.

const INQUIRY_URL = '/rooms/hall/inquiry?date=2026-12-07&from=14&to=17';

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

/** 보낸 문의를 모아 둔다. respond로 응답을 바꾼다. */
function captureInquiries(respond?: (count: number) => Response | Promise<Response>) {
  const requests: { body: Record<string, unknown>; key: string | null }[] = [];
  server.use(
    http.post('/api/inquiries', async ({ request }) => {
      requests.push({
        body: (await request.json()) as Record<string, unknown>,
        key: request.headers.get('Idempotency-Key'),
      });
      if (respond) return respond(requests.length);
      return HttpResponse.json({ inquiryId: 'inq-1' }, { status: 201 });
    }),
  );
  return requests;
}

/** 입력칸만 채운다 (동의는 하지 않음) */
async function fillInquiryFields(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText('이용 목적'), '피아노 독주회 리허설');
  await user.type(screen.getByLabelText('인원'), '25');
  await user.type(screen.getByLabelText('이름'), '김하늘');
  await user.type(screen.getByLabelText('연락처'), '010-1234-5678');
  // 이메일은 로그인한 계정 주소로 미리 채워져 있다
  await user.clear(screen.getByLabelText('이메일'));
  await user.type(screen.getByLabelText('이메일'), 'sky@example.com');
}

async function fillInquiry(user: ReturnType<typeof userEvent.setup>) {
  await fillInquiryFields(user);
  await user.click(screen.getByRole('checkbox', { name: '전체 동의' }));
}

const sendButton = () => screen.getByRole('button', { name: '문의 보내기' });

/** PC 화면 폭(1024px 이상)으로 본다 */
function useDesktopWidth() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(min-width: 1024px)',
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

beforeEach(() => {
  installFakeTurnstile();
  // 문의 입력은 이 탭 메모리에 남으므로 테스트마다 비운다
  resetBookingFlow();
});

afterEach(() => {
  localStorage.clear();
  delete window.turnstile;
  vi.unstubAllGlobals();
});

describe('아트홀 문의', () => {
  it('고른 시간 요약과 "금액은 확인 후 안내"가 보인다', async () => {
    // 실행
    renderAt(INQUIRY_URL);
    // 확인
    const summary = await screen.findByRole('region', { name: '고른 시간' });
    expect(within(summary).getByText('아트홀 · 3시간')).toBeInTheDocument();
    expect(within(summary).getByText('12월 7일 (월) 14:00~17:00')).toBeInTheDocument();
    expect(within(summary).getByText('금액은 확인 후 안내')).toBeInTheDocument();
  });

  it('목적·인원·연락처가 비면 그 칸 아래 문구가 뜨고 요청을 보내지 않는다', async () => {
    // 준비
    const user = userEvent.setup();
    const requests = captureInquiries();
    renderAt(INQUIRY_URL);
    await screen.findByLabelText('이용 목적');
    // 실행
    await user.click(sendButton());
    // 확인
    expect(await screen.findByText('어떤 자리로 쓰실지 적어 주세요')).toBeInTheDocument();
    expect(screen.getByText('인원을 확인해 주세요')).toBeInTheDocument();
    expect(screen.getByText('휴대폰 번호를 확인해 주세요')).toBeInTheDocument();
    expect(requests).toHaveLength(0);
  });

  it('필수 동의를 안 하면 문의를 보내지 않는다', async () => {
    // 준비
    const user = userEvent.setup();
    const requests = captureInquiries();
    renderAt(INQUIRY_URL);
    await fillInquiryFields(user);
    // 실행
    await user.click(sendButton());
    // 확인
    expect(await screen.findByText('필수 항목에 모두 동의해 주세요')).toBeInTheDocument();
    expect(requests).toHaveLength(0);
  });

  it('인원이 방 정원보다 많으면 보내지 않는다', async () => {
    // 준비
    const user = userEvent.setup();
    const requests = captureInquiries();
    renderAt(INQUIRY_URL);
    await fillInquiry(user);
    await user.clear(screen.getByLabelText('인원'));
    await user.type(screen.getByLabelText('인원'), '41');
    // 실행
    await user.click(sendButton());
    // 확인
    expect(await screen.findByText('인원을 확인해 주세요')).toBeInTheDocument();
    expect(requests).toHaveLength(0);
  });

  it('고른 시간과 입력값만 보내고, 장비를 비우면 null로 보낸다', async () => {
    // 준비
    const user = userEvent.setup();
    const requests = captureInquiries();
    renderAt(INQUIRY_URL);
    await fillInquiry(user);
    // 실행
    await user.click(sendButton());
    // 확인
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0]?.body).toEqual({
      roomId: 'hall',
      date: '2026-12-07',
      hours: [14, 15, 16],
      purpose: '피아노 독주회 리허설',
      headcount: 25,
      equipmentNote: null,
      name: '김하늘',
      phone: '010-1234-5678',
      email: 'sky@example.com',
      turnstileToken: 'tt-1',
    });
    expect(requests[0]?.key).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('보내면 "문의를 보냈어요"와 보낸 내용, 연락받을 메일이 보인다', async () => {
    // 준비
    const user = userEvent.setup();
    captureInquiries();
    renderAt(INQUIRY_URL);
    await fillInquiry(user);
    await user.type(screen.getByLabelText(/필요한 장비/), '보면대 4개');
    // 실행
    await user.click(sendButton());
    // 확인
    expect(await screen.findByRole('heading', { name: '문의를 보냈어요' })).toBeInTheDocument();
    expect(
      screen.getByText('사장님이 확인하고 sky@example.com으로 연락드려요.'),
    ).toBeInTheDocument();
    const sent = screen.getByRole('region', { name: '보낸 문의' });
    expect(within(sent).getByText('12월 7일 (월) 14:00~17:00')).toBeInTheDocument();
    expect(within(sent).getByText('25명')).toBeInTheDocument();
    expect(within(sent).getByText('피아노 독주회 리허설')).toBeInTheDocument();
    expect(within(sent).getByText('보면대 4개')).toBeInTheDocument();
  });

  it('문의 버튼을 두 번 눌러도 요청은 한 번 간다', async () => {
    // 준비
    const user = userEvent.setup();
    const requests = captureInquiries(async () => {
      await delay(50);
      return HttpResponse.json({ inquiryId: 'inq-1' }, { status: 201 });
    });
    renderAt(INQUIRY_URL);
    await fillInquiry(user);
    // 실행
    await user.dblClick(sendButton());
    // 확인
    await screen.findByRole('heading', { name: '문의를 보냈어요' });
    expect(requests).toHaveLength(1);
  });

  it('실패 뒤 "다시 시도"는 같은 키로 보내고, 문의 코드를 보여준다', async () => {
    // 준비
    const user = userEvent.setup();
    const requests = captureInquiries((count) =>
      count === 1
        ? problem(500, 'INTERNAL')
        : HttpResponse.json({ inquiryId: 'inq-1' }, { status: 201 }),
    );
    renderAt(INQUIRY_URL);
    await fillInquiry(user);
    await user.click(sendButton());
    expect(await screen.findByText('문의 코드 req-test')).toBeInTheDocument();
    // 실행
    await user.click(screen.getByRole('button', { name: '다시 시도' }));
    // 확인
    await screen.findByRole('heading', { name: '문의를 보냈어요' });
    expect(requests[1]?.key).toBe(requests[0]?.key);
  });

  it('바로 예약하는 방의 주소로 문의 화면을 열면 방 보기로 돌려보낸다', async () => {
    // 실행
    const { router } = renderAt('/rooms/p1/inquiry?date=2026-12-07&from=14&to=17');
    // 확인
    await waitFor(() => expect(router.state.location.pathname).toBe('/rooms/p1'));
  });

  it('2시간보다 짧게 고른 채로 열면 시간 고르기로 돌려보낸다', async () => {
    // 실행
    const { router } = renderAt('/rooms/hall/inquiry?date=2026-12-07&from=14&to=15');
    // 확인
    await waitFor(() => expect(router.state.location.pathname).toBe('/rooms/hall/time'));
  });
});

describe('내 예약 찾기 (로그인 전)', () => {
  beforeEach(() => {
    server.use(http.get('/api/me', () => problem(401, 'UNAUTHENTICATED')));
  });

  it('이 기기에 남긴 예약을 최근 것부터 보여주고, 누르면 그 예약 확인으로 간다', async () => {
    // 준비
    saveRecentBooking(
      {
        code: '20260001',
        token: 'a',
        roomName: '관현악 A',
        date: '2026-11-30',
        startHour: 18,
        endHour: 19,
      },
      localStorage,
    );
    saveRecentBooking(
      {
        code: '20261234',
        token: 'tok',
        roomName: '피아노 1',
        date: '2026-12-07',
        startHour: 19,
        endHour: 21,
      },
      localStorage,
    );
    // 실행
    renderAt('/my');
    // 확인
    const list = await screen.findByRole('list', { name: '이 기기의 예약' });
    const links = within(list).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/b/20261234#t=tok',
      '/b/20260001#t=a',
    ]);
    expect(within(links[0]!).getByText('피아노 1')).toBeInTheDocument();
    expect(within(links[0]!).getByText('12월 7일 (월) 19:00~21:00')).toBeInTheDocument();
  });

  it('로그인 전이고 이 기기에 남긴 예약이 없으면 로그인만 보인다', async () => {
    // 실행
    renderAt('/my');
    // 확인
    expect(await screen.findByLabelText('이메일')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: '이 기기의 예약' })).not.toBeInTheDocument();
  });

  it('저장 공간을 쓸 수 없는 브라우저에서도 로그인 화면으로 열린다', async () => {
    // 준비
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('막힘');
    });
    // 실행
    renderAt('/my');
    // 확인
    expect(await screen.findByLabelText('이메일')).toBeInTheDocument();
    vi.restoreAllMocks();
  });

  it('홈 머리말의 "내 예약"을 누르면 내 예약으로 간다', async () => {
    // 준비
    const user = userEvent.setup();
    const { router } = renderAt('/rooms');
    // 실행
    await user.click(await screen.findByRole('link', { name: '내 예약' }));
    // 확인
    await waitFor(() => expect(router.state.location.pathname).toBe('/my'));
  });

  it('PC 내 예약 화면에서는 머리말의 "내 예약"이 지금 보는 곳으로 표시된다', async () => {
    // 준비
    useDesktopWidth();
    // 실행
    renderAt('/my');
    // 확인
    expect(await screen.findByRole('link', { name: '내 예약' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});

describe('PC 층 지도의 작은 카드', () => {
  it('방에 마우스를 올리면 정원·가격과 고른 시간부터 이어서 빈 시간이 뜬다', async () => {
    // 준비: 12/6 19시를 고른 지도. 피아노 1은 19~21시가 모두 빔
    useDesktopWidth();
    renderAt('/rooms?date=2026-12-06&hour=19&view=map');
    const room = await screen.findByRole('link', { name: /^피아노 1,/ });
    // 실행
    fireEvent.pointerEnter(room);
    // 확인
    const card = await screen.findByRole('tooltip');
    expect(within(card).getByText('피아노 1')).toBeInTheDocument();
    expect(within(card).getByText('최대 2명 · 1시간 8,000원')).toBeInTheDocument();
    expect(within(card).getByText('19:00~22:00 비어 있어요')).toBeInTheDocument();
  });

  it('키보드로 방에 옮겨 가도 작은 카드가 뜨고, 벗어나면 사라진다', async () => {
    // 준비
    useDesktopWidth();
    renderAt('/rooms?date=2026-12-06&hour=19&view=map');
    const room = await screen.findByRole('link', { name: /^피아노 1,/ });
    // 실행
    fireEvent.focus(room);
    // 확인
    expect(await screen.findByRole('tooltip')).toBeInTheDocument();
    // 실행
    fireEvent.blur(room);
    // 확인
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument());
  });
});

describe('층 지도의 복도', () => {
  it('방 사이 빈 곳에 "복도" 글자가 보인다', async () => {
    // 실행
    renderAt('/rooms?date=2026-12-06&hour=19&view=map');
    // 확인
    expect(await screen.findByText('복도')).toBeInTheDocument();
  });
});
