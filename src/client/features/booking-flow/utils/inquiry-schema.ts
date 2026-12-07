import { z } from 'zod';

import { normalizePhone } from '@shared/phone';
import { createInquiryBodySchema } from '@shared/schemas/inquiry';

/** 문의 칸에 적은 그대로 (인원도 글자). 보내기 전에 inquiryBodyOf로 서버 모양으로 바꾼다 */
export type InquiryFields = {
  purpose: string;
  headcount: string;
  equipmentNote: string;
  name: string;
  phone: string;
  email: string;
};

export type InquiryFieldName = keyof InquiryFields;

/** 칸 아래에 보여 줄 문구. 화면 검사와 서버의 fields 오류가 같은 문구를 쓴다 */
export const INQUIRY_FIELD_MESSAGES: Record<InquiryFieldName, string> = {
  purpose: '어떤 자리로 쓰실지 적어 주세요',
  headcount: '인원을 확인해 주세요',
  equipmentNote: '장비는 500자까지 적을 수 있어요',
  name: '이름을 적어 주세요',
  phone: '휴대폰 번호를 확인해 주세요',
  email: '메일 주소를 확인해 주세요',
};

export function isInquiryField(name: string): name is InquiryFieldName {
  return name in INQUIRY_FIELD_MESSAGES;
}

const shared = createInquiryBodySchema.pick({ purpose: true, name: true, email: true });

/** 문의 칸 검사. 서버와 같은 공용 스키마를 쓰고, 인원은 1명부터 방 정원까지 */
export function inquirySchemaFor(capacity: number) {
  return shared.extend({
    headcount: z.string().refine((value) => {
      const count = Number(value);
      return /^\d+$/.test(value.trim()) && count >= 1 && count <= capacity;
    }),
    equipmentNote: z.string().trim().max(500),
    phone: z.string().refine((value) => normalizePhone(value) !== null),
  });
}

/** 적은 값 → 서버로 보낼 값 (장비를 비우면 null) */
export function inquiryBodyOf(fields: InquiryFields) {
  const note = fields.equipmentNote.trim();
  return {
    purpose: fields.purpose.trim(),
    headcount: Number(fields.headcount.trim()),
    equipmentNote: note === '' ? null : note,
    name: fields.name,
    phone: fields.phone,
    email: fields.email,
  };
}
