import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Me } from '@shared/schemas/me';
import { fixedClock, minutes, type Clock } from '@shared/time/kst';

import { createQueryClient } from '../api/query-client';
import {
  resetBookingFlow,
  useBookingFlowStore,
} from '../features/booking-flow/stores/booking-flow-store';
import { ClockContext } from '../shared/hooks/use-clock';
import type { TurnstileApi } from '../shared/hooks/use-turnstile';
import { createAppRouter } from '../router';
import { problem } from '../test/msw/handlers';
import { server } from '../test/msw/server';

// 지금은 12/6(일) 13:20. 피아노 1(p1)은 바로 예약하는 방, 아트홀(hall)은 문의로 받는 방.
// 로그인 코드는 5분 동안 쓸 수 있고 3번 틀리면 버려진다. 다시 받기는 30초 뒤에 된다.

const INFO_URL = '/rooms/p1/info?date=2026-12-07&from=19&to=21';
const INQUIRY_URL = '/rooms/hall/inquiry?date=2026-12-07&from=14&to=17';
const EMAIL = 'sky@example.com';

const SEND_CODE = '/api/auth/email-otp/send-verification-otp';
const SIGN_IN = '/api/auth/sign-in/email-otp';
const SIGN_OUT = '/api/auth/sign-out';

type Sent = { body: Record<string, unknown>; turnstile: string | null };

/**
 * 손님 로그인 서버 흉내. 처음엔 로그인 전(/api/me 401)이고, 코드가 맞으면 로그인된다.
 * signIn으로 코드 확인 응답을 바꾼다.
 */
function serveAuth({
  me = null,
  signIn,
}: {
  me?: Me | null;
  signIn?: (count: number) => Response | Promise<Response>;
} = {}) {
  const state = { me, sent: [] as Sent[], verified: [] as Record<string, unknown>[], signOuts: 0 };
  server.use(
    http.get('/api/me', () =>
      state.me ? HttpResponse.json(state.me) : problem(401, 'UNAUTHENTICATED'),
    ),
    http.post(SEND_CODE, async ({ request }) => {
      state.sent.push({
        body: (await request.json()) as Record<string, unknown>,
        turnstile: request.headers.get('X-Turnstile-Token'),
      });
      return HttpResponse.json({ success: true });
    }),
    http.post(SIGN_IN, async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      state.verified.push(body);
      if (signIn) {
        const res = await signIn(state.verified.length);
        if (!res.ok) return res;
      }
      state.me = { email: String(body.email), lastGuest: null };
      return HttpResponse.json({ ok: true });
    }),
    http.post(SIGN_OUT, () => {
      state.signOuts += 1;
      state.me = null;
      return HttpResponse.json({ success: true });
    }),
  );
  return state;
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

function renderAt(url: string, clock: Clock = fixedClock('2026-12-06 13:20')) {
  const queryClient = createQueryClient();
  const router = createAppRouter(queryClient, {
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  const view = render(
    <ClockContext value={clock}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ClockContext>,
  );
  return Object.assign(view, { queryClient });
}

/** 움직이는 시계. 화면의 1초 타이머는 가짜 타이머로 돌린다 */
function movingClock() {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  let now = fixedClock('2026-12-06 13:20').now();
  const clock: Clock = { now: () => now };
  const advance = (ms: number) => {
    now += ms;
    act(() => vi.advanceTimersByTime(1000));
  };
  return { clock, advance };
}

/** 이메일을 적고 동의한 뒤 코드를 받는다 */
async function requestCode(user: ReturnType<typeof userEvent.setup>, email = EMAIL) {
  await user.type(await screen.findByLabelText('이메일'), email);
  await user.click(screen.getByRole('checkbox', { name: '전체 동의' }));
  await user.click(screen.getByRole('button', { name: '코드 받기' }));
  return screen.findByLabelText('메일로 받은 6자리 코드');
}

beforeEach(() => {
  installFakeTurnstile();
  resetBookingFlow();
});

afterEach(() => {
  vi.useRealTimers();
  sessionStorage.clear();
  localStorage.clear();
  delete window.turnstile;
});

describe('예약 전 이메일 코드 로그인', () => {
  it('로그인하지 않으면 예약자 정보 자리에 이메일 칸이 나오고 예약 입력칸은 없다', async () => {
    // 준비
    serveAuth();

    // 실행
    renderAt(INFO_URL);

    // 확인
    expect(
      await screen.findByRole('heading', { name: '이메일로 시작하고 예약을 이어 가요' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('region', { name: '고른 시간' })).toBeInTheDocument();
    expect(screen.getByLabelText('이메일')).toBeInTheDocument();
    expect(screen.queryByLabelText('입금자명')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '예약 신청하기' })).not.toBeInTheDocument();
  });

  it('필수 동의를 하지 않으면 코드를 받을 수 없다', async () => {
    // 준비
    const auth = serveAuth();
    const user = userEvent.setup();
    renderAt(INFO_URL);
    await user.type(await screen.findByLabelText('이메일'), EMAIL);

    // 실행
    await user.click(screen.getByRole('button', { name: '코드 받기' }));

    // 확인
    expect(screen.getByRole('alert')).toHaveTextContent('필수 항목에 모두 동의해 주세요');
    expect(auth.sent).toHaveLength(0);
  });

  it('이메일 형식이 틀리면 코드를 받을 수 없다', async () => {
    // 준비
    const auth = serveAuth();
    const user = userEvent.setup();
    renderAt(INFO_URL);
    await user.type(await screen.findByLabelText('이메일'), 'sky@');
    await user.click(screen.getByRole('checkbox', { name: '전체 동의' }));

    // 실행
    await user.click(screen.getByRole('button', { name: '코드 받기' }));

    // 확인
    expect(screen.getByText('메일 주소를 확인해 주세요')).toBeInTheDocument();
    expect(auth.sent).toHaveLength(0);
  });

  it('코드를 받으면 보낸 이메일과 코드 칸, 남은 시간이 나온다', async () => {
    // 준비
    const auth = serveAuth();
    const user = userEvent.setup();
    renderAt(INFO_URL);

    // 실행
    const codeInput = await requestCode(user);

    // 확인
    expect(auth.sent).toEqual([{ body: { email: EMAIL, type: 'sign-in' }, turnstile: 'tt-1' }]);
    expect(
      screen.getByRole('heading', { name: '메일로 받은 6자리 코드를 적어 주세요' }),
    ).toBeInTheDocument();
    expect(screen.getByText(`${EMAIL} 으로 보냈어요`)).toBeInTheDocument();
    expect(screen.getByText('남은 시간 5:00')).toBeInTheDocument();
    expect(codeInput).toHaveAttribute('inputmode', 'numeric');
    expect(codeInput).toHaveAttribute('autocomplete', 'one-time-code');
    expect(codeInput).toHaveAttribute('maxlength', '6');
    expect(codeInput).toHaveFocus();
  });

  it('너무 자주 받으면 "잠시 뒤 다시 받아 주세요"를 알린다', async () => {
    // 준비
    serveAuth();
    server.use(http.post(SEND_CODE, () => problem(429, 'RATE_LIMITED')));
    const user = userEvent.setup();
    renderAt(INFO_URL);
    await user.type(await screen.findByLabelText('이메일'), EMAIL);
    await user.click(screen.getByRole('checkbox', { name: '전체 동의' }));

    // 실행
    await user.click(screen.getByRole('button', { name: '코드 받기' }));

    // 확인
    expect(await screen.findByRole('alert')).toHaveTextContent('잠시 뒤 다시 받아 주세요');
    expect(screen.getByLabelText('이메일')).toBeInTheDocument();
  });

  it('맞는 코드를 적으면 같은 화면에서 예약 입력칸과 로그인한 이메일이 나온다', async () => {
    // 준비
    const auth = serveAuth();
    const user = userEvent.setup();
    renderAt(INFO_URL);
    const codeInput = await requestCode(user);

    // 실행
    await user.type(codeInput, '384615');

    // 확인
    expect(await screen.findByLabelText('입금자명')).toBeInTheDocument();
    expect(auth.verified).toEqual([{ email: EMAIL, otp: '384615' }]);
    expect(screen.getByText(`${EMAIL} 으로 예약해요`)).toBeInTheDocument();
    expect(screen.getByLabelText('이메일')).toHaveValue(EMAIL);
    expect(sessionStorage.length).toBe(0);
  });

  it('틀린 코드면 "코드가 맞지 않아요"와 남은 기회를 알림으로 보여 준다', async () => {
    // 준비
    serveAuth({ signIn: () => problem(400, 'LOGIN_CODE_INVALID') });
    const user = userEvent.setup();
    renderAt(INFO_URL);
    const codeInput = await requestCode(user);

    // 실행
    await user.type(codeInput, '111111');

    // 확인
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '코드가 맞지 않아요. 2번 더 적을 수 있어요.',
    );
    expect(codeInput).toHaveValue('');
  });

  it('세 번 틀리면 다시 받으라고 알려 준다', async () => {
    // 준비
    serveAuth({ signIn: () => problem(400, 'LOGIN_CODE_INVALID') });
    const user = userEvent.setup();
    renderAt(INFO_URL);
    const codeInput = await requestCode(user);

    // 실행
    await user.type(codeInput, '111111');
    await screen.findByText(/2번 더/);
    await user.type(codeInput, '222222');
    await screen.findByText(/1번 더/);
    await user.type(codeInput, '333333');

    // 확인
    expect(
      await screen.findByRole('heading', { name: '코드를 다시 받아 주세요' }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('메일로 받은 6자리 코드')).not.toBeInTheDocument();
  });

  it('서버가 만료라고 답하면 다시 받으라고 알려 주고, 새 코드를 받을 수 있다', async () => {
    // 준비
    const auth = serveAuth({ signIn: () => problem(400, 'LOGIN_CODE_EXPIRED') });
    const user = userEvent.setup();
    renderAt(INFO_URL);
    await user.type(await requestCode(user), '111111');
    await screen.findByRole('heading', { name: '코드를 다시 받아 주세요' });

    // 실행
    await user.click(screen.getByRole('button', { name: `${EMAIL} 으로 새 코드 받기` }));

    // 확인
    expect(await screen.findByLabelText('메일로 받은 6자리 코드')).toBeInTheDocument();
    expect(auth.sent).toHaveLength(2);
  });

  it('5분이 지나면 다시 받으라고 알려 준다', async () => {
    // 준비
    serveAuth();
    const { clock, advance } = movingClock();
    const user = userEvent.setup();
    renderAt(INFO_URL, clock);
    await requestCode(user);

    // 실행
    advance(minutes(5));

    // 확인
    expect(screen.getByRole('heading', { name: '코드를 다시 받아 주세요' })).toBeInTheDocument();
  });

  it('다시 받기는 30초 뒤에 눌린다', async () => {
    // 준비
    const auth = serveAuth();
    const { clock, advance } = movingClock();
    const user = userEvent.setup();
    renderAt(INFO_URL, clock);
    await requestCode(user);
    expect(screen.getByText('30초 뒤 다시 받을 수 있어요')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '코드 다시 받기' })).not.toBeInTheDocument();

    // 실행
    advance(30_000);
    await user.click(screen.getByRole('button', { name: '코드 다시 받기' }));

    // 확인
    await waitFor(() => expect(auth.sent).toHaveLength(2));
    expect(screen.getByText('30초 뒤 다시 받을 수 있어요')).toBeInTheDocument();
  });

  it('이메일 바꾸기를 누르면 이메일 단계로 돌아간다', async () => {
    // 준비
    serveAuth();
    const user = userEvent.setup();
    renderAt(INFO_URL);
    await requestCode(user);

    // 실행
    await user.click(screen.getByRole('button', { name: '이메일 바꾸기' }));

    // 확인
    expect(screen.getByLabelText('이메일')).toHaveValue(EMAIL);
    expect(screen.queryByLabelText('메일로 받은 6자리 코드')).not.toBeInTheDocument();
  });

  it('페이지를 다시 열어도 코드 단계와 남은 시간이 이어진다', async () => {
    // 준비
    serveAuth();
    const { clock, advance } = movingClock();
    const user = userEvent.setup();
    const first = renderAt(INFO_URL, clock);
    await requestCode(user);
    advance(minutes(1));
    first.unmount();

    // 실행
    renderAt(INFO_URL, clock);

    // 확인
    expect(await screen.findByLabelText('메일로 받은 6자리 코드')).toBeInTheDocument();
    expect(screen.getByText(`${EMAIL} 으로 보냈어요`)).toBeInTheDocument();
    expect(screen.getByText('남은 시간 4:00')).toBeInTheDocument();
  });

  it('붙여넣은 "384 615"는 384615로 채워진다', async () => {
    // 준비
    const auth = serveAuth();
    const user = userEvent.setup();
    renderAt(INFO_URL);
    const codeInput = await requestCode(user);

    // 실행
    await user.click(codeInput);
    await user.paste('384 615');

    // 확인
    await waitFor(() => expect(auth.verified).toEqual([{ email: EMAIL, otp: '384615' }]));
  });

  it('숫자가 아닌 글자는 코드 칸에 들어가지 않는다', async () => {
    // 준비
    serveAuth();
    const user = userEvent.setup();
    renderAt(INFO_URL);
    const codeInput = await requestCode(user);

    // 실행
    fireEvent.change(codeInput, { target: { value: '38a4' } });

    // 확인
    expect(codeInput).toHaveValue('384');
  });

  it('확인하는 중에는 다시 보낼 수 없다', async () => {
    // 준비
    serveAuth({
      signIn: async () => {
        await delay('infinite');
        return HttpResponse.json({ ok: true });
      },
    });
    const { clock, advance } = movingClock();
    const user = userEvent.setup();
    renderAt(INFO_URL, clock);
    const codeInput = await requestCode(user);
    advance(30_000);

    // 실행
    await user.type(codeInput, '384615');

    // 확인
    expect(await screen.findByRole('button', { name: '확인하는 중' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '코드 다시 받기' })).toBeDisabled();
    expect(codeInput).toHaveAttribute('aria-busy', 'true');
    expect(codeInput).toHaveAttribute('readonly');
  });

  it('로그아웃하면 이메일 단계로 돌아간다', async () => {
    // 준비
    const auth = serveAuth({ me: { email: EMAIL, lastGuest: null } });
    const user = userEvent.setup();
    renderAt(INFO_URL);
    await screen.findByLabelText('입금자명');

    // 실행
    await user.click(screen.getByRole('button', { name: '로그아웃' }));

    // 확인
    expect(
      await screen.findByRole('heading', { name: '이메일로 시작하고 예약을 이어 가요' }),
    ).toBeInTheDocument();
    expect(auth.signOuts).toBe(1);
  });

  it('맞는 코드를 적으면 예약 폼 제목으로 포커스가 간다', async () => {
    // 준비
    serveAuth();
    const user = userEvent.setup();
    renderAt(INFO_URL);
    const codeInput = await requestCode(user);

    // 실행
    await user.type(codeInput, '384615');

    // 확인
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: '누구 이름으로 예약할까요?' })).toHaveFocus(),
    );
  });

  it('이메일 바꾸기를 누르면 이메일 칸으로 포커스가 간다', async () => {
    // 준비
    serveAuth();
    const user = userEvent.setup();
    renderAt(INFO_URL);
    await requestCode(user);

    // 실행
    await user.click(screen.getByRole('button', { name: '이메일 바꾸기' }));

    // 확인
    expect(screen.getByLabelText('이메일')).toHaveFocus();
  });

  it('로그아웃하면 로그인 화면 제목으로 포커스가 가고 이 탭에 남은 예약 입력도 지운다', async () => {
    // 준비
    serveAuth({ me: { email: EMAIL, lastGuest: null } });
    const user = userEvent.setup();
    renderAt(INFO_URL);
    await user.type(await screen.findByLabelText('입금자명'), '김하늘');

    // 실행
    await user.click(screen.getByRole('button', { name: '로그아웃' }));

    // 확인
    const heading = await screen.findByRole('heading', {
      name: '이메일로 시작하고 예약을 이어 가요',
    });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(useBookingFlowStore.getState().draft.name).toBe('');
  });

  it('손님 정보를 다시 묻다 실패해도 쓰던 폼은 그대로 남는다', async () => {
    // 준비
    serveAuth({ me: { email: EMAIL, lastGuest: null } });
    const user = userEvent.setup();
    const { queryClient } = renderAt(INFO_URL);
    await user.type(await screen.findByLabelText('입금자명'), '김하늘');
    // 4xx는 다시 시도하지 않아 바로 실패로 끝난다
    server.use(http.get('/api/me', () => problem(404, 'NOT_FOUND')));

    // 실행
    await act(() => queryClient.refetchQueries({ queryKey: ['me'] }));

    // 확인
    expect(screen.getByLabelText('입금자명')).toHaveValue('김하늘');
    expect(screen.queryByText('로그인 상태를 확인하지 못했어요.')).not.toBeInTheDocument();
  });
});

describe('로그인한 손님의 예약자 정보', () => {
  it('지난 예약이 있으면 이름·연락처·이메일을 미리 채운다', async () => {
    // 준비
    serveAuth({
      me: {
        email: EMAIL,
        lastGuest: { name: '김하늘', phone: '010-1234-5678', email: 'haneul@example.com' },
      },
    });

    // 실행
    renderAt(INFO_URL);

    // 확인
    expect(await screen.findByLabelText('입금자명')).toHaveValue('김하늘');
    expect(screen.getByLabelText('연락처')).toHaveValue('010-1234-5678');
    expect(screen.getByLabelText('이메일')).toHaveValue('haneul@example.com');
  });

  it('저장된 입력이 있으면 지난 예약보다 그것을 먼저 쓴다', async () => {
    // 준비
    serveAuth({
      me: {
        email: EMAIL,
        lastGuest: { name: '김하늘', phone: '010-1234-5678', email: 'haneul@example.com' },
      },
    });
    useBookingFlowStore.setState({
      draft: { name: '박민수', phone: '010-9999-0000', email: 'min@example.com', headcount: 2 },
    });

    // 실행
    renderAt(INFO_URL);

    // 확인
    expect(await screen.findByLabelText('입금자명')).toHaveValue('박민수');
    expect(screen.getByLabelText('이메일')).toHaveValue('min@example.com');
  });

  it('신청이 401이면 로그인으로 돌아가고 입력 값은 남는다', async () => {
    // 준비
    const auth = serveAuth({ me: { email: EMAIL, lastGuest: null } });
    server.use(
      http.post('/api/bookings', () => {
        auth.me = null;
        return problem(401, 'UNAUTHENTICATED');
      }),
    );
    const user = userEvent.setup();
    renderAt(INFO_URL);
    await user.type(await screen.findByLabelText('입금자명'), '김하늘');
    await user.type(screen.getByLabelText('연락처'), '010-1234-5678');
    await user.click(screen.getByRole('checkbox', { name: '전체 동의' }));

    // 실행
    await user.click(screen.getByRole('button', { name: '예약 신청하기' }));

    // 확인
    expect(
      await screen.findByRole('heading', { name: '이메일로 시작하고 예약을 이어 가요' }),
    ).toBeInTheDocument();
    await user.type(await requestCode(user), '384615');
    expect(await screen.findByLabelText('입금자명')).toHaveValue('김하늘');
    expect(screen.getByLabelText('연락처')).toHaveValue('010-1234-5678');
  });
});

describe('아트홀 문의 전 로그인', () => {
  it('아트홀 문의도 로그인하지 않으면 이메일 칸이 나온다', async () => {
    // 준비
    serveAuth();

    // 실행
    renderAt(INQUIRY_URL);

    // 확인
    expect(
      await screen.findByRole('heading', { name: '이메일로 시작하고 문의를 이어 가요' }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('이용 목적')).not.toBeInTheDocument();
  });

  it('로그인했으면 지난 예약의 이름·연락처를 문의에 미리 채운다', async () => {
    // 준비
    serveAuth({
      me: {
        email: EMAIL,
        lastGuest: { name: '김하늘', phone: '010-1234-5678', email: 'haneul@example.com' },
      },
    });

    // 실행
    renderAt(INQUIRY_URL);

    // 확인
    expect(await screen.findByLabelText('이름')).toHaveValue('김하늘');
    expect(screen.getByLabelText('연락처')).toHaveValue('010-1234-5678');
    expect(screen.getByText(`${EMAIL} 으로 문의해요`)).toBeInTheDocument();
  });

  it('문의 신청이 401이면 로그인으로 돌아가고 입력 값은 남는다', async () => {
    // 준비
    const auth = serveAuth({ me: { email: EMAIL, lastGuest: null } });
    server.use(
      http.post('/api/inquiries', () => {
        auth.me = null;
        return problem(401, 'UNAUTHENTICATED');
      }),
    );
    const user = userEvent.setup();
    renderAt(INQUIRY_URL);
    await user.type(await screen.findByLabelText('이용 목적'), '피아노 독주회 리허설');
    await user.type(screen.getByLabelText('인원'), '25');
    await user.type(screen.getByLabelText('이름'), '김하늘');
    await user.type(screen.getByLabelText('연락처'), '010-1234-5678');
    await user.click(screen.getByRole('checkbox', { name: '전체 동의' }));

    // 실행
    await user.click(screen.getByRole('button', { name: '문의 보내기' }));

    // 확인
    expect(
      await screen.findByRole('heading', { name: '이메일로 시작하고 문의를 이어 가요' }),
    ).toBeInTheDocument();
    await user.type(await requestCode(user), '384615');
    expect(await screen.findByLabelText('이용 목적')).toHaveValue('피아노 독주회 리허설');
    expect(screen.getByLabelText('이름')).toHaveValue('김하늘');
  });
});
