import { POLICY } from '@shared/constants/policy-defaults';
import { minutes } from '@shared/time/kst';

/** 메일로 보내는 로그인 코드 자리수 */
export const LOGIN_CODE_LENGTH = 6;
/** 코드를 쓸 수 있는 시간 */
export const LOGIN_CODE_TTL_MS = minutes(POLICY.loginCodeMinutes);
/** 한 코드로 틀릴 수 있는 횟수. 다 쓰면 서버가 코드를 버린다 */
export const LOGIN_CODE_ATTEMPTS = POLICY.loginCodeAttempts;
/** 다시 받기를 누를 수 있게 되기까지 */
export const RESEND_AFTER_MS = 30_000;
/** 남은 시간이 이만큼이면 화면 읽기 프로그램에 한 번 알린다 */
export const LAST_MINUTE_MS = minutes(1);

/** 로그인 뒤에 이어 할 일. 문구에 쓴다 ("예약을 이어 가요", "○○ 으로 문의해요") */
export type LoginPurpose = '예약' | '문의';

/** 목적어 조사까지 붙인 말 */
export const PURPOSE_OBJECT: Record<LoginPurpose, string> = { 예약: '예약을', 문의: '문의를' };
