import { z } from 'zod';

import { normalizePhone } from '@shared/phone';
import { createBookingBodySchema } from '@shared/schemas/booking';

/** 예약자 정보 칸. 검사는 서버와 같은 공용 스키마를 쓰고, 연락처는 서버처럼 휴대폰 번호인지 본다. */
export const guestSchema = createBookingBodySchema
  .pick({ name: true, email: true, headcount: true })
  .extend({ phone: z.string().refine((value) => normalizePhone(value) !== null) });

export type GuestFields = z.infer<typeof guestSchema>;

export type GuestFieldName = keyof GuestFields;

/** 칸 아래에 보여 줄 문구. 화면 검사와 서버의 fields 오류가 같은 문구를 쓴다. */
export const GUEST_FIELD_MESSAGES: Record<GuestFieldName, string> = {
  name: '이름을 적어 주세요',
  phone: '휴대폰 번호를 확인해 주세요',
  email: '메일 주소를 확인해 주세요',
  headcount: '인원을 확인해 주세요',
};

export function isGuestField(name: string): name is GuestFieldName {
  return name in GUEST_FIELD_MESSAGES;
}
