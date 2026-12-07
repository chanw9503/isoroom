import { create } from 'zustand';

import type { KstDate } from '@shared/time/kst';

/** 고르고 있는 예약 칸: 방, 날짜, from 시 칸부터 to 시 앞까지 */
export type QuickDraft = { date: KstDate; roomId: string; from: number; to: number };

/** PC 예약판에서 열 때 입력 창을 붙일 자리 (고른 범위 막대의 화면 위치, px) */
export type QuickAnchor = { left: number; top: number; bottom: number };

export type QuickOpenOptions = {
  /** 예약판에서 고른 범위. 없으면 창이 지금부터 처음 빈 칸을 고른다 (빠른 입력 버튼·탭) */
  draft?: QuickDraft;
  anchor?: QuickAnchor;
  /** 닫은 뒤 초점을 돌려줄 칸 */
  returnFocus?: HTMLElement | null;
};

type QuickBookingState = {
  isOpen: boolean;
  /** 판에서 고른 칸으로 열었는지 (방 고르기를 보이지 않는다) */
  isFromBoard: boolean;
  /** 고르고 있는 범위. 창이 닫혀도 남겨 Shift+누르기로 이어서 늘린다 */
  draft: QuickDraft | null;
  anchor: QuickAnchor | null;
  returnFocus: HTMLElement | null;
  /** 열 때마다 늘어난다. 창 안의 입력을 새로 시작하는 key로 쓴다 */
  session: number;
  open: (options?: QuickOpenOptions) => void;
  setDraft: (draft: QuickDraft) => void;
  close: () => void;
};

/** 빠른 입력 창의 열림 상태와 고르는 범위 (잠깐 쓰는 화면 상태라 Zustand, data-fetching.md) */
export const useQuickBookingStore = create<QuickBookingState>()((set) => ({
  isOpen: false,
  isFromBoard: false,
  draft: null,
  anchor: null,
  returnFocus: null,
  session: 0,
  open: ({ draft, anchor, returnFocus } = {}) =>
    set((state) => ({
      isOpen: true,
      isFromBoard: draft !== undefined,
      draft: draft ?? null,
      anchor: anchor ?? null,
      returnFocus: returnFocus ?? null,
      session: state.session + 1,
    })),
  setDraft: (draft) => set({ draft }),
  close: () => set({ isOpen: false, anchor: null }),
}));
