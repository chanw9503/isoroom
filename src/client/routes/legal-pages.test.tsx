import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { fixedClock } from '@shared/time/kst';

import { createQueryClient } from '../api/query-client';
import { ClockContext } from '../shared/hooks/use-clock';
import { createAppRouter } from '../router';

// 사업자정보(화면 맨 아래)와 정책 페이지. 지금은 12/6(일) 13:20.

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

describe('사업자정보', () => {
  it('처음에는 접혀 있고 누르면 신고번호와 사업자등록번호가 보인다', async () => {
    // 준비
    const user = userEvent.setup();
    renderAt('/my');
    const footer = await screen.findByRole('contentinfo');
    const toggle = within(footer).getByRole('button', { name: /사업자 정보/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(within(footer).queryByText(/통신판매업 신고/)).not.toBeInTheDocument();
    // 실행
    await user.click(toggle);
    // 확인
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(within(footer).getByText(/통신판매업 신고/)).toBeVisible();
    expect(within(footer).getByText(/사업자등록번호/)).toBeVisible();
  });

  it('개인정보 처리방침과 취소·환불 규정 링크가 있다', async () => {
    // 실행
    renderAt('/my');
    // 확인
    const footer = await screen.findByRole('contentinfo');
    expect(within(footer).getByRole('link', { name: '개인정보 처리방침' })).toHaveAttribute(
      'href',
      '/policy/privacy',
    );
    expect(within(footer).getByRole('link', { name: '취소·환불 규정' })).toHaveAttribute(
      'href',
      '/policy/refund',
    );
  });

  it.each(['/', '/my', '/landing'])('%s 맨 아래에 사업자정보가 있다', async (url) => {
    // 실행
    renderAt(url);
    // 확인
    const footer = await screen.findByRole('contentinfo');
    expect(within(footer).getByRole('button', { name: /사업자 정보/ })).toBeInTheDocument();
  });
});

describe('취소·환불 규정 페이지', () => {
  it('기간마다 돌려받는 비율을 표로 보여 준다', async () => {
    // 실행
    renderAt('/policy/refund');
    // 확인
    expect(await screen.findByRole('heading', { level: 1, name: '취소·환불 규정' })).toBeVisible();
    const table = screen.getByRole('table');
    expect(within(table).getByRole('columnheader', { name: '언제 취소하나요' })).toBeVisible();
    expect(within(table).getByRole('columnheader', { name: '돌려받는 금액' })).toBeVisible();
    expect(within(table).getAllByRole('row').length).toBeGreaterThanOrEqual(4);
  });
});

describe('개인정보 처리방침 페이지', () => {
  it('모으는 항목, 보관 기간, 국외 이전, 보호책임자를 보여 준다', async () => {
    // 실행
    renderAt('/policy/privacy');
    // 확인
    expect(
      await screen.findByRole('heading', { level: 1, name: '개인정보 처리방침' }),
    ).toBeVisible();
    for (const name of [/모으는 정보/, /보관 기간/, /해외로 옮기는/, /보호책임자/]) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeVisible();
    }
  });
});

describe('이용약관 페이지', () => {
  it('회원 가입·탈퇴, 예약, 금지 행위를 보여 주고 사이트 아래에 링크가 있다', async () => {
    // 실행
    renderAt('/policy/terms');

    // 확인
    expect(await screen.findByRole('heading', { name: '이용약관', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /회원 가입과 탈퇴/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /예약과 입금/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /하면 안 되는 일/ })).toBeInTheDocument();
    const footer = screen.getByRole('navigation', { name: '약관과 정책' });
    expect(within(footer).getByRole('link', { name: '이용약관' })).toHaveAttribute(
      'href',
      '/policy/terms',
    );
  });
});

describe('개인정보 처리방침의 회원 정보', () => {
  it('로그인 이메일을 받는 이유와 탈퇴할 때까지 보관함을 알린다', async () => {
    // 실행
    renderAt('/policy/privacy');

    // 확인
    expect(
      await screen.findByText(/로그인하면 이메일을 받아 회원으로 저장해요/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/회원 정보는 탈퇴할 때까지 두고, 탈퇴하면 바로 지워요/),
    ).toBeInTheDocument();
  });
});
