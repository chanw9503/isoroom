import { create } from 'zustand';

import type { KstDate } from '@shared/time/kst';

/** 고르고 있는 예약 칸: 방, 날짜, from 시 칸부터 to 시 앞까지 */
export type QuickDraft = { date: KstDate; roomId: string; from: number; to: number };

export type QuickOpenOptions = {
  /** 예약판에서 고른 범위. 없으면 창이 지금부터 처음 빈 칸을 고른다 (빠른 입력 버튼·탭) */
  draft?: QuickDraft;
  /** 닫은 뒤 초점을 돌려줄 칸 */
  returnFocus?: HTMLElement | null;
};

type QuickBookingState = {
  isOpen: boolean;
  /** 판에서 고른 칸으로 열었는지 (PC는 고른 막대 아래에 붙이고, 날짜·시간·방은 "바꾸기"로 펼칠 때만 보인다) */
  isFromBoard: boolean;
  /** 고르고 있는 범위. 창을 닫아도 남겨 Shift+누르기로 이어서 늘린다 (저장하면 지운다) */
  draft: QuickDraft | null;
  returnFocus: HTMLElement | null;
  /** 새로 열 때마다 늘어난다. 창 안의 입력을 새로 시작하는 key로 쓴다 */
  session: number;
  /** 연다. 판에서 연 창이 열린 채 다시 고르면 범위만 바꾸고 적던 입력은 둔다 */
  open: (options?: QuickOpenOptions) => void;
  setDraft: (draft: QuickDraft) => void;
  close: () => void;
  /** 저장한 뒤: 닫고 범위도 지운다 (다음 Shift+누르기가 저장한 범위를 잇지 않게) */
  finish: () => void;
};

/** 빠른 입력 창의 열림 상태와 고르는 범위 (잠깐 쓰는 화면 상태라 Zustand, data-fetching.md) */
export const useQuickBookingStore = create<QuickBookingState>()((set) => ({
  isOpen: false,
  isFromBoard: false,
  draft: null,
  returnFocus: null,
  session: 0,
  open: ({ draft, returnFocus } = {}) =>
    set((state) => {
      const isFromBoard = draft !== undefined;
      const isRepick = state.isOpen && state.isFromBoard && isFromBoard;
      return {
        isOpen: true,
        isFromBoard,
        draft: draft ?? null,
        returnFocus: returnFocus ?? null,
        session: isRepick ? state.session : state.session + 1,
      };
    }),
  setDraft: (draft) => set({ draft }),
  close: () => set({ isOpen: false }),
  finish: () => set({ isOpen: false, draft: null }),
}));
