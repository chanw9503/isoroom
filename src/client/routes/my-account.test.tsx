import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';

import type { Me, MyBookings } from '@shared/schemas/me';
import { fixedClock } from '@shared/time/kst';

import { meQueries } from '../api/queries/me-queries';
import { createQueryClient } from '../api/query-client';
import { ClockContext } from '../shared/hooks/use-clock';
import { createAppRouter } from '../router';
import { bookingPublicOf, problem, TEST_BOOKING_VIEW } from '../test/msw/handlers';
import { server } from '../test/msw/server';

// 계정으로 보는 내 예약 (/my), 로그아웃, 회원 탈퇴 (ADR 38). 지금은 12/6(일) 13:20.

const EMAIL = 'sky@example.com';

const MY_BOOKINGS: MyBookings['bookings'] = [
  { ...bookingPublicOf(TEST_BOOKING_VIEW), roomName: '피아노 1', token: 'tok' },
  {
    ...bookingPublicOf(TEST_BOOKING_VIEW),
    code: '20260001',
    date: '2026-11-30',
    startHour: 18,
    endHour: 19,
    status: 'confirmed',
    roomName: '관현악 A',
    token: 'a',
  },
];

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
  return { router, queryClient };
}

/** 로그인한 손님과 그 계정의 예약. 로그아웃·탈퇴하면 로그인 전으로 바뀐다 */
function serveAccount(bookings: MyBookings['bookings'] = MY_BOOKINGS) {
  const state = { me: { email: EMAIL, lastGuest: null } as Me | null, deletes: 0 };
  server.use(
    http.get('/api/me', () =>
      state.me ? HttpResponse.json(state.me) : problem(401, 'UNAUTHENTICATED'),
    ),
    http.get('/api/me/bookings', () => HttpResponse.json({ bookings })),
    http.post('/api/auth/sign-out', () => {
      state.me = null;
      return HttpResponse.json({ success: true });
    }),
    http.delete('/api/me', () => {
      state.deletes += 1;
      state.me = null;
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return state;
}

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('내 예약 (계정)', () => {
  it('로그인 전에는 이메일 칸과 로그인하면 볼 수 있는 것을 알려 준다', async () => {
    // 준비
    server.use(http.get('/api/me', () => problem(401, 'UNAUTHENTICATED')));

    // 실행
    renderAt('/my');

    // 확인
    expect(await screen.findByRole('heading', { name: '내 예약' })).toBeInTheDocument();
    expect(
      screen.getByText('이메일로 로그인하면 이 계정으로 한 예약을 어느 기기에서든 볼 수 있어요.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('이메일')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '코드 받기' })).toBeInTheDocument();
  });

  it('로그인했으면 계정 예약을 다가오는 것과 지난·취소된 것으로 나눠 상태와 함께 보여 준다', async () => {
    // 준비: 12/9 취소됨, 12/7 입금 대기(다가옴), 11/30 확정(지남)
    // 서버는 날짜가 늦은 것부터 보낸다
    serveAccount([
      {
        ...bookingPublicOf(TEST_BOOKING_VIEW),
        code: '20260002',
        date: '2026-12-09',
        status: 'cancelled',
        roomName: '드럼 1',
        token: 'c',
      },
      ...MY_BOOKINGS,
    ]);

    // 실행
    renderAt('/my');

    // 확인: 다가오는 예약은 누르면 그 예약 확인으로 간다
    const upcoming = await screen.findByRole('list', { name: '다가오는 예약' });
    const upcomingLinks = within(upcoming).getAllByRole('link');
    expect(upcomingLinks.map((link) => link.getAttribute('href'))).toEqual(['/b/20261234#t=tok']);
    expect(within(upcomingLinks[0]!).getByText('피아노 1')).toBeInTheDocument();
    expect(within(upcomingLinks[0]!).getByText('입금 대기')).toBeInTheDocument();

    // 확인: 지난 예약과 취소된 예약은 아래에 따로
    const past = screen.getByRole('list', { name: '지난·취소된 예약' });
    const pastLinks = within(past).getAllByRole('link');
    expect(pastLinks.map((link) => link.getAttribute('href'))).toEqual([
      '/b/20260002#t=c',
      '/b/20260001#t=a',
    ]);
    expect(within(pastLinks[0]!).getByText('취소됨')).toBeInTheDocument();
    expect(within(pastLinks[1]!).getByText('예약 확정')).toBeInTheDocument();
    expect(screen.getByText(`${EMAIL} 으로 로그인했어요`)).toBeInTheDocument();
  });

  it('다가오는 예약이 없으면 그 자리에 안내를 보여 준다', async () => {
    // 준비: 지난 예약만 있다
    serveAccount([MY_BOOKINGS[1]!]);

    // 실행
    renderAt('/my');

    // 확인
    expect(await screen.findByText('다가오는 예약이 없어요')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: '지난·취소된 예약' })).toBeInTheDocument();
  });

  it('계정으로 한 예약이 없으면 안내와 방 고르러 가기가 보인다', async () => {
    // 준비
    serveAccount([]);

    // 실행
    renderAt('/my');

    // 확인
    expect(await screen.findByText('이 계정으로 신청한 예약이 없어요')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '방 고르러 가기' })).toHaveAttribute('href', '/rooms');
  });

  it('로그아웃하면 이메일 칸으로 바뀐다', async () => {
    // 준비
    serveAccount();
    const user = userEvent.setup();
    renderAt('/my');
    await screen.findByRole('list', { name: '다가오는 예약' });

    // 실행
    await user.click(screen.getByRole('button', { name: '로그아웃' }));

    // 확인
    expect(await screen.findByLabelText('이메일')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: '다가오는 예약' })).not.toBeInTheDocument();
  });

  it('회원 탈퇴는 확인 창에서 한 번 더 눌러야 하고, 탈퇴하면 이메일 칸으로 바뀐다', async () => {
    // 준비
    const account = serveAccount();
    const user = userEvent.setup();
    renderAt('/my');
    await screen.findByRole('list', { name: '다가오는 예약' });

    // 실행: 처음 누르면 확인 창만 뜬다
    await user.click(screen.getByRole('button', { name: '회원 탈퇴' }));
    const dialog = await screen.findByRole('alertdialog', { name: '회원 탈퇴할까요?' });

    // 확인
    expect(account.deletes).toBe(0);
    expect(
      within(dialog).getByText(
        '계정과 로그인 정보가 지워져요. 이미 한 예약은 그대로이고, 받은 메일의 확인 링크로 볼 수 있어요.',
      ),
    ).toBeInTheDocument();

    // 실행: 한 번 더 누르면 탈퇴한다
    await user.click(within(dialog).getByRole('button', { name: '탈퇴하기' }));

    // 확인
    await waitFor(() => expect(account.deletes).toBe(1));
    expect(await screen.findByLabelText('이메일')).toBeInTheDocument();
  });

  it('확인 창에서 그대로 두기를 누르면 탈퇴하지 않는다', async () => {
    // 준비
    const account = serveAccount();
    const user = userEvent.setup();
    renderAt('/my');
    await screen.findByRole('list', { name: '다가오는 예약' });
    await user.click(screen.getByRole('button', { name: '회원 탈퇴' }));
    const dialog = await screen.findByRole('alertdialog', { name: '회원 탈퇴할까요?' });

    // 실행
    await user.click(within(dialog).getByRole('button', { name: '그대로 두기' }));

    // 확인
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(account.deletes).toBe(0);
    expect(screen.getByRole('list', { name: '다가오는 예약' })).toBeInTheDocument();
  });
});

describe('계정이 바뀔 때', () => {
  it('로그아웃 뒤 다른 계정으로 로그인하면 이전 계정 예약이 한 번도 보이지 않는다', async () => {
    // 준비: 첫 계정으로 예약을 본 뒤 로그아웃한다
    const account = serveAccount();
    const user = userEvent.setup();
    const { queryClient } = renderAt('/my');
    await screen.findByRole('list', { name: '다가오는 예약' });
    await user.click(screen.getByRole('button', { name: '로그아웃' }));
    await screen.findByLabelText('이메일');
    let releaseBookings = () => {};
    server.use(
      http.get('/api/me/bookings', async () => {
        await new Promise<void>((resolve) => (releaseBookings = resolve));
        return HttpResponse.json({ bookings: [] });
      }),
    );

    // 실행: 다른 계정으로 로그인한다 (코드 확인 뒤 화면이 하는 것과 같다)
    account.me = { email: 'other@example.com', lastGuest: null };
    await act(() => queryClient.fetchQuery({ ...meQueries.detail(), staleTime: 0 }));

    // 확인: 새 계정 예약이 오기 전에도 이전 계정 예약은 없다
    expect(await screen.findByText('other@example.com 으로 로그인했어요')).toBeInTheDocument();
    expect(screen.queryByText('피아노 1')).not.toBeInTheDocument();
    expect(screen.queryByRole('list', { name: '다가오는 예약' })).not.toBeInTheDocument();
    releaseBookings();
    expect(await screen.findByText('이 계정으로 신청한 예약이 없어요')).toBeInTheDocument();
  });

  it('예약을 묻다가 로그인이 풀렸으면(401) 이메일 칸으로 바뀐다', async () => {
    // 준비
    serveAccount();
    server.use(http.get('/api/me/bookings', () => problem(401, 'UNAUTHENTICATED')));

    // 실행
    renderAt('/my');

    // 확인
    expect(await screen.findByLabelText('이메일')).toBeInTheDocument();
  });

  it('로그아웃하면 포커스가 새 화면 제목으로 간다', async () => {
    // 준비
    serveAccount();
    const user = userEvent.setup();
    renderAt('/my');
    await screen.findByRole('list', { name: '다가오는 예약' });

    // 실행
    await user.click(screen.getByRole('button', { name: '로그아웃' }));

    // 확인
    await screen.findByLabelText('이메일');
    await waitFor(() => expect(screen.getByRole('heading', { name: '내 예약' })).toHaveFocus());
  });

  it('탈퇴하면 포커스가 새 화면 제목으로 간다', async () => {
    // 준비
    serveAccount();
    const user = userEvent.setup();
    renderAt('/my');
    await screen.findByRole('list', { name: '다가오는 예약' });
    await user.click(screen.getByRole('button', { name: '회원 탈퇴' }));
    const dialog = await screen.findByRole('alertdialog', { name: '회원 탈퇴할까요?' });

    // 실행
    await user.click(within(dialog).getByRole('button', { name: '탈퇴하기' }));

    // 확인
    await screen.findByLabelText('이메일');
    await waitFor(() => expect(screen.getByRole('heading', { name: '내 예약' })).toHaveFocus());
  });

  it('탈퇴가 실패하면 확인 창을 닫지 않고 그 안에 다시 해 달라고 알린다', async () => {
    // 준비
    const account = serveAccount();
    server.use(http.delete('/api/me', () => problem(500, 'INTERNAL')));
    const user = userEvent.setup();
    renderAt('/my');
    await screen.findByRole('list', { name: '다가오는 예약' });
    await user.click(screen.getByRole('button', { name: '회원 탈퇴' }));
    const dialog = await screen.findByRole('alertdialog', { name: '회원 탈퇴할까요?' });

    // 실행
    await user.click(within(dialog).getByRole('button', { name: '탈퇴하기' }));

    // 확인
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      '탈퇴하지 못했어요. 잠시 후 다시 시도해 주세요.',
    );
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(account.me).not.toBeNull();

    // 확인: 창을 닫으면 계정 예약이 그대로 있다 (창이 열린 동안 뒤 화면은 가려져 있다)
    await user.click(within(dialog).getByRole('button', { name: '그대로 두기' }));
    expect(await screen.findByRole('list', { name: '다가오는 예약' })).toBeInTheDocument();
  });
});

describe('로그인 동의', () => {
  it('로그인할 때 이용약관 동의를 받고 보기로 약관을 연다', async () => {
    // 준비
    server.use(http.get('/api/me', () => problem(401, 'UNAUTHENTICATED')));

    // 실행
    renderAt('/my');

    // 확인
    expect(
      await screen.findByRole('checkbox', { name: /이용약관에 동의해요/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '이용약관 보기' })).toHaveAttribute(
      'href',
      '/policy/terms',
    );
  });
});
