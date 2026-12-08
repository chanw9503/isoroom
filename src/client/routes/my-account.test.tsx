import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';

import type { Me, MyBookings } from '@shared/schemas/me';
import { fixedClock } from '@shared/time/kst';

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
  return { router };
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

  it('로그인했으면 계정 예약을 상태와 함께 보여 주고, 누르면 그 예약 확인으로 간다', async () => {
    // 준비
    serveAccount();

    // 실행
    renderAt('/my');

    // 확인
    const list = await screen.findByRole('list', { name: '이 계정의 예약' });
    const links = within(list).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/b/20261234#t=tok',
      '/b/20260001#t=a',
    ]);
    expect(within(links[0]!).getByText('피아노 1')).toBeInTheDocument();
    expect(within(links[0]!).getByText('입금 대기')).toBeInTheDocument();
    expect(within(links[1]!).getByText('예약 확정')).toBeInTheDocument();
    expect(screen.getByText(`${EMAIL} 으로 로그인했어요`)).toBeInTheDocument();
  });

  it('계정으로 한 예약이 없으면 안내와 방 고르러 가기가 보인다', async () => {
    // 준비
    serveAccount([]);

    // 실행
    renderAt('/my');

    // 확인
    expect(await screen.findByText('이 계정으로 신청한 예약이 없어요')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '방 고르러 가기' })).toHaveAttribute('href', '/');
  });

  it('로그아웃하면 이메일 칸으로 바뀐다', async () => {
    // 준비
    serveAccount();
    const user = userEvent.setup();
    renderAt('/my');
    await screen.findByRole('list', { name: '이 계정의 예약' });

    // 실행
    await user.click(screen.getByRole('button', { name: '로그아웃' }));

    // 확인
    expect(await screen.findByLabelText('이메일')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: '이 계정의 예약' })).not.toBeInTheDocument();
  });

  it('회원 탈퇴는 확인 창에서 한 번 더 눌러야 하고, 탈퇴하면 이메일 칸으로 바뀐다', async () => {
    // 준비
    const account = serveAccount();
    const user = userEvent.setup();
    renderAt('/my');
    await screen.findByRole('list', { name: '이 계정의 예약' });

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
    await screen.findByRole('list', { name: '이 계정의 예약' });
    await user.click(screen.getByRole('button', { name: '회원 탈퇴' }));
    const dialog = await screen.findByRole('alertdialog', { name: '회원 탈퇴할까요?' });

    // 실행
    await user.click(within(dialog).getByRole('button', { name: '그대로 두기' }));

    // 확인
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(account.deletes).toBe(0);
    expect(screen.getByRole('list', { name: '이 계정의 예약' })).toBeInTheDocument();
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
