import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { toast } from 'sonner';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { fixedClock } from '@shared/time/kst';

import { createQueryClient } from '../api/query-client';
import { ClockContext } from '../shared/hooks/use-clock';
import { createAppRouter } from '../router';
import {
  adminBookingOf,
  problem,
  TEST_ADMIN_BOOKINGS,
  TEST_FLOOR,
  TEST_ROOMS,
} from '../test/msw/handlers';
import { server } from '../test/msw/server';

// 지금은 12/7(월) 12:20. 기본 예약: 피아노 1 13~15시 전화 확정·19~21시 웹 입금 대기, 관현악 A 10~12시 네이버 확정
// 요금: 관현악 A 시간당 12,000원, 피아노 1 시간당 8,000원
const NOW = '2026-12-07 12:20';

function renderAt(url: string, now = NOW) {
  const queryClient = createQueryClient();
  const router = createAppRouter(queryClient, {
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  render(
    <ClockContext value={fixedClock(now)}>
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

/** 빠른 입력 저장·되돌리기 요청을 모아 둔다. 기본은 확정으로 저장 성공 */
function useQuickServer() {
  const calls = { bodies: [] as unknown[], lists: 0, cancels: [] as string[] };
  server.use(
    http.get('/api/admin/bookings', ({ request }) => {
      calls.lists += 1;
      const date = new URL(request.url).searchParams.get('date');
      return HttpResponse.json({
        bookings: TEST_ADMIN_BOOKINGS.filter((b) => !date || b.date === date),
      });
    }),
    http.post('/api/admin/bookings', async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      calls.bodies.push(body);
      return HttpResponse.json(
        adminBookingOf({ id: 'quick-1', status: 'confirmed', source: 'naver' }),
        { status: 201 },
      );
    }),
    http.post('/api/admin/bookings/:id/cancel', ({ params }) => {
      calls.cancels.push(String(params.id));
      return HttpResponse.json(adminBookingOf({ id: String(params.id), status: 'cancelled' }));
    }),
  );
  return calls;
}

function cell(name: string) {
  return screen.findByRole('gridcell', { name: new RegExp(`^${name}`) });
}

/** 판의 빈 칸을 눌러 창을 연다 */
async function openFromCell(name: string) {
  await userEvent.click(await cell(name));
  return screen.findByRole('dialog', { name: /^예약 넣기/ });
}

/** 폰 화면의 둥근 "예약 넣기" 버튼으로 창을 연다 (메뉴가 아니라 화면 위 버튼) */
async function openFromAddButton() {
  const main = await screen.findByRole('main');
  await userEvent.click(await within(main).findByRole('button', { name: '예약 넣기' }));
  return screen.findByRole('dialog', { name: /^예약 넣기/ });
}

/** 날짜·시간·방·받은 곳 줄을 눌러 펼친다 */
async function openRow(dialog: HTMLElement, name: '날짜' | '시간' | '방' | '받은 곳') {
  await userEvent.click(within(dialog).getByRole('button', { name: new RegExp(`^${name} `) }));
}

/** "입금 받았어요" 스위치 (끄면 입금 대기) */
function paidSwitch(dialog: HTMLElement) {
  return within(dialog).getByRole('switch', { name: '입금 받았어요' });
}

/** 펼친 시간칸의 한 칸 */
function hourCell(dialog: HTMLElement, hour: string) {
  const grid = within(dialog).getByRole('group', { name: '시간칸' });
  return within(grid).getByRole('button', { name: new RegExp(`^${hour}`) });
}

function radio(dialog: HTMLElement, group: string, name: string | RegExp) {
  return within(within(dialog).getByRole('radiogroup', { name: group })).getByRole('radio', {
    name,
  });
}

function saveButton(dialog: HTMLElement) {
  return within(dialog).getByRole('button', { name: '저장' });
}

describe('예약판 위 빠른 입력', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    // 알림은 화면 전체에 하나라 테스트끼리 남지 않게 지운다
    act(() => toast.dismiss());
  });

  describe('여는 방법', () => {
    it('PC에서 빈 칸을 누르면 그 방·날짜 제목과 1시간·금액이 보인다', async () => {
      // 준비
      useDesktopWidth();
      useQuickServer();
      renderAt('/admin');

      // 실행
      const dialog = await openFromCell('관현악 A 16:00 비어 있음');

      // 확인
      expect(dialog).toHaveAccessibleName('예약 넣기: 관현악 A · 12월 7일 (월)');
      expect(dialog).toHaveAccessibleDescription(/^16:00~17:00/);
      expect(within(dialog).getByText('1시간 · 12,000원')).toBeInTheDocument();
    });

    it('PC에서 빈 칸을 끌면 끈 만큼 범위가 골라진 채로 열린다', async () => {
      // 준비
      useDesktopWidth();
      useQuickServer();
      renderAt('/admin');
      const from = await cell('관현악 A 17:00 비어 있음');
      const to = await cell('관현악 A 19:00 비어 있음');

      // 실행
      await userEvent.pointer([
        { keys: '[MouseLeft>]', target: from },
        { target: to },
        { keys: '[/MouseLeft]', target: to },
      ]);

      // 확인
      const dialog = await screen.findByRole('dialog', { name: /^예약 넣기/ });
      expect(dialog).toHaveAccessibleDescription(/^17:00~20:00/);
      expect(within(dialog).getByText('3시간 · 36,000원')).toBeInTheDocument();
    });

    it('창이 열린 채 같은 방의 다른 칸을 Shift+누르면 범위가 거기까지 늘어난다', async () => {
      // 준비
      useDesktopWidth();
      useQuickServer();
      renderAt('/admin');
      await openFromCell('관현악 A 16:00 비어 있음');

      // 실행
      const user = userEvent.setup();
      await user.keyboard('{Shift>}');
      await user.click(await cell('관현악 A 18:00 비어 있음'));
      await user.keyboard('{/Shift}');

      // 확인
      const dialog = await screen.findByRole('dialog', { name: /^예약 넣기/ });
      expect(dialog).toHaveAccessibleDescription(/^16:00~19:00/);
    });

    it('키보드로 칸에서 Shift+→를 두 번 누르고 Enter를 누르면 세 시간으로 열린다', async () => {
      // 준비
      useDesktopWidth();
      useQuickServer();
      renderAt('/admin');
      const start = await cell('관현악 A 15:00 비어 있음');
      act(() => start.focus());

      // 실행
      await userEvent.keyboard('{Shift>}{ArrowRight}{ArrowRight}{/Shift}{Enter}');

      // 확인
      const dialog = await screen.findByRole('dialog', { name: /^예약 넣기/ });
      expect(dialog).toHaveAccessibleDescription(/^15:00~18:00/);
    });

    it('폰에서 빈 칸을 누르면 같은 입력 창이 열린다', async () => {
      // 준비
      useQuickServer();
      renderAt('/admin?date=2026-12-08');

      // 실행
      const dialog = await openFromCell('피아노 1 16:00 비어 있음');

      // 확인
      expect(dialog).toHaveAccessibleName('예약 넣기: 피아노 1 · 12월 8일 (화)');
      expect(within(dialog).getByRole('button', { name: /^날짜 / })).toHaveTextContent(
        '12월 8일 (화)',
      );
      expect(within(dialog).getByText('1시간 · 8,000원')).toBeInTheDocument();
    });

    it('예약 넣기 버튼으로 열면 지금부터 처음 빈 방·시간(관현악 A 12시)이 골라져 있고, 방을 바꿀 수 있다', async () => {
      // 준비
      useQuickServer();
      renderAt('/admin');

      // 실행
      const dialog = await openFromAddButton();

      // 확인
      expect(await within(dialog).findByText('1시간 · 12,000원')).toBeInTheDocument();
      expect(dialog).toHaveAccessibleName('예약 넣기: 관현악 A · 12월 7일 (월)');
      expect(dialog).toHaveAccessibleDescription(/^12:00~13:00/);

      // 실행: 방 줄을 펼쳐 바꾸기
      await openRow(dialog, '방');
      expect(radio(dialog, '방', '관현악 A')).toBeChecked();
      await userEvent.click(radio(dialog, '방', '피아노 1'));

      // 확인
      expect(dialog).toHaveAccessibleName('예약 넣기: 피아노 1 · 12월 7일 (월)');
      expect(within(dialog).getByText('1시간 · 8,000원')).toBeInTheDocument();
    });

    it('오늘 빈 칸이 더 없으면 예약 넣기 버튼으로 열 때 내일 10시가 골라져 있다', async () => {
      // 준비: 문 닫은 뒤
      useQuickServer();
      renderAt('/admin', '2026-12-07 22:10');

      // 실행
      const dialog = await openFromAddButton();

      // 확인
      expect(await within(dialog).findByText('1시간 · 12,000원')).toBeInTheDocument();
      expect(dialog).toHaveAccessibleName('예약 넣기: 관현악 A · 12월 8일 (화)');
      expect(dialog).toHaveAccessibleDescription(/^10:00~11:00/);
    });
  });

  describe('판에서 다시 고르기', () => {
    it('여러 칸을 끌어 연 뒤에도, 찬 칸에서 Enter를 누르면 그 예약 상세가 열린다', async () => {
      // 준비
      useDesktopWidth();
      useQuickServer();
      renderAt('/admin');
      const from = await cell('관현악 A 17:00 비어 있음');
      const to = await cell('관현악 A 19:00 비어 있음');
      await userEvent.pointer([
        { keys: '[MouseLeft>]', target: from },
        { target: to },
        { keys: '[/MouseLeft]', target: to },
      ]);
      await screen.findByRole('dialog', { name: /^예약 넣기/ });
      await userEvent.keyboard('{Escape}');
      const taken = await cell('피아노 1 19:00 입금 대기 김하늘');

      // 실행
      act(() => taken.focus());
      await userEvent.keyboard('{Enter}');

      // 확인
      const detail = await screen.findByRole('region', { name: '예약 상세' });
      expect(within(detail).getByRole('heading', { name: '김하늘' })).toBeInTheDocument();
    });

    it('창이 열린 채 Shift+누르기로 늘려도 적어 둔 이름은 그대로다', async () => {
      // 준비
      useDesktopWidth();
      useQuickServer();
      renderAt('/admin');
      const dialog = await openFromCell('관현악 A 16:00 비어 있음');
      await userEvent.type(within(dialog).getByRole('textbox', { name: '이름' }), '한지우');

      // 실행
      const user = userEvent.setup();
      await user.keyboard('{Shift>}');
      await user.click(await cell('관현악 A 18:00 비어 있음'));
      await user.keyboard('{/Shift}');

      // 확인
      const reopened = await screen.findByRole('dialog', { name: /^예약 넣기/ });
      expect(reopened).toHaveAccessibleDescription(/^16:00~19:00/);
      expect(within(reopened).getByRole('textbox', { name: '이름' })).toHaveValue('한지우');
    });

    it('저장한 뒤 Shift+누르기는 방금 저장한 범위를 잇지 않고 누른 칸 1시간으로 연다', async () => {
      // 준비
      useDesktopWidth();
      useQuickServer();
      renderAt('/admin');
      const dialog = await openFromCell('관현악 A 14:00 비어 있음');
      await userEvent.click(saveButton(dialog));
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: /^예약 넣기/ })).not.toBeInTheDocument(),
      );

      // 실행
      const user = userEvent.setup();
      await user.keyboard('{Shift>}');
      await user.click(await cell('관현악 A 18:00 비어 있음'));
      await user.keyboard('{/Shift}');

      // 확인
      const reopened = await screen.findByRole('dialog', { name: /^예약 넣기/ });
      expect(reopened).toHaveAccessibleDescription(/^18:00~19:00/);
    });
  });

  describe('날짜·시간·방 고치기', () => {
    it('폰에서 "시간" 줄을 펼쳐 시작 칸과 끝 칸을 차례로 누르면 그 범위가 된다', async () => {
      // 준비
      useQuickServer();
      renderAt('/admin');
      const dialog = await openFromCell('관현악 A 17:00 비어 있음');

      // 실행
      await openRow(dialog, '시간');
      await userEvent.click(hourCell(dialog, '19:00'));
      await userEvent.click(hourCell(dialog, '20:00'));

      // 확인
      expect(dialog).toHaveAccessibleDescription(/^19:00~21:00/);
      expect(within(dialog).getByText('2시간 · 24,000원')).toBeInTheDocument();
    });

    it('예약 넣기 버튼으로 연 뒤 시간칸에서 15시, 17시를 차례로 누르면 15:00~18:00이 된다', async () => {
      // 준비: 처음에는 12시가 골라져 있다
      useQuickServer();
      renderAt('/admin');
      const dialog = await openFromAddButton();
      await within(dialog).findByText('1시간 · 12,000원');

      // 실행
      await openRow(dialog, '시간');
      await userEvent.click(hourCell(dialog, '15:00'));
      await userEvent.click(hourCell(dialog, '17:00'));

      // 확인
      expect(dialog).toHaveAccessibleDescription(/^15:00~18:00/);
    });

    it('방을 고르면 방 줄이 접히고 초점이 방 줄로 돌아온다', async () => {
      // 준비
      useQuickServer();
      renderAt('/admin');
      const dialog = await openFromCell('관현악 A 17:00 비어 있음');
      await openRow(dialog, '방');

      // 실행
      await userEvent.click(radio(dialog, '방', '피아노 1'));

      // 확인
      const roomRow = within(dialog).getByRole('button', { name: /^방 / });
      expect(roomRow).toHaveAttribute('aria-expanded', 'false');
      expect(roomRow).toHaveFocus();
    });

    it('달력에서 날짜를 고르면 초점이 날짜 줄로 돌아온다', async () => {
      // 준비
      useQuickServer();
      renderAt('/admin');
      const dialog = await openFromCell('관현악 A 17:00 비어 있음');
      await openRow(dialog, '날짜');

      // 실행
      await userEvent.click(within(dialog).getByRole('button', { name: '12월 8일 화요일' }));

      // 확인
      expect(within(dialog).getByRole('button', { name: /^날짜 / })).toHaveFocus();
    });

    it('시간칸에서 이미 찬 칸은 누를 수 없다고 알린다', async () => {
      // 준비: 피아노 1은 13~15시가 찼다
      useQuickServer();
      renderAt('/admin');
      const dialog = await openFromCell('피아노 1 12:00 비어 있음');

      // 실행
      await openRow(dialog, '시간');

      // 확인
      expect(hourCell(dialog, '13:00')).toHaveAttribute('aria-disabled', 'true');
    });

    it('날짜를 바꿔 고른 시간이 그날 예약과 겹치면 안내가 보이고 저장이 막힌다', async () => {
      // 준비: 내일(12/8) 피아노 1 13시는 비었고, 오늘은 13~15시가 찼다
      useQuickServer();
      renderAt('/admin?date=2026-12-08');
      const dialog = await openFromCell('피아노 1 13:00 비어 있음');

      // 실행
      await openRow(dialog, '날짜');
      await userEvent.click(within(dialog).getByRole('button', { name: '12월 7일 월요일' }));

      // 확인
      expect(await within(dialog).findByRole('alert')).toHaveTextContent('이미 있는 예약과 겹쳐요');
      expect(saveButton(dialog)).toBeDisabled();
    });

    it('"날짜" 줄의 달력에서 날짜를 고르면 달력이 접히고 창 이름과 겹침 판정이 그날 기준이 된다', async () => {
      // 준비: 오늘로 옮겨 겹친 상태
      useQuickServer();
      renderAt('/admin?date=2026-12-08');
      const dialog = await openFromCell('피아노 1 13:00 비어 있음');
      await openRow(dialog, '날짜');
      await userEvent.click(within(dialog).getByRole('button', { name: '12월 7일 월요일' }));
      await within(dialog).findByRole('alert');

      // 실행: 다시 내일로
      await openRow(dialog, '날짜');
      await userEvent.click(within(dialog).getByRole('button', { name: '12월 8일 화요일' }));

      // 확인
      expect(dialog).toHaveAccessibleName('예약 넣기: 피아노 1 · 12월 8일 (화)');
      expect(
        within(dialog).queryByRole('button', { name: '12월 20일 일요일' }),
      ).not.toBeInTheDocument();
      await waitFor(() => expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument());
      expect(saveButton(dialog)).toBeEnabled();
    });

    it('달력을 펼친 채로도 저장 버튼은 막히지 않는다', async () => {
      // 준비
      useQuickServer();
      renderAt('/admin');
      const dialog = await openFromCell('관현악 A 16:00 비어 있음');

      // 실행
      await openRow(dialog, '날짜');

      // 확인
      expect(within(dialog).getByRole('button', { name: '12월 20일 일요일' })).toBeInTheDocument();
      expect(saveButton(dialog)).toBeEnabled();
    });

    it('한 번에 한 줄만 펼쳐진다: 시간을 펼치면 날짜 달력은 접힌다', async () => {
      // 준비
      useQuickServer();
      renderAt('/admin');
      const dialog = await openFromCell('관현악 A 16:00 비어 있음');
      await openRow(dialog, '날짜');

      // 실행
      await openRow(dialog, '시간');

      // 확인
      expect(within(dialog).getByRole('group', { name: '시간칸' })).toBeInTheDocument();
      expect(
        within(dialog).queryByRole('button', { name: '12월 20일 일요일' }),
      ).not.toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: /^날짜 / })).toHaveAttribute(
        'aria-expanded',
        'false',
      );
    });

    it('PC에서 판의 칸으로 연 창은 날짜·시간·방이 접혀 있고, "바꾸기"를 누르면 달력과 방·시간칸이 펼쳐진다', async () => {
      // 준비
      useDesktopWidth();
      useQuickServer();
      renderAt('/admin');
      const dialog = await openFromCell('관현악 A 16:00 비어 있음');
      expect(within(dialog).queryByRole('button', { name: /^시간 / })).not.toBeInTheDocument();

      // 실행
      await userEvent.click(within(dialog).getByRole('button', { name: '날짜·시간·방 바꾸기' }));

      // 확인 (시안 L6: 줄 대신 달력과 방·시간칸이 함께 펼쳐진다)
      expect(within(dialog).getByRole('button', { name: '12월 8일 화요일' })).toBeInTheDocument();
      expect(within(dialog).getByRole('radiogroup', { name: '방' })).toBeInTheDocument();
      expect(within(dialog).getByRole('group', { name: '시간칸' })).toBeInTheDocument();
    });
    it('PC에서 "바꾸기"를 누르면 초점이 달력의 고른 날짜로 간다', async () => {
      // 준비
      useDesktopWidth();
      useQuickServer();
      renderAt('/admin');
      const dialog = await openFromCell('관현악 A 16:00 비어 있음');

      // 실행
      await userEvent.click(within(dialog).getByRole('button', { name: '날짜·시간·방 바꾸기' }));

      // 확인
      expect(within(dialog).getByRole('button', { name: '12월 7일 월요일' })).toHaveFocus();
    });

    it('PC에서 예약 넣기 버튼으로 열면 달력과 방·시간칸이 줄을 누르지 않아도 함께 보인다', async () => {
      // 준비
      useDesktopWidth();
      useQuickServer();
      renderAt('/admin');

      // 실행
      const dialog = await openFromAddButton();
      await within(dialog).findByText('1시간 · 12,000원');

      // 확인
      expect(within(dialog).getByRole('button', { name: '12월 8일 화요일' })).toBeInTheDocument();
      expect(radio(dialog, '방', '관현악 A')).toBeChecked();
      expect(within(dialog).getByRole('group', { name: '시간칸' })).toBeInTheDocument();
      expect(within(dialog).queryByRole('button', { name: /^날짜 / })).not.toBeInTheDocument();
    });

    it('PC 두 칸에서 달력 날짜를 누르면 창 이름의 날짜가 바뀌고 달력은 그대로 보인다', async () => {
      // 준비
      useDesktopWidth();
      useQuickServer();
      renderAt('/admin');
      const dialog = await openFromAddButton();
      await within(dialog).findByText('1시간 · 12,000원');

      // 실행
      await userEvent.click(within(dialog).getByRole('button', { name: '12월 8일 화요일' }));

      // 확인
      expect(dialog).toHaveAccessibleName('예약 넣기: 관현악 A · 12월 8일 (화)');
      expect(within(dialog).getByRole('button', { name: '12월 8일 화요일' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });

    it('PC 두 칸에서 시간칸 15시, 17시를 차례로 누르면 15:00~18:00이 된다', async () => {
      // 준비
      useDesktopWidth();
      useQuickServer();
      renderAt('/admin');
      const dialog = await openFromAddButton();
      await within(dialog).findByText('1시간 · 12,000원');

      // 실행
      await userEvent.click(hourCell(dialog, '15:00'));
      await userEvent.click(hourCell(dialog, '17:00'));

      // 확인
      expect(dialog).toHaveAccessibleDescription(/^15:00~18:00/);
    });

    it('PC 두 칸의 달력은 한 달씩 보이고, "다음 달"을 누르면 다음 달로 넘어간다', async () => {
      // 준비
      useDesktopWidth();
      useQuickServer();
      renderAt('/admin');
      const dialog = await openFromAddButton();
      await within(dialog).findByText('1시간 · 12,000원');
      expect(within(dialog).getByRole('region', { name: '2026년 12월' })).toBeInTheDocument();
      expect(within(dialog).queryByRole('region', { name: '2027년 1월' })).not.toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: '이전 달' })).toBeDisabled();

      // 실행
      await userEvent.click(within(dialog).getByRole('button', { name: '다음 달' }));

      // 확인
      expect(within(dialog).getByRole('region', { name: '2027년 1월' })).toBeInTheDocument();
      expect(within(dialog).queryByRole('region', { name: '2026년 12월' })).not.toBeInTheDocument();
    });

    it('PC 두 칸 달력에서 마지막 달에 닿으면 초점이 "이전 달" 버튼으로 옮겨 간다', async () => {
      // 준비
      useDesktopWidth();
      useQuickServer();
      renderAt('/admin');
      const dialog = await openFromAddButton();
      await within(dialog).findByText('1시간 · 12,000원');
      const next = within(dialog).getByRole('button', { name: '다음 달' });

      // 실행: 12월 → 1월 → 2월 (예약 넣기는 60일 안)
      await userEvent.click(next);
      await userEvent.click(next);

      // 확인
      expect(next).toBeDisabled();
      expect(within(dialog).getByRole('button', { name: '이전 달' })).toHaveFocus();
    });

    it('PC 두 칸에서 시작 칸을 누른 뒤 판에서 범위를 바꾸면, 다음 시간칸 누름은 다시 시작 칸이 된다', async () => {
      // 준비
      useDesktopWidth();
      useQuickServer();
      renderAt('/admin');
      const dialog = await openFromCell('관현악 A 16:00 비어 있음');
      await userEvent.click(within(dialog).getByRole('button', { name: '날짜·시간·방 바꾸기' }));
      await userEvent.click(hourCell(dialog, '15:00'));
      const user = userEvent.setup();
      await user.keyboard('{Shift>}');
      await user.click(await cell('관현악 A 17:00 비어 있음'));
      await user.keyboard('{/Shift}');
      const reopened = await screen.findByRole('dialog', { name: /^예약 넣기/ });
      expect(reopened).toHaveAccessibleDescription(/^15:00~18:00/);

      // 실행
      await userEvent.click(hourCell(reopened, '19:00'));

      // 확인
      expect(reopened).toHaveAccessibleDescription(/^19:00~20:00/);
    });

    it('PC 두 칸에서 방을 고르면 창 이름의 방이 바뀐다', async () => {
      // 준비
      useDesktopWidth();
      useQuickServer();
      renderAt('/admin');
      const dialog = await openFromAddButton();
      await within(dialog).findByText('1시간 · 12,000원');

      // 실행
      await userEvent.click(radio(dialog, '방', '피아노 1'));

      // 확인
      expect(dialog).toHaveAccessibleName('예약 넣기: 피아노 1 · 12월 7일 (월)');
      expect(within(dialog).getByRole('group', { name: '시간칸' })).toBeInTheDocument();
    });
  });

  describe('저장과 되돌리기', () => {
    it('저장하면 방·날짜·시간·출처·이름만 보내고 금액은 보내지 않는다', async () => {
      // 준비
      useDesktopWidth();
      const calls = useQuickServer();
      renderAt('/admin');
      const dialog = await openFromCell('관현악 A 16:00 비어 있음');

      // 실행
      await openRow(dialog, '받은 곳');
      await userEvent.click(radio(dialog, '받은 곳', '전화'));
      await userEvent.type(within(dialog).getByRole('textbox', { name: '이름' }), '한지우');
      await userEvent.type(within(dialog).getByRole('textbox', { name: '메모' }), '첼로');
      await userEvent.click(saveButton(dialog));

      // 확인
      await waitFor(() => expect(calls.bodies).toHaveLength(1));
      expect(calls.bodies[0]).toEqual({
        roomId: 'a',
        date: '2026-12-07',
        hours: [16],
        source: 'phone',
        name: '한지우',
        memo: '첼로',
      });
    });

    it('"입금 받았어요"를 끄면 연락처 칸이 생기고 "입금 대기로 저장"으로 상태·이름·연락처를 보낸다 (기한은 보내지 않는다)', async () => {
      // 준비
      useDesktopWidth();
      const calls = useQuickServer();
      renderAt('/admin');
      const dialog = await openFromCell('관현악 A 16:00 비어 있음');

      // 실행
      await userEvent.click(paidSwitch(dialog));
      await userEvent.type(within(dialog).getByRole('textbox', { name: '이름' }), '한지우');
      await userEvent.type(
        within(dialog).getByRole('textbox', { name: '연락처' }),
        '010-2345-6789',
      );
      await userEvent.click(within(dialog).getByRole('button', { name: '입금 대기로 저장' }));

      // 확인
      await waitFor(() => expect(calls.bodies).toHaveLength(1));
      expect(calls.bodies[0]).toEqual({
        roomId: 'a',
        date: '2026-12-07',
        hours: [16],
        source: 'naver',
        name: '한지우',
        phone: '010-2345-6789',
        status: 'pending_payment',
      });
      expect(await screen.findByText(/입금 대기로 저장했어요/)).toBeInTheDocument();
    });

    it('입금 대기에서 이름이나 연락처가 비어 있으면 저장할 수 없다', async () => {
      // 준비
      useDesktopWidth();
      useQuickServer();
      renderAt('/admin');
      const dialog = await openFromCell('관현악 A 16:00 비어 있음');

      // 실행
      await userEvent.click(paidSwitch(dialog));
      await userEvent.type(within(dialog).getByRole('textbox', { name: '이름' }), '한지우');

      // 확인
      expect(within(dialog).getByRole('button', { name: '입금 대기로 저장' })).toBeDisabled();
    });

    it('입금 대기에서 이름·연락처는 필수로 표시되고, 비어 있으면 왜 저장할 수 없는지 알린다', async () => {
      // 준비
      useDesktopWidth();
      useQuickServer();
      renderAt('/admin');
      const dialog = await openFromCell('관현악 A 16:00 비어 있음');

      // 실행
      await userEvent.click(paidSwitch(dialog));

      // 확인
      expect(within(dialog).getByRole('textbox', { name: '이름' })).toBeRequired();
      expect(within(dialog).getByRole('textbox', { name: '연락처' })).toBeRequired();
      expect(
        within(dialog).getByText('이름과 연락처를 넣으면 저장할 수 있어요'),
      ).toBeInTheDocument();
    });

    it('연락처를 넣었다가 "입금 받았어요"를 다시 켜면 연락처와 상태를 보내지 않는다', async () => {
      // 준비
      useDesktopWidth();
      const calls = useQuickServer();
      renderAt('/admin');
      const dialog = await openFromCell('관현악 A 16:00 비어 있음');
      await userEvent.click(paidSwitch(dialog));
      await userEvent.type(
        within(dialog).getByRole('textbox', { name: '연락처' }),
        '010-2345-6789',
      );

      // 실행
      await userEvent.click(paidSwitch(dialog));
      await userEvent.click(saveButton(dialog));

      // 확인
      await waitFor(() => expect(calls.bodies).toHaveLength(1));
      expect(calls.bodies[0]).not.toHaveProperty('phone');
      expect(calls.bodies[0]).not.toHaveProperty('status');
    });

    it.each([
      ['PENDING_LIMIT', 409, '이 번호로 입금 대기 중인 예약이 이미 있어요'],
      ['BOOKING_CLOSED', 422, '시작 30분 전이 지나 입금 대기로는 저장할 수 없어요'],
    ] as const)(
      '입금 대기 저장이 %s이면 창 안에 사장님용 안내가 뜬다',
      async (code, status, text) => {
        // 준비
        useDesktopWidth();
        useQuickServer();
        server.use(http.post('/api/admin/bookings', () => problem(status, code)));
        renderAt('/admin');
        const dialog = await openFromCell('관현악 A 16:00 비어 있음');
        await userEvent.click(paidSwitch(dialog));
        await userEvent.type(within(dialog).getByRole('textbox', { name: '이름' }), '한지우');
        await userEvent.type(
          within(dialog).getByRole('textbox', { name: '연락처' }),
          '010-2345-6789',
        );

        // 실행
        await userEvent.click(within(dialog).getByRole('button', { name: '입금 대기로 저장' }));

        // 확인
        expect(await within(dialog).findByRole('alert')).toHaveTextContent(text);
      },
    );

    it('연락처가 틀렸다고 서버가 막으면 연락처 칸 아래에 안내가 뜬다', async () => {
      // 준비
      useDesktopWidth();
      useQuickServer();
      server.use(
        http.post('/api/admin/bookings', () =>
          HttpResponse.json(
            {
              type: 'about:blank',
              title: 'VALIDATION',
              status: 400,
              code: 'VALIDATION',
              requestId: 'req-test',
              fields: { phone: 'VALIDATION' },
            },
            { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
          ),
        ),
      );
      renderAt('/admin');
      const dialog = await openFromCell('관현악 A 16:00 비어 있음');
      await userEvent.click(paidSwitch(dialog));
      await userEvent.type(within(dialog).getByRole('textbox', { name: '이름' }), '한지우');
      await userEvent.type(within(dialog).getByRole('textbox', { name: '연락처' }), '123');

      // 실행
      await userEvent.click(within(dialog).getByRole('button', { name: '입금 대기로 저장' }));

      // 확인
      const phone = within(dialog).getByRole('textbox', { name: '연락처' });
      await waitFor(() => expect(phone).toHaveAttribute('aria-invalid', 'true'));
      expect(phone).toHaveAccessibleDescription('연락처를 다시 확인해 주세요');
    });

    it('이름 칸에서 Enter를 누르면 저장한다', async () => {
      // 준비
      useDesktopWidth();
      const calls = useQuickServer();
      renderAt('/admin');
      const dialog = await openFromCell('관현악 A 16:00 비어 있음');

      // 실행
      await userEvent.type(within(dialog).getByRole('textbox', { name: '이름' }), '한지우{Enter}');

      // 확인
      await waitFor(() => expect(calls.bodies).toHaveLength(1));
    });

    it('저장되면 창이 닫히고 "저장했어요" 알림에 되돌리기 버튼이 있다', async () => {
      // 준비
      useDesktopWidth();
      useQuickServer();
      renderAt('/admin');
      const dialog = await openFromCell('관현악 A 16:00 비어 있음');

      // 실행
      await userEvent.click(saveButton(dialog));

      // 확인
      expect(await screen.findByText('관현악 A · 7일 16:00~17:00 저장했어요')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '되돌리기' })).toBeInTheDocument();
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: /^예약 넣기/ })).not.toBeInTheDocument(),
      );
    });

    it('"되돌리기"를 누르면 방금 넣은 예약의 취소를 보내고 "되돌렸어요"가 보인다', async () => {
      // 준비
      useDesktopWidth();
      const calls = useQuickServer();
      renderAt('/admin');
      const dialog = await openFromCell('관현악 A 16:00 비어 있음');
      await userEvent.click(saveButton(dialog));

      // 실행
      await userEvent.click(await screen.findByRole('button', { name: '되돌리기' }));

      // 확인
      expect(await screen.findByText('되돌렸어요')).toBeInTheDocument();
      expect(calls.cancels).toEqual(['quick-1']);
    });

    it('되돌리려는 사이 예약 상태가 바뀌었으면 "이미 바뀌어서 되돌리지 못했어요"가 보인다', async () => {
      // 준비
      useDesktopWidth();
      useQuickServer();
      server.use(http.post('/api/admin/bookings/:id/cancel', () => problem(409, 'INVALID_STATE')));
      renderAt('/admin');
      const dialog = await openFromCell('관현악 A 16:00 비어 있음');
      await userEvent.click(saveButton(dialog));

      // 실행
      await userEvent.click(await screen.findByRole('button', { name: '되돌리기' }));

      // 확인
      expect(await screen.findByText('이미 바뀌어서 되돌리지 못했어요')).toBeInTheDocument();
    });

    it('SLOT_TAKEN이면 겹침 안내가 뜨고, 창은 열린 채 예약을 새로 받는다', async () => {
      // 준비
      useDesktopWidth();
      const calls = useQuickServer();
      server.use(http.post('/api/admin/bookings', () => problem(409, 'SLOT_TAKEN')));
      renderAt('/admin');
      const dialog = await openFromCell('관현악 A 16:00 비어 있음');
      await userEvent.type(within(dialog).getByRole('textbox', { name: '이름' }), '한지우');
      const listsBefore = calls.lists;

      // 실행
      await userEvent.click(saveButton(dialog));

      // 확인
      const alert = await within(dialog).findByRole('alert');
      expect(alert).toHaveTextContent('16:00~17:00에 방금 다른 예약이 들어왔어요');
      await waitFor(() => expect(alert).toHaveFocus());
      expect(within(dialog).getByRole('textbox', { name: '이름' })).toHaveValue('한지우');
      await waitFor(() => expect(calls.lists).toBeGreaterThan(listsBefore));
    });

    it('저장을 두 번 눌러도 요청은 한 번이다', async () => {
      // 준비: 서버 응답을 붙잡아 둔다
      let release = () => {};
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      useDesktopWidth();
      const calls = useQuickServer();
      server.use(
        http.post('/api/admin/bookings', async ({ request }) => {
          calls.bodies.push(await request.json());
          await held;
          return HttpResponse.json(adminBookingOf({ id: 'quick-1', status: 'confirmed' }), {
            status: 201,
          });
        }),
      );
      renderAt('/admin');
      const dialog = await openFromCell('관현악 A 16:00 비어 있음');
      const save = saveButton(dialog);

      // 실행
      await userEvent.click(save);
      await userEvent.click(save);

      // 확인
      release();
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: /^예약 넣기/ })).not.toBeInTheDocument(),
      );
      expect(calls.bodies).toHaveLength(1);
    });
  });

  describe('넣을 수 있는 방이 없을 때', () => {
    it('예약 넣기 버튼으로 열면 "예약을 넣을 수 있는 방이 없어요"가 보인다', async () => {
      // 준비: 아트홀(문의로만 받음)만 있다
      useQuickServer();
      server.use(
        http.get('/api/rooms', () =>
          HttpResponse.json({
            rooms: TEST_ROOMS.filter((r) => r.bookingMode === 'inquiry'),
            floorLayout: TEST_FLOOR,
          }),
        ),
      );
      renderAt('/admin');

      // 실행
      const dialog = await openFromAddButton();

      // 확인
      expect(
        await within(dialog).findByText('예약을 넣을 수 있는 방이 없어요'),
      ).toBeInTheDocument();
    });
  });

  describe('닫기', () => {
    it('Esc를 누르면 창이 닫히고 처음 누른 칸으로 초점이 돌아간다', async () => {
      // 준비
      useDesktopWidth();
      useQuickServer();
      renderAt('/admin');
      await openFromCell('관현악 A 16:00 비어 있음');

      // 실행
      await userEvent.keyboard('{Escape}');

      // 확인
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: /^예약 넣기/ })).not.toBeInTheDocument(),
      );
      await waitFor(() =>
        expect(screen.getByRole('gridcell', { name: /^관현악 A 16:00/ })).toHaveFocus(),
      );
    });

    it('예약 넣기 버튼으로 연 창을 Esc로 닫으면, 누를 때 초점을 주지 않는 폰(iOS)에서도 그 버튼으로 초점이 돌아간다', async () => {
      // 준비
      useQuickServer();
      renderAt('/admin');
      const main = await screen.findByRole('main');
      const button = await within(main).findByRole('button', { name: '예약 넣기' });

      // 실행: 초점 없이 누르기만 한다 (iOS Safari처럼)
      fireEvent.click(button);
      await screen.findByRole('dialog', { name: /^예약 넣기/ });
      await userEvent.keyboard('{Escape}');

      // 확인
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: /^예약 넣기/ })).not.toBeInTheDocument(),
      );
      await waitFor(() => expect(button).toHaveFocus());
    });
  });
});
