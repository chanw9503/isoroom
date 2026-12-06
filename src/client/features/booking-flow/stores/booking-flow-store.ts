import { create } from 'zustand';

import type { KstDate } from '@shared/time/kst';

import type { HourRange } from '../types';

/** 예약자 정보 입력값. 이 탭의 메모리에만 두고 기기에 저장하지 않는다 (새로 고침하면 사라짐). */
export type GuestDraft = { name: string; phone: string; email: string; headcount: number };

/** 방금 다른 분이 먼저 잡은 시간 (시간 고르기에 안내를 띄운다) */
export type TakenSlot = { roomId: string; date: KstDate } & HourRange;

type BookingFlowState = {
  draft: GuestDraft;
  taken: TakenSlot | null;
  saveDraft: (draft: GuestDraft) => void;
  markTaken: (taken: TakenSlot) => void;
  clearTaken: () => void;
};

const EMPTY_DRAFT: GuestDraft = { name: '', phone: '', email: '', headcount: 1 };

export const useBookingFlowStore = create<BookingFlowState>()((set) => ({
  draft: EMPTY_DRAFT,
  taken: null,
  saveDraft: (draft) => set({ draft }),
  markTaken: (taken) => set({ taken }),
  clearTaken: () => set({ taken: null }),
}));

/** 처음 상태로 (테스트용) */
export function resetBookingFlow(): void {
  useBookingFlowStore.setState({ draft: EMPTY_DRAFT, taken: null });
}
