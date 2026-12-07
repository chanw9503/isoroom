import { create } from 'zustand';

import type { KstDate } from '@shared/time/kst';

/** 창을 열 때 미리 골라 둘 값 (예약판의 빈 칸에서 열면 그 날짜·방·시간) */
export type QuickPreset = { date?: KstDate; roomId?: string; hour?: number };

type QuickBookingState = {
  /** 열려 있으면 미리 골라 둘 값, 닫혀 있으면 null */
  preset: QuickPreset | null;
  /** 열 때마다 늘어난다. 창 안의 입력을 새로 시작하는 key로 쓴다 */
  session: number;
  open: (preset?: QuickPreset) => void;
  close: () => void;
};

/** 빠른 입력 창의 열림 상태 (잠깐 쓰는 화면 상태라 Zustand, data-fetching.md) */
export const useQuickBookingStore = create<QuickBookingState>()((set) => ({
  preset: null,
  session: 0,
  open: (preset = {}) => set((state) => ({ preset, session: state.session + 1 })),
  close: () => set({ preset: null }),
}));
