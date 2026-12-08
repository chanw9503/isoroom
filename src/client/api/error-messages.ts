import { MAX_PHOTOS_PER_ROOM } from '@shared/constants/room-photos';

import { ApiError, type ClientErrorCode } from './api-client';

export type { ClientErrorCode };

/**
 * 에러 코드 → 손님·사장님에게 보여줄 문구. 서버 메시지는 화면에 그대로 쓰지 않는다.
 * 코드를 빠뜨리면 `satisfies`가 타입 에러를 낸다.
 */
export const ERROR_MESSAGES = {
  VALIDATION: '입력한 내용을 다시 확인해 주세요.',
  UNAUTHENTICATED: '다시 로그인해 주세요.',
  BOT_CHECK_FAILED: '잠시 후 다시 시도해 주세요.',
  NOT_FOUND: '찾는 내용이 없어요.',
  SLOT_TAKEN: '방금 다른 분이 이 시간을 예약했어요.',
  PENDING_LIMIT: '입금을 기다리는 예약이 이미 있어요.',
  INVALID_STATE: '예약 상태가 바뀌었어요. 새로 고침해 주세요.',
  IDEMPOTENCY_MISMATCH: '이미 처리된 신청이에요. 새로 고침해 주세요.',
  BOOKING_CLOSED: '지금은 예약할 수 없는 시간이에요.',
  PHOTO_LIMIT: `사진은 방마다 ${MAX_PHOTOS_PER_ROOM}장까지예요. 지운 뒤 올려 주세요.`,
  LOGIN_CODE_INVALID: '코드가 맞지 않아요. 계속 안 되면 코드를 다시 받아 주세요.',
  LOGIN_CODE_EXPIRED: '코드를 다시 받아 주세요.',
  RATE_LIMITED: '요청이 많아요. 잠시 후 다시 시도해 주세요.',
  MAIL_FAILED: '메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요.',
  INTERNAL: '잠시 후 다시 시도해 주세요.',
  NETWORK: '인터넷 연결을 확인해 주세요.',
} as const satisfies Record<ClientErrorCode, string>;

export function toMessage(error: unknown): string {
  return error instanceof ApiError ? ERROR_MESSAGES[error.code] : ERROR_MESSAGES.INTERNAL;
}
