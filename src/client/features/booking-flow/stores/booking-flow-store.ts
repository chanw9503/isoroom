import { create } from 'zustand';

import type { KstDate } from '@shared/time/kst';

import type { HourRange } from '../types';
import type { InquiryFields } from '../utils/inquiry-schema';

/** 예약자 정보 입력값. 이 탭의 메모리에만 두고 기기에 저장하지 않는다 (새로 고침하면 사라짐). */
export type GuestDraft = { name: string; phone: string; email: string; headcount: number };

/** 방금 다른 분이 먼저 잡은 시간 (시간 고르기에 안내를 띄운다) */
export type TakenSlot = { roomId: string; date: KstDate } & HourRange;

type BookingFlowState = {
  draft: GuestDraft;
  /** 아트홀 문의 입력값. 로그인이 풀려 폼이 잠깐 사라져도 남게 (null이면 처음) */
  inquiryDraft: InquiryFields | null;
  taken: TakenSlot | null;
  saveDraft: (draft: GuestDraft) => void;
  saveInquiryDraft: (draft: InquiryFields | null) => void;
  /** 로그아웃: 다음 사람에게 앞사람 입력이 채워지지 않게 지운다 */
  clearDrafts: () => void;
  markTaken: (taken: TakenSlot) => void;
  clearTaken: () => void;
};

const EMPTY_DRAFT: GuestDraft = { name: '', phone: '', email: '', headcount: 1 };

export const useBookingFlowStore = create<BookingFlowState>()((set) => ({
  draft: EMPTY_DRAFT,
  inquiryDraft: null,
  taken: null,
  saveDraft: (draft) => set({ draft }),
  saveInquiryDraft: (inquiryDraft) => set({ inquiryDraft }),
  clearDrafts: () => set({ draft: EMPTY_DRAFT, inquiryDraft: null }),
  markTaken: (taken) => set({ taken }),
  clearTaken: () => set({ taken: null }),
}));

/** 처음 상태로 (테스트용) */
export function resetBookingFlow(): void {
  useBookingFlowStore.setState({ draft: EMPTY_DRAFT, inquiryDraft: null, taken: null });
}
